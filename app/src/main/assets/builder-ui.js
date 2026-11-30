/* Resistor Lab: tela do Montador Visual (arrastar, ligar terminais, simular). */
window.BuilderUI = function (ui) {
  'use strict';
  var L = window.Lab, B = window.Builder, h = ui.h, btn = ui.btn, card = ui.card, add = ui.add, field = ui.field, select = ui.select, numInput = ui.numInput, store = ui.store, toast = ui.toast;
  var Bd = window.Board, U = Bd.U, pos = Bd.pos, terminalAt = Bd.terminalAt;
  var state = null;                /* circuito aberto: vale enquanto o app está aberto; o rascunho vai para o disco */

  function boot() {
    if (state) return;
    var draft = store.get('builder.draft', null), doc = B.create(), name = '', savedId = null, broken = false;
    if (draft) { try { doc = B.load(draft.doc); name = String(draft.name || ''); savedId = draft.savedId || null; } catch (e) { broken = true; } }
    state = { hist: B.history(doc), selected: null, pending: null, view: null, name: name, savedId: savedId, confirm: null };
    if (broken) toast('O rascunho do montador estava danificado e foi descartado.');
  }
  var doc = function () { return state.hist.get(); };
  function persist() { store.set('builder.draft', { doc: doc(), name: state.name, savedId: state.savedId }); }

  /* lugar livre perto de (x, y), em casas */
  function freeSpot(d, x, y) {
    var clear = function (a, b) { return a >= 3 && b >= 3 && a <= B.SIZE - 3 && b <= B.SIZE - 3 && !d.parts.some(function (p) { return Math.abs(p.x - a) < 6 && Math.abs(p.y - b) < 4; }); };
    for (var r = 0; r < 20; r++) for (var j = -r; j <= r; j++) for (var i = -r; i <= r; i++) if (Math.max(Math.abs(i), Math.abs(j)) === r && clear(x + i * 2, y + j * 2)) return { x: x + i * 2, y: y + j * 2 };
    return { x: x, y: y };
  }

  /* ---------- tela ---------- */
  function screen() {
    boot();
    state.pending = null; state.confirm = null;
    ui.go('Montador Visual', draw);
  }
  function draw(main) {
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('id', 'board'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'Grade de montagem do circuito');
    var hint = h('p', { className: 'muted', 'aria-live': 'polite' }), selBox = h('div', { style: 'display:contents' }), simBox = h('div', { style: 'display:contents' }), fileBox = h('div', { style: 'display:contents' });
    var showValues = store.get('builder.values', true), sim = null;
    var undoBtn = btn('↶ Desfazer', function () { state.hist.undo(); after(); }, 'small'), redoBtn = btn('↷ Refazer', function () { state.hist.redo(); after(); }, 'small');

    function size() { return { w: svg.clientWidth || 320, h: svg.clientHeight || 380 }; }
    function fit() { var s = size(); state.view = Bd.fit(doc(), s.w, s.h); }
    function setBox() { var s = size(); svg.setAttribute('viewBox', Bd.viewBox(state.view, s.w, s.h)); }
    function zoom(factor) { state.view.scale = Bd.clampScale(state.view.scale * factor); setBox(); }
    function toWorld(e) { return Bd.toWorld(state.view, svg.getBoundingClientRect(), e.clientX, e.clientY); }
    function paintBoard(d, opts) {
      var s = d === doc() ? sim : B.simulate(d);
      opts = opts || {}; opts.values = showValues && s.status === 'ok';
      opts.selected = state.selected; opts.pending = state.pending; opts.committed = doc();
      svg.innerHTML = Bd.drawing(d, s, opts); setBox();
    }
    function refresh() {
      sim = B.simulate(doc());
      if (state.selected && !B.find(doc(), state.selected) && !doc().wires.some(function (w) { return w.id === state.selected; })) state.selected = null;
      if (state.pending && !B.find(doc(), state.pending[0])) state.pending = null;
      undoBtn.disabled = !state.hist.canUndo(); redoBtn.disabled = !state.hist.canRedo();
      hint.textContent = state.pending ? 'Agora toque no outro terminal para criar o fio (ou toque no vazio para cancelar).' : !doc().parts.length ? 'Toque num componente acima (ou arraste até a grade) para começar.' : 'Arraste de um terminal a outro para ligar um fio. Arraste o corpo para mover; arraste o fundo para andar pela grade.';
      paintBoard(doc()); paintSelection(); paintSimulation();
    }
    function after() { state.confirm = null; persist(); refresh(); paintFiles(); }
    function commit(next, selected) { state.hist.push(next); if (selected !== undefined) state.selected = selected; after(); }
    function attempt(fn) { try { fn(); } catch (e) { toast(e.message); hint.textContent = '⚠ ' + e.message; } }
    function wireUp(a, b) { state.pending = null; attempt(function () { commit(B.connect(doc(), a, b)); toast('Fio ligado'); }); if (sim) paintBoard(doc()); }

    /* --- gestos --- */
    var pointers = {}, gesture = null;
    function distance() { var p = Object.keys(pointers).map(function (k) { return pointers[k]; }); return Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y); }
    svg.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
      try { svg.setPointerCapture(e.pointerId); } catch (x) { /* ponteiro sintético */ }
      var count = Object.keys(pointers).length;
      if (count === 2) { gesture = { kind: 'pinch', start: distance(), scale: state.view.scale }; paintBoard(doc()); return; }
      if (count > 2) return;
      var point = toWorld(e), target = Bd.hit(doc(), point, state.view.scale, doc());
      gesture = { kind: 'down', id: e.pointerId, x: e.clientX, y: e.clientY, point: point, target: target, view: { cx: state.view.cx, cy: state.view.cy }, moved: false };
    });
    svg.addEventListener('pointermove', function (e) {
      if (!pointers[e.pointerId]) return;
      pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
      if (!gesture) return;
      if (gesture.kind === 'pinch') { if (Object.keys(pointers).length === 2 && gesture.start > 0) { state.view.scale = Bd.clampScale(gesture.scale * distance() / gesture.start); setBox(); } return; }
      if (e.pointerId !== gesture.id) return;
      if (!gesture.moved && Math.hypot(e.clientX - gesture.x, e.clientY - gesture.y) < 7) return;
      gesture.moved = true;
      var t = gesture.target, point = toWorld(e);
      if (t.kind === 'terminal') {
        gesture.over = terminalAt(doc(), point, Math.max(20, 24 / state.view.scale));
        if (gesture.over && gesture.over[0] === t.terminal[0] && gesture.over[1] === t.terminal[1]) gesture.over = null;
        paintBoard(doc(), { rubber: [pos(doc(), t.terminal), gesture.over ? pos(doc(), gesture.over) : point], target: gesture.over });
      } else if (t.kind === 'part' || t.kind === 'junction') {
        var p = B.find(doc(), t.id);
        gesture.preview = B.movePart(doc(), t.id, p.x + (point.x - gesture.point.x) / U, p.y + (point.y - gesture.point.y) / U);
        state.selected = t.id; paintBoard(gesture.preview);
      } else {
        state.view.cx = Math.max(0, Math.min(B.SIZE * U, gesture.view.cx - (e.clientX - gesture.x) / state.view.scale));
        state.view.cy = Math.max(0, Math.min(B.SIZE * U, gesture.view.cy - (e.clientY - gesture.y) / state.view.scale));
        setBox();
      }
    });
    function release(e, cancelled) {
      if (!pointers[e.pointerId]) return;
      delete pointers[e.pointerId];
      var g = gesture;
      if (!g) return;
      if (g.kind === 'pinch') { if (!Object.keys(pointers).length) gesture = null; return; }
      if (e.pointerId !== g.id) return;
      gesture = null;
      if (cancelled) { refresh(); return; }
      var t = g.target;
      if (g.moved) {
        if (t.kind === 'terminal') { if (g.over) wireUp(t.terminal, g.over); else { paintBoard(doc()); toast('Solte o fio em cima de um terminal'); } }
        else if (g.preview) { state.pending = null; commit(g.preview, t.id); }
        return;
      }
      /* toque simples */
      if (t.terminal) {
        if (state.pending && !(state.pending[0] === t.terminal[0] && state.pending[1] === t.terminal[1])) { state.selected = t.id; wireUp(state.pending, t.terminal); refresh(); }
        else { state.pending = state.pending ? null : t.terminal; state.selected = t.id; refresh(); }
      } else { state.pending = null; state.selected = t.id || null; refresh(); }
    }
    Bd.noGhostClick(svg);
    svg.addEventListener('pointerup', function (e) { release(e, false); });
    svg.addEventListener('pointercancel', function (e) { release(e, true); });

    /* --- paleta --- */
    function place(type, x, y) {
      attempt(function () {
        var spot = x === undefined ? freeSpot(doc(), Math.round(state.view.cx / U), Math.round(state.view.cy / U)) : { x: x, y: y };
        var r = B.addPart(doc(), type, spot.x, spot.y); state.pending = null; commit(r.doc, r.id);
      });
    }
    function paletteButton(type) {
      var start = null, ghost = null, dragged = false;
      var el = h('button', { type: 'button', className: 'btn small palette', 'data-add': type }, '+ ' + B.TYPES[type].name);
      var drop = function () { if (ghost) { ghost.remove(); ghost = null; } start = null; };
      el.addEventListener('pointerdown', function (e) { start = { x: e.clientX, y: e.clientY }; dragged = false; try { el.setPointerCapture(e.pointerId); } catch (x) { /* sintético */ } });
      el.addEventListener('pointermove', function (e) {
        if (!start) return;
        if (!ghost && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 10) return;
        if (!ghost) { ghost = h('div', { className: 'ghost' }, B.TYPES[type].name); document.body.appendChild(ghost); dragged = true; }
        ghost.style.left = e.clientX + 'px'; ghost.style.top = e.clientY + 'px';
      });
      el.addEventListener('pointerup', function (e) {
        var r = svg.getBoundingClientRect(), inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
        if (dragged && inside) { var w = toWorld(e); place(type, w.x / U, w.y / U); } else if (dragged) toast('Solte em cima da grade');
        drop();
      });
      el.addEventListener('pointercancel', drop);
      el.addEventListener('click', function () { if (!dragged) place(type); dragged = false; });
      return el;
    }

    /* --- componente selecionado --- */
    function paintSelection() {
      selBox.textContent = '';
      var d = doc(), p = state.selected && B.find(d, state.selected);
      var w = state.selected && d.wires.filter(function (x) { return x.id === state.selected; })[0];
      if (w) {
        var end = function (e) { var q = B.find(d, e[0]); return q.name + (q.type === 'V' ? (e[1] === 0 ? ' (+)' : ' (−)') : ''); };
        add(selBox, card(h('h2', {}, 'Fio selecionado'), h('p', {}, end(w.a) + ' ↔ ' + end(w.b)), btn('🗑 Excluir fio', function () { commit(B.removeWire(doc(), w.id), null); }, 'small danger')));
        return;
      }
      if (!p) return;
      var nodes = [h('h2', {}, B.TYPES[p.type].name + ' ' + p.name)];
      if (B.TYPES[p.type].units) {
        var text = ui.raw(p.value), unit = p.unit;
        var apply = function () { attempt(function () { var v = L.parseNumber(text); if (!v.ok) throw new Error('O valor ' + v.error); commit(B.setValue(doc(), p.id, v.value, unit)); toast('Valor atualizado'); }); };
        var input = numInput(text, function (v) { text = v; }); input.id = 'partValue';
        input.addEventListener('keydown', function (e) { if (e.key === 'Enter') apply(); });
        nodes.push(field('Valor', input, select(Object.keys(B.TYPES[p.type].units).map(function (u) { return [u, u]; }), unit, function (v) { unit = v; }, 'Unidade de ' + p.name)), btn('Aplicar valor', apply, 'small primary'));
      }
      if (p.type === 'S') nodes.push(btn(p.closed ? '⏻ Abrir interruptor' : '⏻ Fechar interruptor', function () { commit(B.toggleSwitch(doc(), p.id)); }, 'small primary'));
      var r = sim.results[p.id];
      if (r && p.type !== 'S') nodes.push(h('div', { className: 'mono' }, 'Tensão: ' + L.eng(Math.abs(r.V), 'V') + '\nCorrente: ' + L.eng(Math.abs(r.I), 'A') + '\n' + (p.type === 'V' ? (r.P < 0 ? 'Recebendo energia: ' : 'Fornecendo: ') : 'Potência: ') + L.eng(Math.abs(r.P), 'W')));
      nodes.push(h('div', { className: 'row' }, p.type === 'J' ? null : btn('⟳ Girar', function () { commit(B.rotatePart(doc(), p.id)); }, 'small'), btn('🗑 Excluir', function () { state.pending = null; commit(B.removePart(doc(), p.id), null); }, 'small danger')));
      add(selBox, card(nodes));
    }

    /* --- resultado da simulação --- */
    function paintSimulation() {
      simBox.textContent = '';
      if (!doc().parts.length) return;
      var head = { ok: sim.issues.some(function (i) { return i.level === 'warn'; }) ? 'Simulado, com avisos' : 'Circuito simulado', short: 'Simulação interrompida: curto-circuito', nosource: 'Falta uma fonte para simular' }[sim.status];
      var rows = doc().parts.filter(function (p) { return (p.type === 'R' || p.type === 'V') && sim.results[p.id]; }).sort(function (a, b) { return a.name.localeCompare(b.name, 'pt-BR', { numeric: true }); });
      var nodes = [h('h2', {}, 'Simulação'), h('div', { className: 'verdict ' + (sim.status === 'ok' ? 'ok' : 'bad') }, h('b', {}, head)),
        sim.issues.map(function (i) {
          return h('button', { type: 'button', className: 'issue ' + i.level, 'data-code': i.code, disabled: !i.ids.length, on: { click: function () { state.selected = i.ids[0]; refresh(); svg.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } } }, (i.level === 'error' ? '⛔ ' : i.level === 'warn' ? '⚠ ' : 'ℹ ') + i.text);
        })];
      if (sim.status === 'ok' && rows.length) {
        nodes.push(h('div', { className: 'scroll' }, h('table', { id: 'simTable' }, h('thead', {}, h('tr', {}, ['', 'Tensão', 'Corrente', 'Potência'].map(function (t) { return h('th', {}, t); }))),
          h('tbody', {}, rows.map(function (p) { var r = sim.results[p.id]; return h('tr', {}, [h('td', {}, p.name), h('td', {}, L.eng(Math.abs(r.V), 'V')), h('td', {}, L.eng(Math.abs(r.I), 'A')), h('td', {}, L.eng(Math.abs(r.P), 'W'))]); })))));
        var sw = doc().parts.filter(function (p) { return p.type === 'S'; });
        if (sw.length) nodes.push(h('p', { className: 'muted' }, sw.map(function (p) { var r = sim.results[p.id]; return p.name + (p.closed ? ' fechado' : ' aberto' + (r.V === null ? '' : ', ' + L.eng(Math.abs(r.V), 'V') + ' entre os terminais')); }).join(' · ')));
        var nets = {};
        doc().parts.forEach(function (p) { for (var t = 0; t < B.terminalCount(p); t++) { var n = sim.netOf[p.id + ':' + t]; if (p.type !== 'J') (nets[n] = nets[n] || []).push(p.name + (p.type === 'V' ? (t === 0 ? '+' : '−') : '')); } });
        var volts = sim.groups.map(function (g, i) {
          return (sim.groups.length > 1 ? 'Circuito ' + (i + 1) + '\n' : '') + g.nets.map(function (n) { return (n === g.ground ? 'Referência (0 V)' : L.eng(sim.voltages[n], 'V')) + ' — ' + (nets[n] || ['emenda']).join(', '); }).join('\n');
        }).join('\n');
        nodes.push(h('details', {}, h('summary', {}, 'Tensão em cada nó'), h('div', { className: 'mono' }, volts)));
        nodes.push(h('details', {}, h('summary', {}, 'Conferência das leis de Kirchhoff'), sim.checks.map(function (k) { return h('p', { className: 'muted' }, (k.ok ? '✓ ' : '✗ ') + k.name + ': ' + k.text); })));
        var lesson = function (then) { return function () { attempt(function () { var t = B.toNetwork(doc()), c = L.network(t.input); if (t.renamed.length) toast('Nomes na aula: ' + t.renamed.slice(0, 2).join('; ')); then(t, c); }); }; };
        nodes.push(btn('🎓 Aprender como foi feito', lesson(function (t, c) { ui.record(c); ui.lessonScreen(c); }), 'learn'), btn('Abrir no Circuito Livre', lesson(function (t) { ui.openNetwork(t.input); }), 'small'));
        nodes.push(h('p', { className: 'muted' }, 'Setas verdes mostram o sentido convencional da corrente. A tabela mostra os valores sem sinal.'));
      }
      var measure = btn('🔬 Medir no Laboratório', function () { persist(); ui.openLab(); }, 'learn'); measure.id = 'toLab';
      nodes.push(measure);
      add(simBox, card(nodes));
    }

    /* --- salvar e abrir --- */
    function replace(next, name, savedId) { state.hist.push(next); state.selected = null; state.pending = null; state.name = name; state.savedId = savedId; fit(); after(); }
    function paintFiles() {
      fileBox.textContent = '';
      var list = store.get('builder.saved', []);
      var name = h('input', { type: 'text', id: 'circuitName', maxLength: 60, value: state.name, placeholder: 'Ex.: Minha ponte', on: { input: function () { state.name = name.value; persist(); } } });
      var save = function (asNew) {
        if (!doc().parts.length) return toast('Monte algo antes de salvar');
        var all = store.get('builder.saved', []), index = -1;
        all.forEach(function (s, i) { if (s.id === state.savedId) index = i; });
        if (asNew || index < 0) { if (all.length >= 40) return toast('Limite de 40 circuitos. Exclua algum.'); state.savedId = 'c' + Date.now() + Math.floor(Math.random() * 1000); index = -1; }
        var entry = { id: state.savedId, name: (state.name || '').trim() || 'Circuito ' + (all.length + (index < 0 ? 1 : 0)), doc: doc(), at: Date.now() };
        if (index >= 0) all.splice(index, 1);
        all.unshift(entry); store.set('builder.saved', all); state.name = entry.name; persist(); paintFiles(); toast('Circuito salvo');
      };
      var examples = select([['', 'Carregar um exemplo…']].concat(B.SAMPLES), '', function (k) { if (k) { replace(B.sample(k), '', null); toast('Exemplo carregado. Desfazer volta ao anterior.'); } }, 'Exemplos');
      add(fileBox, card(h('h2', {}, 'Salvar e abrir'), field('Nome do circuito', name),
        h('div', { className: 'row' }, btn(state.savedId && list.some(function (s) { return s.id === state.savedId; }) ? 'Salvar alterações' : 'Salvar', function () { save(false); }, 'small primary'), btn('Salvar como novo', function () { save(true); }, 'small'), btn('Novo (limpar grade)', function () { if (doc().parts.length) toast('Grade limpa. Desfazer recupera.'); replace(B.create(), '', null); }, 'small')),
        examples,
        list.length ? h('h3', {}, 'Meus circuitos (' + list.length + ')') : h('p', { className: 'muted' }, 'Os circuitos salvos aparecem aqui. O que está na grade é guardado automaticamente.'),
        list.map(function (s) {
          return h('div', { className: 'saved' }, h('div', { className: 'grow' }, h('b', {}, s.name), h('span', { className: 'muted' }, new Date(s.at).toLocaleString('pt-BR'))),
            btn('Abrir', function () { attempt(function () { replace(B.load(s.doc), s.name, s.id); toast('Circuito aberto'); svg.scrollIntoView({ behavior: 'smooth' }); }); }, 'small'),
            btn(state.confirm === s.id ? 'Confirmar' : 'Excluir', function () {
              if (state.confirm !== s.id) { state.confirm = s.id; paintFiles(); return; }
              state.confirm = null; store.set('builder.saved', store.get('builder.saved', []).filter(function (x) { return x.id !== s.id; })); if (state.savedId === s.id) state.savedId = null; persist(); paintFiles();
            }, 'small danger'));
        })));
    }

    var values = h('input', { type: 'checkbox', id: 'showValues', checked: showValues, on: { change: function () { showValues = values.checked; store.set('builder.values', showValues); paintBoard(doc()); } } });
    add(main,
      h('div', { className: 'chips' }, ['V', 'R', 'S', 'J'].map(paletteButton)), hint,
      h('div', { className: 'boardwrap' }, svg),
      h('div', { className: 'toolbar' }, undoBtn, redoBtn, btn('−', function () { zoom(0.8); }, 'small zoomout'), btn('+', function () { zoom(1.25); }, 'small zoomin'), btn('Enquadrar', function () { fit(); setBox(); }, 'small')),
      selBox, simBox, fileBox,
      card(h('div', { className: 'switch' }, values, h('label', { htmlFor: 'showValues' }, 'Mostrar correntes no desenho')),
        h('details', {}, h('summary', {}, 'Como usar o montador'), h('ul', {}, ['Fio: arraste de um terminal até outro, ou toque em um e depois no outro.', 'Só fios (e interruptores fechados) ligam. Peças encostadas ou fios que se cruzam não se conectam.', 'A emenda é um ponto para juntar vários fios.', 'Terminal amarelo e vazio = conexão aberta. Vermelho tracejado = curto-circuito.', 'Dois dedos aproximam ou afastam. Para rolar a página, arraste fora da grade.', 'Modelo ideal: fonte de tensão contínua; fios e interruptores sem resistência.'].map(function (t) { return h('li', {}, t); })))));
    svg.setAttribute('width', '100%'); svg.setAttribute('height', '100%');
    if (!state.view) fit();
    refresh(); paintFiles();
  }

  /* Recebe um circuito vindo de outra tela. O anterior fica no "Desfazer". */
  function openDoc(next, name) {
    boot();
    state.hist.push(next); state.selected = null; state.pending = null; state.name = name || ''; state.savedId = null; state.view = null; persist();
    screen(); toast('Circuito levado ao montador. Desfazer volta ao anterior.');
  }
  /* acrescenta um resistor (vindo do decodificador) ao circuito que está na grade */
  function addResistor(value, unit) {
    boot();
    try {
      var spot = freeSpot(doc(), 12, 10), r = B.addPart(doc(), 'R', spot.x, spot.y, { value: value, unit: unit });
      B.setValue(r.doc, r.id, value, unit);
      state.hist.push(r.doc); state.selected = r.id; state.view = null; persist(); screen(); toast('Resistor colocado na grade');
    } catch (e) { toast(e.message); }
  }
  return { screen: screen, open: openDoc, addResistor: addResistor };
};
