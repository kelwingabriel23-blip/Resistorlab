const test = require('node:test');
const assert = require('node:assert/strict');
const Lib = require('../app/src/main/assets/library.js');

test('biblioteca: todas as categorias nos três níveis, com conteúdo completo', () => {
  assert.deepEqual(Lib.CATEGORIES.map(c => c[1]), ['Fundamentos', 'Tensão', 'Corrente', 'Resistência', 'Lei de Ohm', 'Resistores', 'Circuitos em série', 'Circuitos em paralelo', 'Circuitos mistos', 'Potência', 'Capacitores', 'Diodos', 'LEDs', 'Transistores']);
  assert.equal(Lib.ARTICLES.length, 42);
  for (const [cat] of Lib.CATEGORIES) for (const level of [1, 2, 3]) {
    const a = Lib.get(cat + '-' + level); assert.ok(a, cat + level);
    assert.ok(a.text.length && a.formulas.length && a.vars.length && a.examples.length && a.exercises.length >= 2, a.id);
    a.examples.forEach(e => assert.ok(e.q && e.steps.length));
    a.exercises.forEach(x => { if (x.type === 'choice') { assert.ok(x.options.length >= 3 && x.correct >= 0 && x.correct < x.options.length && x.why); assert.equal(new Set(x.options).size, x.options.length); } else assert.ok(x.unit && x.sol); });
  }
});
test('biblioteca: gabarito de cada exercício numérico recalculado', () => {
  let n = 0;
  Lib.ARTICLES.forEach(a => a.exercises.forEach(x => {
    if (x.type !== 'num') return;
    const got = Function('return ' + x.expr)();
    assert.ok(Math.abs(got - x.a) <= Math.max(Math.abs(x.a) * 0.001, 1e-9), `${a.id}: ${x.q} -> ${got} != ${x.a}`); n++;
  }));
  assert.ok(n >= 55, String(n));
});
/* lê "12 ÷ 300 = 0,04" nas linhas impressas e refaz cada conta */
function arithmetic(line) {
  const out = [], parts = line.split(/(=|≈)/);
  for (let i = 0; i + 2 < parts.length; i += 2) {
    const m = parts[i].match(/(?:^|[:?]|[A-Za-zÀ-ÿ%.]\s)\s*((?:[\d(][\d.,\s()×÷+−²]*)|\([\d.,\s()×÷+−²]+)$/);
    const r = parts[i + 2].match(/^\s*(-?\d[\d.]*(?:,\d+)?)/);
    if (!m || !r) continue;
    let left = m[1].trim(); if (!/[×÷+−²]/.test(left)) continue;
    const num = s => s.replace(/\.(?=\d{3})/g, '').replace(/,/g, '.');
    const js = num(left).replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/²/g, '**2');
    let value; try { value = Function('return ' + js)(); } catch (e) { continue; }
    const shown = Number(num(r[1])), decimals = (r[1].split(',')[1] || '').length;
    const tol = parts[i + 1] === '≈' ? Math.max(0.6 * 10 ** -decimals, Math.abs(shown) * 0.006) : Math.max(Math.abs(shown), 1) * 1e-9;
    out.push({ left, value, shown, ok: Math.abs(value - shown) <= tol });
  }
  return out;
}
test('biblioteca: cada conta impressa nos exemplos e resoluções confere', () => {
  let n = 0; const wrong = [];
  Lib.ARTICLES.forEach(a => a.examples.flatMap(e => e.steps).concat(a.exercises.filter(x => x.sol).map(x => x.sol)).forEach(line => arithmetic(line).forEach(r => { n++; if (!r.ok) wrong.push(`${a.id}: "${line}" (${r.left} = ${r.value}, impresso ${r.shown})`); })));
  assert.deepEqual(wrong, []);
  assert.ok(n >= 120, 'contas verificadas: ' + n);
});
test('biblioteca: exemplos resistivos conferidos com os motores de cálculo', () => {
  const L = require('../app/src/main/assets/network.js');
  const s = L.circuit('series', { resistors: [{ value: 40, unit: 'Ω' }, { value: 80, unit: 'Ω' }], known: 'V', source: 24 }); assert.equal(s.items[1].V, 16); assert.ok(Math.abs(s.items[1].P - 3.2) < 1e-12);
  const m = L.mixed({ tree: { type: 'series', items: [{ type: 'R', value: 20, unit: 'Ω' }, { type: 'parallel', items: [{ type: 'R', value: 60, unit: 'Ω' }, { type: 'R', value: 30, unit: 'Ω' }] }] }, known: 'V', source: 12 });
  assert.equal(m.Req, 40); assert.deepEqual(m.items.map(x => Number(x.I.toFixed(10))), [0.3, 0.1, 0.2]);
  // Thévenin: o equivalente dá a mesma corrente que o circuito completo
  const t = L.network({ mode: 'solve', ground: 'C', components: [{ type: 'V', a: 'A', b: 'C', value: 12, unit: 'V' }, { type: 'R', a: 'A', b: 'B', value: 100, unit: 'Ω' }, { type: 'R', a: 'B', b: 'C', value: 100, unit: 'Ω' }, { type: 'R', a: 'B', b: 'C', value: 150, unit: 'Ω' }] });
  assert.ok(Math.abs(t.items[3].I - 0.03) < 1e-12);
});
test('biblioteca: busca sem acento, por nível e por categoria', () => {
  assert.equal(Lib.search('').length, 42);
  assert.equal(Lib.search('', 1).length, 14); assert.equal(Lib.search('', 0, 'leds').length, 3);
  assert.equal(Lib.search('thevenin')[0].id, 'fundamentos-3');
  assert.ok(Lib.search('TENSÃO').length && Lib.search('tensao').length === Lib.search('TENSÃO').length);
  assert.equal(Lib.search('zener')[0].id, 'diodos-3');
  assert.deepEqual(Lib.search('capacitores').slice(0, 3).map(a => a.id), ['capacitores-1', 'capacitores-2', 'capacitores-3']);
  assert.deepEqual(Lib.search('led pwm').map(a => a.id)[0], 'leds-3');
  assert.equal(Lib.search('xyzqw').length, 0);
});
test('biblioteca: todo diagrama citado existe e é um SVG completo', () => {
  const D = require('../app/src/main/assets/diagrams.js');
  const used = Lib.ARTICLES.filter(a => a.diagram);
  assert.ok(used.length >= 28);
  used.forEach(a => assert.ok(D.KINDS.includes(a.diagram), a.diagram));
  D.KINDS.forEach(k => { const s = D.svg(k); assert.ok(s.startsWith('<svg') && s.endsWith('</svg>') && !/NaN|undefined/.test(s), k); });
});
/* todo símbolo usado nas fórmulas precisa estar explicado na lista de variáveis do mesmo conteúdo */
const WORDS = new Set(['Série', 'série', 'Paralelo', 'Dois', 'em', 'paralelo', 'iguais', 'Valor', 'Equilíbrio', 'Em', 'cada', 'nó', 'que', 'entra', 'sai', 'na', 'malha', 'tensão', 'aberto', 'Meia', 'onda', 'Ponte', 'Vpico', 'saída', 'e', 'n', 'mA', 'kΩ']);
const symbols = t => t.replace(/\(com sinal\)/g, '').match(/[A-Za-zΑ-ωÀ-ÖØ-öø-ÿ][A-Za-zΑ-ωÀ-ÖØ-öø-ÿ0-9()]*/g) || [];
test('biblioteca: símbolos das fórmulas explicados nas variáveis', () => {
  const missing = [];
  Lib.ARTICLES.forEach(a => {
    const known = a.vars.map(v => v[0]).join(' , ');
    const keys = new Set(known.split(/[^A-Za-zΑ-ωÀ-ÖØ-öø-ÿ0-9()∥]+/).filter(Boolean));
    a.formulas.forEach(f => symbols(f).forEach(raw => {
      let s = raw.replace(/^\(+|\)+$/g, ''); if ((s.match(/\(/g) || []).length !== (s.match(/\)/g) || []).length) s += ')';
      if (WORDS.has(s) || keys.has(s) || /^\d/.test(s)) return;
      const base = s.replace(/\d+$|n$|k$/, '');
      if (base && (keys.has(base) || keys.has(base + 'n') || keys.has('Σ' + base))) return;
      missing.push(a.id + ':' + s);
    }));
  });
  assert.deepEqual([...new Set(missing)], []);
});
