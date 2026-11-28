const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../app/src/main/assets/network.js');
const B = require('../app/src/main/assets/builder.js');
const near = (a, b, t = 1e-9, scale = 0) => assert.ok(Math.abs(a - b) <= Math.max(Math.abs(b), scale) * t + 1e-15, `${a} != ${b}`);
const rnd = seed => () => (seed = (seed * 48271) % 2147483647) / 2147483647;
function make() {
  let d = B.create(); const id = {};
  return {
    put(k, type, extra = {}) { const r = B.addPart(d, type, 10, 10, extra); d = r.doc; id[k] = r.id; return this; },
    link(a, i, b, j) { d = B.connect(d, [id[a], i], [id[b], j]); return this; },
    get doc() { return d; }, set doc(x) { d = x; }, id
  };
}
const res = (s, c, k) => s.results[c.id[k]];
const codes = s => s.issues.map(i => i.code);
const ok = s => assert.ok(s.status === 'ok' && s.checks.every(c => c.ok), JSON.stringify([s.status, s.checks, s.issues]));

test('montador: modelo de dados (adicionar, mover, girar, excluir, valores)', () => {
  let { doc, id } = B.addPart(B.create(), 'R', 10, 10);
  assert.deepEqual([B.terminal(B.find(doc, id), 0), B.terminal(B.find(doc, id), 1)], [{ x: 8, y: 10 }, { x: 12, y: 10 }]);
  doc = B.rotatePart(doc, id); assert.deepEqual(B.terminal(B.find(doc, id), 0), { x: 10, y: 8 });
  doc = B.rotatePart(B.rotatePart(B.rotatePart(doc, id), id), id); assert.equal(B.find(doc, id).rot, 0);
  doc = B.movePart(doc, id, -50, 999); assert.deepEqual([B.find(doc, id).x, B.find(doc, id).y], [3, B.SIZE - 3]);
  doc = B.setValue(doc, id, 4.7, 'kΩ'); assert.equal(B.find(doc, id).value, 4.7);
  for (const bad of [0, -1, NaN, 1e13]) assert.throws(() => B.setValue(doc, id, bad, 'Ω'));
  const two = B.addPart(doc, 'R', 20, 20); assert.equal(B.find(two.doc, two.id).name, 'R2');
  let d = B.connect(two.doc, [id, 1], [two.id, 0]);
  assert.throws(() => B.connect(d, [two.id, 0], [id, 1]), /já estão/); assert.throws(() => B.connect(d, [id, 0], [id, 0]));
  assert.throws(() => B.connect(d, [id, 0], ['x', 0])); assert.throws(() => B.connect(d, [id, 2], [two.id, 1]));
  d = B.removePart(d, id); assert.equal(d.parts.length, 1); assert.equal(d.wires.length, 0);
  assert.equal(doc.parts.length, 1, 'operações não alteram o documento anterior');
});
test('montador: desfazer e refazer', () => {
  const h = B.history(B.create()); const a = B.addPart(h.get(), 'R', 5, 5); h.push(a.doc); h.push(B.movePart(h.get(), a.id, 9, 9));
  assert.equal(B.find(h.undo(), a.id).x, 5); assert.equal(h.undo().parts.length, 0); assert.equal(h.canUndo(), false);
  assert.equal(h.redo().parts.length, 1); assert.equal(B.find(h.redo(), a.id).x, 9); assert.equal(h.canRedo(), false);
  h.undo(); h.push(B.rotatePart(h.get(), a.id)); assert.equal(h.canRedo(), false);
});
test('montador: salvar e abrir preserva o circuito e rejeita dados inválidos', () => {
  const d = B.sample('bridge'); const again = B.load(JSON.parse(JSON.stringify(d)));
  assert.deepEqual(again.parts, d.parts); assert.deepEqual(again.wires.map(w => [w.a, w.b]), d.wires.map(w => [w.a, w.b]));
  assert.deepEqual(Object.values(B.simulate(again).results), Object.values(B.simulate(d).results));
  const bad = x => { const c = JSON.parse(JSON.stringify(d)); x(c); assert.throws(() => B.load(c)); };
  bad(c => c.v = 2); bad(c => c.parts[0].type = 'X'); bad(c => c.parts[0].name = '<img>'); bad(c => c.wires[0].a = ['zzz', 0]); bad(c => c.parts.find(p => p.type === 'R').value = 0);
  assert.throws(() => B.load(null));
});
test('montador: sobrepor terminais não cria ligação; só fio liga', () => {
  const c = make().put('v', 'V').put('r', 'R'); const s = B.simulate(c.doc); // mesma posição
  assert.equal(res(s, c, 'r').I, 0); assert.ok(codes(s).includes('open-terminal'));
});
test('montador: série e paralelo montados com fios', () => {
  const s = B.simulate(B.sample('series')); ok(s);
  const r = Object.values(s.results).filter(x => x.type === 'R'); r.forEach(x => near(x.I, 0.04)); near(r[0].V, 4); near(r[1].V, 8);
  const p = B.simulate(B.sample('parallel')); ok(p);
  const q = Object.values(p.results).filter(x => x.type === 'R'); q.forEach(x => near(x.V, 12)); near(q[0].I, 0.12); near(q[1].I, 0.06);
  near(Object.values(p.results).find(x => x.type === 'V').I, 0.18);
});
test('montador: ponte e duas fontes (análise nodal)', () => {
  const s = B.simulate(B.sample('bridge')); ok(s); assert.equal(s.issues.length, 0);
  const vth = 12 * (300 / 400 - 400 / 600), rth = 100 * 300 / 400 + 200 * 400 / 600;
  near(Object.values(s.results).find(x => x.name === 'R5').I, vth / (rth + 500));
  const c = make().put('v1', 'V', { value: 12 }).put('v2', 'V', { value: 6 }).put('a', 'R', { value: 100 }).put('b', 'R', { value: 300 }).put('d', 'R', { value: 200 }).put('j', 'J').put('g', 'J')
    .link('v1', 0, 'a', 0).link('a', 1, 'j', 0).link('j', 0, 'b', 0).link('b', 1, 'g', 0).link('v1', 1, 'g', 0).link('v2', 0, 'd', 0).link('d', 1, 'j', 0).link('v2', 1, 'g', 0);
  const t = B.simulate(c.doc); ok(t); near(res(t, c, 'b').V, 90 / 11); near(res(t, c, 'a').I, 21 / 550); assert.ok(res(t, c, 'v2').P < 0);
});
test('montador: interruptor aberto e fechado', () => {
  let d = B.sample('switch'); const sw = d.parts.find(p => p.type === 'S').id, r = d.parts.find(p => p.type === 'R').id;
  let s = B.simulate(d); ok(s); assert.equal(s.results[r].I, 0); near(s.results[sw].V, 12); assert.ok(codes(s).includes('open-switch'));
  d = B.toggleSwitch(d, sw); s = B.simulate(d); ok(s); near(s.results[r].I, 0.1); assert.equal(s.results[sw].V, 0); assert.equal(s.issues.length, 0);
});
test('montador: curto-circuito direto, por interruptor e entre fontes', () => {
  let d = B.sample('short'); let s = B.simulate(d);
  assert.equal(s.status, 'short'); assert.ok(codes(s).includes('short')); assert.deepEqual(s.results, {});
  const sw = d.parts.find(p => p.type === 'S').id; assert.ok(s.issues.find(i => i.code === 'short').ids.includes(sw), 'destaca o caminho');
  s = B.simulate(B.toggleSwitch(d, sw)); ok(s);
  const w = make().put('v', 'V').link('v', 0, 'v', 1); assert.equal(B.simulate(w.doc).status, 'short');
  const p = make().put('a', 'V', { value: 12 }).put('b', 'V', { value: 9 }).link('a', 0, 'b', 0).link('a', 1, 'b', 1);
  assert.equal(B.simulate(p.doc).status, 'short'); assert.ok(codes(B.simulate(p.doc)).includes('source-loop'));
});
test('montador: resistor em curto, circuito aberto, sem fonte e trechos separados', () => {
  const c = make().put('v', 'V').put('a', 'R', { value: 100 }).put('b', 'R', { value: 200 }).link('v', 0, 'a', 0).link('a', 1, 'b', 0).link('b', 1, 'v', 1).link('b', 0, 'b', 1);
  const s = B.simulate(c.doc); ok(s); assert.ok(codes(s).includes('shorted-resistor')); assert.equal(res(s, c, 'b').I, 0); near(res(s, c, 'a').I, 0.12);
  const o = make().put('v', 'V').put('a', 'R').link('v', 0, 'a', 0); const t = B.simulate(o.doc); ok(t); assert.equal(res(t, o, 'a').I, 0); assert.ok(codes(t).includes('open-circuit'));
  assert.equal(B.simulate(make().put('a', 'R').doc).status, 'nosource'); assert.equal(B.simulate(B.create()).status, 'nosource');
  const two = make().put('v', 'V', { value: 10 }).put('r', 'R', { value: 5 }).put('w', 'V', { value: 3 }).put('q', 'R', { value: 3 }).put('x', 'R').put('y', 'R')
    .link('v', 0, 'r', 0).link('r', 1, 'v', 1).link('w', 0, 'q', 0).link('q', 1, 'w', 1).link('x', 0, 'y', 0).link('x', 1, 'y', 1);
  const u = B.simulate(two.doc); ok(u); near(res(u, two, 'r').I, 2); near(res(u, two, 'q').I, 1); assert.equal(res(u, two, 'x').I, 0);
  assert.throws(() => B.toNetwork(two.doc), /separados/);
});
test('montador: 500 circuitos mistos aleatórios iguais ao motor de circuitos mistos', () => {
  const r = rnd(21);
  const tree = depth => (depth > 0 && (depth > 2 || r() < 0.55)) ? { type: 'R', value: 1 + Math.floor(r() * 999), unit: r() < 0.2 ? 'kΩ' : 'Ω' } : { type: r() < 0.5 ? 'series' : 'parallel', items: [tree(depth + 1), tree(depth + 1)] };
  let done = 0;
  while (done < 500) {
    const t = tree(0), V = 1 + Math.floor(r() * 24);
    let d; try { d = B.fromTree(t, V); } catch (e) { continue; }
    const s = B.simulate(d), m = L.mixed({ tree: t, known: 'V', source: V }); ok(s);
    const got = d.parts.filter(p => p.type === 'R').map(p => s.results[p.id]);
    assert.equal(got.length, m.items.length);
    m.items.forEach((x, i) => { near(got[i].V, x.V, 1e-9); near(got[i].I, x.I, 1e-9); });
    // a ligação com a aula (Circuito Livre) dá os mesmos valores
    const n = B.toNetwork(d), c = L.network(n.input); near(c.P, m.P);
    done++;
  }
});
test('montador: todos os exemplos carregam', () => {
  B.SAMPLES.forEach(([k]) => { const d = B.sample(k); B.load(d); B.simulate(d); });
});

/* Verificação independente: análise nodal própria em ponto flutuante (não usa o motor do aplicativo). */
function independent(doc) {
  const up = {}; const f = x => { while (up[x] && up[x] !== x) x = up[x]; return x; }; const join = (a, b) => { a = f(a); b = f(b); if (a !== b) up[a] = b; };
  doc.wires.forEach(w => join(w.a.join(':'), w.b.join(':'))); doc.parts.forEach(p => { if (p.type === 'S' && p.closed) join(p.id + ':0', p.id + ':1'); });
  const unit = { 'Ω': 1, 'kΩ': 1e3, 'MΩ': 1e6, V: 1, mV: 1e-3, kV: 1e3 };
  const el = doc.parts.filter(p => p.type === 'R' || p.type === 'V').map(p => ({ p, a: f(p.id + ':0'), b: f(p.id + ':1'), v: p.value * unit[p.unit] }));
  const nets = [...new Set(el.flatMap(e => [e.a, e.b]))], srcs = el.filter(e => e.p.type === 'V');
  const n = nets.length, m = srcs.length, size = n + m, A = Array.from({ length: size }, () => Array(size + 1).fill(0));
  el.forEach(e => { if (e.p.type !== 'R' || e.a === e.b) return; const i = nets.indexOf(e.a), j = nets.indexOf(e.b), g = 1 / e.v; A[i][i] += g; A[j][j] += g; A[i][j] -= g; A[j][i] -= g; });
  srcs.forEach((e, k) => { const i = nets.indexOf(e.a), j = nets.indexOf(e.b), r = n + k; A[i][r] += 1; A[j][r] -= 1; A[r][i] += 1; A[r][j] -= 1; A[r][size] = e.v; });
  // um terra por trecho isolado: a equação de um dos nós do trecho é redundante e vira "tensão = 0"
  const isle = {}; const g = x => { while (isle[x] && isle[x] !== x) x = isle[x]; return x; };
  el.forEach(e => { const a = g(e.a), b = g(e.b); if (a !== b) isle[a] = b; });
  const grounded = new Set();
  nets.forEach((net, i) => { if (!grounded.has(g(net))) { grounded.add(g(net)); A[i].fill(0); A[i][i] = 1; } });
  for (let c = 0; c < size; c++) {
    let best = c; for (let r = c + 1; r < size; r++) if (Math.abs(A[r][c]) > Math.abs(A[best][c])) best = r;
    [A[c], A[best]] = [A[best], A[c]];
    for (let r = 0; r < size; r++) if (r !== c && A[r][c]) { const k = A[r][c] / A[c][c]; for (let j = c; j <= size; j++) A[r][j] -= k * A[c][j]; }
  }
  const x = A.map((r, i) => r[size] / r[i]), out = {};
  el.forEach(e => { if (e.p.type === 'R') { const u = x[nets.indexOf(e.a)] - x[nets.indexOf(e.b)]; out[e.p.id] = { V: u, I: u / e.v }; } });
  return out;
}
test('montador: 600 circuitos arbitrários montados com fios obedecem Kirchhoff (comparação independente)', () => {
  const r = rnd(977); let solved = 0, shorted = 0, tries = 0;
  while (solved < 600 && tries++ < 6000) {
    const c = make(), junctions = 2 + Math.floor(r() * 4), count = junctions - 1 + Math.floor(r() * 5);
    for (let j = 0; j < junctions; j++) c.put('j' + j, 'J');
    const nodes = [...Array(junctions).keys()];
    for (let k = 0; k < count; k++) {
      const a = k < junctions - 1 ? k + 1 : Math.floor(r() * junctions), b = k < junctions - 1 ? Math.floor(r() * (k + 1)) : (a + 1 + Math.floor(r() * (junctions - 1))) % junctions;
      const type = k === 0 || r() < 0.15 ? 'V' : 'R';
      c.put('e' + k, type, type === 'V' ? { value: 1 + Math.floor(r() * 24) } : { value: 10 + Math.floor(r() * 990) }).link('e' + k, 0, 'j' + nodes[a], 0).link('e' + k, 1, 'j' + nodes[b], 0);
    }
    const s = B.simulate(c.doc);
    if (s.status === 'short') { shorted++; continue; }
    ok(s);
    const ref = independent(c.doc);
    for (const [id, x] of Object.entries(ref)) { near(s.results[id].V, x.V, 1e-5, 1e-3); near(s.results[id].I, x.I, 1e-5, 1e-6); }
    solved++;
  }
  assert.equal(solved, 600); assert.ok(shorted > 0);
});
test('montador: circuitos do Circuito Livre abrem no montador com os mesmos resultados', () => {
  const r = rnd(4242); let done = 0;
  const check = input => {
    const d = B.fromNetwork(input), s = B.simulate(d), n = L.network(input); ok(s);
    const got = d.parts.filter(p => p.type !== 'J'); // mesma ordem dos componentes
    n.items.forEach((x, i) => near(Math.abs(s.results[got[i].id].I), Math.abs(x.I), 1e-9, 1e-9));
  };
  for (const level of [1, 2, 3]) for (let i = 0; i < 100; i++) { const q = L.networkChallenge(level, r); if (q.input.mode !== 'req' && q.input.components.every(c => c.type !== 'I') && q.input.components.some(c => c.type === 'V')) { check(q.input); done++; } }
  assert.ok(done >= 60, String(done));
});
test('montador: fios não passam por cima das peças nos exemplos e no caso que parecia curto', () => {
  const clean = d => d.wires.forEach(w => assert.equal(B.obstruction(d, B.route(d, w)), 0, JSON.stringify([w, B.route(d, w)])));
  B.SAMPLES.forEach(([k]) => clean(B.sample(k)));
  clean(B.fromTree({ type: 'series', items: [{ type: 'R', value: 1 }, { type: 'parallel', items: [{ type: 'R', value: 2 }, { type: 'R', value: 3 }, { type: 'R', value: 4 }] }] }, 9));
  let a = B.addPart(B.create(), 'V', 9, 15), b = B.addPart(a.doc, 'R', 11, 7, { rot: 1 });
  let d = B.connect(B.connect(b.doc, [a.id, 0], [b.id, 0]), [b.id, 1], [a.id, 1]); clean(d);
  d.wires.forEach(w => { const r = B.route(d, w); assert.deepEqual(r[0], B.terminal(B.find(d, w.a[0]), w.a[1])); assert.deepEqual(r.at(-1), B.terminal(B.find(d, w.b[0]), w.b[1])); r.slice(1).forEach((c, i) => assert.ok(c.x === r[i].x || c.y === r[i].y)); });
});
