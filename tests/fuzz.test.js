const test = require('node:test');
const assert = require('node:assert/strict');
const B = require('../app/src/main/assets/builder.js');
const Bench = require('../app/src/main/assets/bench.js');
const M = require('../app/src/main/assets/meter.js');
const Guide = require('../app/src/main/assets/guide.js');

const rnd = seed => () => (seed = (seed * 48271) % 2147483647) / 2147483647;
function randomDoc(r) {
  let d = B.create(); const n = 2 + Math.floor(r() * 7);
  for (let i = 0; i < n; i++) {
    const type = i === 0 ? 'V' : ['R', 'R', 'R', 'R', 'S', 'J', 'V'][Math.floor(r() * 7)];
    const extra = type === 'R' ? { value: 1 + Math.floor(r() * 900), unit: ['Ω', 'kΩ', 'MΩ'][Math.floor(r() * 3)] } : type === 'V' ? { value: 1 + Math.floor(r() * 48), unit: ['V', 'mV', 'kV'][Math.floor(r() * 3)] } : type === 'S' ? { closed: r() < 0.6 } : {};
    d = B.addPart(d, type, 5 + Math.floor(r() * 50), 5 + Math.floor(r() * 50), extra).doc;
  }
  const w = n + Math.floor(r() * n);
  for (let i = 0; i < w; i++) { const a = d.parts[Math.floor(r() * n)], b = d.parts[Math.floor(r() * n)]; try { d = B.connect(d, [a.id, a.type === 'J' ? 0 : Math.floor(r() * 2)], [b.id, b.type === 'J' ? 0 : Math.floor(r() * 2)]); } catch (e) { /* ligação repetida */ } }
  return d;
}

test('uso aleatório da bancada: nunca há número sem leitura válida, e nada quebra', () => {
  const r = rnd(20261129), seen = {}; let reads = 0, restored = 0;
  for (let t = 0; t < 1200; t++) {
    const doc = randomDoc(r), before = JSON.stringify(doc);
    let s = Bench.open({ kind: 'draft' }, doc);
    for (let n = 0; n < 20; n++) {
      const keys = Bench.terminals(s.doc).map(x => x.key), pick = () => keys[Math.floor(r() * keys.length)], roll = r();
      if (roll < 0.30) s = Bench.setProbe(Bench.setProbe(s, 'red', pick()), 'black', pick());
      else if (roll < 0.45 && s.doc.wires.length) s = Bench.insertMeter(s, s.doc.wires[Math.floor(r() * s.doc.wires.length)].id);
      else if (roll < 0.55) { const k = pick(); if (Bench.liftable(s.doc, k)) s = Bench.toggleLift(s, k); }
      else if (roll < 0.68) s = Bench.setSupply(s, !s.supply);
      else if (roll < 0.75) { const sw = s.doc.parts.filter(p => p.type === 'S'); if (sw.length) s = Bench.toggleSwitch(s, sw[0].id); }
      else if (roll < 0.78) s = Bench.swapProbes(s);
      else if (roll < 0.80) s = Bench.clearProbes(s);
      else if (roll < 0.82) s = Bench.reset(s);
      const prefs = Bench.settings({ mode: r() < 0.5 ? 'edu' : 'adv', fn: 'VARCP'[Math.floor(r() * 5)], counts: M.COUNTS[Math.floor(r() * 4)], range: { V: r() < 0.5 ? 'auto' : Math.floor(r() * 5), A: r() < 0.5 ? 'auto' : Math.floor(r() * 6), R: r() < 0.5 ? 'auto' : Math.floor(r() * 7) }, rv: r() < 0.3 ? 1e7 : 0, ra: r() < 0.3 ? 2 : 0, threshold: 1 + r() * 100, tolerance: r() < 0.3 });
      const q = Bench.read(s, prefs); reads++;
      seen[q.fn + ':' + q.status] = (seen[q.fn + ':' + q.status] || 0) + 1;
      const context = () => JSON.stringify([q, s.doc, s.probes, s.inserted, s.lifted, s.supply]);
      if (q.status === 'ok') { assert.ok(Number.isFinite(q.value), context()); assert.match(q.text, q.fn === 'P' ? /^(< )?\d+(\.\d{3})*(,\d+)?$/ : /^−?\d+(,\d+)?$/, context()); }
      else if (q.status === 'open' && q.fn === 'A') { assert.equal(q.value, 0, context()); assert.match(q.text, /^0(,0+)?$/, context()); }
      else {
        assert.ok([M.DASH, 'OL', 'ERR'].includes(q.text), context()); assert.ok(q.message, context());
        if (q.status !== 'overload') assert.equal(q.value, null, context());
      }
      for (const run of ['stopped', 'running', 'paused']) { const g = Guide.build(s, prefs, run === 'stopped' ? null : q, run); assert.ok(g.next && g.steps.length && g.explain.length); }
      if (q.status !== 'waiting') s = Bench.record(s, prefs, q, n);
      if (n === 19) { const back = Bench.load(JSON.parse(JSON.stringify(s))); assert.deepEqual(Bench.read(back, prefs), Bench.read(s, prefs), context()); assert.equal(back.log.length, s.log.length); restored++; }
    }
    assert.equal(JSON.stringify(doc), before, 'o circuito de origem não muda');
  }
  for (const k of ['V:ok', 'V:invalid', 'V:error', 'A:ok', 'A:open', 'A:invalid', 'A:overload', 'R:ok', 'R:open', 'R:invalid', 'C:ok', 'C:open', 'C:invalid', 'P:ok', 'P:invalid']) assert.ok(seen[k] > 0, 'caso não exercitado: ' + k + ' ' + JSON.stringify(seen));
  console.log('# leituras aleatórias:', reads, 'sessões restauradas:', restored);
});
