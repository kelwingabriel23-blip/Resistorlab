const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../app/src/main/assets/decoder.js');

/* Tabela escrita de novo, de forma independente, a partir da norma IEC 60062:2016. */
const NAMES = ['black', 'brown', 'red', 'orange', 'yellow', 'green', 'blue', 'violet', 'grey', 'white'];
const MULT = { black: 1, brown: 10, red: 100, orange: 1e3, yellow: 1e4, green: 1e5, blue: 1e6, violet: 1e7, grey: 1e8, white: 1e9, gold: 0.1, silver: 0.01, pink: 0.001 };
const TOL = { brown: 1, red: 2, orange: 0.05, yellow: 0.02, green: 0.5, blue: 0.25, violet: 0.1, grey: 0.01, gold: 5, silver: 10 };
const TCR = { black: 250, brown: 100, red: 50, orange: 15, yellow: 25, green: 20, blue: 10, violet: 5, grey: 1 };
const near = (a, b) => assert.ok(Math.abs(a - b) <= Math.abs(b) * 1e-11, `${a} != ${b}`);

test('decodificador: valores conhecidos de 4, 5 e 6 faixas', () => {
  const k = (n, b, ohms, tol, tcr = null) => { const r = D.decode(n, b.split(' ')); near(r.ohms, ohms); assert.equal(r.tolerance, tol); assert.equal(r.tcr, tcr); };
  k(4, 'brown black red gold', 1000, 5);
  k(4, 'yellow violet orange silver', 47000, 10);
  k(4, 'red red brown gold', 220, 5);
  k(4, 'green blue gold gold', 5.6, 5);
  k(4, 'brown black silver gold', 0.1, 5);
  k(4, 'brown black pink gold', 0.01, 5);
  k(5, 'brown black black brown brown', 1000, 1);
  k(5, 'yellow violet black brown brown', 4700, 1);
  k(5, 'orange orange black red red', 33000, 2);
  k(6, 'brown black black red brown red', 10000, 1, 50);
  k(6, 'red yellow violet silver blue grey', 2.47, 0.25, 1);
});
test('decodificador: todas as combinações de 4 faixas', () => {
  let total = 0;
  for (let a = 1; a <= 9; a++) for (let b = 0; b <= 9; b++) for (const m in MULT) for (const t in TOL) {
    const r = D.decode(4, [NAMES[a], NAMES[b], m, t]);
    near(r.ohms, (a * 10 + b) * MULT[m]); assert.equal(r.tolerance, TOL[t]); near(r.min, r.ohms * (1 - TOL[t] / 100)); near(r.max, r.ohms * (1 + TOL[t] / 100));
    near(r.kohms * 1e3, r.ohms); near(r.mohms * 1e6, r.ohms); total++;
  }
  assert.equal(total, 9 * 10 * 13 * 10);
});
test('decodificador: todas as combinações de dígitos e multiplicador de 5 faixas, e todos os coeficientes de 6', () => {
  for (let n = 100; n <= 999; n++) for (const m in MULT) {
    const bands = [...String(n)].map(d => NAMES[+d]).concat(m, 'brown');
    near(D.decode(5, bands).ohms, n * MULT[m]);
  }
  for (const t in TOL) for (const c in TCR) { const r = D.decode(6, ['brown', 'black', 'black', 'brown', t, c]); near(r.ohms, 1000); assert.equal(r.tolerance, TOL[t]); assert.equal(r.tcr, TCR[c]); }
});
test('decodificador: cores permitidas por posição e entradas inválidas', () => {
  for (const n of [4, 5, 6]) assert.ok(!D.options(n, 0).some(c => c.id === 'black'));
  assert.deepEqual(D.options(6, 5).map(c => c.id).sort(), Object.keys(TCR).sort());
  assert.deepEqual(D.options(4, 3).map(c => c.id).sort(), Object.keys(TOL).sort());
  assert.deepEqual(D.options(4, 2).map(c => c.id).sort(), Object.keys(MULT).sort());
  for (const bad of [['black', 'brown', 'red', 'gold'], ['gold', 'black', 'red', 'gold'], ['brown', 'black', 'red', 'black'], ['brown', '', 'red', 'gold'], ['brown', 'black', 'red'], ['brown', 'black', 'red', 'xyz']]) assert.throws(() => D.decode(4, bad));
  assert.throws(() => D.decode(3, ['brown', 'black', 'red']));
  assert.throws(() => D.decode(6, ['brown', 'black', 'black', 'red', 'brown', 'white']));
  for (const n of [4, 5, 6]) D.decode(n, D.EXAMPLE[n]);
});
test('decodificador: valor compartilhado com calculadoras e montador', () => {
  assert.deepEqual(D.asResistor(4700), { value: 4.7, unit: 'kΩ' }); assert.deepEqual(D.asResistor(0.01), { value: 0.01, unit: 'Ω' }); assert.deepEqual(D.asResistor(99.9e9), { value: 99900, unit: 'MΩ' });
  const B = require('../app/src/main/assets/builder.js');
  for (const ohms of [0.01, 5.6, 1000, 999e9]) { const x = D.asResistor(ohms); const r = B.addPart(B.create(), 'R', 10, 10); B.setValue(r.doc, r.id, x.value, x.unit); }
});
