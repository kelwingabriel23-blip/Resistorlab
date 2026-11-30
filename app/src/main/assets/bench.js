/* Resistor Lab: a bancada do laboratório (domínio e dados salvos).
   Guarda a sessão: circuito de trabalho, pontas de prova, alimentação, fio aberto pelo amperímetro
   e terminais soltos. O circuito é o MESMO documento do Montador Visual (builder.js); a bancada
   trabalha numa cópia e nunca altera o rascunho nem os circuitos salvos. */
(function (root) {
  'use strict';
  var node = typeof module !== 'undefined' && module.exports;
  var B = node ? require('./builder.js') : root.Builder;
  var M = node ? require('./meter.js') : root.Meter;
  var LOG_LIMIT = 30;
  var copy = function (x) { return JSON.parse(JSON.stringify(x)); };
  var keyOf = function (end) { return end[0] + ':' + end[1]; };
  var endOf = function (key) { var x = String(key).split(':'); return [x[0], Number(x[1])]; };
  var wireById = function (doc, id) { return doc.wires.filter(function (w) { return w.id === id; })[0] || null; };

  /* ---------- circuitos de exemplo da bancada ---------- */
  var OWN = [['lab-basic', 'Fonte 12 V e resistor 6 Ω'], ['lab-open', 'Fonte, interruptor aberto e resistor']];
  var EXAMPLES = OWN.concat(B.SAMPLES);
  function example(name) {
    if (name === 'lab-basic') return B.fromTree({ type: 'R', value: 6 }, 12);
    if (name === 'lab-open') {
      var d = B.create(), id = {};
      var put = function (k, type, x, y, extra) { var r = B.addPart(d, type, x, y, extra); d = r.doc; id[k] = r.id; };
      var link = function (a, i, b, j) { d = B.connect(d, [id[a], i], [id[b], j]); };
      put('v', 'V', 8, 14, { value: 12, unit: 'V' }); put('s', 'S', 8, 5); put('r', 'R', 16, 9, { rot: 1, value: 6 });
      link('v', 0, 's', 0); link('s', 1, 'r', 0); link('r', 1, 'v', 1);
      return d;
    }
    return B.sample(name);
  }

  /* ---------- terminais ---------- */
  function terminals(doc) {
    var order = { V: 0, R: 1, S: 2, J: 3 };
    var list = doc.parts.slice().sort(function (a, b) { return order[a.type] - order[b.type] || Number(a.name.slice(1)) - Number(b.name.slice(1)); }), out = [];
    list.forEach(function (p) { for (var t = 0; t < B.terminalCount(p); t++) out.push({ key: p.id + ':' + t, label: label(doc, p.id + ':' + t) }); });
    return out;
  }
  function label(doc, key) {
    if (!key) return '—';
    var e = endOf(key), p = B.find(doc, e[0]);
    if (!p) return '—';
    if (p.type === 'J') return p.name;
    if (p.type === 'V') return p.name + (e[1] === 0 ? ' (+)' : ' (−)');
    return p.name + ' terminal ' + (e[1] + 1);
  }
  function exists(doc, key) {
    if (typeof key !== 'string' || !/^p\d+:[01]$/.test(key)) return false;
    var e = endOf(key), p = B.find(doc, e[0]);
    return !!p && e[1] < B.terminalCount(p);
  }
  var liftable = function (doc, key) { if (!exists(doc, key)) return false; var t = B.find(doc, endOf(key)[0]).type; return t === 'R' || t === 'V'; };
  function wireLabel(doc, id) { var w = wireById(doc, id); return w ? label(doc, keyOf(w.a)) + ' ↔ ' + label(doc, keyOf(w.b)) : '—'; }

  /* ---------- sessão ---------- */
  /* identidade elétrica do circuito: não muda quando só se arrasta uma peça */
  function signature(doc) {
    var parts = doc.parts.map(function (p) { return [p.id, p.type, p.name, p.value === undefined ? '' : p.value, p.unit || '', p.type === 'S' ? p.closed : ''].join('|'); }).sort();
    var wires = doc.wires.map(function (w) { return [keyOf(w.a), keyOf(w.b)].sort().join('~'); }).sort();
    return parts.join(';') + '#' + wires.join(';');
  }
  var KINDS = ['draft', 'saved', 'example'];
  function open(source, doc) {
    if (!source || KINDS.indexOf(source.kind) < 0) throw new Error('Origem de circuito desconhecida.');
    var clean = B.load(doc);
    return { v: 1, source: { kind: source.kind, id: String(source.id || ''), name: String(source.name || '').slice(0, 80) }, base: clean, doc: copy(clean), supply: true, inserted: null, lifted: [], probes: { red: null, black: null }, target: null, log: [] };
  }
  var next = function (session, changes) { var s = {}; Object.keys(session).forEach(function (k) { s[k] = session[k]; }); Object.keys(changes).forEach(function (k) { s[k] = changes[k]; }); return s; };

  var onWire = function (doc, wireId, probes) {
    var w = wireById(doc, wireId);
    if (!w) return false;
    var a = keyOf(w.a), b = keyOf(w.b);
    return (probes.red === a && probes.black === b) || (probes.red === b && probes.black === a);
  };
  /* colocar ou tirar uma ponta; se o medidor estava dentro de um fio e saiu dele, o fio é religado */
  function setProbe(session, color, key) {
    if (color !== 'red' && color !== 'black') throw new Error('Ponta desconhecida.');
    if (key !== null && !exists(session.doc, key)) throw new Error('Esse terminal não existe no circuito.');
    var probes = { red: session.probes.red, black: session.probes.black }; probes[color] = key;
    return next(session, { probes: probes, target: null, inserted: session.inserted && onWire(session.doc, session.inserted, probes) ? session.inserted : null });
  }
  var swapProbes = function (session) { return next(session, { probes: { red: session.probes.black, black: session.probes.red } }); };
  var clearProbes = function (session) { return next(session, { probes: { red: null, black: null }, inserted: null, target: null }); };
  /* abre um fio e coloca o amperímetro no lugar dele: ligação em série de verdade */
  function insertMeter(session, wireId) {
    var w = wireById(session.doc, wireId);
    if (!w) throw new Error('Fio não encontrado.');
    return next(session, { inserted: wireId, probes: { red: keyOf(w.a), black: keyOf(w.b) }, target: null });
  }
  var removeMeter = function (session) { return session.inserted ? clearProbes(session) : session; };
  /* soltar (ou religar) um terminal de componente, para isolá-lo; os outros fios daquele ponto continuam unidos */
  function toggleLift(session, key) {
    if (!liftable(session.doc, key)) throw new Error('Só dá para soltar o terminal de um resistor ou de uma fonte.');
    var i = session.lifted.indexOf(key), list = session.lifted.slice();
    if (i < 0) list.push(key); else list.splice(i, 1);
    return next(session, { lifted: list });
  }
  /* isolar um componente para medi-lo: solta um terminal e leva as pontas para os terminais dele, mantendo os lados */
  function isolate(session, partId) {
    var first = partId + ':0', second = partId + ':1';
    if (!liftable(session.doc, first)) throw new Error('Só dá para isolar um resistor ou uma fonte.');
    var netOf = netlist(session).netOf, red = session.probes.red, black = session.probes.black;
    var flipped = black === first || red === second || (red !== first && black !== second && netOf[red] !== netOf[first] && netOf[black] === netOf[first]);
    var lifted = session.lifted.indexOf(first) >= 0 || session.lifted.indexOf(second) >= 0 ? session.lifted : session.lifted.concat(first);
    return next(session, { lifted: lifted, inserted: null, target: null, probes: { red: flipped ? second : first, black: flipped ? first : second } });
  }
  var reconnectAll = function (session) { return next(session, { lifted: [] }); };
  var toggleSwitch = function (session, id) { return next(session, { doc: B.toggleSwitch(session.doc, id) }); };
  var setValue = function (session, id, value, unit) { return next(session, { doc: B.setValue(session.doc, id, value, unit) }); };
  var setSupply = function (session, on) { return next(session, { supply: !!on }); };
  var modified = function (session) { return signature(session.doc) !== signature(session.base) || session.lifted.length > 0 || !!session.inserted; };
  /* reiniciar: volta ao circuito como foi aberto, sem pontas e com a fonte ligada.
     As medições que a pessoa registrou são anotações dela e continuam guardadas. */
  function reset(session) {
    var fresh = open(session.source, session.base);
    fresh.base = session.base; fresh.doc = copy(session.base); fresh.log = session.log;
    return fresh;
  }

  var sameEnds = function (a, b) { return (keyOf(a.a) === keyOf(b.a) && keyOf(a.b) === keyOf(b.b)) || (keyOf(a.a) === keyOf(b.b) && keyOf(a.b) === keyOf(b.a)); };
  /* o circuito de origem mudou no montador? Se mudou, a bancada passa a medir o novo circuito. */
  function sync(session, sourceDoc) {
    var fresh = B.load(sourceDoc);
    if (signature(fresh) === signature(session.base)) {
      /* só posições: copia o desenho e mantém as experiências feitas na bancada */
      var move = function (doc) {
        var d = copy(doc);
        d.parts.forEach(function (p) { var q = B.find(fresh, p.id); if (q) { p.x = q.x; p.y = q.y; p.rot = q.rot; } });
        return d;
      };
      return { session: next(session, { base: move(session.base), doc: move(session.doc) }), changed: false };
    }
    var out = open(session.source, fresh);
    var kept = function (key) {
      if (!key || !exists(out.doc, key)) return null;
      var before = B.find(session.doc, endOf(key)[0]), after = B.find(out.doc, endOf(key)[0]);
      return before && before.type === after.type && before.name === after.name ? key : null;
    };
    out.supply = session.supply; out.log = session.log;
    out.probes = { red: kept(session.probes.red), black: kept(session.probes.black) };
    out.lifted = session.lifted.filter(kept);
    if (session.inserted) {
      var old = wireById(session.doc, session.inserted), found = old && out.doc.wires.filter(function (w) { return sameEnds(w, old); })[0];
      if (found && onWire(out.doc, found.id, out.probes)) out.inserted = found.id; else out.probes = { red: null, black: null };
    }
    return { session: out, changed: true };
  }

  /* ---------- ligações para os instrumentos ---------- */
  function netlist(session) {
    var wired = session.inserted ? B.removeWire(session.doc, session.inserted) : session.doc;
    var a = B.analyze(wired), netOf = {};
    Object.keys(a.netOf).forEach(function (k) { netOf[k] = a.netOf[k]; });
    session.lifted.forEach(function (k) { netOf[k] = 'solto ' + k; });
    var all = a.parts.map(function (c) { return { id: c.id, name: c.name, kind: c.type, a: netOf[c.id + ':0'], b: netOf[c.id + ':1'], q: B.exactValue(c), value: c.value }; });
    return {
      netOf: netOf, all: all, supply: session.supply, inserted: !!session.inserted,
      /* fonte desligada = saída desconectada (aberta), como o botão OUTPUT de uma fonte de bancada */
      elements: session.supply ? all : all.filter(function (e) { return e.kind !== 'V'; }),
      switches: session.doc.parts.filter(function (p) { return p.type === 'S'; }).map(function (p) { return { id: p.id, name: p.name, a: netOf[p.id + ':0'], b: netOf[p.id + ':1'], closed: p.closed }; })
    };
  }

  /* ---------- preferências do instrumento e da bancada ---------- */
  var DEFAULTS = { v: 1, mode: 'edu', fn: 'V', range: { V: 'auto', A: 'auto', R: 'auto' }, counts: 2000, rv: 0, ra: 0, threshold: 30, tolerance: false, tolPct: 0.5, tolDigits: 2, sound: true, showNodes: false, showValues: false };
  var LIMITS = { rv: [1000, 1e9], ra: [0, 1000], threshold: [0.1, 10000], tolPct: [0, 10], tolDigits: [0, 20] };
  var within = function (v, k) { return typeof v === 'number' && isFinite(v) && v >= LIMITS[k][0] && v <= LIMITS[k][1]; };
  function settings(data) {
    var s = copy(DEFAULTS), d = data && typeof data === 'object' ? data : {};
    if (d.mode === 'edu' || d.mode === 'adv') s.mode = d.mode;
    if (M.FUNCTIONS.some(function (f) { return f.id === d.fn; })) s.fn = d.fn;
    if (M.COUNTS.indexOf(d.counts) >= 0) s.counts = d.counts;
    ['V', 'A', 'R'].forEach(function (fn) { var r = d.range && d.range[fn]; if (typeof r === 'number' && r === Math.floor(r) && M.ranges(fn, s.counts)[r]) s.range[fn] = r; });
    if (d.rv === 0 || within(d.rv, 'rv')) s.rv = d.rv;
    ['ra', 'threshold', 'tolPct', 'tolDigits'].forEach(function (k) { if (within(d[k], k)) s[k] = k === 'tolDigits' ? Math.round(d[k]) : d[k]; });
    ['tolerance', 'sound', 'showNodes', 'showValues'].forEach(function (k) { if (typeof d[k] === 'boolean') s[k] = d[k]; });
    return s;
  }
  /* no modo educativo o instrumento é ideal e a escala é automática; os ajustes avançados ficam guardados */
  function request(session, prefs) {
    var adv = prefs.mode === 'adv', fn = prefs.fn;
    return {
      fn: fn, red: session.probes.red, black: session.probes.black, inserted: !!session.inserted, target: session.target,
      range: adv && prefs.range[fn] !== undefined ? prefs.range[fn] : 'auto',
      counts: adv ? prefs.counts : 2000, rv: adv ? prefs.rv : 0, ra: adv ? prefs.ra : 0, threshold: prefs.threshold,
      tolerance: adv && prefs.tolerance ? { pct: prefs.tolPct, digits: prefs.tolDigits } : null
    };
  }
  var read = function (session, prefs) { return M.measure(netlist(session), request(session, prefs)); };
  /* circuito como está agora, para a análise e o desenho: com o amperímetro dentro dele quando está em série */
  function circuit(session, prefs) {
    var net = netlist(session), load = M.inCircuit(net, request(session, prefs));
    return { net: net, meter: load, elements: load ? net.elements.concat(load.element) : net.elements };
  }

  /* ---------- registro de medições ---------- */
  var STATUSES = ['ok', 'overload', 'open', 'invalid', 'error'];
  function record(session, prefs, reading, at) {
    if (STATUSES.indexOf(reading.status) < 0) throw new Error('Ainda não há leitura para registrar.');
    var entry = { at: at, fn: reading.fn, status: reading.status, text: reading.text, unit: reading.text === M.DASH || reading.text === 'ERR' ? '' : reading.unit, badge: reading.badges.map(function (b) { return b.text; }).join(' · '), red: label(session.doc, session.probes.red), black: label(session.doc, session.probes.black), mode: prefs.mode };
    return next(session, { log: [entry].concat(session.log).slice(0, LOG_LIMIT) });
  }
  var clearLog = function (session) { return next(session, { log: [] }); };

  /* ---------- salvar e recuperar a sessão ---------- */
  /* o montador renumera os fios ao carregar; por isso o fio aberto é guardado pela posição na lista */
  function load(data) {
    if (!data || data.v !== 1 || !data.source) throw new Error('A bancada salva está em um formato inválido.');
    var s = open(data.source, data.base), doc = B.load(data.doc);
    s.doc = doc;
    s.supply = data.supply !== false;
    s.lifted = (Array.isArray(data.lifted) ? data.lifted : []).filter(function (k, i, list) { return liftable(doc, k) && list.indexOf(k) === i; });
    var probes = data.probes || {};
    s.probes = { red: exists(doc, probes.red) ? probes.red : null, black: exists(doc, probes.black) ? probes.black : null };
    if (data.inserted && data.doc && Array.isArray(data.doc.wires)) {
      var index = -1; data.doc.wires.forEach(function (w, i) { if (w.id === data.inserted) index = i; });
      if (index >= 0 && doc.wires[index] && onWire(doc, doc.wires[index].id, s.probes)) s.inserted = doc.wires[index].id;
    }
    s.target = typeof data.target === 'string' && B.find(doc, data.target) ? data.target : null;
    s.log = (Array.isArray(data.log) ? data.log : []).filter(function (e) {
      return e && STATUSES.indexOf(e.status) >= 0 && typeof e.at === 'number' && ['fn', 'text', 'unit', 'badge', 'red', 'black', 'mode'].every(function (k) { return typeof e[k] === 'string' && e[k].length <= 120; });
    }).slice(0, LOG_LIMIT);
    return s;
  }

  var api = { circuit: circuit, EXAMPLES: EXAMPLES, example: example, terminals: terminals, label: label, wireLabel: wireLabel, exists: exists, liftable: liftable, signature: signature, open: open, setProbe: setProbe, swapProbes: swapProbes, clearProbes: clearProbes, insertMeter: insertMeter, removeMeter: removeMeter, toggleLift: toggleLift, isolate: isolate, reconnectAll: reconnectAll, toggleSwitch: toggleSwitch, setValue: setValue, setSupply: setSupply, modified: modified, reset: reset, sync: sync, netlist: netlist, DEFAULTS: DEFAULTS, LIMITS: LIMITS, settings: settings, request: request, read: read, record: record, clearLog: clearLog, load: load };
  if (node) module.exports = api; else root.Bench = api;
})(this);
