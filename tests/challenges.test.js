const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../app/src/main/assets/challenges.js');
const L = require('../app/src/main/assets/network.js');
const B = require('../app/src/main/assets/builder.js');

const UNIT = { 'Ω': 1, 'kΩ': 1e3, 'MΩ': 1e6, V: 1, mV: 1e-3, kV: 1e3 };
/* Resolvedor nodal próprio dos testes (ponto flutuante), sem usar nenhum motor do aplicativo. */
function nodal(components, ground) {
  const nodes = [...new Set(components.flatMap(c => [c.a, c.b]))].filter(n => n !== ground), V = components.filter(c => c.type === 'V');
  const size = nodes.length + V.length, A = Array.from({ length: size }, () => Array(size + 1).fill(0)), ix = n => nodes.indexOf(n);
  components.forEach(c => {
    const i = ix(c.a), j = ix(c.b), v = c.value * (UNIT[c.unit] || 1);
    if (c.type === 'R') { if (i >= 0) A[i][i] += 1 / v; if (j >= 0) A[j][j] += 1 / v; if (i >= 0 && j >= 0) { A[i][j] -= 1 / v; A[j][i] -= 1 / v; } }
    else if (c.type === 'V') { const k = nodes.length + V.indexOf(c); if (i >= 0) { A[i][k] += 1; A[k][i] += 1; } if (j >= 0) { A[j][k] -= 1; A[k][j] -= 1; } A[k][size] = v; }
    else throw new Error('tipo não previsto ' + c.type);
  });
  for (let c = 0; c < size; c++) {
    let best = c; for (let r = c + 1; r < size; r++) if (Math.abs(A[r][c]) > Math.abs(A[best][c])) best = r;
    [A[c], A[best]] = [A[best], A[c]];
    for (let r = 0; r < size; r++) if (r !== c && A[r][c]) { const k = A[r][c] / A[c][c]; for (let j = c; j <= size; j++) A[r][j] -= k * A[c][j]; }
  }
  const x = A.map((r, i) => r[size] / r[i]), volt = n => n === ground ? 0 : x[ix(n)];
  return { volt, source: name => -x[nodes.length + name], items: components.map(c => { const u = volt(c.a) - volt(c.b); return { u, i: c.type === 'R' ? u / (c.value * (UNIT[c.unit] || 1)) : -x[nodes.length + V.indexOf(c)] }; }) };
}
/* transforma a árvore série/paralelo em rede de nós, também sem usar o aplicativo */
function netlist(circuit) {
  if (circuit.kind === 'network') return circuit.input.components.slice();
  const tree = circuit.kind === 'mixed' ? circuit.input.tree : { type: circuit.kind, items: circuit.input.resistors.map(x => ({ type: 'R', ...x })) };
  const out = []; let next = 0;
  (function walk(n, a, b) {
    if (n.type === 'R') out.push({ type: 'R', a, b, value: n.value, unit: n.unit || 'Ω' });
    else if (n.type === 'parallel') n.items.forEach(k => walk(k, a, b));
    else { let from = a; n.items.forEach((k, i) => { const to = i === n.items.length - 1 ? b : 'n' + (++next); walk(k, from, to); from = to; }); }
  })(tree, 'top', 'gnd');
  out.push({ type: 'V', a: 'top', b: 'gnd', value: circuit.input.source, unit: 'V' });
  return out;
}
function expected(q) {
  const comps = netlist(q.circuit), c = q.circuit;
  if (c.kind === 'network') {
    if (c.input.mode === 'req') { const [a, b] = c.input.terminals, s = nodal(comps.concat({ type: 'V', a, b, value: 1, unit: 'V' }), b); return 1 / s.items.at(-1).i; }
    const ground = q.solved.ground, s = nodal(comps, ground);
    if (/^N/.test(q.key)) return s.volt(q.key.slice(1));
    const index = (type, n) => comps.map((x, i) => [x, i]).filter(p => p[0].type === type)[n - 1][1];
    const m = q.key.match(/^(IR|PR|JV)(\d+)$/), it = s.items[index(m[1] === 'JV' ? 'V' : 'R', +m[2])];
    return m[1] === 'PR' ? it.u * it.i : it.i;
  }
  const s = nodal(comps, 'gnd'), r = s.items.slice(0, -1), src = s.items.at(-1);
  if (q.key === 'Req') return c.input.source / src.i;
  if (q.key === 'I') return src.i;
  if (q.key === 'P') return c.input.source * src.i;
  const k = q.key[0], n = +q.key.slice(1);
  return k === 'V' ? r[n].u : k === 'I' ? r[n].i : r[n].u * r[n].i;
}
const near = (a, b, t = 1e-7) => assert.ok(Math.abs(a - b) <= Math.abs(b) * t + 1e-12, `${a} != ${b}`);

test('desafios: 6.000 questões numéricas conferidas por um resolvedor independente', () => {
  let n = 0; const keys = new Set();
  for (const level of [1, 2, 3, 4]) for (const type of ['req', 'current', 'voltage', 'power', 'mixed']) for (let seed = 1; seed <= 300; seed++) {
    const q = C.generate(level, type, seed);
    assert.ok(Math.abs(q.answer) > 1e-9, q.id);
    near(q.answer, expected(q));
    assert.ok(C.check(q, q.answer) && C.check(q, q.answer * 1.009) && !C.check(q, q.answer * 1.02) && !C.check(q, -q.answer) && !C.check(q, NaN) && !C.check(q, q.answer * 1000), q.id);
    const kind = q.key.replace(/[0-9A-P]+$/, m => (q.circuit.kind === 'network' ? '' : ''));
    if (type === 'req') assert.equal(q.key, 'Req'); if (type === 'power') assert.equal(q.unit, 'W'); if (type === 'current') assert.equal(q.unit, 'A'); if (type === 'voltage') assert.equal(q.unit, 'V');
    if (type === 'mixed') assert.equal(q.circuit.kind, 'mixed');
    keys.add(kind); n++;
  }
  assert.equal(n, 6000);
});
test('desafios: a mesma semente gera a mesma questão; sementes diferentes variam', () => {
  for (const level of [1, 2, 3, 4]) for (const [type] of C.TYPES) {
    const a = C.generate(level, type, 77), b = C.generate(level, type, 77);
    assert.deepEqual([a.circuit, a.key, a.answer, a.error && a.error.shown], [b.circuit, b.key, b.answer, b.error && b.error.shown]);
    const seen = new Set(); for (let s = 1; s <= 40; s++) seen.add(JSON.stringify(C.generate(level, type, s).circuit));
    assert.ok(seen.size >= 20, level + type + seen.size);
  }
});
test('desafios: dificuldade cresce e o especialista usa análise nodal', () => {
  const size = c => c.kind === 'network' ? c.input.components.length : netlist(c).length - 1;
  for (let s = 1; s <= 100; s++) {
    assert.equal(size(C.generate(1, 'current', s).circuit), 2);
    assert.ok(size(C.generate(3, 'current', s).circuit) >= 4);
    assert.equal(C.generate(4, 'current', s).circuit.kind, 'network');
    assert.equal(C.generate(4, 'req', s).circuit.input.mode, 'req');
    assert.ok(size(C.generate(4, 'mixed', s).circuit) >= 6);
  }
});
/* Refaz a conta CORRETA de cada passo mostrado, a partir dos valores mostrados nos passos anteriores. */
test('desafios "identificar o erro": 2.000 resoluções com exatamente um passo errado, no índice indicado', () => {
  const where = new Set(), whys = new Set();
  for (const level of [1, 2, 3, 4]) for (let seed = 1; seed <= 500; seed++) {
    const q = C.generate(level, 'error', seed), e = q.error, raw = e.raw;
    const value = (a, list) => a.step === undefined ? a.given : list[a.step].value;
    const bad = e.shown.map((s, i) => { const right = C.ops[raw[i].op](raw[i].args.map(a => value(a, e.shown))); return Math.abs(right - s.value) > Math.abs(right) * 1e-9 + 1e-12 ? i : -1; }).filter(i => i >= 0);
    assert.deepEqual(bad, [e.errorIndex], q.id);
    e.correct.forEach((s, i) => near(s.value, C.ops[raw[i].op](raw[i].args.map(a => value(a, e.correct)))));
    assert.ok(Math.abs(e.shown[e.errorIndex].value - e.correct[e.errorIndex].value) > Math.abs(e.correct[e.errorIndex].value) * 0.049, 'o erro precisa ser perceptível ' + q.id);
    assert.notEqual(e.shown[e.errorIndex].text, e.correct[e.errorIndex].text);
    for (let i = 0; i < e.errorIndex; i++) assert.equal(e.shown[i].text, e.correct[i].text);
    // a resolução correta concorda com o resolvedor independente
    const s = nodal(netlist(q.circuit), 'gnd'), src = s.items.at(-1);
    near(e.correct.find(x => x.name === 'Req').value, q.circuit.input.source / src.i); near(e.correct.find(x => x.name === 'I').value, src.i);
    const power = e.correct.find(x => /^P de R\d+$/.test(x.name));
    if (power) { const it = s.items[+power.name.slice(6) - 1]; near(power.value, it.u * it.i); }
    assert.ok(C.check(q, e.errorIndex) && !C.check(q, e.errorIndex + 1) && !C.check(q, String(e.errorIndex)));
    where.add(e.errorIndex); whys.add(e.why);
  }
  assert.ok(where.size >= 6); assert.ok(whys.size >= 7, String(whys.size));
});
test('desafios: pontuação, XP, sequência e bônus', () => {
  let s = C.blank();
  const play = (level, type, seed, how) => { s = C.start(s, level, type, seed).state; const q = C.generate(level, type, seed); const ans = how === 'right' ? (type === 'error' ? q.error.errorIndex : q.answer) : (type === 'error' ? (q.error.errorIndex + 1) % q.error.shown.length : q.answer * 2); const r = C.finish(s, s.pending, how === 'skip' ? 'skip' : 'answer', how === 'skip' ? null : ans, 1000); s = r.state; return r; };
  const gains = []; for (let i = 0; i < 8; i++) gains.push(play(1, 'req', i + 1, 'right').entry.points);
  assert.deepEqual(gains, [10, 11, 12, 13, 14, 15, 15, 15]); assert.equal(s.score, 105); assert.equal(s.xp, 80); assert.equal(s.streak, 8); assert.equal(s.best, 8);
  let r = play(2, 'current', 3, 'wrong'); assert.equal(r.result, 'wrong'); assert.equal(r.entry.points, 0); assert.equal(s.streak, 0); assert.equal(s.xp, 80); assert.equal(s.best, 8);
  assert.equal(play(4, 'error', 5, 'right').entry.points, 50); assert.equal(play(3, 'power', 5, 'right').entry.points, 39); assert.equal(s.streak, 2);
  r = play(1, 'voltage', 9, 'skip'); assert.equal(r.result, 'skip'); assert.equal(s.streak, 0);
  assert.equal(s.answered, 11); assert.equal(s.right, 10); assert.equal(s.history.length, 12); assert.deepEqual(s.stats['1:req'], [8, 8]); assert.deepEqual(s.stats['2:current'], [0, 1]); assert.equal(s.stats['1:voltage'], undefined);
});
test('desafios: níveis do jogador e subida de nível', () => {
  assert.deepEqual([1, 2, 3, 4, 5].map(C.xpForLevel), [0, 100, 300, 600, 1000]);
  assert.equal(C.playerLevel(0).level, 1); assert.equal(C.playerLevel(99).level, 1); assert.equal(C.playerLevel(100).level, 2); assert.equal(C.playerLevel(299).level, 2); assert.equal(C.playerLevel(300).level, 3); assert.equal(C.playerLevel(1000).level, 5);
  assert.deepEqual(C.playerLevel(150), { level: 2, into: 50, need: 200, next: 300 });
  let s = C.blank(); s.xp = 95; s = C.start(s, 1, 'req', 1).state; const r = C.finish(s, s.pending, 'answer', C.generate(1, 'req', 1).answer); assert.equal(r.levelUp, 2);
});
test('desafios: não pontua duas vezes; trocar de desafio conta como pulado; histórico limitado e dados restaurados', () => {
  let s = C.start(C.blank(), 1, 'req', 1).state; const pending = s.pending, q = C.generate(1, 'req', 1);
  s = C.finish(s, pending, 'answer', q.answer).state;
  assert.throws(() => C.finish(s, pending, 'answer', q.answer), /já foi encerrado/);
  let t = C.start(s, 1, 'req', 2).state; const sw = C.start(t, 2, 'power', 3);
  assert.ok(sw.skipped); assert.equal(sw.state.streak, 0); assert.equal(sw.state.history[0].result, 'skip');
  assert.throws(() => C.finish(sw.state, t.pending, 'answer', 1), /já foi encerrado/);
  for (let i = 0; i < 130; i++) { s = C.start(s, 1, 'req', i).state; s = C.finish(s, s.pending, 'skip').state; }
  assert.equal(s.history.length, 100);
  assert.deepEqual(C.restore(JSON.parse(JSON.stringify(s))), s);
  assert.deepEqual(C.restore(null), C.blank()); assert.deepEqual(C.restore({ v: 9 }), C.blank());
  const dirty = C.restore({ v: 1, xp: -5, score: 'x', history: [null, { level: 9, type: 'req', seed: 1 }], pending: { level: 1, type: 'nada', seed: 1 } });
  assert.equal(dirty.xp, 0); assert.equal(dirty.score, 0); assert.deepEqual(dirty.history, []); assert.equal(dirty.pending, null);
});
test('desafios: todo circuito de desafio abre no montador com a mesma solução', () => {
  let n = 0;
  for (const level of [1, 2, 3, 4]) for (const [type] of C.TYPES) for (let seed = 1; seed <= 30; seed++) {
    const q = C.generate(level, type, seed), d = C.toBuilder(q).doc, s = B.simulate(d);
    assert.equal(s.status, 'ok', q.id); assert.ok(s.checks.every(c => c.ok));
    d.wires.forEach(w => B.route(d, w)); n++;
  }
  assert.equal(n, 720);
});
