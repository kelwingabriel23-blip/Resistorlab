const test = require('node:test');
const assert = require('node:assert/strict');
const B = require('../app/src/main/assets/builder.js');
const Bench = require('../app/src/main/assets/bench.js');
const Guide = require('../app/src/main/assets/guide.js');
const Board = require('../app/src/main/assets/board.js');

const part = (s, name) => s.doc.parts.find(p => p.name === name).id;
const T = (s, name, t) => part(s, name) + ':' + t;
const open = name => Bench.open({ kind: 'example', id: name, name }, Bench.example(name));
const prefs = (o = {}) => Bench.settings(Object.assign({}, Bench.DEFAULTS, o));
const probe = (s, r, k) => Bench.setProbe(Bench.setProbe(s, 'red', r), 'black', k);
const stored = s => JSON.parse(JSON.stringify(s));

test('a bancada nunca altera o circuito de origem', () => {
  const doc = B.sample('switch'), before = JSON.stringify(doc);
  let s = Bench.open({ kind: 'draft' }, doc);
  s = Bench.toggleSwitch(s, part(s, 'S1')); s = Bench.setValue(s, part(s, 'R1'), 7, 'kΩ'); s = Bench.insertMeter(s, s.doc.wires[0].id); s = Bench.toggleLift(s, T(s, 'R1', 0));
  assert.equal(JSON.stringify(doc), before); assert.equal(Bench.modified(s), true);
  const logged = Bench.record(s, Bench.settings(null), Bench.read(Bench.setProbe(Bench.setProbe(s, 'red', T(s, 'V1', 0)), 'black', T(s, 'V1', 1)), Bench.settings(null)), 1);
  assert.deepEqual(Bench.reset(logged).log, logged.log, 'reiniciar não apaga as medições registradas');
  const r = Bench.reset(s);
  assert.equal(Bench.modified(r), false); assert.equal(r.supply, true); assert.deepEqual(r.probes, { red: null, black: null }); assert.equal(r.inserted, null); assert.deepEqual(r.lifted, []);
  assert.equal(Bench.signature(r.doc), Bench.signature(B.load(doc)));
});

test('o amperímetro dentro do fio: mover uma ponta religa o fio', () => {
  let s = open('lab-basic'); const w = s.doc.wires[0];
  s = Bench.insertMeter(s, w.id);
  assert.equal(s.inserted, w.id); assert.equal(s.doc.wires.length, 2, 'o documento continua com todos os fios');
  assert.equal(Bench.netlist(s).netOf[w.a.join(':')] !== Bench.netlist(s).netOf[w.b.join(':')], true);
  const swapped = Bench.swapProbes(s); assert.equal(swapped.inserted, w.id);
  const moved = Bench.setProbe(s, 'black', T(s, 'V1', 1));
  assert.equal(moved.inserted, null); assert.equal(Bench.netlist(moved).netOf[w.a.join(':')], Bench.netlist(moved).netOf[w.b.join(':')]);
  assert.equal(Bench.removeMeter(s).inserted, null);
  assert.throws(() => Bench.insertMeter(s, 'w999')); assert.throws(() => Bench.setProbe(s, 'red', 'p99:0')); assert.throws(() => Bench.setProbe(s, 'blue', null));
});

test('a análise e o desenho usam o mesmo circuito do visor, com o amperímetro em série', () => {
  const S = require('../app/src/main/assets/sim.js'), N = require('../app/src/main/assets/network.js').nodal;
  const base = open('lab-basic');
  base.doc.wires.forEach(w => {
    const s = Bench.insertMeter(base, w.id);
    for (const [ra, amps] of [[0, 2], [6, 1]]) {
      const p = prefs({ mode: 'adv', fn: 'A', ra }), c = Bench.circuit(s, p), solved = S.solve(c.elements), reading = Bench.read(s, p);
      assert.equal(c.meter.resistance, ra);
      assert.ok(Math.abs(Math.abs(reading.value) - amps) < 1e-12, reading.message);
      c.net.all.forEach(e => assert.ok(Math.abs(Math.abs(solved.elements[e.id].I) - amps) < 1e-12, e.name + ' na análise deve concordar com o visor'));
      const m = solved.elements.__meter, through = ra > 0 ? m.I : -m.I;
      assert.ok(Math.abs(through - reading.value) < 1e-12, 'sentido da linha do medidor');
      assert.ok(Math.abs(m.V - reading.value * ra) < 1e-12, 'queda no medidor');
    }
    assert.equal(Bench.circuit(s, prefs({ fn: 'V' })).meter, null, 'fora da função corrente não há amperímetro');
    assert.equal(S.solve(Bench.circuit(s, prefs({ fn: 'V' })).elements).elements[part(s, 'R1')].I, 0, 'fio aberto sem o medidor: não passa corrente');
  });
  /* ligação errada (em paralelo): o modelo mostrado é o circuito sem o instrumento */
  const wrong = probe(base, T(base, 'R1', 0), T(base, 'R1', 1));
  assert.equal(Bench.circuit(wrong, prefs({ fn: 'A' })).meter, null);
});

test('soltar um terminal mantém unidos os outros fios daquele ponto', () => {
  /* V1+ -> R1(1) é um ponto de encontro: R2 pendurado no mesmo terminal */
  let d = B.create(); const add = (t, x, y, e) => { const a = B.addPart(d, t, x, y, e); d = a.doc; return a.id; };
  const v = add('V', 8, 20), a = add('R', 8, 4, { value: 10, unit: 'Ω' }), b = add('R', 20, 12, { value: 20, unit: 'Ω' });
  for (const [x, y] of [[[v, 0], [a, 0]], [[a, 0], [b, 0]], [[b, 1], [v, 1]], [[a, 1], [v, 1]]]) d = B.connect(d, x, y);
  let s = Bench.open({ kind: 'draft' }, d);
  s = Bench.toggleLift(s, a + ':0');
  const net = Bench.netlist(s);
  assert.equal(net.netOf[v + ':0'], net.netOf[b + ':0'], 'V1 e R2 continuam ligados');
  assert.notEqual(net.netOf[a + ':0'], net.netOf[v + ':0']);
  assert.equal(Bench.toggleLift(s, a + ':0').lifted.length, 0);
  assert.equal(Bench.reconnectAll(s).lifted.length, 0);
  assert.throws(() => Bench.toggleLift(open('lab-open'), T(open('lab-open'), 'S1', 0)), /resistor ou de uma fonte/);
});

test('isolar um resistor leva as pontas para ele, qualquer que seja o ponto onde estavam', () => {
  const base = Bench.setSupply(open('parallel'), false);
  const keys = Bench.terminals(base.doc).map(t => t.key), net = Bench.netlist(base).netOf;
  const r1 = part(base, 'R1'), r2 = part(base, 'R2'); let tried = 0;
  for (const [id, ohms] of [[r1, 100], [r2, 200]]) for (const x of keys) for (const y of keys) {
    if (new Set([net[x], net[y]]).size !== 2 || net[x] === undefined) continue;
    const s = probe(base, x, y);
    if (new Set([net[x], net[y], net[id + ':0'], net[id + ':1']]).size !== 2) continue;
    const iso = Bench.isolate(s, id), got = Bench.read(iso, prefs({ fn: 'R' }));
    assert.equal(got.value, ohms, x + ' ' + y); assert.equal(got.isolate, null);
    assert.deepEqual([iso.probes.red, iso.probes.black].sort(), [id + ':0', id + ':1']);
    /* a ponta vermelha continua do mesmo lado do circuito */
    assert.equal(net[iso.probes.red] === net[x], true, 'lado trocado ' + x + ' ' + y);
    tried++;
  }
  assert.ok(tried >= 16, String(tried));
  assert.throws(() => Bench.isolate(base, 'p999'));
});

test('mudança no montador atualiza a bancada; só arrastar peças preserva as experiências', () => {
  let draft = B.sample('series');
  let s = Bench.open({ kind: 'draft' }, draft);
  s = probe(s, T(s, 'R2', 0), T(s, 'R2', 1)); s = Bench.toggleLift(s, T(s, 'R1', 0)); s = Bench.reconnectAll(s);
  const at = { fn: 'V' };
  assert.equal(Bench.read(s, prefs(at)).value, 8);
  /* experiência na bancada + peça arrastada no montador */
  let exp = Bench.setValue(s, part(s, 'R1'), 400, 'Ω');
  const r1 = draft.parts.find(p => p.name === 'R1').id;
  const moved = B.movePart(draft, r1, 30, 30);
  const a = Bench.sync(exp, moved);
  assert.equal(a.changed, false); assert.equal(a.session.doc.parts.find(p => p.id === part(a.session, 'R1')).value, 400); assert.equal(a.session.doc.parts.find(p => p.id === part(a.session, 'R1')).x, 30);
  assert.equal(a.session.base.parts.find(p => p.name === 'R1').value, 100);
  /* valor alterado no montador: a bancada passa a medir o novo, mantendo as pontas */
  const edited = B.setValue(draft, draft.parts.find(p => p.name === 'R2').id, 100, 'Ω');
  const b = Bench.sync(s, edited);
  assert.equal(b.changed, true); assert.deepEqual(b.session.probes, s.probes); assert.equal(Bench.read(b.session, prefs(at)).value, 6);
  /* peça medida excluída: a ponta sai, não aponta para outra peça */
  const removed = B.removePart(draft, draft.parts.find(p => p.name === 'R2').id);
  const c = Bench.sync(s, removed);
  assert.equal(c.changed, true); assert.deepEqual(c.session.probes, { red: null, black: null }); assert.equal(Bench.read(c.session, prefs(at)).status, 'waiting');
  /* medidor dentro de um fio que continua existindo */
  const w = s.doc.wires[0], d = Bench.sync(Bench.insertMeter(s, w.id), edited);
  assert.ok(d.session.inserted); assert.equal(Bench.read(d.session, prefs({ fn: 'A' })).status, 'ok');
});

test('preferências: valores padrão e rejeição de dados inválidos', () => {
  assert.deepEqual(Bench.settings(null), Bench.DEFAULTS); assert.deepEqual(Bench.settings('lixo'), Bench.DEFAULTS);
  const good = Bench.settings({ mode: 'adv', fn: 'R', counts: 6000, range: { V: 3, A: 'auto', R: 2 }, rv: 1e7, ra: 0.5, threshold: 12, tolerance: true, tolPct: 1, tolDigits: 3, sound: false, showNodes: true, showValues: true });
  assert.deepEqual(good.range, { V: 3, A: 'auto', R: 2 }); assert.equal(good.rv, 1e7); assert.equal(good.threshold, 12); assert.equal(good.mode, 'adv'); assert.equal(good.fn, 'R');
  const bad = Bench.settings({ mode: 'x', fn: 'Z', counts: 123, range: { V: 99, A: -1, R: 1.5 }, rv: 5, ra: -1, threshold: 0, tolerance: 'sim', tolPct: 99, tolDigits: NaN, sound: 1 });
  assert.deepEqual(bad, Bench.DEFAULTS);
  assert.deepEqual(Bench.settings(stored(good)), good);
});

test('a sessão salva volta igual (inclusive fio aberto, terminais soltos e registro)', () => {
  let s = open('bridge');
  s = Bench.setSupply(s, false); s = Bench.toggleLift(s, T(s, 'R5', 0)); s = Bench.insertMeter(s, s.doc.wires[3].id);
  s = Bench.setSupply(s, true);
  s = Bench.record(s, prefs({ fn: 'A' }), Bench.read(s, prefs({ fn: 'A' })), 1234);
  /* o montador renumera os fios ao carregar: simula um circuito salvo com outra numeração */
  const data = stored(s); data.doc.wires.forEach((w, i) => { if (data.inserted === w.id) data.inserted = 'w' + (500 + i); w.id = 'w' + (500 + i); });
  const back = Bench.load(data);
  assert.equal(Bench.signature(back.doc), Bench.signature(s.doc)); assert.equal(back.supply, true); assert.deepEqual(back.lifted, s.lifted); assert.deepEqual(back.probes, s.probes);
  assert.ok(back.inserted); assert.equal(Bench.wireLabel(back.doc, back.inserted), Bench.wireLabel(s.doc, s.inserted));
  assert.deepEqual(back.log, s.log);
  for (const fn of ['V', 'A', 'R', 'C', 'P']) assert.deepEqual(Bench.read(back, prefs({ fn })), Bench.read(s, prefs({ fn })));
});

test('sessão salva estragada é rejeitada ou limpa', () => {
  assert.throws(() => Bench.load(null)); assert.throws(() => Bench.load({ v: 2 })); assert.throws(() => Bench.load({ v: 1, source: { kind: 'draft' }, base: {}, doc: {} }));
  assert.throws(() => Bench.load({ v: 1, source: { kind: 'web' }, base: B.sample('series'), doc: B.sample('series') }));
  const s = stored(open('series'));
  s.probes = { red: '<img>', black: 'p999:0' }; s.lifted = ['x', 'p1:5']; s.inserted = 'w999'; s.target = 'zzz'; s.log = [{ at: 'x' }, null, { at: 1, status: 'ok', fn: 'V', text: '<b>', unit: 'V', badge: '', red: 'a', black: 'b', mode: 'edu' }];
  const back = Bench.load(s);
  assert.deepEqual(back.probes, { red: null, black: null }); assert.deepEqual(back.lifted, []); assert.equal(back.inserted, null); assert.equal(back.target, null); assert.equal(back.log.length, 1);
});

test('registro de leituras: limite de 30 e nada sem leitura', () => {
  let s = open('lab-basic');
  assert.throws(() => Bench.record(s, prefs(), Bench.read(s, prefs()), 1), /não há leitura/);
  s = probe(s, T(s, 'R1', 0), T(s, 'R1', 1));
  for (let i = 0; i < 40; i++) s = Bench.record(s, prefs(), Bench.read(s, prefs()), i);
  assert.equal(s.log.length, 30); assert.equal(s.log[0].at, 39); assert.equal(s.log[0].text, '12,00'); assert.equal(s.log[0].red, 'R1 terminal 1');
  assert.equal(Bench.clearLog(s).log.length, 0);
});

test('todos os exemplos da bancada abrem e todos os terminais têm nome', () => {
  for (const [key] of Bench.EXAMPLES) {
    const s = open(key); const t = Bench.terminals(s.doc);
    assert.ok(t.length >= 4, key); t.forEach(x => { assert.ok(Bench.exists(s.doc, x.key)); assert.ok(x.label && x.label !== '—'); });
  }
});

test('guia educativo: indica o próximo passo e explica com os números do motor', () => {
  let s = open('lab-basic'); let p = prefs({ fn: 'R' });
  let g = Guide.build(s, p, null, 'stopped');
  assert.match(g.next, /Desligue a fonte/);
  s = Bench.setSupply(s, false); assert.match(Guide.build(s, p, null, 'stopped').next, /vermelha/);
  s = probe(s, T(s, 'R1', 0), T(s, 'R1', 1)); assert.match(Guide.build(s, p, null, 'stopped').next, /Iniciar/);
  g = Guide.build(s, p, Bench.read(s, p), 'running'); assert.ok(g.steps.every(x => x.done)); assert.match(g.next, /Tudo pronto/);
  s = Bench.setSupply(s, true); p = prefs({ fn: 'V' });
  g = Guide.build(s, p, Bench.read(s, p), 'running');
  assert.match(g.explain.join(' '), /V = R × I = 6 Ω × 2 A = 12 V/);
  for (const fn of ['V', 'A', 'R', 'C', 'P']) for (const key of ['lab-open', 'short', 'bridge', 'parallel']) {
    let x = open(key); const keys = Bench.terminals(x.doc).map(t => t.key);
    x = probe(x, keys[0], keys[3]);
    for (const sup of [true, false]) { const y = Bench.setSupply(x, sup), q = prefs({ fn }), out = Guide.build(y, q, Bench.read(y, q), 'running'); assert.ok(out.steps.length >= 2 && out.explain.length >= 1); assert.doesNotMatch(JSON.stringify(out), /undefined|NaN|null\b/); }
  }
});

test('desenho compartilhado: o fio sob o dedo é encontrado na bancada e no montador', () => {
  const d = B.sample('series');
  for (const w of d.wires) {
    const pts = Board.route(d, w, d), mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
    assert.ok(Board.wireAt(d, mid, 9, d));
  }
  const view = Board.fit(d, 340, 380);
  assert.ok(view.scale >= 0.28 && view.scale <= 1.25); assert.equal(Board.clampScale(99), 2.5);
  assert.equal(Board.wireAt(d, { x: -500, y: -500 }, 9, d), null);
});
