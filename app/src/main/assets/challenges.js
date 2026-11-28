/* Resistor Lab: Modo Desafios (geração, correção, pontuação e progressão). Sem dependências de tela. */
(function (root) {
  'use strict';
  var node = typeof module !== 'undefined' && module.exports;
  var L = node ? require('./network.js') : root.Lab;
  if (node && !L.mixed) require('./mixed.js');

  var LEVELS = [
    { n: 1, name: 'Iniciante', points: 10 }, { n: 2, name: 'Intermediário', points: 20 },
    { n: 3, name: 'Avançado', points: 35 }, { n: 4, name: 'Especialista', points: 50 }
  ];
  var TYPES = [
    ['req', 'Resistência equivalente'], ['current', 'Corrente'], ['voltage', 'Tensão'], ['power', 'Potência'], ['mixed', 'Circuitos mistos'], ['error', 'Identificar o erro']
  ];
  var typeName = function (t) { return TYPES.filter(function (x) { return x[0] === t; })[0][1]; };
  var HISTORY_LIMIT = 100;

  /* sorteio repetível: a mesma semente gera sempre o mesmo desafio */
  function random(seed) {
    var a = seed >>> 0;
    return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  var pick = function (list, r) { return list[Math.floor(r() * list.length)]; };
  var VALUES = [10, 20, 30, 40, 60, 100, 120, 150, 200, 300, 400, 600];
  var SOURCES = [6, 9, 12, 18, 24, 36];
  var res = function (r) { return { type: 'R', value: pick(VALUES, r), unit: 'Ω' }; };
  var S = function (items) { return { type: 'series', items: items }; };
  var P = function (items) { return { type: 'parallel', items: items }; };

  function simple(count, r) {
    var kind = r() < 0.5 ? 'series' : 'parallel', list = [];
    for (var i = 0; i < count; i++) list.push(res(r));
    return { kind: kind, input: { resistors: list.map(function (x) { return { value: x.value, unit: x.unit }; }), known: 'V', source: pick(SOURCES, r) } };
  }
  function mixedTree(level, r) {
    var x = function () { return res(r); };
    var shapes = {
      1: [function () { return S([x(), P([x(), x()])]); }],
      2: [function () { return S([x(), P([x(), x()])]); }, function () { return P([x(), S([x(), x()])]); }, function () { return S([P([x(), x()]), x()]); }],
      3: [function () { return S([x(), P([S([x(), x()]), x()]), x()]); }, function () { return S([P([x(), x()]), P([x(), x()])]); }, function () { return P([S([x(), P([x(), x()])]), x()]); }],
      4: [function () { return S([x(), P([S([x(), P([x(), x()])]), x()]), P([x(), x()])]); }, function () { return P([S([P([x(), x()]), x()]), S([x(), P([x(), S([x(), x()])])])]); }, function () { return S([P([x(), S([x(), P([x(), S([x(), x()])])])]), x()]); }]
    };
    return pick(shapes[level], r)();
  }
  var mixedCircuit = function (level, r) { return { kind: 'mixed', input: { tree: mixedTree(level, r), known: 'V', source: pick(SOURCES, r) } }; };
  /* ponte com cinco valores sorteados e, às vezes, um resistor em série na saída; nunca equilibrada */
  function bridgeReq(r) {
    var v;
    do { v = [0, 1, 2, 3, 4].map(function () { return pick(VALUES, r); }); } while (v[0] * v[3] === v[2] * v[1]);
    var link = function (a, b, value) { return { type: 'R', a: a, b: b, value: value, unit: 'Ω' }; };
    var comps = [link('A', 'B', v[0]), link('A', 'C', v[1]), link('B', 'D', v[2]), link('C', 'D', v[3]), link('B', 'C', v[4])], end = 'D';
    if (r() < 0.5) { comps.push(link('D', 'E', pick(VALUES, r))); end = 'E'; }
    return { kind: 'network', input: { mode: 'req', terminals: ['A', end], components: comps } };
  }
  function circuitFor(level, type, r) {
    if (type === 'mixed') return mixedCircuit(level, r);
    if (level === 1) return simple(2, r);
    if (level === 2) return r() < 0.5 ? simple(3, r) : mixedCircuit(2, r);
    if (level === 3) return mixedCircuit(3, r);
    /* especialista: ponte e várias fontes, resolvidas pelo método nodal */
    if (type === 'req') return bridgeReq(r);
    var q = L.networkChallenge(r() < 0.5 ? 1 : 3, r);
    return { kind: 'network', input: q.input };
  }
  function solve(circuit) {
    if (circuit.kind === 'mixed') return L.mixed(circuit.input);
    if (circuit.kind === 'network') return L.network(circuit.input);
    return L.circuit(circuit.kind, circuit.input);
  }
  /* quais grandezas calculadas podem ser perguntadas em cada tipo */
  function candidates(c, type) {
    var all = L.fields(c).filter(function (f) { return Math.abs(f.value) > 1e-9; });
    var by = function (re) { return all.filter(function (f) { return re.test(f.key); }); };
    if (type === 'req') return by(/^Req$/);
    if (c.kind === 'network') {
      if (type === 'current') return by(/^IR\d+$/);
      if (type === 'power') return by(/^PR\d+$/);
      /* tensão: só nós que não são definidos diretamente por uma fonte ligada à referência */
      var ground = c.ground, fixed = {};
      c.input.components.forEach(function (x) { if (x.type === 'V') { if (x.a === ground) fixed[x.b] = true; if (x.b === ground) fixed[x.a] = true; } });
      return by(/^N[A-P]$/).filter(function (f) { return !fixed[f.key.slice(1)]; });
    }
    if (type === 'current') return by(/^I\d*$/);
    if (type === 'voltage') return by(/^V\d+$/).filter(function (f) { return Math.abs(f.value - c.V) > Math.abs(c.V) * 1e-9; });
    if (type === 'power') return by(/^P\d*$/);
    return by(/^(Req|I\d*|V\d+|P\d*)$/).filter(function (f) { return !/^V\d+$/.test(f.key) || Math.abs(f.value - c.V) > Math.abs(c.V) * 1e-9; });
  }

  /* ---------- identificar o erro: uma resolução com exatamente um passo errado ---------- */
  var OPS = {
    sum: function (v) { return v.reduce(function (a, b) { return a + b; }, 0); },
    par: function (v) { return 1 / v.reduce(function (a, b) { return a + 1 / b; }, 0); },
    invsum: function (v) { return v.reduce(function (a, b) { return a + 1 / b; }, 0); },
    mul: function (v) { return v[0] * v[1]; },
    div: function (v) { return v[0] / v[1]; }
  };
  var show = function (x) { return L.fmt(x, 4); };
  function expression(op, v) {
    if (op === 'sum') return v.map(show).join(' + ');
    if (op === 'par') return v.length === 2 ? '(' + show(v[0]) + ' × ' + show(v[1]) + ') ÷ (' + show(v[0]) + ' + ' + show(v[1]) + ')' : '1 ÷ (' + v.map(function (x) { return '1/' + show(x); }).join(' + ') + ')';
    if (op === 'invsum') return v.map(function (x) { return '1/' + show(x); }).join(' + ');
    return show(v[0]) + (op === 'mul' ? ' × ' : ' ÷ ') + show(v[1]);
  }
  /* Monta a resolução correta como uma lista de passos; cada argumento é um número do enunciado ou um passo anterior. */
  function solution(circuit) {
    var tree = circuit.kind === 'mixed' ? circuit.input.tree : { type: circuit.kind, items: circuit.input.resistors.map(function (x) { return { type: 'R', value: x.value, unit: x.unit }; }) };
    var steps = [], leaf = 0, group = 0;
    var step = function (s) { steps.push(s); return { step: steps.length - 1 }; };
    function reduce(n, top) {
      if (n.type === 'R') { var name = 'R' + (++leaf); return { node: n, name: name, ref: { given: n.value * L.MULT[n.unit || 'Ω'], name: name } }; }
      var kids = n.items.map(function (k) { return reduce(k, false); });
      var label = top ? 'Req' : 'R' + 'ABCDEFGH'[group++];
      var names = kids.map(function (k) { return k.name; });
      var ref = step({ op: n.type === 'series' ? 'sum' : 'par', args: kids.map(function (k) { return k.ref; }), name: label, unit: 'Ω', title: label + ': ' + names.slice(0, -1).join(', ') + ' e ' + names[names.length - 1] + ' em ' + (n.type === 'series' ? 'série' : 'paralelo') });
      return { node: n, name: label, ref: ref, kids: kids };
    }
    var topBlock = reduce(tree, true), sourceRef = { given: circuit.input.source, name: 'fonte' };
    var total = step({ op: 'div', args: [sourceRef, topBlock.ref], name: 'I', unit: 'A', title: 'Corrente total (tensão da fonte e Req)' });
    return { steps: steps, top: topBlock, source: sourceRef, total: total, totalReq: topBlock.ref };
  }
  /* desce até um resistor sorteado, calculando tensão (trecho em série) ou corrente (trecho em paralelo) */
  function descend(sol, r) {
    var block = sol.top, voltage = sol.source, current = sol.total;
    while (block.kids) {
      var parent = block.node.type, child = pick(block.kids, r);
      if (parent === 'series') {
        sol.steps.push({ op: 'mul', args: [current, child.ref], name: 'V de ' + child.name, unit: 'V', title: 'Tensão em ' + child.name + ' (corrente do trecho e resistência de ' + child.name + ')', childResistance: true });
        voltage = { step: sol.steps.length - 1 };
      } else {
        sol.steps.push({ op: 'div', args: [voltage, child.ref], name: 'I de ' + child.name, unit: 'A', title: 'Corrente em ' + child.name + ' (tensão do trecho e resistência de ' + child.name + ')', branch: true });
        current = { step: sol.steps.length - 1 };
      }
      block = child;
    }
    sol.steps.push({ op: 'mul', args: [voltage, current], name: 'P de ' + block.name, unit: 'W', title: 'Potência em ' + block.name + ' (sua tensão e sua corrente)', power: true });
  }
  function compute(steps, changed) {
    var values = [];
    var value = function (a) { return a.step === undefined ? a.given : values[a.step]; };
    steps.forEach(function (s, i) {
      var use = changed && changed.index === i ? changed : s, args = use.args.map(value);
      values.push(OPS[use.op](args));
    });
    return values;
  }
  var differs = function (a, b) { return Math.abs(a - b) > Math.abs(b) * 0.05 + 1e-12; };
  function mistakes(sol, i) {
    var s = sol.steps[i], list = [];
    var m = function (op, args, why) { list.push({ index: i, op: op, args: args, why: why }); };
    var swapped = [s.args[1], s.args[0]];
    if (s.op === 'sum') m('par', s.args, 'Em série as resistências se somam. Neste passo foi feita a conta de paralelo.');
    else if (s.op === 'par') { m('sum', s.args, 'Em paralelo as resistências não se somam diretamente. Somam-se os inversos e depois se inverte o resultado.'); m('invsum', s.args, 'Faltou inverter no final: a soma dos inversos é igual a 1 ÷ Req, não a Req.'); }
    else if (s.power) { m('div', s.args, 'Potência é tensão VEZES corrente (P = V × I), não uma divisão.'); }
    else if (s.op === 'mul') {
      m('div', s.args, 'Pela Lei de Ohm, V = I × R. Neste passo a corrente foi dividida pela resistência.');
      m('mul', [s.args[0], sol.totalReq], 'Para a tensão de um trecho, use a resistência desse trecho. Foi usada a resistência total do circuito.');
    } else if (s.branch) {
      m('mul', s.args, 'Pela Lei de Ohm, I = V ÷ R. Neste passo houve uma multiplicação.');
      m('div', [sol.source, s.args[1]], 'Foi usada a tensão da fonte. O certo é a tensão que existe nesse trecho.');
    } else {
      m('mul', s.args, 'Pela Lei de Ohm, I = V ÷ R. Neste passo a tensão foi multiplicada pela resistência.');
      m('div', swapped, 'A divisão foi invertida: I = V ÷ R, e não R ÷ V.');
    }
    return list;
  }
  function errorChallenge(level, r) {
    for (var attempt = 0; attempt < 60; attempt++) {
      var circuit = level === 1 ? simple(2, r) : level === 2 ? (r() < 0.5 ? simple(3, r) : mixedCircuit(2, r)) : mixedCircuit(level === 3 ? 3 : 4, r);
      var sol = solution(circuit);
      if (level > 1 || r() < 0.5) descend(sol, r);
      var right = compute(sol.steps), index = Math.floor(r() * sol.steps.length);
      var options = mistakes(sol, index).filter(function (m) { return differs(compute(sol.steps, m)[index], right[index]); });
      if (!options.length) continue;
      var bad = pick(options, r), wrong = compute(sol.steps, bad);
      var render = function (values, changed) {
        return sol.steps.map(function (s, i) {
          var use = changed && changed.index === i ? changed : s;
          var args = use.args.map(function (a) { return a.step === undefined ? a.given : values[a.step]; });
          return { title: s.title, text: expression(use.op, args) + ' = ' + show(values[i]) + ' ' + s.unit, name: s.name, unit: s.unit, value: values[i] };
        });
      };
      return { circuit: circuit, shown: render(wrong, bad), correct: render(right, null), errorIndex: index, why: bad.why, raw: sol.steps };
    }
    throw new Error('Não foi possível gerar o desafio.');
  }

  /* ---------- geração ---------- */
  function generate(level, type, seed) {
    if (!LEVELS[level - 1] || !TYPES.some(function (t) { return t[0] === type; })) throw new Error('Desafio desconhecido.');
    var r = random(seed * 31 + level * 7 + TYPES.map(function (t) { return t[0]; }).indexOf(type) + 1);
    var base = { id: level + '-' + type + '-' + seed, level: level, type: type, seed: seed };
    if (type === 'error') {
      var e = errorChallenge(level, r);
      base.circuit = e.circuit; base.solved = solve(e.circuit); base.error = e;
      base.prompt = 'Esta resolução tem exatamente um erro. Qual é o PRIMEIRO passo errado? (Os passos seguintes usam o valor dele.)';
      return base;
    }
    for (var attempt = 0; attempt < 60; attempt++) {
      var circuit = circuitFor(level, type, r), c = solve(circuit), list = candidates(c, type);
      if (!list.length) continue;
      var field = pick(list, r);
      base.circuit = circuit; base.solved = c; base.key = field.key; base.label = field.label; base.unit = field.unit; base.signed = !!field.signed; base.answer = field.value;
      base.prompt = 'Calcule: ' + field.label + '.' + (circuit.kind === 'network' && c.mode === 'solve' && field.signed ? ' Use o sinal de menos se o valor for contrário ao sentido indicado.' + (/^N/.test(field.key) ? ' A referência (0 V) é o nó ' + c.ground + '.' : '') : '');
      return base;
    }
    throw new Error('Não foi possível gerar o desafio.');
  }
  /* circuito do desafio no Montador Visual (na resistência equivalente entre dois pontos, entra uma fonte de teste) */
  function toBuilder(q) {
    var B = node ? require('./builder.js') : root.Builder, c = q.circuit;
    if (c.kind === 'mixed') return { doc: B.fromTree(c.input.tree, c.input.source), note: '' };
    if (c.kind !== 'network') return { doc: B.fromTree({ type: c.kind, items: c.input.resistors.map(function (x) { return { type: 'R', value: x.value, unit: x.unit }; }) }, c.input.source), note: '' };
    if (c.input.mode !== 'req') return { doc: B.fromNetwork(c.input), note: '' };
    var t = c.input.terminals;
    return { doc: B.fromNetwork({ components: c.input.components.concat({ type: 'V', a: t[0], b: t[1], value: 12, unit: 'V' }) }), note: 'Coloquei uma fonte de teste de 12 V entre ' + t[0] + ' e ' + t[1] + ': Req = 12 V ÷ corrente da fonte.' };
  }
  var TOLERANCE = 0.01;
  function check(q, answer) {
    if (q.type === 'error') return answer === q.error.errorIndex;
    return typeof answer === 'number' && isFinite(answer) && Math.abs(answer - q.answer) <= Math.abs(q.answer) * TOLERANCE;
  }
  function answerText(q, answer) { return q.type === 'error' ? 'Passo ' + (answer + 1) : L.eng(answer, q.unit); }

  /* ---------- pontuação e progressão ---------- */
  function blank() { return { v: 1, xp: 0, score: 0, streak: 0, best: 0, answered: 0, right: 0, stats: {}, history: [], pending: null }; }
  /* XP total necessário para chegar ao nível n do jogador: 0, 100, 300, 600, 1000… */
  var xpForLevel = function (n) { return 50 * n * (n - 1); };
  function playerLevel(xp) {
    var n = 1; while (xp >= xpForLevel(n + 1)) n++;
    var floor = xpForLevel(n), next = xpForLevel(n + 1);
    return { level: n, into: xp - floor, need: next - floor, next: next };
  }
  /* bônus de sequência: +10% dos pontos do nível por acerto anterior seguido, no máximo +50% */
  function reward(level, streakBefore) {
    var base = LEVELS[level - 1].points;
    return { xp: base, base: base, bonus: Math.round(base * Math.min(streakBefore, 5) / 10) };
  }
  var copy = function (x) { return JSON.parse(JSON.stringify(x)); };
  function start(state, level, type, seed) {
    var s = copy(state), skipped = false;
    if (s.pending) { s = finish(s, s.pending, 'skip', null).state; skipped = true; }
    s.pending = { level: level, type: type, seed: seed };
    return { state: s, skipped: skipped };
  }
  /* encerra o desafio pendente; cada desafio só pode ser encerrado uma vez */
  function finish(state, which, outcome, answer, at) {
    var s = copy(state), p = s.pending;
    if (!p || p.level !== which.level || p.type !== which.type || p.seed !== which.seed) throw new Error('Este desafio já foi encerrado.');
    var q = generate(p.level, p.type, p.seed);
    var correct = outcome === 'answer' && check(q, answer);
    var result = correct ? 'right' : outcome === 'skip' ? 'skip' : 'wrong';
    var gain = correct ? reward(p.level, s.streak) : { xp: 0, base: 0, bonus: 0 };
    var before = playerLevel(s.xp).level;
    s.streak = correct ? s.streak + 1 : 0; s.best = Math.max(s.best, s.streak);
    s.xp += gain.xp; s.score += gain.base + gain.bonus;
    if (result !== 'skip') {
      s.answered++; if (correct) s.right++;
      var key = p.level + ':' + p.type, st = s.stats[key] || [0, 0];
      s.stats[key] = [st[0] + (correct ? 1 : 0), st[1] + 1];
    }
    var entry = { level: p.level, type: p.type, seed: p.seed, result: result, answer: outcome === 'answer' ? answer : null, points: gain.base + gain.bonus, xp: gain.xp, at: at || Date.now(),
      prompt: q.type === 'error' ? 'Identificar o erro' : q.label, given: outcome === 'answer' ? answerText(q, answer) : '—', expected: answerText(q, q.type === 'error' ? q.error.errorIndex : q.answer) };
    s.history.unshift(entry); s.history = s.history.slice(0, HISTORY_LIMIT); s.pending = null;
    return { state: s, result: result, gain: gain, entry: entry, levelUp: playerLevel(s.xp).level > before ? playerLevel(s.xp).level : 0 };
  }
  /* aceita só dados salvos coerentes */
  function restore(data) {
    var s = blank();
    if (!data || data.v !== 1) return s;
    var int = function (x) { return typeof x === 'number' && isFinite(x) && x >= 0 ? Math.floor(x) : 0; };
    ['xp', 'score', 'streak', 'best', 'answered', 'right'].forEach(function (k) { s[k] = int(data[k]); });
    var valid = function (e) { return e && LEVELS[e.level - 1] && TYPES.some(function (t) { return t[0] === e.type; }) && typeof e.seed === 'number'; };
    if (data.stats && typeof data.stats === 'object') Object.keys(data.stats).forEach(function (k) { var v = data.stats[k]; if (Array.isArray(v)) s.stats[k] = [int(v[0]), int(v[1])]; });
    if (Array.isArray(data.history)) s.history = data.history.filter(valid).slice(0, HISTORY_LIMIT);
    if (valid(data.pending)) s.pending = { level: data.pending.level, type: data.pending.type, seed: data.pending.seed };
    return s;
  }

  var api = { LEVELS: LEVELS, TYPES: TYPES, typeName: typeName, TOLERANCE: TOLERANCE, random: random, generate: generate, solve: solve, check: check, toBuilder: toBuilder, answerText: answerText, blank: blank, restore: restore, start: start, finish: finish, reward: reward, playerLevel: playerLevel, xpForLevel: xpForLevel, ops: OPS };
  if (node) module.exports = api; else root.Challenges = api;
})(this);
