const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../app/src/main/assets/sim.js');
const L = require('../app/src/main/assets/network.js');
const N = L.nodal;
const q = x => N.exact(x);
const R = (id, a, b, v) => ({ id, kind: 'R', a, b, q: q(v) });
const V = (id, a, b, v) => ({ id, kind: 'V', a, b, q: q(v) });
const near = (a, b, t = 1e-6) => assert.ok(Math.abs(a - b) <= t * Math.max(1, Math.abs(b)), `${a} != ${b}`);
const rnd = seed => () => (seed = (seed * 48271) % 2147483647) / 2147483647;

test('motor: fonte e resistor, série e paralelo', () => {
  let s = S.solve([V('v', 'a', 'g', 12), R('r', 'a', 'g', 6)]);
  assert.equal(s.elements.r.V, 12); assert.equal(s.elements.r.I, 2); assert.equal(s.elements.v.I, 2); assert.equal(s.elements.r.P, 24); assert.equal(s.elements.r.branch, 'live');
  assert.equal(s.voltage('a', 'g').value, 12); assert.equal(s.voltage('g', 'a').value, -12);
  s = S.solve([V('v', 'a', 'g', 12), R('1', 'a', 'm', 100), R('2', 'm', 'g', 200)]);
  near(s.elements[1].V, 4); near(s.elements[2].V, 8); near(s.elements.v.I, 0.04);
  s = S.solve([V('v', 'a', 'g', 12), R('1', 'a', 'g', 100), R('2', 'a', 'g', 200)]);
  near(s.elements.v.I, 0.18); assert.deepEqual(s.checks, { kcl: true, kvl: true, power: true });
});
test('motor: ramo interrompido, equilíbrio, resistor em curto e pontos sem ligação', () => {
  const s = S.solve([V('v', 'a', 'g', 12), R('load', 'a', 'g', 6), R('dead', 'g', 'x', 5), R('loop1', 'a', 'y', 5), R('loop2', 'y', 'a', 7), R('shorted', 'a', 'a', 3), R('far', 'p', 'k', 1)]);
  assert.equal(s.elements.dead.branch, 'open'); assert.equal(s.elements.dead.I, 0);
  assert.equal(s.elements.loop1.branch, 'open', 'malha pendurada por um só ponto não recebe corrente');
  assert.equal(s.elements.shorted.branch, 'short'); assert.equal(s.elements.far.branch, 'open');
  assert.equal(S.solve([V('v', 'a', 'g', 12), R('r', 'x', 'g', 6)]).elements.v.branch, 'open', 'fonte sem caminho de volta também é ramo aberto');
  assert.equal(S.solve([V('v', 'a', 'g', 12)]).elements.v.branch, 'open');
  assert.equal(s.voltage('a', 'p').state, 'floating'); assert.equal(s.voltage('a', 'zzz').state, 'floating'); assert.equal(s.voltage('zzz', 'zzz').value, 0);
  const b = S.solve([V('v', 'a', 'g', 10), R('1', 'a', 'm', 100), R('2', 'a', 'n', 200), R('3', 'm', 'g', 300), R('4', 'n', 'g', 600), R('mid', 'm', 'n', 50)]);
  assert.equal(b.elements.mid.I, 0); assert.equal(b.elements.mid.branch, 'zero', 'ponte equilibrada não é circuito aberto');
});
test('motor: sem solução e indeterminado são casos diferentes', () => {
  const short = S.solve([V('v', 'a', 'a', 12), R('r', 'a', 'a', 6)]);
  assert.equal(short.islands[0].status, 'no-solution'); assert.equal(short.conflicts[0].code, 'shorted-source'); assert.equal(short.elements.r.state, 'no-solution'); assert.equal(short.voltage('a', 'a').state, 'no-solution');
  const diff = S.solve([V('v1', 'a', 'g', 12), V('v2', 'a', 'g', 9), R('r', 'a', 'g', 6), V('w', 'c', 'd', 5), R('s', 'c', 'd', 5)]);
  assert.equal(diff.conflicts[0].code, 'source-conflict'); assert.equal(diff.voltage('a', 'g').state, 'no-solution');
  assert.equal(diff.elements.s.I, 1, 'a parte separada continua resolvida');
  const equal = S.solve([V('v1', 'a', 'g', 12), V('v2', 'a', 'g', 12), R('r', 'a', 'g', 6)]);
  assert.equal(equal.islands[0].status, 'indeterminate'); assert.equal(equal.elements.r.I, 2); assert.equal(equal.voltage('a', 'g').value, 12);
  for (const id of ['v1', 'v2']) { assert.equal(equal.elements[id].state, 'indeterminate'); assert.equal(equal.elements[id].I, null); assert.equal(equal.elements[id].P, null); }
});
test('motor: recusa componente sem modelo (capacitor, diodo etc.)', () => {
  for (const kind of ['C', 'L', 'D', 'LED', 'NPN', 'PNP', 'toString']) { assert.equal(S.supports(kind), false); assert.throws(() => S.solve([{ id: 'x', kind, a: 'a', b: 'b', q: q(1) }]), /sem modelo/); }
  assert.deepEqual(Object.keys(S.MODELS), ['R', 'V']);
  assert.throws(() => S.solve([R('r', 'a', 'b', 1), R('r', 'a', 'b', 1)]));
  assert.throws(() => S.solve([R('r', 'a', 'b', 0)]));
});

/* Classificação conferida por álgebra linear independente (forma escalonada em ponto flutuante):
   - sem solução: o sistema nodal é contraditório;
   - indeterminado: a incógnita (corrente da fonte) fica livre no espaço nulo. */
function rref(M, cols) {
  const piv = []; let row = 0;
  for (let c = 0; c < cols && row < M.length; c++) {
    let best = row; for (let r = row + 1; r < M.length; r++) if (Math.abs(M[r][c]) > Math.abs(M[best][c])) best = r;
    if (Math.abs(M[best][c]) < 1e-9) continue;
    [M[row], M[best]] = [M[best], M[row]]; const d = M[row][c]; M[row] = M[row].map(v => v / d);
    for (let r = 0; r < M.length; r++) if (r !== row && Math.abs(M[r][c]) > 0) { const k = M[r][c]; M[r] = M[r].map((v, j) => v - k * M[row][j]); }
    piv.push(c); row++;
  }
  return { piv, rank: row };
}
function reference(elements) {
  const parent = {}; const f = x => { while (parent[x] !== undefined && parent[x] !== x) x = parent[x]; return x; };
  elements.forEach(e => { const a = f(e.a), b = f(e.b); if (a !== b) parent[a] = b; });
  const roots = [...new Set(elements.map(e => f(e.a)))];
  return roots.map(root => {
    const els = elements.filter(e => f(e.a) === root), nodes = [...new Set(els.flatMap(e => [e.a, e.b]))], vs = els.filter(e => e.kind === 'V');
    const free = nodes.slice(1), ni = n => free.indexOf(n), cols = free.length + vs.length, rows = [];
    free.forEach(n => {
      const row = Array(cols + 1).fill(0);
      els.forEach(e => {
        if (e.kind === 'R' && e.a !== e.b) { const g = 1 / e.num; if (e.a === n) { row[ni(n)] += g; if (ni(e.b) >= 0) row[ni(e.b)] -= g; } if (e.b === n) { row[ni(n)] += g; if (ni(e.a) >= 0) row[ni(e.a)] -= g; } }
        if (e.kind === 'V') { const k = free.length + vs.indexOf(e); if (e.a === n) row[k] -= 1; if (e.b === n) row[k] += 1; }
      });
      rows.push(row);
    });
    vs.forEach(e => { const row = Array(cols + 1).fill(0); if (ni(e.a) >= 0) row[ni(e.a)] += 1; if (ni(e.b) >= 0) row[ni(e.b)] -= 1; row[cols] = e.num; rows.push(row); });
    const M = rows.map(r => r.slice()), { piv } = rref(M, cols);
    const contradiction = M.some(r => r.slice(0, cols).every(v => Math.abs(v) < 1e-7) && Math.abs(r[cols]) > 1e-7);
    const freeCols = [...Array(cols).keys()].filter(c => !piv.includes(c));
    const undetermined = c => freeCols.includes(c) || freeCols.some(fc => { const r = piv.indexOf(c); return r >= 0 && Math.abs(M[r][fc]) > 1e-7; });
    const value = c => { const r = piv.indexOf(c); return r >= 0 ? M[r][cols] : 0; };
    return { els, nodes, vs, contradiction, free, ni, undetermined, value };
  });
}
test('motor: 4.000 redes aleatórias (com malhas de fontes e condutores de medição) iguais à álgebra independente', () => {
  const r = rnd(20261129); const seen = { ok: 0, indeterminate: 0, 'no-solution': 0, unknownCurrents: 0, openBranches: 0 };
  for (let t = 0; t < 4000; t++) {
    const nodes = 1 + Math.floor(r() * 6), count = 1 + Math.floor(r() * 9), els = [];
    for (let k = 0; k < count; k++) {
      const a = 'n' + Math.floor(r() * nodes), b = r() < 0.06 ? a : 'n' + Math.floor(r() * nodes);
      const isV = r() < 0.34, value = isV ? [0, 5, 5, 10, -5, 15][Math.floor(r() * 6)] : 1 + Math.floor(r() * 90);
      els.push(Object.assign((isV ? V : R)('e' + k, a, b, value), { num: value }));
    }
    const s = S.solve(els), refs = reference(els);
    assert.ok(s.checks.kcl && s.checks.kvl && s.checks.power, JSON.stringify(els.map(e => [e.kind, e.a, e.b, e.num])));
    refs.forEach(ref => {
      const island = s.islands[s.islandOf[ref.nodes[0]]];
      const sourceUnknown = ref.vs.map((e, i) => ref.undetermined(ref.free.length + i));
      const expected = ref.contradiction ? 'no-solution' : sourceUnknown.some(Boolean) ? 'indeterminate' : 'ok';
      assert.equal(island.status, expected, JSON.stringify(ref.els.map(e => [e.kind, e.a, e.b, e.num])));
      seen[expected]++;
      if (expected === 'no-solution') return;
      /* tensões entre quaisquer dois nós */
      const pot = n => ref.ni(n) < 0 ? 0 : ref.value(ref.ni(n));
      ref.nodes.forEach(a => ref.nodes.forEach(b => near(s.voltage(a, b).value, pot(a) - pot(b))));
      ref.vs.forEach((e, i) => {
        const got = s.elements[e.id];
        assert.equal(got.state === 'indeterminate', sourceUnknown[i], 'determinação da corrente em ' + e.id + JSON.stringify(ref.els.map(x => [x.id, x.kind, x.a, x.b, x.num])));
        if (sourceUnknown[i]) { seen.unknownCurrents++; assert.equal(got.I, null); } else near(got.I, ref.value(ref.free.length + i));
      });
      ref.els.filter(e => e.kind === 'R').forEach(e => near(s.elements[e.id].I, (pot(e.a) - pot(e.b)) / e.num));
    });
  }
  assert.ok(seen.ok > 500 && seen.indeterminate > 100 && seen['no-solution'] > 300 && seen.unknownCurrents > 100, JSON.stringify(seen));
});
test('motor: "ramo aberto" coincide com corrente estruturalmente nula (valores genéricos)', () => {
  const r = rnd(7); let open = 0, live = 0;
  for (let t = 0; t < 1500; t++) {
    const nodes = 2 + Math.floor(r() * 5), els = [V('src', 'n0', 'n1', 1000003)];
    const count = 1 + Math.floor(r() * 8);
    for (let k = 0; k < count; k++) { const a = Math.floor(r() * nodes), b = (a + 1 + Math.floor(r() * (nodes - 1))) % nodes; els.push(R('r' + k, 'n' + a, 'n' + b, 1000 + Math.floor(r() * 900000))); }
    const s = S.solve(els);
    els.forEach(e => { const x = s.elements[e.id]; if (x.branch === 'open') { assert.equal(x.I, 0); open++; } else { assert.equal(x.branch, 'live', JSON.stringify(els.map(y => [y.id, y.a, y.b]))); assert.notEqual(x.I, 0); live++; } });
  }
  assert.ok(open > 300 && live > 300, open + ' ' + live);
});

test('soluções guardadas: mesma rede reaproveita; qualquer diferença elétrica recalcula', () => {
  const S = require('../app/src/main/assets/sim.js'), N = require('../app/src/main/assets/network.js').nodal;
  const net = (r, e = 12, b = 'n2') => [{ id: 'V1', kind: 'V', a: 'n1', b: 'n0', q: N.exact(e) }, { id: 'R1', kind: 'R', a: 'n1', b, q: N.exact(r) }, { id: 'R2', kind: 'R', a: 'n2', b: 'n0', q: N.exact(6) }];
  const first = S.cached(net(6));
  assert.equal(S.cached(net(6)), first);
  assert.equal(first.elements.R1.I, 1);
  for (const [other, current] of [[net(18), 0.5], [net(6, 24), 2], [net(6, 12, 'n9'), 0], [net(6.000001), 12 / 12.000001]]) {
    const got = S.cached(other);
    assert.notEqual(got, first);
    assert.ok(Math.abs(got.elements.R1.I - current) < 1e-12);
    assert.deepEqual(got.elements, S.solve(other).elements);
  }
  for (let k = 0; k < 30; k++) assert.ok(Math.abs(S.cached(net(100 + k)).elements.R1.I - 12 / (106 + k)) < 1e-12);
  assert.deepEqual(S.cached(net(6)).elements, first.elements);
});
