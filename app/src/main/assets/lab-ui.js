/* Resistor Lab: tela do Laboratório Eletrônico (bancada, multímetro, modos educativo e avançado).
   Só interface: o circuito e as pontas ficam em bench.js, as leituras em meter.js,
   as explicações em guide.js e o desenho em board.js. */
window.LabUI = function (ui) {
  'use strict';
  var L = window.Lab, B = window.Builder, Bd = window.Board, S = window.Sim, M = window.Meter, Bench = window.Bench, Guide = window.Guide;
  var h = ui.h, btn = ui.btn, card = ui.card, add = ui.add, field = ui.field, select = ui.select, numInput = ui.numInput, store = ui.store, toast = ui.toast, raw = ui.raw;
  var RED = '#ff4d6d';
  var state = null;   /* vale enquanto o app está aberto; sessão e preferências vão para o aparelho */
  var audio = null;

  var draftDoc = function () {
    var d = store.get('builder.draft', null);
    if (!d || !d.doc) return null;
    try { return { doc: B.load(d.doc), name: String(d.name || '') }; } catch (e) { return null; }
  };
  var savedList = function () { var list = store.get('builder.saved', []); return Array.isArray(list) ? list : []; };
  var exampleName = function (key) { var e = Bench.EXAMPLES.filter(function (x) { return x[0] === key; })[0]; return e ? e[1] : key; };

  /* monta uma sessão a partir de 'draft', 'saved:<id>' ou 'example:<nome>' */
  function sessionFrom(value) {
    var cut = value.indexOf(':'), kind = cut < 0 ? value : value.slice(0, cut), id = cut < 0 ? '' : value.slice(cut + 1);
    if (kind === 'draft') {
      var d = draftDoc();
      if (!d) throw new Error('O montador não tem um rascunho válido.');
      return Bench.open({ kind: 'draft', name: d.name || 'Rascunho do montador' }, d.doc);
    }
    if (kind === 'saved') {
      var s = savedList().filter(function (x) { return x.id === id; })[0];
      if (!s) throw new Error('Circuito salvo não encontrado.');
      return Bench.open({ kind: 'saved', id: id, name: s.name }, s.doc);
    }
    return Bench.open({ kind: 'example', id: id, name: exampleName(id) }, Bench.example(id));
  }

  function boot() {
    if (state) return;
    var session = null, broken = false, saved = store.get('lab.session', null);
    if (saved) { try { session = Bench.load(saved); } catch (e) { broken = true; } }
    if (!session) {
      var d = draftDoc();
      session = d && d.doc.parts.length ? sessionFrom('draft') : sessionFrom('example:lab-basic');
    }
    state = { session: session, prefs: Bench.settings(store.get('lab.prefs', null)), run: 'stopped', frozen: null, nextProbe: session.probes.red && !session.probes.black ? 'black' : 'red', view: null, selected: null, beepKey: '', detached: false };
    if (broken) toast('A bancada salva estava danificada e foi recriada.');
  }
  function persist() { store.set('lab.session', state.session); store.set('lab.prefs', state.prefs); }

  /* o circuito de origem pode ter mudado no montador desde a última visita */
  function sync() {
    var source = state.session.source, doc = null;
    state.detached = false;
    if (source.kind === 'draft') { var d = draftDoc(); if (d) { doc = d.doc; source.name = d.name || 'Rascunho do montador'; } }
    else if (source.kind === 'saved') {
      var s = savedList().filter(function (x) { return x.id === source.id; })[0];
      if (s) { doc = s.doc; source.name = s.name; } else state.detached = true;
    }
    if (!doc) return;
    var result;
    try { result = Bench.sync(state.session, doc); } catch (e) { return; }
    state.session = result.session;
    if (result.changed) {
      state.view = null; state.selected = null; state.frozen = null;
      if (state.run === 'paused') state.run = 'stopped';
      toast('O circuito mudou no montador. A bancada foi atualizada.');
    }
  }

  function beep() {
    try {
      var Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      audio = audio || new Context();
      if (audio.state === 'suspended') audio.resume();
      var tone = audio.createOscillator(), gain = audio.createGain();
      tone.frequency.value = 1000; gain.gain.value = 0.08;
      tone.connect(gain); gain.connect(audio.destination);
      tone.start(); tone.stop(audio.currentTime + 0.15);
    } catch (e) { /* sem som neste aparelho */ }
  }

  /* leitura mostrada no visor: parada = nenhuma; pausada = congelada; medindo = calculada agora */
  function currentReading() {
    if (state.run === 'stopped') return null;
    if (state.run === 'paused') return state.frozen;
    return Bench.read(state.session, state.prefs);
  }

  function screen() { boot(); ui.go('Laboratório Eletrônico', draw); }
  /* vindo do montador: a bancada passa a medir o circuito que está na grade */
  function openDraft() {
    boot();
    if (state.session.source.kind !== 'draft') {
      try { var log = state.session.log; state.session = sessionFrom('draft'); state.session.log = log; } catch (e) { return toast(e.message); }
      state.view = null; state.selected = null; state.frozen = null; state.nextProbe = 'red';
      if (state.run === 'paused') state.run = 'stopped';
      persist();
    }
    screen();
  }

  function draw(main) {
    sync(); persist();
    var circuitBox = h('section', { className: 'card' }), modeBox = h('div', { className: 'tabs modes', role: 'group', 'aria-label': 'Modo do laboratório' }),
      controlBox = h('div', { className: 'labcontrols' }), lcd = h('div', { className: 'lcd', id: 'lcd', 'aria-live': 'polite' }), meterBox = h('section', { className: 'card', id: 'meterPanel' }),
      hint = h('p', { className: 'muted', id: 'labHint' }), boardExtra = h('div', { className: 'stack' }), stateBox = h('div', { style: 'display:contents' }),
      learnBox = h('div', { style: 'display:contents' }), partsBox = h('section', { className: 'card', id: 'labParts' }), logBox = h('section', { className: 'card', id: 'labLog' });
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('id', 'labBoard'); svg.setAttribute('class', 'board'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'Bancada com o circuito e as pontas de prova');
    svg.setAttribute('width', '100%'); svg.setAttribute('height', '100%');
    var session = function () { return state.session; }, prefs = function () { return state.prefs; };
    var reading = null;

    /* toda mudança passa por aqui: com a bancada pausada nada se mexe, para a leitura congelada continuar verdadeira */
    function act(fn) {
      if (state.run === 'paused') { toast('Bancada pausada. Toque em Continuar para mexer.'); paintAll(); return false; }
      try { fn(); } catch (e) { toast(e.message); paintAll(); return false; }
      changed(); return true;
    }
    function changed() { persist(); paintAll(); }
    function setSession(next, note) {
      var had = state.session.inserted;
      state.session = next;
      if (had && !next.inserted) toast(note || 'Medidor retirado: o fio foi religado.');
    }
    function setPrefs(changes) {
      var merged = {}; Object.keys(prefs()).forEach(function (k) { merged[k] = prefs()[k]; }); Object.keys(changes).forEach(function (k) { merged[k] = changes[k]; });
      state.prefs = Bench.settings(merged);
    }
    function setFunction(fn) {
      act(function () {
        if (fn !== 'A' && session().inserted) setSession(Bench.removeMeter(session()), 'Ao sair da função de corrente, o medidor saiu e o fio foi religado.');
        if (!session().probes.red) state.nextProbe = 'red';
        setPrefs({ fn: fn });
      });
    }
    function place(key) {
      act(function () {
        var color = state.nextProbe;
        setSession(Bench.setProbe(session(), color, key));
        state.nextProbe = color === 'red' ? 'black' : 'red';
      });
    }
    function insert(wireId) {
      act(function () {
        if (session().inserted === wireId) { setSession(Bench.removeMeter(session()), 'Medidor retirado: o fio foi religado.'); state.nextProbe = 'red'; return; }
        state.session = Bench.insertMeter(session(), wireId); state.nextProbe = 'red';
        toast('Fio aberto: amperímetro inserido em série');
      });
    }
    function flipSwitch(id) { act(function () { state.session = Bench.toggleSwitch(session(), id); }); }
    function load(value) {
      act(function () {
        var next = sessionFrom(value); next.log = session().log;
        state.session = next; state.view = null; state.selected = null; state.nextProbe = 'red'; state.detached = false;
        toast('Circuito colocado na bancada');
      });
    }

    /* ---------- circuito na bancada ---------- */
    function paintCircuit() {
      circuitBox.textContent = '';
      var d = draftDoc(), options = [['', 'Trocar o circuito…']];
      if (d && d.doc.parts.length) options.push(['draft', 'Montador: rascunho' + (d.name ? ' (' + d.name + ')' : '')]);
      savedList().forEach(function (s) { options.push(['saved:' + s.id, 'Salvo: ' + s.name]); });
      Bench.EXAMPLES.forEach(function (e) { options.push(['example:' + e[0], 'Exemplo: ' + e[1]]); });
      var source = session().source, origin = state.detached ? 'circuito salvo que foi excluído (a bancada mantém uma cópia)' : { draft: 'rascunho do montador', saved: 'circuito salvo', example: 'exemplo' }[source.kind];
      var picker = select(options, '', function (v) { if (v) load(v); }, 'Circuito na bancada'); picker.id = 'labSource';
      add(circuitBox, h('h2', {}, 'Circuito na bancada'), h('p', { id: 'labName' }, h('b', {}, source.name || 'Sem nome'), h('span', { className: 'muted' }, ' · ' + origin)), picker,
        h('p', { className: 'muted' }, 'A bancada usa uma cópia: o que você experimenta aqui não altera o circuito salvo.' + (Bench.modified(session()) ? ' Há experiências em andamento (use Reiniciar para desfazer).' : '')));
    }

    /* ---------- modo e controles ---------- */
    function paintModes() {
      modeBox.textContent = '';
      [['edu', '🎓 Educativo'], ['adv', '⚙ Avançado']].forEach(function (m) {
        var b = btn(m[1], function () { if (prefs().mode !== m[0]) act(function () { setPrefs({ mode: m[0] }); }); }, 'small' + (prefs().mode === m[0] ? ' on' : ''));
        b.setAttribute('aria-pressed', String(prefs().mode === m[0])); b.setAttribute('data-mode', m[0]); add(modeBox, b);
      });
    }
    function paintControls() {
      controlBox.textContent = '';
      var run = state.run;
      var main = btn(run === 'running' ? '⏸ Pausar' : run === 'paused' ? '▶ Continuar' : '▶ Iniciar', function () {
        if (state.run === 'running') { state.frozen = Bench.read(session(), prefs()); state.run = 'paused'; }
        else { state.run = 'running'; state.frozen = null; state.beepKey = ''; }
        changed();
      }, 'small ' + (run === 'running' ? '' : 'primary'));
      main.id = 'labRun';
      var restart = btn('↺ Reiniciar', function () {
        state.session = Bench.reset(session()); state.run = 'stopped'; state.frozen = null; state.nextProbe = 'red'; state.selected = null; state.view = null;
        persist(); fit(); paintAll(); toast('Bancada reiniciada');
      }, 'small');
      restart.id = 'labReset';
      var supply = btn(session().supply ? '⚡ Fonte ligada' : '⚡ Fonte desligada', function () { act(function () { state.session = Bench.setSupply(session(), !session().supply); }); }, 'small supply' + (session().supply ? ' on' : ''));
      supply.id = 'labSupply'; supply.setAttribute('aria-pressed', String(session().supply));
      add(controlBox, h('span', { className: 'runstate ' + run, id: 'labState' }, run === 'running' ? '● MEDINDO' : run === 'paused' ? '⏸ PAUSADA' : '■ PARADA'), main, restart, supply);
    }

    /* ---------- visor ---------- */
    function paintLCD() {
      lcd.textContent = '';
      var fn = M.FUNCTIONS.filter(function (f) { return f.id === prefs().fn; })[0], r = reading;
      var scale;
      if (fn.id === 'P') scale = 'CALCULADA';
      else if (r && r.range) scale = (r.range.auto ? 'AUTO · ' : 'MANUAL · ') + r.range.label;
      else { var manual = fn.id !== 'C' && prefs().mode === 'adv' && typeof prefs().range[fn.id] === 'number'; scale = manual ? 'MANUAL · ' + M.ranges(fn.id, prefs().counts)[prefs().range[fn.id]].label : 'AUTO'; }
      var unit = !r ? '' : r.text === M.DASH || r.text === 'ERR' ? '' : r.text === 'OL' ? (r.range ? r.range.label.split(' ')[1] : fn.unit) : r.unit;
      var badges = r ? r.badges : [{ kind: 'info', text: 'PARADA · toque em Iniciar' }];
      lcd.className = 'lcd' + (r ? ' ' + r.status : ' off') + (r && r.continuity ? ' beeping' : '') + (state.run === 'paused' ? ' held' : '');
      add(lcd, h('div', { className: 'lcd-top' }, h('span', {}, fn.name), h('span', { id: 'lcdRange' }, scale + (state.run === 'paused' ? ' · HOLD' : ''))),
        h('div', { className: 'lcd-main' }, h('span', { id: 'lcdValue' }, r ? r.text : M.DASH), h('span', { id: 'lcdUnit' }, unit)),
        h('div', { className: 'lcd-badges', id: 'lcdBadges' }, badges.map(function (b) { return h('span', { className: 'tag ' + b.kind }, b.text); })));
      if (state.run === 'running') {
        var key = r && r.continuity ? [session().probes.red, session().probes.black, r.text].join('|') : '';
        if (key && key !== state.beepKey && prefs().sound) beep();
        state.beepKey = key;
      }
    }

    /* ---------- multímetro: função, pontas e mensagens ---------- */
    function applyNumber(text, name, key, scale) {
      act(function () {
        var parsed = L.parseNumber(text);
        if (!parsed.ok) throw new Error(name + ' ' + parsed.error);
        var value = parsed.value * (scale || 1), limit = Bench.LIMITS[key];
        if (!(key === 'rv' && value === 0) && !(value >= limit[0] && value <= limit[1])) throw new Error(name + ' deve ficar entre ' + L.fmt(limit[0]) + ' e ' + L.fmt(limit[1]) + '.');
        var changes = {}; changes[key] = value; setPrefs(changes); toast('Ajuste aplicado');
      });
    }
    function numberRow(label, id, key) {
      var text = raw(prefs()[key]);
      var input = numInput(text, function (v) { text = v; }); input.id = id;
      var apply = function () { applyNumber(text, label, key); };
      input.addEventListener('keydown', function (e) { if (e.key === 'Enter') apply(); });
      var b = btn('Aplicar', apply, 'small'); b.setAttribute('data-apply', key);
      return field(label, input, b);
    }
    function check(id, label, key) {
      var box = h('input', { type: 'checkbox', id: id, checked: prefs()[key], on: { change: function () {
        var changes = {}; changes[key] = box.checked;
        if (state.run === 'paused' && (key === 'showValues' || key === 'showNodes')) { setPrefs(changes); changed(); } else act(function () { setPrefs(changes); });
      } } });
      return h('div', { className: 'switch' }, box, h('label', { htmlFor: id }, label));
    }
    function paintMeter() {
      meterBox.textContent = '';
      var fn = prefs().fn, s = session(), r = reading;
      add(meterBox, h('h2', {}, 'Multímetro virtual'), h('div', { className: 'fnrow', role: 'group', 'aria-label': 'Função do multímetro' }, M.FUNCTIONS.map(function (f) {
        var b = btn('', function () { if (prefs().fn !== f.id) setFunction(f.id); }, 'small fn' + (f.id === fn ? ' on' : ''));
        add(b, h('b', {}, f.key), h('span', {}, { V: 'Tensão', A: 'Corrente', R: 'Resist.', C: 'Contin.', P: 'Calc.' }[f.id]));
        b.setAttribute('data-fn', f.id); b.setAttribute('aria-label', f.name); b.setAttribute('aria-pressed', String(f.id === fn));
        return b;
      })));
      add(meterBox, h('div', { className: 'probes' }, ['red', 'black'].map(function (color) {
        var b = h('button', { type: 'button', className: 'probe ' + color + (state.nextProbe === color && !s.inserted ? ' next' : ''), 'data-chip': color, on: { click: function () { state.nextProbe = color; paintAll(); } } },
          h('b', {}, color === 'red' ? 'Ponta vermelha' : 'Ponta preta (COM)'), h('span', {}, s.probes[color] ? Bench.label(s.doc, s.probes[color]) : state.nextProbe === color ? 'toque no desenho' : 'não conectada'));
        b.setAttribute('aria-pressed', String(state.nextProbe === color));
        return b;
      })));
      var swap = btn('⇄ Inverter', function () { act(function () { state.session = Bench.swapProbes(session()); }); }, 'small'); swap.id = 'labSwap'; swap.disabled = !s.probes.red && !s.probes.black;
      var clear = btn('✕ Retirar pontas', function () { act(function () { setSession(Bench.clearProbes(session())); state.nextProbe = 'red'; }); }, 'small'); clear.id = 'labClear'; clear.disabled = swap.disabled;
      add(meterBox, h('div', { className: 'row' }, swap, clear));
      if (s.inserted) add(meterBox, h('div', { className: 'notice', id: 'labCut' }, h('p', {}, '✂ Fio aberto para o amperímetro: ' + Bench.wireLabel(s.doc, s.inserted)), btn('Retirar o medidor e religar o fio', function () { act(function () { setSession(Bench.removeMeter(session())); state.nextProbe = 'red'; }); }, 'small')));
      if (s.lifted.length) add(meterBox, h('div', { className: 'notice', id: 'labLifted' }, h('p', {}, '✂ Terminal solto: ' + s.lifted.map(function (k) { return Bench.label(s.doc, k); }).join(', ')), btn('Religar todos', function () { act(function () { state.session = Bench.reconnectAll(session()); }); }, 'small')));

      if (fn !== 'P' && fn !== 'C' && prefs().mode === 'adv') {
        var list = [['auto', 'Automática']].concat(M.ranges(fn, prefs().counts).map(function (g) { return [String(g.index), g.label]; }));
        var range = select(list, String(prefs().range[fn]), function (v) { act(function () { var all = { V: prefs().range.V, A: prefs().range.A, R: prefs().range.R }; all[fn] = v === 'auto' ? 'auto' : Number(v); setPrefs({ range: all }); }); }, 'Escala');
        range.id = 'labRange';
        add(meterBox, field('Escala', range));
      }
      if (fn === 'C') add(meterBox, numberRow('Limite de continuidade (Ω)', 'labThreshold', 'threshold'), check('labSound', 'Bipe quando houver continuidade', 'sound'));

      if (!r) { add(meterBox, h('p', { className: 'muted', id: 'labMessage' }, 'O visor só mostra valores com a bancada iniciada.')); return; }
      if (r.message) add(meterBox, h('p', { id: 'labMessage', className: r.status === 'ok' || r.status === 'waiting' ? 'muted' : r.status === 'open' ? 'say warn' : 'say bad' }, r.message));
      if (r.candidates.length) add(meterBox, h('div', { className: 'row', id: 'labChoose' }, r.candidates.map(function (c) { return btn((r.component && r.component.id === c.id ? '✓ ' : '') + 'Calcular de ' + c.name, function () { act(function () { var next = {}; Object.keys(session()).forEach(function (k) { next[k] = session()[k]; }); next.target = c.id; state.session = next; }); }, 'small'); })));
      if (r.isolate) {
        var name = B.find(s.doc, r.isolate).name;
        var iso = btn('✂ Isolar ' + name + ' (soltar um terminal)', function () { act(function () { state.session = Bench.isolate(session(), r.isolate); }); }, 'small learn'); iso.id = 'labIsolate';
        add(meterBox, iso);
      }
      if (r.code === 'powered') add(meterBox, btn('⚡ Desligar a fonte', function () { act(function () { state.session = Bench.setSupply(session(), false); }); }, 'small learn'));
      if (r.notes.length) add(meterBox, h('ul', { id: 'labNotes' }, r.notes.map(function (n) { return h('li', { className: 'muted' }, n); })));
      if (prefs().mode === 'adv') {
        if (r.model) add(meterBox, h('p', { className: 'muted', id: 'labModel' }, 'Valor calculado pelo modelo: ' + r.model));
        if (r.uncertainty) add(meterBox, h('p', { className: 'muted', id: 'labUncertainty' }, 'Incerteza de um aparelho real: ' + r.uncertainty));
        if (r.would) add(meterBox, h('p', { className: 'muted', id: 'labWould' }, 'Nessa ligação errada passariam pelo medidor ' + r.would + '. Este NÃO é o valor da corrente do circuito original.'));
      }
      var save = btn('📋 Registrar esta leitura', function () { try { state.session = Bench.record(session(), prefs(), reading, Date.now()); persist(); paintLog(); toast('Leitura registrada'); } catch (e) { toast(e.message); } }, 'small');
      save.id = 'labRecord'; save.disabled = r.status === 'waiting';
      add(meterBox, save);
    }

    /* ---------- desenho da bancada ---------- */
    function size() { return { w: svg.clientWidth || 320, h: svg.clientHeight || 360 }; }
    function fit() { var s = size(); state.view = Bd.fit(session().doc, s.w, s.h, { x: 1.2, y: 1.6 }); }
    function setBox() { var s = size(); svg.setAttribute('viewBox', Bd.viewBox(state.view, s.w, s.h)); }
    function midpoint(points) {
      var total = 0, i, part;
      for (i = 1; i < points.length; i++) total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
      var left = total / 2;
      for (i = 1; i < points.length; i++) {
        part = Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
        if (left <= part && part > 0) return { x: points[i - 1].x + (points[i].x - points[i - 1].x) * left / part, y: points[i - 1].y + (points[i].y - points[i - 1].y) * left / part };
        left -= part;
      }
      return points[0];
    }
    function overlay(net) {
      var s = session(), d = s.doc, out = '';
      if (prefs().showNodes) {
        var done = {};
        Bench.terminals(d).forEach(function (t) {
          var name = net.netOf[t.key];
          if (done[name] || name.indexOf('solto') === 0 || !net.all.some(function (e) { return e.a === name || e.b === name; })) return;
          done[name] = true; var p = Bd.pos(d, t.key.split(':').map(function (x, i) { return i ? Number(x) : x; }));
          out += Bd.label(p.x + 9, p.y - 9, name, '#ffc857', 'start', 11);
        });
      }
      s.lifted.forEach(function (key) {
        var e = key.split(':'), p = Bd.pos(d, [e[0], Number(e[1])]);
        out += '<g data-lifted="' + key + '"><circle cx="' + p.x + '" cy="' + p.y + '" r="12" fill="none" stroke="#ffc857" stroke-width="2" stroke-dasharray="4 3"/>' + Bd.label(p.x, p.y + 25, '✂ solto', '#ffc857', 'middle', 11) + '</g>';
      });
      if (s.inserted) {
        var wire = d.wires.filter(function (w) { return w.id === s.inserted; })[0], pts = Bd.route(d, wire, d), mid = midpoint(pts);
        out += '<g data-meter="' + wire.id + '"><path d="M' + pts.map(function (p) { return p.x + ' ' + p.y; }).join('L') + '" fill="none" stroke="#3ce6a4" stroke-width="2" stroke-dasharray="3 6" opacity=".6"/><circle cx="' + mid.x + '" cy="' + mid.y + '" r="14" fill="#0a1529" stroke="#3ce6a4" stroke-width="2.5"/><text x="' + mid.x + '" y="' + (mid.y + 5) + '" text-anchor="middle" font-size="14" font-weight="700" font-family="monospace" fill="#3ce6a4">A</text></g>';
      }
      var at = function (key) { var e = key.split(':'); return Bd.pos(d, [e[0], Number(e[1])]); };
      ['black', 'red'].forEach(function (color) {
        var key = s.probes[color];
        if (!key) return;
        /* a etiqueta se afasta da outra ponta e vai para baixo ou para a esquerda: os nomes das peças ficam em cima ou à direita */
        var p = at(key), red = color === 'red', other = s.probes[red ? 'black' : 'red'], q = other ? at(other) : null;
        var dx = q ? p.x - q.x : 0, dy = q ? p.y - q.y : 0, length = Math.hypot(dx, dy);
        var tx, ty, tone = red ? RED : '#ffffff';
        if (length < 1) { tx = p.x + (red ? -34 : 34); ty = p.y + 30; } else {
          dx /= length; dy /= length;
          var side = dx + dy >= 0 ? 1 : -1; /* dos dois lados da linha entre as pontas, o que aponta para baixo/esquerda */
          tx = p.x + dx * 36 - dy * side * 28; ty = p.y + dy * 36 + dx * side * 28;
        }
        out += '<g data-probe="' + color + '" data-on="' + key + '" pointer-events="none"><path d="M' + p.x + ' ' + p.y + 'L' + tx + ' ' + ty + '" stroke="' + tone + '" stroke-width="3"/><circle cx="' + p.x + '" cy="' + p.y + '" r="10" fill="none" stroke="' + tone + '" stroke-width="3"/><rect x="' + (tx - 22) + '" y="' + (ty - 10) + '" width="44" height="20" rx="6" fill="' + (red ? RED : '#05070d') + '" stroke="' + tone + '" stroke-width="1.5"/><text x="' + tx + '" y="' + (ty + 4) + '" text-anchor="middle" font-size="12" font-weight="700" font-family="monospace" fill="' + (red ? '#2a0008' : '#ffffff') + '">' + (red ? '+' : 'COM') + '</text></g>';
      });
      return out;
    }
    function paintBoard() {
      var s = session(), net = Bench.netlist(s), info = B.analyze(s.doc), results = {}, values = state.run === 'running' && prefs().showValues;
      if (values) {
        var solved = S.cached(Bench.circuit(s, prefs()).elements);
        Object.keys(solved.elements).forEach(function (id) { var e = solved.elements[id]; if (e.I !== null) results[id] = { I: e.I, V: e.V }; });
      }
      var hidden = {}; if (s.inserted) hidden[s.inserted] = true;
      svg.innerHTML = Bd.drawing(s.doc, { issues: info.issues, open: info.open, results: results }, { values: values, selected: state.selected, hidden: hidden, committed: s.doc }) + overlay(net);
      if (!state.view) fit();
      setBox();
      /* quem está tocando no desenho precisa ver ali mesmo por que a medição não valeu */
      var problem = state.run === 'running' && reading && reading.message && reading.status !== 'ok' && reading.status !== 'waiting';
      hint.className = problem ? 'say ' + (reading.status === 'open' || reading.code === 'choose' ? 'warn' : 'bad') : 'muted';
      hint.textContent = problem ? '⚠ ' + reading.message : state.run === 'paused' ? 'Bancada pausada: a leitura está congelada.' : !s.doc.parts.length ? 'Este circuito está vazio. Monte um no Montador ou escolha outro acima.' : prefs().fn === 'A' ? 'Toque num FIO para abri-lo e pôr o amperímetro no lugar. Toque de novo no medidor para religar. Toque no corpo de um interruptor para acioná-lo.' : 'Toque num terminal: a ponta ' + (state.nextProbe === 'red' ? 'VERMELHA' : 'PRETA') + ' vai para lá. Toque no corpo de um interruptor para acioná-lo.';
    }
    function tap(point) {
      var d = session().doc, scale = state.view.scale, fn = prefs().fn;
      if (fn === 'A') {
        var exact = Bd.terminalAt(d, point, Math.max(9, 11 / scale));
        if (exact) return place(exact.join(':'));
        var wire = Bd.wireAt(d, point, Math.max(12, 16 / scale), d);
        if (wire) return insert(wire);
      }
      var terminal = Bd.terminalAt(d, point, Math.min(30, Math.max(16, 22 / scale)));
      if (terminal) return place(terminal.join(':'));
      var target = Bd.hit(d, point, scale, d);
      if (target.kind === 'junction') return place(target.id + ':0');
      if (target.kind === 'part') {
        var p = B.find(d, target.id);
        state.selected = p.id;
        if (p.type === 'S') return flipSwitch(p.id);
        if (fn === 'P') return act(function () { setSession(Bench.setProbe(Bench.setProbe(session(), 'red', p.id + ':0'), 'black', p.id + ':1')); state.nextProbe = 'red'; });
        paintBoard(); paintParts(); toast(p.name + ' selecionado');
        return;
      }
      if (target.kind === 'wire') return toast('Para medir corrente neste fio, escolha a função A⎓.');
      state.selected = null; paintBoard(); paintParts();
    }
    /* um dedo move a vista, dois dedos aproximam; um toque curto usa a ponta */
    var pointers = {}, gesture = null;
    var spread = function () { var p = Object.keys(pointers).map(function (k) { return pointers[k]; }); return Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y); };
    svg.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
      try { svg.setPointerCapture(e.pointerId); } catch (x) { /* ponteiro sintético */ }
      var count = Object.keys(pointers).length;
      if (count === 2) gesture = { kind: 'pinch', start: spread(), scale: state.view.scale };
      else if (count === 1) gesture = { kind: 'tap', id: e.pointerId, x: e.clientX, y: e.clientY, view: { cx: state.view.cx, cy: state.view.cy }, moved: false };
    });
    svg.addEventListener('pointermove', function (e) {
      if (!pointers[e.pointerId] || !gesture) return;
      pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
      if (gesture.kind === 'pinch') { if (Object.keys(pointers).length === 2 && gesture.start > 0) { state.view.scale = Bd.clampScale(gesture.scale * spread() / gesture.start); setBox(); } return; }
      if (e.pointerId !== gesture.id) return;
      if (!gesture.moved && Math.hypot(e.clientX - gesture.x, e.clientY - gesture.y) < 8) return;
      gesture.moved = true;
      state.view.cx = Math.max(0, Math.min(B.SIZE * Bd.U, gesture.view.cx - (e.clientX - gesture.x) / state.view.scale));
      state.view.cy = Math.max(0, Math.min(B.SIZE * Bd.U, gesture.view.cy - (e.clientY - gesture.y) / state.view.scale));
      setBox();
    });
    function release(e, cancelled) {
      if (!pointers[e.pointerId]) return;
      delete pointers[e.pointerId];
      var g = gesture;
      if (!g) return;
      if (g.kind === 'pinch') { if (!Object.keys(pointers).length) gesture = null; return; }
      if (e.pointerId !== g.id) return;
      gesture = null;
      if (!cancelled && !g.moved) keepStill(function () { tap(Bd.toWorld(state.view, svg.getBoundingClientRect(), e.clientX, e.clientY)); });
    }
    /* avisos acima do desenho mudam de tamanho: a rolagem compensa para o desenho não fugir do dedo */
    function keepStill(fn) {
      var wrap = svg.parentNode, before = wrap.getBoundingClientRect().top;
      fn();
      var moved = wrap.getBoundingClientRect().top - before;
      if (Math.abs(moved) >= 1) window.scrollBy(0, moved);
    }
    Bd.noGhostClick(svg);
    svg.addEventListener('pointerup', function (e) { release(e, false); });
    svg.addEventListener('pointercancel', function (e) { release(e, true); });

    /* alternativa sem desenho: escolher as pontas (e o fio) por lista */
    function paintBoardExtra() {
      var open = boardExtra.querySelector('details') && boardExtra.querySelector('details').open;
      boardExtra.textContent = '';
      var s = session(), list = [['', '— não conectada —']].concat(Bench.terminals(s.doc).map(function (t) { return [t.key, t.label]; }));
      var pick = function (color, id, name) {
        var el = select(list, s.probes[color] || '', function (v) { act(function () { setSession(Bench.setProbe(session(), color, v || null)); }); }, name); el.id = id;
        return field(name, el);
      };
      var wires = [['', '— nenhum —']].concat(s.doc.wires.map(function (w) { return [w.id, Bench.wireLabel(s.doc, w.id)]; }));
      var wire = select(wires, s.inserted || '', function (v) { if (v) insert(v); else act(function () { setSession(Bench.removeMeter(session())); }); }, 'Fio onde entra o amperímetro'); wire.id = 'labWire';
      add(boardExtra, h('details', { open: !!open }, h('summary', {}, 'Escolher as pontas por lista'), pick('red', 'probeRed', 'Ponta vermelha em'), pick('black', 'probeBlack', 'Ponta preta em'), prefs().fn === 'A' ? field('Amperímetro no lugar do fio', wire) : null));
    }

    /* ---------- estado do circuito ---------- */
    function paintState() {
      stateBox.textContent = '';
      var issues = B.analyze(session().doc).issues;
      if (!issues.length) return;
      add(stateBox, card(h('h2', {}, 'Estado do circuito'), issues.map(function (i) {
        return h('button', { type: 'button', className: 'issue ' + i.level, 'data-code': i.code, disabled: !i.ids.length, on: { click: function () { state.selected = i.ids[0]; paintBoard(); } } }, (i.level === 'error' ? '⛔ ' : i.level === 'warn' ? '⚠ ' : 'ℹ ') + i.text);
      })));
    }

    /* ---------- modo educativo / avançado ---------- */
    function paintLearn() {
      learnBox.textContent = '';
      if (prefs().mode === 'edu') {
        var g = Guide.build(session(), prefs(), reading, state.run);
        add(learnBox, h('section', { className: 'card', id: 'labGuide' }, h('h2', {}, 'Como fazer esta medição'), h('p', { className: 'nextstep' }, '➜ ' + g.next),
          h('ol', { className: 'steplist' }, g.steps.map(function (s) { return h('li', { className: s.done ? 'done' : '' }, (s.done ? '✓ ' : '') + s.text); })),
          h('h3', {}, 'Entenda'), g.explain.map(function (t) { return h('p', { className: 'muted' }, t); })));
        return;
      }
      add(learnBox, paintParams(), paintAnalysis());
    }
    function paintParams() {
      var counts = select(M.COUNTS.map(function (c) { return [String(c), L.fmt(c) + ' contagens' + (c === 2000 ? ' (3½ dígitos)' : c === 20000 ? ' (4½ dígitos)' : '')]; }), String(prefs().counts), function (v) { act(function () { setPrefs({ counts: Number(v) }); }); }, 'Resolução do visor'); counts.id = 'labCounts';
      var presets = [0, 10e6, 1e6], custom = presets.indexOf(prefs().rv) < 0;
      var rv = select([['0', 'Ideal (infinita)'], ['10000000', '10 MΩ'], ['1000000', '1 MΩ'], ['custom', custom ? 'Outro: ' + L.eng(prefs().rv, 'Ω') : 'Outro valor (digite abaixo)']], custom ? 'custom' : String(prefs().rv), function (v) { if (v !== 'custom') act(function () { setPrefs({ rv: Number(v) }); }); }, 'Resistência interna do voltímetro'); rv.id = 'labRv';
      var other = '', otherInput = numInput('', function (v) { other = v; }); otherInput.id = 'labRvOther'; otherInput.placeholder = 'Ex.: 20000';
      var useOther = btn('Aplicar', function () { applyNumber(other, 'Resistência do voltímetro (Ω)', 'rv'); }, 'small'); useOther.setAttribute('data-apply', 'rv');
      var tolerance = prefs().tolerance ? [numberRow('Tolerância: % da leitura', 'labTolPct', 'tolPct'), numberRow('Mais quantos dígitos', 'labTolDigits', 'tolDigits')] : null;
      return h('section', { className: 'card', id: 'labSettings' }, h('h2', {}, 'Parâmetros do instrumento'),
        field('Resolução do visor', counts), field('Voltímetro: resistência de entrada', rv), field('Outro valor, em Ω', otherInput, useOther),
        numberRow('Amperímetro: resistência interna (Ω)', 'labRa', 'ra'),
        h('div', { className: 'chips' }, [0, 0.01, 1, 10].map(function (v) { var b = btn(v === 0 ? 'Ideal (0 Ω)' : L.fmt(v) + ' Ω', function () { act(function () { setPrefs({ ra: v }); }); }, 'small' + (prefs().ra === v ? ' on' : '')); b.setAttribute('data-ra', String(v)); return b; })),
        prefs().fn !== 'C' ? numberRow('Limite de continuidade (Ω)', 'labThreshold', 'threshold') : null,
        check('labTol', 'Mostrar a incerteza de um aparelho real', 'tolerance'), tolerance,
        h('p', { className: 'muted' }, 'A tolerância só informa a faixa de incerteza: a leitura não recebe erro inventado. No modo educativo o instrumento é ideal e a escala é automática; estes ajustes ficam guardados.'));
    }
    function paintAnalysis() {
      var box = h('section', { className: 'card', id: 'labAnalysis' }, h('h2', {}, 'Análise do modelo'));
      if (state.run === 'stopped') { add(box, h('p', { className: 'muted' }, 'Inicie a bancada para ver tensões e correntes por ramo.')); return box; }
      var now = Bench.circuit(session(), prefs()), net = now.net, solved = S.cached(now.elements);
      var row = function (name, x, current, note) {
        if (!x) return [name, '—', '—', '—', 'fonte desligada'];
        if (x.state === 'no-solution') return [name, '—', '—', '—', 'sem solução'];
        return [name, L.eng(x.V, 'V'), current === null ? '—' : L.eng(current, 'A'), x.P === null ? '—' : L.eng(Math.abs(x.P), 'W'), note];
      };
      var rows = net.all.map(function (e) {
        var x = solved.elements[e.id];
        var note = !x ? '' : x.state === 'indeterminate' ? 'corrente indeterminada' : x.branch === 'short' ? 'em curto' : !net.supply ? 'sem fonte' : x.branch === 'open' ? 'ramo aberto' : x.branch === 'zero' ? 'corrente nula' : '';
        return row(e.name, x, x ? x.I : null, note);
      });
      if (now.meter) {
        /* na linha do medidor o sentido é o do visor: positivo entrando pela ponta vermelha */
        var m = solved.elements.__meter, through = m.I === null ? null : (now.meter.resistance > 0 ? m.I : -m.I) || 0;
        rows.push(row('Medidor', m, through, now.meter.resistance > 0 ? 'Rin ' + L.eng(now.meter.resistance, 'Ω') : 'ideal'));
      }
      var intro = 'Valores calculados pelo modelo ideal (não são medições). ' + (now.meter ? 'O amperímetro em série faz parte do circuito calculado. ' : '') + 'O sinal segue do terminal 1 para o 2; na fonte, corrente positiva sai pelo +.';
      add(box, h('p', { className: 'muted', id: 'labModelNote' }, intro),
        rows.length ? h('div', { className: 'scroll' }, h('table', { id: 'labTable' }, h('thead', {}, h('tr', {}, ['', 'Tensão', 'Corrente', 'Potência'].map(function (t) { return h('th', {}, t); }))), h('tbody', {}, rows.map(function (cells) {
          return h('tr', {}, h('td', {}, h('b', {}, cells[0]), cells[4] ? h('small', {}, cells[4]) : null), cells.slice(1, 4).map(function (c) { return h('td', {}, c); }));
        })))) : null);
      var nodes = [];
      solved.islands.forEach(function (island, i) {
        if (!island.powered || island.status === 'no-solution') return;
        nodes.push((solved.islands.length > 1 ? 'Trecho ' + (i + 1) + '\n' : '') + island.nodes.filter(function (n) { return n.indexOf('solto') !== 0; }).map(function (n) { return n + ': ' + L.eng(L.nodal.num(solved.potential[n]), 'V') + (n === island.ground ? ' (referência)' : ''); }).join('\n'));
      });
      if (nodes.length) add(box, h('details', {}, h('summary', {}, 'Potencial de cada nó'), h('div', { className: 'mono', id: 'labNodesList' }, nodes.join('\n'))));
      var problems = solved.conflicts.map(function (c) { return { 'shorted-source': 'Sem solução: fonte ideal em curto.', 'source-conflict': 'Sem solução: fontes ideais em contradição.', indeterminate: 'Indeterminado: fontes iguais em malha sem resistência; não dá para saber quanto cada uma fornece.' }[c.code]; });
      problems.forEach(function (t) { add(box, h('div', { className: 'verdict bad' }, t)); });
      if (rows.length && !solved.conflicts.some(function (c) { return c.code !== 'indeterminate'; })) add(box, h('p', { className: 'muted', id: 'labKirchhoff' }, (solved.checks.kcl ? '✓' : '✗') + ' Lei das correntes (cada nó)   ' + (solved.checks.kvl ? '✓' : '✗') + ' Lei das tensões (cada malha)   ' + (solved.checks.power ? '✓' : '✗') + ' Balanço de potência'));
      return box;
    }

    /* ---------- componentes na bancada ---------- */
    function paintParts() {
      partsBox.textContent = '';
      var s = session(), list = s.doc.parts.filter(function (p) { return p.type !== 'J'; }).sort(function (a, b) { return a.name.localeCompare(b.name, 'pt-BR', { numeric: true }); });
      add(partsBox, h('h2', {}, 'Componentes na bancada'), list.length ? null : h('p', { className: 'muted' }, 'Nenhum componente.'), list.map(function (p) {
        var rows = [h('b', {}, B.TYPES[p.type].name + ' ' + p.name)];
        if (B.TYPES[p.type].units) {
          var text = raw(p.value), unit = p.unit;
          var apply = function () { act(function () { var v = L.parseNumber(text); if (!v.ok) throw new Error('O valor ' + v.error); state.session = Bench.setValue(session(), p.id, v.value, unit); toast('Valor alterado na bancada'); }); };
          var input = numInput(text, function (v) { text = v; }); input.setAttribute('aria-label', 'Valor de ' + p.name); input.setAttribute('data-value', p.name);
          input.addEventListener('keydown', function (e) { if (e.key === 'Enter') apply(); });
          var ok = btn('Aplicar', apply, 'small'); ok.setAttribute('data-set', p.name);
          rows.push(h('div', { className: 'field' }, h('div', { className: 'grow' }, input), select(Object.keys(B.TYPES[p.type].units).map(function (u) { return [u, u]; }), unit, function (v) { unit = v; }, 'Unidade de ' + p.name), ok));
          rows.push(h('div', { className: 'row' }, [0, 1].map(function (t) {
            var key = p.id + ':' + t, off = s.lifted.indexOf(key) >= 0;
            var terminal = p.type === 'V' ? (t === 0 ? 'o +' : 'o −') : 'o terminal ' + (t + 1);
            var b = btn((off ? '⛓ Religar ' : '✂ Soltar ') + terminal, function () { act(function () { state.session = Bench.toggleLift(session(), key); }); }, 'small'); b.setAttribute('data-lift', p.name + ':' + t);
            return b;
          })));
        } else {
          var sw = btn(p.closed ? 'Fechado · tocar para abrir' : 'Aberto · tocar para fechar', function () { flipSwitch(p.id); }, 'small' + (p.closed ? ' on' : '')); sw.setAttribute('data-switch', p.name);
          rows.push(sw);
        }
        return h('div', { className: 'labpart' + (state.selected === p.id ? ' selected' : ''), 'data-labpart': p.name }, rows);
      }),
        h('div', { className: 'row' }, btn('🛠 Mudar ligações no Montador', toBuilder, 'small'), btn('📦 Fichas dos componentes', function () { ui.openParts(); }, 'small')));
    }
    /* leva o circuito ao montador; a bancada passa a acompanhar o rascunho */
    function toBuilder() {
      var s = session();
      if (s.source.kind === 'draft') return ui.openBuilder();
      var next = Bench.open({ kind: 'draft', name: s.source.name }, s.base); next.log = s.log;
      state.session = next; state.view = null; state.frozen = null; if (state.run === 'paused') state.run = 'stopped'; persist();
      ui.sendToBuilder(s.base, s.source.name);
    }

    /* ---------- registro ---------- */
    function paintLog() {
      logBox.textContent = '';
      var log = session().log;
      add(logBox, h('h2', {}, 'Medições registradas (' + log.length + ')'));
      if (!log.length) { add(logBox, h('p', { className: 'muted' }, 'Use "Registrar esta leitura" para comparar medições.')); return; }
      var short = { V: 'Tensão', A: 'Corrente', R: 'Resistência', C: 'Continuidade', P: 'Potência' };
      add(logBox, log.map(function (e) {
        return h('div', { className: 'logrow' }, h('b', {}, short[e.fn] + ': ' + e.text + (e.unit ? ' ' + e.unit : '')), h('span', { className: 'muted' }, 'Vermelha ' + e.red + ' · COM ' + e.black + (e.badge ? ' · ' + e.badge : '') + ' · ' + new Date(e.at).toLocaleTimeString('pt-BR')));
      }), btn('Limpar registro', function () { state.session = Bench.clearLog(session()); persist(); paintLog(); }, 'small'));
    }

    function paintAll() {
      reading = currentReading();
      paintCircuit(); paintModes(); paintControls(); paintLCD(); paintMeter(); paintBoard(); paintBoardExtra(); paintState(); paintLearn(); paintParts(); paintLog();
    }

    var zoom = function (factor) { state.view.scale = Bd.clampScale(state.view.scale * factor); setBox(); };
    var zoomOut = btn('−', function () { zoom(0.8); }, 'small zoomout'), zoomIn = btn('+', function () { zoom(1.25); }, 'small zoomin');
    zoomOut.setAttribute('aria-label', 'Afastar'); zoomIn.setAttribute('aria-label', 'Aproximar');
    var viewCard = h('details', {}, h('summary', {}, 'Opções do desenho'));
    add(main, circuitBox, modeBox, controlBox, lcd, meterBox, h('div', { className: 'boardwrap' }, svg), h('div', { className: 'toolbar' }, zoomOut, zoomIn, btn('Enquadrar', function () { fit(); setBox(); }, 'small')),
      hint, boardExtra, viewCard, stateBox, learnBox, partsBox, logBox,
      h('details', { className: 'card' }, h('summary', {}, 'Como funciona o laboratório'), h('ul', {}, [
        'Iniciar liga o multímetro; Pausar congela a leitura (HOLD); Reiniciar volta o circuito ao estado em que foi aberto.',
        'Fonte desligada significa saída desconectada, como o botão OUTPUT de uma fonte de bancada.',
        'Tensão: duas pontas, em paralelo. Corrente: toque num fio para inserir o medidor em série.',
        'Resistência e continuidade: só com a fonte desligada.',
        'O modelo é ideal e de corrente contínua: fontes sem resistência interna, fios sem resistência, resistores sem tolerância nem aquecimento. Capacitores, indutores, diodos, LEDs e transistores ainda não são simulados.'
      ].map(function (t) { return h('li', {}, t); }))));
    add(viewCard, check('labValues', 'Mostrar correntes calculadas no desenho', 'showValues'), check('labNodes', 'Mostrar nomes dos nós (N1, N2…)', 'showNodes'));
    var bar = document.getElementById('bar');
    lcd.style.top = (bar ? bar.offsetHeight : 60) + 'px';
    paintAll();
  }

  return { screen: screen, openDraft: openDraft };
};
