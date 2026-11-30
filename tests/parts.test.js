const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../app/src/main/assets/parts.js');
const S = require('../app/src/main/assets/sim.js');
const Lib = require('../app/src/main/assets/library.js');

test('os nove componentes pedidos têm ficha completa e símbolo', () => {
  assert.deepEqual(P.IDS.slice().sort(), ['C', 'D', 'L', 'LED', 'NPN', 'PNP', 'R', 'S', 'V']);
  for (const id of P.IDS) {
    const c = P.get(id);
    assert.ok(c.name.length >= 3, id);
    for (const k of ['role', 'polarity']) assert.ok(c[k].length > 20, id + ' ' + k);
    for (const k of ['terminals', 'params', 'formulas', 'uses', 'cautions']) assert.ok(c[k].length >= 1, id + ' ' + k);
    const svg = P.symbol(id);
    assert.match(svg, /^<svg [^>]*aria-label="Símbolo: /); assert.doesNotMatch(svg, /undefined|NaN/);
    for (const a of c.articles) assert.ok(Lib.get(a), 'artigo inexistente ' + a);
  }
  assert.equal(P.get('X'), null); assert.equal(P.symbol('X'), '');
});
test('só é anunciado como simulado o que tem modelo no motor', () => {
  for (const id of P.IDS) {
    const c = P.get(id);
    assert.equal(c.sim.supported, id === 'S' || S.supports(id), id);
    if (!c.sim.supported) { assert.match(c.sim.text, /NÃO é simulado/); assert.equal(c.inBuilder, false, id + ' não pode ir para o montador'); }
  }
  assert.deepEqual(P.IDS.filter(id => P.get(id).sim.supported).sort(), ['R', 'S', 'V']);
});
