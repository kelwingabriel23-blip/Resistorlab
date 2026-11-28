/* Resistor Lab: modelo de dados e simulador do Montador Visual (sem dependências de tela). */
(function (root) {
  'use strict';
  var node = typeof module !== 'undefined' && module.exports;
  var L = node ? require('./network.js') : root.Lab;
  var SIZE = 60;                 /* grade de SIZE x SIZE casas */
  var LIMIT = { parts: 60, wires: 120 };
  var TYPES = {
    V: { name: 'Fonte', prefix: 'V', units: { 'V': 1, 'mV': 1e-3, 'kV': 1e3 }, value: 12 },
    R: { name: 'Resistor', prefix: 'R', units: { 'Ω': 1, 'kΩ': 1e3, 'MΩ': 1e6 }, value: 100 },
    S: { name: 'Interruptor', prefix: 'S' },
    J: { name: 'Emenda', prefix: 'J' }     /* ponto para dividir ou organizar fios */
  };
  var copy = function (x) { return JSON.parse(JSON.stringify(x)); };

  function create() { return { v: 1, parts: [], wires: [], next: 1 }; }
  var find = function (doc, id) { return doc.parts.filter(function (p) { return p.id === id; })[0] || null; };
  var terminalCount = function (p) { return p.type === 'J' ? 1 : 2; };
  /* Posição (em casas) de cada terminal. Fonte: terminal 0 é o polo +. */
  function terminal(p, t) {
    if (p.type === 'J') return { x: p.x, y: p.y };
    var d = t === 0 ? -2 : 2, dir = [[1, 0], [0, 1], [-1, 0], [0, -1]][p.rot % 4];
    return { x: p.x + d * dir[0], y: p.y + d * dir[1] };
  }
  function clampPosition(p, x, y) {
    var m = p.type === 'J' ? 1 : 3, c = function (v) { return Math.max(m, Math.min(SIZE - m, Math.round(v))); };
    return { x: c(x), y: c(y) };
  }
  function freeName(doc, type) {
    var used = doc.parts.filter(function (p) { return p.type === type; }).map(function (p) { return p.name; }), n = 1;
    while (used.indexOf(TYPES[type].prefix + n) >= 0) n++;
    return TYPES[type].prefix + n;
  }

  /* ---------- edição: cada operação devolve um documento novo ---------- */
  function addPart(doc, type, x, y, extra) {
    if (!TYPES[type]) throw new Error('Tipo de componente desconhecido.');
    if (doc.parts.length >= LIMIT.parts) throw new Error('O limite é de ' + LIMIT.parts + ' componentes.');
    var d = copy(doc), p = { id: 'p' + d.next++, type: type, name: freeName(d, type), x: 0, y: 0, rot: 0 };
    if (TYPES[type].units) { p.value = TYPES[type].value; p.unit = Object.keys(TYPES[type].units)[0]; }
    if (type === 'S') p.closed = false;
    Object.keys(extra || {}).forEach(function (k) { p[k] = extra[k]; });
    var at = clampPosition(p, x, y); p.x = at.x; p.y = at.y;
    d.parts.push(p);
    return { doc: d, id: p.id };
  }
  function change(doc, id, fn) {
    var d = copy(doc), p = find(d, id);
    if (!p) throw new Error('Componente não encontrado.');
    fn(p); return d;
  }
  var movePart = function (doc, id, x, y) { return change(doc, id, function (p) { var at = clampPosition(p, x, y); p.x = at.x; p.y = at.y; }); };
  var rotatePart = function (doc, id) { return change(doc, id, function (p) { p.rot = (p.rot + 1) % 4; }); };
  var toggleSwitch = function (doc, id) { return change(doc, id, function (p) { if (p.type !== 'S') throw new Error('Este componente não é um interruptor.'); p.closed = !p.closed; }); };
  function checkValue(type, value, unit, name) {
    var m = TYPES[type].units && TYPES[type].units[unit];
    if (!m) throw new Error(name + ': unidade inválida.');
    if (typeof value !== 'number' || !isFinite(value)) throw new Error(name + ': informe um número válido.');
    if (value <= 0) throw new Error(name + (type === 'R' ? ' precisa ser maior que zero. Para um caminho sem resistência, use um fio.' : ' precisa ser maior que zero. Para inverter a fonte, gire o componente.'));
    if (value * m < 1e-6 || value * m > 1e12) throw new Error(name + ' está fora da faixa aceita pelo aplicativo.');
  }
  var setValue = function (doc, id, value, unit) { return change(doc, id, function (p) { checkValue(p.type, value, unit, p.name); p.value = value; p.unit = unit; }); };
  function removePart(doc, id) {
    var d = copy(doc);
    d.parts = d.parts.filter(function (p) { return p.id !== id; });
    d.wires = d.wires.filter(function (w) { return w.a[0] !== id && w.b[0] !== id; });
    return d;
  }
  var removeWire = function (doc, id) { var d = copy(doc); d.wires = d.wires.filter(function (w) { return w.id !== id; }); return d; };
  var same = function (a, b) { return a[0] === b[0] && a[1] === b[1]; };
  function validEnd(doc, end) {
    var p = Array.isArray(end) && find(doc, end[0]);
    return !!p && (end[1] === 0 || (end[1] === 1 && terminalCount(p) === 2));
  }
  function connect(doc, a, b) {
    if (!validEnd(doc, a) || !validEnd(doc, b)) throw new Error('O fio precisa ligar dois terminais existentes.');
    if (same(a, b)) throw new Error('O fio precisa ligar dois terminais diferentes.');
    if (doc.wires.some(function (w) { return (same(w.a, a) && same(w.b, b)) || (same(w.a, b) && same(w.b, a)); })) throw new Error('Esses terminais já estão ligados.');
    if (doc.wires.length >= LIMIT.wires) throw new Error('O limite é de ' + LIMIT.wires + ' fios.');
    var d = copy(doc); d.wires.push({ id: 'w' + d.next++, a: a.slice(), b: b.slice() });
    return d;
  }

  /* ---------- desfazer / refazer ---------- */
  function history(first) {
    var past = [], future = [], present = copy(first);
    return {
      get: function () { return present; },
      push: function (doc) { if (JSON.stringify(doc) === JSON.stringify(present)) return; past.push(present); if (past.length > 100) past.shift(); present = copy(doc); future = []; },
      undo: function () { if (past.length) { future.push(present); present = past.pop(); } return present; },
      redo: function () { if (future.length) { past.push(present); present = future.pop(); } return present; },
      canUndo: function () { return past.length > 0; },
      canRedo: function () { return future.length > 0; }
    };
  }

  /* Reconstrói um circuito salvo, descartando qualquer coisa inválida. */
  function load(data) {
    if (!data || data.v !== 1 || !Array.isArray(data.parts) || !Array.isArray(data.wires)) throw new Error('Este circuito salvo está em um formato inválido.');
    if (data.parts.length > LIMIT.parts || data.wires.length > LIMIT.wires) throw new Error('O circuito salvo passa do limite do montador.');
    var d = create(), ids = {}, names = {}, highest = 0;
    data.parts.forEach(function (s) {
      if (!s || !TYPES[s.type] || typeof s.id !== 'string' || !/^p\d+$/.test(s.id) || ids[s.id] || !isFinite(s.x) || !isFinite(s.y)) throw new Error('O circuito salvo tem um componente inválido.');
      if (typeof s.name !== 'string' || !new RegExp('^' + TYPES[s.type].prefix + '\\d{1,3}$').test(s.name) || names[s.name]) throw new Error('O circuito salvo tem um nome de componente inválido.');
      var p = { id: s.id, type: s.type, name: s.name, x: 0, y: 0, rot: ((Math.round(s.rot) % 4) + 4) % 4 || 0 };
      if (TYPES[s.type].units) { checkValue(s.type, s.value, s.unit, s.name); p.value = s.value; p.unit = s.unit; }
      if (s.type === 'S') p.closed = s.closed === true;
      var at = clampPosition(p, s.x, s.y); p.x = at.x; p.y = at.y;
      ids[s.id] = names[s.name] = true; highest = Math.max(highest, Number(s.id.slice(1))); d.parts.push(p);
    });
    d.next = highest + 1;
    data.wires.forEach(function (w) { d = connect(d, w.a, w.b); });
    return d;
  }

  /* ---------- análise das ligações ---------- */
  var key = function (id, t) { return id + ':' + t; };
  function finder() {
    var up = {};
    var f = function (x) { while (up[x] !== undefined && up[x] !== x) x = up[x]; return x; };
    return { find: f, join: function (a, b) { var x = f(a), y = f(b); if (x === y) return false; up[x] = y; return true; } };
  }
  var byName = function (a, b) { return a.name[0] === b.name[0] ? Number(a.name.slice(1)) - Number(b.name.slice(1)) : (a.name < b.name ? -1 : 1); };

  /* Caminho só por fios e interruptores fechados entre dois terminais (para destacar um curto). */
  function conductorPath(doc, from, to) {
    var edges = doc.wires.map(function (w) { return { a: key(w.a[0], w.a[1]), b: key(w.b[0], w.b[1]), id: w.id }; });
    doc.parts.forEach(function (p) { if (p.type === 'S' && p.closed) edges.push({ a: key(p.id, 0), b: key(p.id, 1), id: p.id }); });
    var queue = [[from, []]], seen = {}; seen[from] = true;
    while (queue.length) {
      var item = queue.shift();
      if (item[0] === to) return item[1];
      edges.forEach(function (e) {
        var next = e.a === item[0] ? e.b : e.b === item[0] ? e.a : null;
        if (next !== null && !seen[next]) { seen[next] = true; queue.push([next, item[1].concat(e.id)]); }
      });
    }
    return [];
  }

  function analyze(doc) {
    var u = finder();
    doc.wires.forEach(function (w) { u.join(key(w.a[0], w.a[1]), key(w.b[0], w.b[1])); });
    doc.parts.forEach(function (p) { if (p.type === 'S' && p.closed) u.join(key(p.id, 0), key(p.id, 1)); });
    var netOf = {}, names = {}, count = 0;
    doc.parts.slice().sort(byName).forEach(function (p) {
      for (var t = 0; t < terminalCount(p); t++) {
        var r = u.find(key(p.id, t)); if (!names[r]) names[r] = 'N' + (++count); netOf[key(p.id, t)] = names[r];
      }
    });
    var issues = [], add = function (level, code, text, ids) { issues.push({ level: level, code: code, text: text, ids: ids || [] }); };
    /* terminais sem ligação */
    var degree = {};
    doc.wires.forEach(function (w) { [w.a, w.b].forEach(function (e) { var k = key(e[0], e[1]); degree[k] = (degree[k] || 0) + 1; }); });
    var open = [];
    doc.parts.slice().sort(byName).forEach(function (p) {
      if (p.type === 'J') { if ((degree[key(p.id, 0)] || 0) < 2) { open.push([p.id, 0]); add('warn', 'open-terminal', 'A emenda ' + p.name + ' tem menos de dois fios.', [p.id]); } return; }
      var free = [0, 1].filter(function (t) { return !degree[key(p.id, t)]; });
      free.forEach(function (t) { open.push([p.id, t]); });
      if (free.length) add('warn', 'open-terminal', 'Conexão aberta: ' + p.name + ' tem ' + (free.length === 2 ? 'os dois terminais' : p.type === 'V' ? 'o polo ' + (free[0] === 0 ? '+' : '−') : 'um terminal') + ' sem fio.', [p.id]);
    });
    var parts = doc.parts.filter(function (p) { return p.type === 'R' || p.type === 'V'; }).sort(byName).map(function (p) {
      return { id: p.id, name: p.name, type: p.type, a: netOf[key(p.id, 0)], b: netOf[key(p.id, 1)], value: p.value * TYPES[p.type].units[p.unit], shown: p.value, unit: p.unit };
    });
    /* curto-circuito na fonte */
    parts.forEach(function (c) {
      if (c.a !== c.b) return;
      var path = conductorPath(doc, key(c.id, 0), key(c.id, 1));
      if (c.type === 'V') add('error', 'short', 'CURTO-CIRCUITO: os dois polos de ' + c.name + ' estão ligados direto por fio (ou interruptor fechado). A corrente seria enorme e, na prática, pode danificar a fonte e aquecer os fios.', [c.id].concat(path));
      else add('warn', 'shorted-resistor', c.name + ' está em curto: há um caminho sem resistência entre seus terminais. A corrente passa pelo fio e não por ' + c.name + '.', [c.id].concat(path));
    });
    /* fontes ideais em malha sem resistor */
    var loop = finder(), bySource = [];
    parts.forEach(function (c) {
      if (c.type !== 'V' || c.a === c.b) return;
      bySource.push(c.id);
      if (!loop.join(c.a, c.b)) add('error', 'source-loop', 'CURTO ENTRE FONTES: ' + c.name + ' fecha uma malha só com fontes de tensão e fios, sem resistor (por exemplo, duas fontes em paralelo). Coloque um resistor no caminho.', bySource.slice());
    });
    /* fonte sem caminho de volta */
    parts.forEach(function (c) {
      if (c.type !== 'V' || c.a === c.b) return;
      var reach = function (extra) {
        var g = finder();
        parts.forEach(function (o) { if (o !== c) g.join(o.a, o.b); });
        extra.forEach(function (s) { g.join(netOf[key(s.id, 0)], netOf[key(s.id, 1)]); });
        return g.find(c.a) === g.find(c.b);
      };
      if (reach([])) return;
      var openSwitches = doc.parts.filter(function (p) { return p.type === 'S' && !p.closed; });
      if (openSwitches.length && reach(openSwitches)) add('info', 'open-switch', 'Circuito aberto por interruptor: ' + openSwitches.map(function (s) { return s.name; }).join(', ') + ' aberto(s). Não passa corrente por ' + c.name + '.', [c.id].concat(openSwitches.map(function (s) { return s.id; })));
      else add('warn', 'open-circuit', 'Circuito aberto: não há um caminho fechado ligando os dois polos de ' + c.name + '.', [c.id]);
    });
    if (!doc.parts.some(function (p) { return p.type === 'V'; })) add('info', 'no-source', 'Adicione uma fonte para simular.', []);
    return { netOf: netOf, parts: parts, open: open, issues: issues };
  }

  /* ---------- simulação ---------- */
  function simulate(doc) {
    var a = analyze(doc), N = L.nodal;
    var out = { status: 'ok', issues: a.issues, open: a.open, netOf: a.netOf, results: {}, voltages: {}, groups: [], checks: [] };
    if (a.issues.some(function (i) { return i.level === 'error'; })) { out.status = 'short'; return out; }
    if (!a.parts.some(function (c) { return c.type === 'V'; })) { out.status = 'nosource'; return out; }
    var live = a.parts.filter(function (c) { return c.a !== c.b; });
    a.parts.forEach(function (c) { if (c.a === c.b) out.results[c.id] = { name: c.name, type: c.type, V: 0, I: 0, P: 0 }; });
    var g = finder(); live.forEach(function (c) { g.join(c.a, c.b); });
    var groups = {}; live.forEach(function (c) { var r = g.find(c.a); (groups[r] = groups[r] || []).push(c); });
    var kcl = true, kvl = true, balance = true, groupOf = {};
    Object.keys(groups).forEach(function (r, index) {
      var comps = groups[r].map(function (c) { return { id: c.id, name: c.name, type: c.type, a: c.a, b: c.b, value: c.value, q: N.mul(N.exact(c.shown), N.exact({ 1: '1', 1000: '1000', 1000000: '1000000', 0.001: '0.001' }[TYPES[c.type].units[c.unit]])) }; });
      var nets = []; comps.forEach(function (c) { [c.a, c.b].forEach(function (n) { groupOf[n] = index; if (nets.indexOf(n) < 0) nets.push(n); }); });
      var source = comps.filter(function (c) { return c.type === 'V'; })[0];
      if (!source) { comps.forEach(function (c) { out.results[c.id] = { name: c.name, type: c.type, V: 0, I: 0, P: 0 }; }); return; }
      var ground = source.b, sol = N.potentials(comps, nets, ground), exact = {};
      nets.forEach(function (n) { out.voltages[n] = N.num(sol.v[n]); });
      comps.forEach(function (c) { var e = N.element(c, sol); exact[c.id] = e; out.results[c.id] = { name: c.name, type: c.type, V: N.num(e.u), I: N.num(e.i), P: N.num(e.p) }; });
      out.groups.push({ nets: nets, ground: ground, ids: comps.map(function (c) { return c.id; }), comps: comps });
      /* Kirchhoff, com frações exatas */
      nets.forEach(function (n) {
        var total = N.ZERO;
        comps.forEach(function (c) {
          if (c.a !== n && c.b !== n) return;
          var i = exact[c.id].i, leaving = c.type === 'R' ? (c.a === n ? i : N.neg(i)) : (c.a === n ? N.neg(i) : i);
          total = N.add(total, leaving);
        });
        if (!N.isZero(total)) kcl = false;
      });
      N.loops(comps, nets).forEach(function (cycle) {
        var total = N.ZERO;
        cycle.forEach(function (s) { var u = s.c.type === 'V' ? s.c.q : N.mul(exact[s.c.id].i, s.c.q); total = N.add(total, s.from === s.c.a ? u : N.neg(u)); });
        if (!N.isZero(total)) kvl = false;
      });
      var given = N.ZERO, used = N.ZERO;
      comps.forEach(function (c) { if (c.type === 'R') used = N.add(used, exact[c.id].p); else given = N.add(given, exact[c.id].p); });
      if (!N.isZero(N.sub(given, used))) balance = false;
    });
    /* interruptor aberto: tensão só é definida se os dois lados pertencem ao mesmo trecho alimentado */
    doc.parts.forEach(function (p) {
      if (p.type !== 'S') return;
      var x = a.netOf[key(p.id, 0)], y = a.netOf[key(p.id, 1)];
      var known = p.closed || x === y || (out.voltages[x] !== undefined && out.voltages[y] !== undefined && groupOf[x] === groupOf[y]);
      out.results[p.id] = { name: p.name, type: 'S', closed: p.closed, V: known ? (p.closed || x === y ? 0 : out.voltages[x] - out.voltages[y]) : null, I: p.closed ? null : 0, P: p.closed ? 0 : 0 };
    });
    out.checks = [
      { name: 'Lei das correntes (Kirchhoff)', ok: kcl, text: 'Em cada nó, a corrente que entra é igual à que sai.' },
      { name: 'Lei das tensões (Kirchhoff)', ok: kvl, text: 'Em cada malha independente, a soma das tensões é zero.' },
      { name: 'Potência', ok: balance, text: 'A potência líquida das fontes é igual à dissipada nos resistores.' }
    ];
    return out;
  }

  /* Converte para o Circuito Livre (aula passo a passo). Só quando há um único trecho alimentado. */
  function toNetwork(doc) {
    var s = simulate(doc);
    if (s.status !== 'ok') throw new Error('Corrija o circuito antes: ele precisa de uma fonte e não pode ter curto.');
    if (s.groups.length !== 1) throw new Error('A aula funciona com um único circuito alimentado. Há ' + s.groups.length + ' circuitos separados com fonte.');
    var g = s.groups[0];
    if (g.nets.length > L.NETWORK_NODES.length || g.comps.length > L.NETWORK_LIMIT) throw new Error('Este circuito é grande demais para a aula (até ' + L.NETWORK_NODES.length + ' nós).');
    var letter = {}; g.nets.slice().sort(function (x, y) { return Number(x.slice(1)) - Number(y.slice(1)); }).forEach(function (n, i) { letter[n] = L.NETWORK_NODES[i]; });
    var parts = g.ids.map(function (id) { return find(doc, id); }), count = { V: 0, R: 0 }, renamed = [];
    var components = parts.map(function (p) {
      var c = g.comps.filter(function (x) { return x.id === p.id; })[0], name = p.type + (++count[p.type]);
      if (name !== p.name) renamed.push(p.name + ' (montador) = ' + name + ' (aula)');
      return { type: p.type, a: letter[c.a], b: letter[c.b], value: p.value, unit: p.unit };
    });
    return { input: { mode: 'solve', components: components, ground: letter[g.ground] }, renamed: renamed };
  }

  /* ---------- traçado dos fios (só aparência: não altera as ligações) ---------- */
  function distanceToSegment(x, y, a, b) {
    var dx = b.x - a.x, dy = b.y - a.y, len = dx * dx + dy * dy, t = len ? Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / len)) : 0;
    return Math.hypot(x - a.x - t * dx, y - a.y - t * dy);
  }
  var bodiesOf = function (doc) { return doc.parts.map(function (p) { return [terminal(p, 0), terminal(p, terminalCount(p) - 1)]; }); };
  /* quantos pontos do caminho passam por cima de alguma peça (as pontas do próprio fio não contam) */
  function obstruction(doc, points, bodies) {
    bodies = bodies || bodiesOf(doc);
    var first = points[0], last = points[points.length - 1], hits = 0;
    for (var i = 1; i < points.length; i++) {
      var a = points[i - 1], b = points[i];
      /* só as peças perto deste trecho precisam ser testadas */
      var x0 = Math.min(a.x, b.x) - 0.6, x1 = Math.max(a.x, b.x) + 0.6, y0 = Math.min(a.y, b.y) - 0.6, y1 = Math.max(a.y, b.y) + 0.6;
      var close = bodies.filter(function (s) { return Math.max(s[0].x, s[1].x) > x0 && Math.min(s[0].x, s[1].x) < x1 && Math.max(s[0].y, s[1].y) > y0 && Math.min(s[0].y, s[1].y) < y1; });
      if (!close.length) continue;
      var steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 2));
      for (var k = 0; k <= steps; k++) {
        var x = a.x + (b.x - a.x) * k / steps, y = a.y + (b.y - a.y) * k / steps;
        if (Math.hypot(x - first.x, y - first.y) < 0.75 || Math.hypot(x - last.x, y - last.y) < 0.75) continue;
        for (var n = 0; n < close.length; n++) if (distanceToSegment(x, y, close[n][0], close[n][1]) < 0.6) { hits++; break; }
      }
    }
    return hits;
  }
  /* devolve os cantos do fio, em casas da grade, em trechos horizontais e verticais */
  function route(doc, wire) {
    var bodies = bodiesOf(doc);
    var a = find(doc, wire.a[0]), b = find(doc, wire.b[0]), p = terminal(a, wire.a[1]), q = terminal(b, wire.b[1]);
    var verticalFirst = a.type === 'J' ? b.type !== 'J' : b.type === 'J' ? false : a.rot % 2 === 1;
    var hv = [p, { x: q.x, y: p.y }, q], vh = [p, { x: p.x, y: q.y }, q], options = verticalFirst ? [vh, hv] : [hv, vh];
    var viaX = function (x) { options.push([p, { x: x, y: p.y }, { x: x, y: q.y }, q]); }, viaY = function (y) { options.push([p, { x: p.x, y: y }, { x: q.x, y: y }, q]); };
    viaX(Math.round((p.x + q.x) / 2)); viaY(Math.round((p.y + q.y) / 2));
    [2, 4].forEach(function (d) { viaY(Math.max(p.y, q.y) + d); viaY(Math.min(p.y, q.y) - d); viaX(Math.max(p.x, q.x) + d); viaX(Math.min(p.x, q.x) - d); });
    var best = null, score = Infinity;
    options.forEach(function (points, index) {
      var clean = points.filter(function (c, i) { return !i || c.x !== points[i - 1].x || c.y !== points[i - 1].y; });
      var length = 0; for (var i = 1; i < clean.length; i++) length += Math.abs(clean[i].x - clean[i - 1].x) + Math.abs(clean[i].y - clean[i - 1].y);
      var cost = length + 1.5 * clean.length + index * 0.01;
      if (cost >= score) return;
      cost += obstruction(doc, clean, bodies) * 100;
      if (cost < score) { score = cost; best = clean; }
    });
    return best;
  }

  /* ---------- das calculadoras para o montador ---------- */
  function fromTree(tree, volts) {
    var doc = create();
    var put = function (type, x, y, extra) { var r = addPart(doc, type, x, y, extra); doc = r.doc; return r.id; };
    var link = function (a, b) { doc = connect(doc, a, b); };
    function block(n) {
      if (n.type === 'R') return { w: 6, h: 4, place: function (x, y) { var id = put('R', x + 3, y + 2, { value: n.value, unit: n.unit || 'Ω' }); return { from: [id, 0], to: [id, 1], axis: y + 2 }; } };
      var kids = n.items.map(block);
      if (n.type === 'series') return { w: kids.reduce(function (s, k) { return s + k.w; }, 0), h: Math.max.apply(null, kids.map(function (k) { return k.h; })), place: function (x, y) {
        var first = null, last = null, axis = y + 2;
        kids.forEach(function (k) { var e = k.place(x, y); x += k.w; if (!first) { first = e.from; axis = e.axis; } else link(last, e.from); last = e.to; });
        return { from: first, to: last, axis: axis };
      } };
      var w = Math.max.apply(null, kids.map(function (k) { return k.w; })) + 4;
      return { w: w, h: kids.reduce(function (s, k) { return s + k.h; }, 0), place: function (x, y) {
        var ends = kids.map(function (k) { var e = k.place(x + 2, y); y += k.h; return e; });
        var axis = ends[0].axis, left = put('J', x + 1, axis), right = put('J', x + w - 1, axis);
        ends.forEach(function (e) { link([left, 0], e.from); link(e.to, [right, 0]); });
        return { from: [left, 0], to: [right, 0], axis: axis };
      } };
    }
    var b = block(tree);
    if (b.w + 4 > SIZE || b.h + 10 > SIZE) throw new Error('Este circuito é largo ou alto demais para a grade do montador.');
    var ends = b.place(2, 2);
    var v = put('V', 2 + Math.round(b.w / 2), b.h + 6, { value: volts, unit: 'V' });
    link([v, 0], ends.from); link(ends.to, [v, 1]);
    return doc;
  }

  /* Circuito Livre -> montador: cada nó vira um trilho vertical; cada componente ocupa uma linha. */
  function fromNetwork(input) {
    var comps = input.components, nodes = [];
    if (comps.some(function (c) { return c.type !== 'V' && c.type !== 'R'; })) throw new Error('O montador ainda não tem fonte de corrente.');
    comps.forEach(function (c) { [c.a, c.b].forEach(function (n) { if (nodes.indexOf(n) < 0) nodes.push(n); }); });
    nodes.sort();
    if (nodes.length > 6 || comps.length > 12) throw new Error('Este circuito é grande demais para ser desenhado no montador (até 6 nós e 12 componentes).');
    var doc = create(), rail = {}, column = {};
    nodes.forEach(function (n, i) { var r = addPart(doc, 'J', 3 + i * 10, 3); doc = r.doc; rail[n] = r.id; column[n] = 3 + i * 10; });
    comps.forEach(function (c, row) {
      /* sempre entre dois trilhos vizinhos, para a peça nunca cair em cima de um trilho */
      var r = addPart(doc, c.type, Math.min(column[c.a], column[c.b]) + 5, 8 + row * 4, { value: c.value, unit: c.unit, rot: column[c.a] <= column[c.b] ? 0 : 2 });
      doc = connect(r.doc, [rail[c.a], 0], [r.id, 0]);
      doc = connect(doc, [rail[c.b], 0], [r.id, 1]);
    });
    return load(doc);
  }

  /* ---------- exemplos ---------- */
  function sample(name) {
    if (name === 'series') return fromTree({ type: 'series', items: [{ type: 'R', value: 100 }, { type: 'R', value: 200 }] }, 12);
    if (name === 'parallel') return fromTree({ type: 'parallel', items: [{ type: 'R', value: 100 }, { type: 'R', value: 200 }] }, 12);
    var d = create(), id = {};
    var put = function (k, type, x, y, extra) { var r = addPart(d, type, x, y, extra); d = r.doc; id[k] = r.id; };
    var link = function (a, i, b, j) { d = connect(d, [id[a], i], [id[b], j]); };
    if (name === 'switch') {
      put('v', 'V', 8, 14); put('s', 'S', 8, 5); put('r', 'R', 16, 9, { rot: 1, value: 120 });
      link('v', 0, 's', 0); link('s', 1, 'r', 0); link('r', 1, 'v', 1);
    } else if (name === 'short') {
      put('v', 'V', 9, 15); put('r', 'R', 9, 6); put('s', 'S', 9, 11, { closed: true });
      link('v', 0, 'r', 0); link('r', 1, 'v', 1); link('v', 0, 's', 0); link('s', 1, 'v', 1);
    } else if (name === 'bridge') {
      put('a', 'J', 3, 12); put('b', 'J', 12, 4); put('c', 'J', 12, 20); put('e', 'J', 21, 12);
      put('r1', 'R', 7, 8, { value: 100 }); put('r2', 'R', 7, 16, { value: 200 }); put('r3', 'R', 17, 8, { value: 300 }); put('r4', 'R', 17, 16, { value: 400 }); put('r5', 'R', 12, 12, { rot: 1, value: 500 }); put('v', 'V', 12, 25);
      link('a', 0, 'r1', 0); link('r1', 1, 'b', 0); link('a', 0, 'r2', 0); link('r2', 1, 'c', 0); link('b', 0, 'r3', 0); link('r3', 1, 'e', 0); link('c', 0, 'r4', 0); link('r4', 1, 'e', 0);
      link('b', 0, 'r5', 0); link('r5', 1, 'c', 0); link('v', 0, 'a', 0); link('v', 1, 'e', 0);
    } else throw new Error('Exemplo desconhecido.');
    return d;
  }
  var SAMPLES = [['series', 'Série'], ['parallel', 'Paralelo'], ['bridge', 'Ponte de Wheatstone'], ['switch', 'Interruptor aberto'], ['short', 'Curto-circuito (demonstração)']];

  var api = { SIZE: SIZE, LIMIT: LIMIT, TYPES: TYPES, SAMPLES: SAMPLES, create: create, find: find, terminal: terminal, terminalCount: terminalCount, addPart: addPart, movePart: movePart, rotatePart: rotatePart, removePart: removePart, removeWire: removeWire, connect: connect, setValue: setValue, toggleSwitch: toggleSwitch, history: history, load: load, analyze: analyze, simulate: simulate, toNetwork: toNetwork, fromTree: fromTree, fromNetwork: fromNetwork, route: route, obstruction: obstruction, sample: sample };
  if (node) module.exports = api; else root.Builder = api;
})(this);
