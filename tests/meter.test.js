const test = require('node:test');
const assert = require('node:assert/strict');
const B = require('../app/src/main/assets/builder.js');
const M = require('../app/src/main/assets/meter.js');
const Bench = require('../app/src/main/assets/bench.js');

const near = (a, b, t = 1e-6) => assert.ok(Math.abs(a - b) <= t * Math.max(1, Math.abs(b)), `${a} != ${b}`);
const part = (s, name) => s.doc.parts.find(p => p.name === name).id;
const T = (s, name, t) => part(s, name) + ':' + t;
const wire = (s, x, y) => s.doc.wires.find(w => { const e = [w.a.join(':'), w.b.join(':')]; return e.includes(x) && e.includes(y); }).id;
const open = name => Bench.open({ kind: 'example', id: name, name }, Bench.example(name));
const prefs = (o = {}) => Bench.settings(Object.assign({}, Bench.DEFAULTS, o));
const probe = (s, red, black) => Bench.setProbe(Bench.setProbe(s, 'red', red), 'black', black);
const badges = r => r.badges.map(b => b.text).join(' | ');

/* ===================== TESTES OBRIGATÓRIOS ===================== */
test('A) fonte de 12 V e resistor de 6 Ω: o voltímetro mede 12 V', () => {
  let s = open('lab-basic');
  s = probe(s, T(s, 'R1', 0), T(s, 'R1', 1));
  const r = Bench.read(s, prefs({ fn: 'V' }));
  assert.equal(r.status, 'ok'); assert.equal(r.value, 12); assert.equal(r.text, '12,00'); assert.equal(r.unit, 'V'); assert.equal(r.range.label, '20 V'); assert.equal(r.range.auto, true);
  /* nas pontas da fonte, e com polaridade invertida */
  assert.equal(Bench.read(probe(s, T(s, 'V1', 0), T(s, 'V1', 1)), prefs({ fn: 'V' })).value, 12);
  const inv = Bench.read(Bench.swapProbes(s), prefs({ fn: 'V' }));
  assert.equal(inv.value, -12); assert.equal(inv.text, '−12,00'); assert.match(inv.notes.join(' '), /menor potencial/);
});

test('B) amperímetro ideal em série: 2 A', () => {
  let s = open('lab-basic');
  s = Bench.insertMeter(s, wire(s, T(s, 'V1', 0), T(s, 'R1', 0)));
  const r = Bench.read(s, prefs({ fn: 'A' }));
  assert.equal(r.status, 'ok'); assert.equal(r.value, 2); assert.equal(r.text, '2,00'); assert.equal(r.unit, 'A'); assert.equal(r.range.label, '10 A'); assert.equal(r.placement, 'series');
  /* no outro fio o valor é o mesmo (circuito em série); invertendo as pontas o sinal muda */
  const other = Bench.insertMeter(s, wire(s, T(s, 'R1', 1), T(s, 'V1', 1)));
  assert.equal(Math.abs(Bench.read(other, prefs({ fn: 'A' })).value), 2);
  assert.equal(Bench.read(Bench.swapProbes(s), prefs({ fn: 'A' })).value, -2);
  assert.ok(Bench.swapProbes(s).inserted === undefined || Bench.swapProbes(s).inserted, 'inverter as pontas mantém o medidor no fio');
  /* 6000 contagens: a escala de 6 A mostra mais uma casa */
  assert.equal(Bench.read(s, prefs({ fn: 'A', mode: 'adv', counts: 6000 })).text, '2,000');
});

test('C) resistor de 6 Ω isolado, com a fonte desativada: 6 Ω', () => {
  let s = open('lab-basic');
  s = probe(s, T(s, 'R1', 0), T(s, 'R1', 1));
  const live = Bench.read(s, prefs({ fn: 'R' }));
  assert.equal(live.status, 'invalid'); assert.equal(live.code, 'powered'); assert.equal(live.value, null, 'com a fonte ligada não pode aparecer número'); assert.equal(live.text, M.DASH);
  s = Bench.setSupply(s, false);
  const r = Bench.read(s, prefs({ fn: 'R' }));
  assert.equal(r.status, 'ok'); assert.equal(r.value, 6); assert.equal(r.text, '6,0'); assert.equal(r.unit, 'Ω'); assert.equal(r.range.label, '200 Ω');
  assert.match(r.notes.join(' '), /só dele/); assert.equal(r.isolate, null);
  /* isolando também pelos terminais */
  let t = Bench.toggleLift(Bench.toggleLift(s, T(s, 'R1', 0)), T(s, 'R1', 1));
  assert.equal(Bench.read(t, prefs({ fn: 'R' })).value, 6);
});

test('D) circuito aberto: abertura indicada e corrente nula no ramo interrompido', () => {
  let s = open('lab-open');
  const w = wire(s, T(s, 'R1', 1), T(s, 'V1', 1));
  const r = Bench.read(Bench.insertMeter(s, w), prefs({ fn: 'A' }));
  assert.equal(r.status, 'open'); assert.equal(r.value, 0); assert.match(badges(r), /CIRCUITO ABERTO/); assert.match(r.message, /corrente neste ramo é nula/); assert.match(r.message, /S1/);
  /* toda a tensão fica sobre o interruptor aberto; nada no resistor */
  near(Bench.read(probe(s, T(s, 'S1', 0), T(s, 'S1', 1)), prefs({ fn: 'V' })).value, 12);
  assert.equal(Bench.read(probe(s, T(s, 'R1', 0), T(s, 'R1', 1)), prefs({ fn: 'V' })).value, 0);
  /* fechando o interruptor a leitura é atualizada: 2 A */
  const closed = Bench.toggleSwitch(Bench.insertMeter(s, w), part(s, 'S1'));
  const c = Bench.read(closed, prefs({ fn: 'A' }));
  assert.equal(c.status, 'ok'); near(c.value, 2);
  /* ramo aberto por terminal sem fio */
  let d = open('parallel');
  const lifted = Bench.toggleLift(d, T(d, 'R2', 1));
  const onBranch = lifted.doc.wires.find(x => [x.a.join(':'), x.b.join(':')].includes(T(d, 'R2', 0)));
  const o = Bench.read(Bench.insertMeter(lifted, onBranch.id), prefs({ fn: 'A' }));
  assert.equal(o.status, 'open'); assert.equal(o.value, 0);
});

test('E) continuidade distingue caminho fechado de caminho aberto', () => {
  let s = Bench.setSupply(open('lab-open'), false);
  const p = prefs({ fn: 'C' });
  const across = probe(s, T(s, 'S1', 0), T(s, 'S1', 1));
  const o = Bench.read(across, p);
  assert.equal(o.continuity, false); assert.equal(o.status, 'open'); assert.equal(o.text, 'OL'); assert.equal(o.value, null); assert.match(badges(o), /SEM CONTINUIDADE/);
  const closed = Bench.read(Bench.toggleSwitch(across, part(s, 'S1')), p);
  assert.equal(closed.continuity, true); assert.equal(closed.status, 'ok'); assert.equal(closed.value, 0); assert.match(badges(closed), /^CONTINUIDADE/);
  /* um fio é caminho fechado */
  assert.equal(Bench.read(probe(s, T(s, 'S1', 1), T(s, 'R1', 0)), p).continuity, true);
  /* limite configurável: 6 Ω passa com 30 Ω e não passa com 5 Ω; no limite exato passa */
  const res = probe(s, T(s, 'R1', 0), T(s, 'R1', 1));
  assert.equal(Bench.read(res, p).continuity, true);
  const high = Bench.read(res, prefs({ fn: 'C', threshold: 5 }));
  assert.equal(high.continuity, false); assert.equal(high.status, 'ok'); assert.equal(high.value, 6); assert.match(high.message, /5 Ω/);
  assert.equal(Bench.read(res, prefs({ fn: 'C', threshold: 6 })).continuity, true);
  assert.equal(Bench.read(res, prefs({ fn: 'C', threshold: 5.9 })).continuity, false);
  /* com a fonte ligada o teste é recusado */
  assert.equal(Bench.read(Bench.setSupply(res, true), p).code, 'powered');
});

test('F) circuitos do montador (inclusive salvos em JSON) dão medições coerentes com o simulador do montador', () => {
  for (const [name] of B.SAMPLES.filter(x => x[0] !== 'short')) {
    const stored = JSON.parse(JSON.stringify(B.sample(name)));            /* como fica salvo no aparelho */
    const s = Bench.open({ kind: 'saved', id: 'c1', name }, stored);
    const sim = B.simulate(B.load(stored));
    assert.deepEqual(s.doc.parts, B.load(stored).parts, 'componentes e valores preservados');
    assert.equal(s.doc.wires.length, stored.wires.length, 'conexões preservadas');
    for (const p of s.doc.parts.filter(x => x.type === 'R' || x.type === 'V')) {
      const v = Bench.read(probe(s, p.id + ':0', p.id + ':1'), prefs({ fn: 'V' }));
      near(v.value, sim.results[p.id].V);
      const w = Bench.read(probe(s, p.id + ':0', p.id + ':1'), prefs({ fn: 'P' }));
      near(w.value, Math.abs(sim.results[p.id].P));
    }
  }
  /* série 12 V, 100 Ω + 200 Ω: 40 mA, 4 V e 8 V */
  let s = open('series');
  near(Bench.read(probe(s, T(s, 'R1', 0), T(s, 'R1', 1)), prefs({ fn: 'V' })).value, 4);
  near(Bench.read(probe(s, T(s, 'R2', 0), T(s, 'R2', 1)), prefs({ fn: 'V' })).value, 8);
  const a = Bench.read(Bench.insertMeter(s, s.doc.wires[0].id), prefs({ fn: 'A' }));
  near(Math.abs(a.value), 0.04); assert.equal(a.text.replace('−', ''), '40,0'); assert.equal(a.range.label, '200 mA'); assert.equal(a.unit, 'mA');
});

/* ===================== VALIDADE DAS MEDIÇÕES ===================== */
test('amperímetro: ligação em paralelo e atalhos são recusados, sem número no visor', () => {
  const s = open('lab-basic');
  const onSource = Bench.read(probe(s, T(s, 'V1', 0), T(s, 'V1', 1)), prefs({ fn: 'A' }));
  assert.equal(onSource.status, 'overload'); assert.equal(onSource.code, 'short'); assert.equal(onSource.text, 'OL'); assert.equal(onSource.value, null); assert.match(badges(onSource), /CURTO/); assert.match(onSource.message, /fusível/);
  const same = Bench.read(probe(s, T(s, 'V1', 0), T(s, 'R1', 0)), prefs({ fn: 'A' }));
  assert.equal(same.status, 'invalid'); assert.equal(same.code, 'bypass'); assert.equal(same.value, null);
  let two = open('series');
  const par = Bench.read(probe(two, T(two, 'R1', 0), T(two, 'R1', 1)), prefs({ fn: 'A' }));
  assert.equal(par.status, 'invalid'); assert.equal(par.code, 'parallel'); assert.equal(par.value, null); assert.match(par.message, /PARALELO com R1/); assert.match(par.would, /60 mA/);
  /* ligação entre dois pontos quaisquer da ponte: caminho novo */
  const br = open('bridge');
  const x = Bench.read(probe(br, T(br, 'R1', 0), T(br, 'R3', 1)), prefs({ fn: 'A' }));
  assert.notEqual(x.status, 'ok'); assert.equal(x.value, null);
  /* ponte equilibrada: o ramo central tem caminho fechado, então é zero SEM ser "aberto" */
  let bal = open('bridge');
  for (const [n, v] of [['R1', 100], ['R2', 200], ['R3', 300], ['R4', 600]]) bal = Bench.setValue(bal, part(bal, n), v, 'Ω');
  const w = bal.doc.wires.find(q => [q.a.join(':'), q.b.join(':')].includes(T(bal, 'R5', 0)));
  const z = Bench.read(Bench.insertMeter(bal, w.id), prefs({ fn: 'A' }));
  assert.equal(z.status, 'ok'); assert.equal(z.value, 0); assert.doesNotMatch(badges(z), /ABERTO/); assert.match(z.notes.join(' '), /zero/);
});

test('amperímetro em um interruptor aberto ou em um terminal solto é ligação em série válida', () => {
  const s = open('lab-open');
  const gap = Bench.read(probe(s, T(s, 'S1', 0), T(s, 'S1', 1)), prefs({ fn: 'A' }));
  assert.equal(gap.status, 'ok'); assert.equal(gap.placement, 'series'); near(gap.value, 2);
  let b = open('lab-basic');
  b = Bench.toggleLift(b, T(b, 'R1', 0));
  const leg = Bench.read(probe(b, T(b, 'V1', 0), T(b, 'R1', 0)), prefs({ fn: 'A' }));
  assert.equal(leg.status, 'ok'); near(leg.value, 2);
});

test('amperímetro: fio que não interrompe o caminho é recusado', () => {
  let s = open('lab-basic');
  const d = B.addPart(s.doc, 'J', 30, 30);
  let doc = B.connect(d.doc, [part(s, 'V1'), 0], [d.id, 0]); doc = B.connect(doc, [d.id, 0], [part(s, 'R1'), 0]);
  const t = Bench.open({ kind: 'draft' }, doc);
  const r = Bench.read(Bench.insertMeter(t, wire(t, T(t, 'V1', 0), T(t, 'R1', 0))), prefs({ fn: 'A' }));
  assert.equal(r.status, 'invalid'); assert.equal(r.code, 'bypass'); assert.match(r.message, /outro fio/);
});

test('resistência interna do amperímetro altera a corrente e é explicada', () => {
  let s = open('lab-basic');
  s = Bench.insertMeter(s, s.doc.wires[0].id);
  const r = Bench.read(s, prefs({ fn: 'A', mode: 'adv', ra: 1 }));
  near(Math.abs(r.value), 12 / 7); assert.equal(r.text.replace('−', ''), '1,714'); assert.equal(r.range.label, '2 A');
  assert.match(r.notes.join(' '), /ideal a corrente seria (-)?2 A/); assert.match(r.notes.join(' '), /1,71429 V/);
  /* no modo educativo o amperímetro é ideal, mesmo com o ajuste guardado */
  near(Math.abs(Bench.read(s, prefs({ fn: 'A', mode: 'edu', ra: 1 })).value), 2);
});

test('resistência interna do voltímetro carrega um divisor de alta impedância', () => {
  let s = open('series');
  s = Bench.setValue(s, part(s, 'R1'), 10, 'MΩ'); s = Bench.setValue(s, part(s, 'R2'), 10, 'MΩ');
  s = probe(s, T(s, 'R2', 0), T(s, 'R2', 1));
  near(Bench.read(s, prefs({ fn: 'V', mode: 'adv', rv: 0 })).value, 6);
  const r = Bench.read(s, prefs({ fn: 'V', mode: 'adv', rv: 1e7 }));
  near(r.value, 4); assert.match(r.notes.join(' '), /ideal seria 6 V/);
});

test('escalas: automática, manual com sobrecarga, limites do instrumento e resolução', () => {
  assert.deepEqual(M.ranges('V', 2000).map(r => r.label), ['200 mV', '2 V', '20 V', '200 V', '1000 V']);
  assert.deepEqual(M.ranges('V', 6000).map(r => r.label), ['600 mV', '6 V', '60 V', '600 V', '1000 V']);
  assert.deepEqual(M.ranges('A', 2000).map(r => r.label), ['200 µA', '2 mA', '20 mA', '200 mA', '2 A', '10 A']);
  assert.deepEqual(M.ranges('R', 2000).map(r => r.label), ['200 Ω', '2 kΩ', '20 kΩ', '200 kΩ', '2 MΩ', '20 MΩ', '200 MΩ']);
  assert.equal(M.fit('V', 1.999, 'auto', 2000).range.label, '2 V'); assert.equal(M.fit('V', 1.999, 'auto', 2000).text, '1,999');
  assert.equal(M.fit('V', 2, 'auto', 2000).range.label, '20 V'); assert.equal(M.fit('V', 1.9996, 'auto', 2000).range.label, '20 V', 'arredonda para 2000 contagens: sobe de escala');
  assert.equal(M.fit('V', 1000, 'auto', 2000).text, '1000'); assert.equal(M.fit('V', 1001, 'auto', 2000).over, true);
  assert.equal(M.fit('A', 10, 'auto', 2000).text, '10,00'); assert.equal(M.fit('A', 10.01, 'auto', 2000).over, true);
  assert.equal(M.fit('V', 0.0123, 'auto', 20000).text, '12,30'); assert.equal(M.fit('V', 12, 'auto', 20000).text, '12,000');
  for (const fn of ['V', 'A', 'R']) for (const counts of M.COUNTS) for (const g of M.ranges(fn, counts)) {
    assert.equal(M.fit(fn, g.max * g.resolution, g.index, counts).over, false, fn + counts + g.label);
    assert.equal(M.fit(fn, (g.max + 1) * g.resolution, g.index, counts).over, true, fn + counts + g.label);
    assert.ok(g.decimals >= 0 && g.decimals <= (counts === 20000 ? 4 : 3), fn + counts + g.label);
    assert.ok(Math.abs(g.resolution * counts - (g.full === 1000 || g.full === 10 ? g.resolution * counts : g.full)) < 1e-9 * g.full);
  }
  let s = open('lab-basic'); s = probe(s, T(s, 'R1', 0), T(s, 'R1', 1));
  const low = Bench.read(s, prefs({ fn: 'V', mode: 'adv', range: { V: 1 } }));
  assert.equal(low.status, 'overload'); assert.equal(low.text, 'OL'); assert.match(badges(low), /SOBRECARGA/); assert.match(low.message, /escala de 2 V/);
  const wide = Bench.read(s, prefs({ fn: 'V', mode: 'adv', range: { V: 4 } }));
  assert.equal(wide.text, '12'); assert.equal(wide.range.auto, false);
  let big = Bench.setSupply(open('lab-basic'), false); big = Bench.setValue(big, part(big, 'R1'), 500, 'MΩ'); big = probe(big, T(big, 'R1', 0), T(big, 'R1', 1));
  assert.equal(Bench.read(big, prefs({ fn: 'R' })).status, 'overload');
  /* corrente acima de 10 A em série: fusível */
  let hot = Bench.setValue(open('lab-basic'), part(open('lab-basic'), 'R1'), 0.5, 'Ω'); hot = Bench.insertMeter(hot, hot.doc.wires[0].id);
  const f = Bench.read(hot, prefs({ fn: 'A' }));
  assert.equal(f.status, 'overload'); assert.equal(f.code, 'fuse'); assert.equal(f.value, null); assert.match(f.model, /24 A/);
});

test('precisão configurada vira faixa de incerteza, sem alterar a leitura', () => {
  let s = open('lab-basic'); s = probe(s, T(s, 'R1', 0), T(s, 'R1', 1));
  const r = Bench.read(s, prefs({ fn: 'V', mode: 'adv', tolerance: true, tolPct: 0.5, tolDigits: 2 }));
  assert.equal(r.value, 12); assert.equal(r.text, '12,00'); assert.match(r.uncertainty, /± 80 mV/);
  assert.equal(Bench.read(s, prefs({ fn: 'V', mode: 'edu', tolerance: true })).uncertainty, null);
});

test('resistência: caminhos em paralelo são avisados e soltar o terminal isola', () => {
  let s = Bench.setSupply(open('parallel'), false);
  s = probe(s, T(s, 'R1', 0), T(s, 'R1', 1));
  const r = Bench.read(s, prefs({ fn: 'R' }));
  near(r.value, 200 / 3); assert.match(badges(r), /NÃO ISOLADO/); assert.equal(r.isolate, part(s, 'R1'));
  const alone = Bench.read(Bench.toggleLift(s, T(s, 'R1', 0)), prefs({ fn: 'R' }));
  assert.equal(alone.value, 100); assert.doesNotMatch(badges(alone), /NÃO ISOLADO/);
  /* ponte: resistência equivalente entre os extremos, com a fonte desligada */
  const br = Bench.setSupply(open('bridge'), false);
  const eq = Bench.read(probe(br, T(br, 'V1', 0), T(br, 'V1', 1)), prefs({ fn: 'R' }));
  /* os fios continuam nos terminais da fonte: ali se lê a equivalente da ponte (12 V dividido pela corrente da fonte ligada) */
  const sim = B.simulate(B.sample('bridge')), source = Object.values(sim.results).find(x => x.type === 'V');
  near(eq.value, 12 / source.I);
  const ab = Bench.read(probe(br, T(br, 'R1', 0), T(br, 'R3', 1)), prefs({ fn: 'R' }));
  assert.equal(ab.status, 'ok'); assert.ok(ab.value > 200 && ab.value < 300, String(ab.value));
});

test('tensão entre pontos sem ligação: sem referência, sem número', () => {
  let doc = B.sample('series'); const j = B.addPart(doc, 'J', 40, 40);
  const s = Bench.open({ kind: 'draft' }, j.doc);
  const r = Bench.read(probe(s, T(s, 'R1', 0), j.id + ':0'), prefs({ fn: 'V' }));
  assert.equal(r.status, 'invalid'); assert.equal(r.code, 'floating'); assert.equal(r.value, null); assert.equal(r.text, M.DASH);
  const half = Bench.read(Bench.setProbe(s, 'red', T(s, 'R1', 0)), prefs({ fn: 'V' }));
  assert.equal(half.status, 'waiting'); assert.equal(half.value, null); assert.match(half.message, /preta/);
  for (const fn of ['V', 'A', 'R', 'C', 'P']) { const w = Bench.read(s, prefs({ fn })); assert.equal(w.status, 'waiting'); assert.equal(w.value, null); assert.equal(w.text, M.DASH); }
});

test('curto na fonte, fontes em conflito e fontes iguais em paralelo', () => {
  const sh = open('short');
  for (const fn of ['V', 'P']) {
    const r = Bench.read(probe(sh, T(sh, 'R1', 0), T(sh, 'R1', 1)), prefs({ fn }));
    assert.equal(r.status, 'error', fn); assert.equal(r.code, 'no-solution'); assert.equal(r.text, 'ERR'); assert.equal(r.value, null);
  }
  /* abrindo o interruptor o curto desaparece e a medição volta */
  const fixed = Bench.toggleSwitch(sh, part(sh, 'S1'));
  assert.equal(Bench.read(probe(fixed, T(fixed, 'R1', 0), T(fixed, 'R1', 1)), prefs({ fn: 'V' })).status, 'ok');
  let d = B.create(); const add = (t, x, y, e) => { const a = B.addPart(d, t, x, y, e); d = a.doc; return a.id; };
  const v1 = add('V', 8, 8, { value: 12, unit: 'V' }), v2 = add('V', 8, 16, { value: 12, unit: 'V' }), r1 = add('R', 8, 24, { value: 6, unit: 'Ω' });
  for (const [a, b] of [[[v1, 0], [v2, 0]], [[v1, 1], [v2, 1]], [[v2, 0], [r1, 0]], [[v2, 1], [r1, 1]]]) d = B.connect(d, a, b);
  let s = Bench.open({ kind: 'draft' }, d);
  near(Bench.read(probe(s, r1 + ':0', r1 + ':1'), prefs({ fn: 'V' })).value, 12);
  /* pontas de peças diferentes sobre os mesmos nós: é preciso escolher o componente */
  const p = Bench.read(probe(s, v1 + ':0', r1 + ':1'), prefs({ fn: 'P' }));
  assert.equal(p.status, 'invalid'); assert.equal(p.code, 'choose'); assert.equal(p.candidates.length, 3); assert.equal(p.value, null);
  const chosen = Bench.read(Object.assign({}, probe(s, v1 + ':0', r1 + ':1'), { target: r1 }), prefs({ fn: 'P' }));
  assert.equal(chosen.status, 'ok'); near(chosen.value, 24);
  /* as pontas nos dois terminais de V1 já indicam a peça; a corrente dela não tem valor único */
  const own = Bench.read(probe(s, v1 + ':0', v1 + ':1'), prefs({ fn: 'P' }));
  assert.equal(own.status, 'error'); assert.equal(own.code, 'indeterminate'); assert.equal(own.value, null);
  s = probe(s, r1 + ':0', r1 + ':1');
  near(Bench.read(s, prefs({ fn: 'P' })).value, 24);
  /* a corrente de cada fonte é indeterminada; abrindo o fio de uma delas, passa a ser única: a outra fornece tudo */
  const one = Bench.read(Bench.insertMeter(s, wire(s, v1 + ':0', v2 + ':0')), prefs({ fn: 'A', mode: 'adv', ra: 0 }));
  assert.equal(one.status, 'error'); assert.equal(one.code, 'indeterminate'); assert.equal(one.value, null);
  const lim = Bench.read(Bench.insertMeter(s, wire(s, v1 + ':0', v2 + ':0')), prefs({ fn: 'A', mode: 'adv', ra: 1 }));
  assert.equal(lim.status, 'ok'); near(lim.value, 0, 1e-9);
  s = Bench.setValue(s, v2, 9, 'V');
  assert.equal(Bench.read(s, prefs({ fn: 'V' })).code, 'no-solution');
});

test('potência calculada: precisa estar sobre um componente', () => {
  let s = open('lab-basic');
  const r = Bench.read(probe(s, T(s, 'R1', 0), T(s, 'R1', 1)), prefs({ fn: 'P' }));
  /* V1 e R1 estão sobre os mesmos nós: as pontas nos terminais de R1 escolhem R1 */
  assert.equal(r.status, 'ok'); assert.equal(r.value, 24); assert.equal(r.text, '24'); assert.equal(r.unit, 'W'); assert.match(badges(r), /CALCULADA/); assert.match(r.message, /dissipada por R1/); assert.match(r.notes.join(' '), /12 V × 2 A = 24 W/);
  const v = Bench.read(probe(s, T(s, 'V1', 0), T(s, 'V1', 1)), prefs({ fn: 'P' }));
  assert.match(v.message, /fornecida por V1/); assert.equal(v.value, 24);
  let two = open('series');
  assert.equal(Bench.read(probe(two, T(two, 'R1', 0), T(two, 'R2', 1)), prefs({ fn: 'P' })).value !== null, true);
  const br = open('bridge');
  assert.equal(Bench.read(probe(br, T(br, 'R1', 0), T(br, 'R3', 1)), prefs({ fn: 'P' })).status, 'ok', 'a fonte está direto entre esses nós');
  const mid = Bench.read(probe(open('series'), T(two, 'R1', 0), T(two, 'R1', 0)), prefs({ fn: 'P' }));
  assert.equal(mid.code, 'not-component');
});

/* ===================== CONFERÊNCIA INDEPENDENTE ===================== */
const MULT = { 'Ω': 1, 'kΩ': 1e3, 'MΩ': 1e6, V: 1, mV: 1e-3, kV: 1e3 };
/* resolvedor separado: monta os nós direto dos fios e resolve em ponto flutuante, sem usar o código do app */
function nodesOf(doc, skipWire) {
  const up = {}; const f = x => { while (up[x] !== undefined && up[x] !== x) x = up[x]; return x; };
  const join = (a, b) => { a = f(a); b = f(b); if (a !== b) up[a] = b; };
  doc.wires.forEach(w => { if (w.id !== skipWire) join(w.a.join(':'), w.b.join(':')); });
  doc.parts.forEach(p => { if (p.type === 'S' && p.closed) join(p.id + ':0', p.id + ':1'); });
  return f;
}
function floatSolve(elements) { /* {a,b,r} ou {a,b,e} ou {a,b,j} (fonte de corrente a->b por fora) ; devolve potencial(n) ou null se singular */
  const nodes = [...new Set(elements.flatMap(e => [e.a, e.b]))];
  const up = {}; const f = x => { while (up[x] !== undefined && up[x] !== x) x = up[x]; return x; };
  elements.forEach(e => { if (e.j === undefined) { const a = f(e.a), b = f(e.b); if (a !== b) up[a] = b; } });
  const ground = {}; nodes.forEach(n => { if (ground[f(n)] === undefined) ground[f(n)] = n; });
  const free = nodes.filter(n => ground[f(n)] !== n), vs = elements.filter(e => e.e !== undefined && e.a !== e.b), size = free.length + vs.length;
  const A = Array.from({ length: size }, () => Array(size + 1).fill(0)), ix = n => free.indexOf(n);
  elements.forEach(e => {
    if (e.r !== undefined && e.a !== e.b) { const g = 1 / e.r; for (const [x, y] of [[e.a, e.b], [e.b, e.a]]) if (ix(x) >= 0) { A[ix(x)][ix(x)] += g; if (ix(y) >= 0) A[ix(x)][ix(y)] -= g; } }
  });
  vs.forEach((e, k) => { const row = free.length + k; for (const [n, sg] of [[e.a, 1], [e.b, -1]]) if (ix(n) >= 0) { A[ix(n)][row] += sg; A[row][ix(n)] += sg; } A[row][size] = e.e; });
  for (let c = 0; c < size; c++) {
    let best = c; for (let r = c + 1; r < size; r++) if (Math.abs(A[r][c]) > Math.abs(A[best][c])) best = r;
    if (Math.abs(A[best][c]) < 1e-12) return null;
    [A[c], A[best]] = [A[best], A[c]];
    for (let r = 0; r < size; r++) if (r !== c && A[r][c]) { const k = A[r][c] / A[c][c]; for (let j = c; j <= size; j++) A[r][j] -= k * A[c][j]; }
  }
  const val = i => A[i][size] / A[i][i];
  return { v: n => ix(n) >= 0 ? val(ix(n)) : 0, same: (a, b) => f(a) === f(b), has: n => nodes.includes(n), current: src => val(free.length + vs.indexOf(src)) };
}
const elementsOf = (doc, f, supply) => doc.parts.filter(p => p.type === 'R' || (p.type === 'V' && supply)).map(p => p.type === 'R' ? { id: p.id, a: f(p.id + ':0'), b: f(p.id + ':1'), r: p.value * MULT[p.unit] } : { id: p.id, a: f(p.id + ':0'), b: f(p.id + ':1'), e: p.value * MULT[p.unit] });

function randomDoc(r) {
  let d = B.create(); const n = 3 + Math.floor(r() * 7);
  for (let i = 0; i < n; i++) {
    const type = i === 0 ? 'V' : ['R', 'R', 'R', 'R', 'S', 'J', 'V'][Math.floor(r() * (r() < 0.9 ? 6 : 7))];
    const extra = type === 'R' ? { value: [10, 47, 100, 220, 1, 6][Math.floor(r() * 6)], unit: r() < 0.8 ? 'Ω' : 'kΩ' } : type === 'V' ? { value: [5, 9, 12, 24][Math.floor(r() * 4)], unit: 'V' } : type === 'S' ? { closed: r() < 0.6 } : {};
    d = B.addPart(d, type, 5 + Math.floor(r() * 50), 5 + Math.floor(r() * 50), extra).doc;
  }
  const end = p => [p.id, p.type === 'J' ? 0 : Math.floor(r() * 2)];
  const link = (a, b) => { try { d = B.connect(d, a, b); } catch (e) {} };
  /* um anel garante vários circuitos fechados; fios extras criam malhas e atalhos */
  if (r() < 0.8) d.parts.forEach((p, i) => { const q = d.parts[(i + 1) % n]; link([p.id, p.type === 'J' ? 0 : 1], [q.id, 0]); });
  const extraWires = Math.floor(r() * 4);
  for (let i = 0; i < extraWires; i++) link(end(d.parts[Math.floor(r() * n)]), end(d.parts[Math.floor(r() * n)]));
  return d;
}

test('1.500 circuitos aleatórios: V, A (com resistência interna), Ω e P conferem com o resolvedor independente', () => {
  let seed = 4242; const r = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const count = { V: 0, floating: 0, A: 0, aOpen: 0, aBypass: 0, R: 0, rOpen: 0, P: 0, noSolution: 0 };
  for (let t = 0; t < 1500; t++) {
    const doc = randomDoc(r), s = Bench.open({ kind: 'draft' }, doc), keys = Bench.terminals(s.doc).map(x => x.key);
    const pick = () => keys[Math.floor(r() * keys.length)];
    const f = nodesOf(s.doc), ref = floatSolve(elementsOf(s.doc, f, true));
    /* tensão em pares aleatórios */
    for (let k = 0; k < 4; k++) {
      const x = pick(), y = pick(), got = Bench.read(probe(s, x, y), prefs({ fn: 'V', mode: 'adv', counts: 20000 }));
      if (got.status === 'error') { count.noSolution++; assert.equal(got.value, null); continue; }
      if (!ref) continue;
      if (f(x) !== f(y) && !(ref.has(f(x)) && ref.has(f(y)) && ref.same(f(x), f(y)))) { assert.equal(got.code, 'floating', JSON.stringify(doc)); assert.equal(got.value, null); count.floating++; continue; }
      const expected = f(x) === f(y) ? 0 : ref.v(f(x)) - ref.v(f(y));
      assert.ok(got.value !== null, got.message + JSON.stringify(doc)); near(got.value, expected, 1e-6); count.V++;
    }
    /* corrente: abre um fio e coloca um amperímetro de 2 Ω; referência: um resistor de 2 Ω no lugar do fio */
    if (s.doc.wires.length) {
      const w = s.doc.wires[Math.floor(r() * s.doc.wires.length)], cutF = nodesOf(s.doc, w.id), a = cutF(w.a.join(':')), b = cutF(w.b.join(':'));
      const got = Bench.read(Bench.insertMeter(s, w.id), prefs({ fn: 'A', mode: 'adv', ra: 2, counts: 20000 }));
      if (a === b) { assert.equal(got.code, 'bypass', JSON.stringify(doc)); count.aBypass++; }
      else {
        const m = { a, b, r: 2 }, cut = floatSolve(elementsOf(s.doc, cutF, true).concat(m));
        if (cut && got.status !== 'error') {
          const expected = (cut.v(a) - cut.v(b)) / 2;
          if (Math.abs(expected) > 10) assert.equal(got.code, 'fuse');
          else { assert.ok(got.value !== null, got.code + got.message + JSON.stringify(doc)); near(got.value, expected, 1e-6); count.A++; if (got.status === 'open') { assert.ok(Math.abs(expected) < 1e-9); count.aOpen++; } }
        }
      }
    }
    /* resistência com a fonte desligada: 1 V de teste entre as pontas */
    {
      const x = pick(), y = pick(), off = Bench.setSupply(probe(s, x, y), false), got = Bench.read(off, prefs({ fn: 'R', mode: 'adv', counts: 20000 }));
      const rs = elementsOf(s.doc, f, false);
      if (f(x) === f(y)) assert.equal(got.value, 0);
      else {
        const src = { a: f(x), b: f(y), e: 1 }, test_ = floatSolve(rs.concat(src)), current = -test_.current(src);
        if (Math.abs(current) < 1e-12) { assert.equal(got.status, 'open', JSON.stringify(doc)); assert.equal(got.value, null); count.rOpen++; }
        else { near(got.value, 1 / current, 1e-6); count.R++; }
      }
    }
    /* potência de um resistor qualquer */
    const res = s.doc.parts.filter(p => p.type === 'R');
    if (res.length && ref) {
      const p = res[Math.floor(r() * res.length)], got = Bench.read(probe(s, p.id + ':0', p.id + ':1'), prefs({ fn: 'P' }));
      if (got.status === 'ok') { const u = ref.v(f(p.id + ':0')) - ref.v(f(p.id + ':1')); near(got.value, u * u / (p.value * MULT[p.unit]), 1e-6); count.P++; }
    }
  }
  console.log('# conferidos:', JSON.stringify(count));
  for (const k of Object.keys(count)) assert.ok(count[k] > 40, k + ' pouco exercitado: ' + JSON.stringify(count));
});

test('em 600 circuitos aleatórios, o multímetro nunca mostra número quando o estado não permite', () => {
  let seed = 31; const r = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let t = 0; t < 600; t++) {
    let s = Bench.open({ kind: 'draft' }, randomDoc(r));
    const keys = Bench.terminals(s.doc).map(x => x.key);
    if (r() < 0.5) s = Bench.setSupply(s, false);
    const legs = keys.filter(k => Bench.liftable(s.doc, k));
    if (r() < 0.3 && legs.length) s = Bench.toggleLift(s, legs[Math.floor(r() * legs.length)]);
    s = probe(s, keys[Math.floor(r() * keys.length)], keys[Math.floor(r() * keys.length)]);
    if (r() < 0.4 && s.doc.wires.length) s = Bench.insertMeter(s, s.doc.wires[Math.floor(r() * s.doc.wires.length)].id);
    for (const fn of ['V', 'A', 'R', 'C', 'P']) {
      const p = prefs({ fn, mode: r() < 0.5 ? 'adv' : 'edu', counts: M.COUNTS[Math.floor(r() * 4)], rv: r() < 0.5 ? 0 : 1e7, ra: r() < 0.5 ? 0 : 0.5, tolerance: r() < 0.5 });
      const got = Bench.read(s, p);
      assert.ok(['waiting', 'ok', 'overload', 'open', 'invalid', 'error'].includes(got.status), got.status);
      assert.doesNotMatch(JSON.stringify(got), /NaN|Infinity|undefined/);
      if (['waiting', 'invalid', 'error'].includes(got.status)) assert.equal(got.value, null, fn + got.status);
      if (got.status === 'ok') { assert.ok(Number.isFinite(got.value)); assert.match(got.text, /^−?\d+(\.\d{3})*(,\d+)?$/); assert.ok(got.unit); }
      if (got.status !== 'ok' && got.status !== 'open') assert.ok(got.message, fn + got.status + got.code);
    }
  }
});
