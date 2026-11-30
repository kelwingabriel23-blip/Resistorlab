/* Resistor Lab: instrumentos virtuais. Multímetro de corrente contínua com duas pontas de prova.
   Recebe as ligações montadas pela bancada (bench.js) e consulta o motor (sim.js).
   Não conhece tela nem armazenamento.
   Regra principal: todo número mostrado vem de uma solução do modelo; sem solução, não há número. */
(function (root) {
  'use strict';
  var node = typeof module !== 'undefined' && module.exports;
  var L = node ? require('./network.js') : root.Lab;
  var S = node ? require('./sim.js') : root.Sim;
  var N = L.nodal;

  var FUNCTIONS = [
    { id: 'V', key: 'V⎓', name: 'Tensão DC', unit: 'V' },
    { id: 'A', key: 'A⎓', name: 'Corrente DC', unit: 'A' },
    { id: 'R', key: 'Ω', name: 'Resistência', unit: 'Ω' },
    { id: 'C', key: '•)))', name: 'Continuidade', unit: 'Ω' },
    { id: 'P', key: 'P', name: 'Potência calculada', unit: 'W' }
  ];
  var COUNTS = [2000, 4000, 6000, 20000];
  /* décadas das escalas e limite do instrumento */
  var SPAN = { V: { from: -1, to: 3, cap: 1000 }, A: { from: -4, to: 1, cap: 10 }, R: { from: 2, to: 8, cap: Infinity } };
  var DASH = '– – – –';

  var clean = function (x) { return Number(x.toPrecision(12)); };
  var comma = function (s) { return String(s).replace('.', ','); };

  /* escalas de uma função para um instrumento de "counts" contagens (2000 = 3½ dígitos) */
  function ranges(fn, counts) {
    var span = SPAN[fn === 'C' ? 'R' : fn];
    if (!span) return [];
    counts = COUNTS.indexOf(counts) >= 0 ? counts : 2000;
    var lead = counts / Math.pow(10, Math.floor(Math.log(counts) / Math.LN10 + 1e-9)), out = [];
    for (var k = span.from; k <= span.to; k++) {
      var natural = clean(lead * Math.pow(10, k)), capped = natural > span.cap, full = capped ? span.cap : natural;
      var resolution = clean(natural / counts);
      var unit, factor;
      if (fn === 'V') { unit = full < 1 ? 'mV' : 'V'; factor = full < 1 ? 1e-3 : 1; }
      else if (fn === 'A') { unit = full < 1e-3 ? 'µA' : full < 1 ? 'mA' : 'A'; factor = full < 1e-3 ? 1e-6 : full < 1 ? 1e-3 : 1; }
      else { unit = full < 1e3 ? 'Ω' : full < 1e6 ? 'kΩ' : 'MΩ'; factor = full < 1e3 ? 1 : full < 1e6 ? 1e3 : 1e6; }
      out.push({ index: out.length, full: full, resolution: resolution, max: capped ? Math.round(full / resolution) : counts - 1, unit: unit, factor: factor, decimals: Math.max(0, Math.round(-Math.log(resolution / factor) / Math.LN10)), label: comma(clean(full / factor)) + ' ' + unit });
    }
    return out;
  }

  /* encaixa um valor numa escala: choice = 'auto' ou índice da escala manual */
  function fit(fn, value, choice, counts) {
    var list = ranges(fn, counts), size = Math.abs(value), range = null;
    if (typeof choice === 'number' && list[choice]) range = list[choice];
    else {
      for (var i = 0; i < list.length && !range; i++) if (Math.round(size / list[i].resolution) <= list[i].max) range = list[i];
      range = range || list[list.length - 1];
    }
    var steps = Math.round(size / range.resolution), over = !(steps <= range.max);
    var text = over ? 'OL' : (value < 0 && steps > 0 ? '−' : '') + comma((steps * range.resolution / range.factor).toFixed(range.decimals));
    return { range: range, over: over, text: text, unit: range.unit, belowResolution: !over && size > 0 && steps === 0 };
  }

  var precise = function (value, unit) { return L.eng(value, unit, 6); };
  var names = function (list) { return list.map(function (e) { return e.name; }).join(', '); };
  var between = function (list, a, b) { return list.filter(function (e) { return (e.a === a && e.b === b) || (e.a === b && e.b === a); }); };
  var terminalsOn = function (list, n) { return list.reduce(function (total, e) { return total + (e.a === n ? 1 : 0) + (e.b === n ? 1 : 0); }, 0); };
  var openGaps = function (net, a, b) { return net.switches.filter(function (s) { return !s.closed && ((s.a === a && s.b === b) || (s.a === b && s.b === a)); }); };
  /* a peça cujos dois terminais estão sob as pontas (intenção clara de quem mede) */
  function partUnderProbes(req) {
    var x = String(req.red).split(':'), y = String(req.black).split(':');
    return x[0] === y[0] && x[1] !== y[1] ? x[0] : null;
  }

  function blank(fn) {
    return { fn: fn, status: 'waiting', code: '', value: null, text: DASH, unit: '', range: null, badges: [], message: '', notes: [], model: null, uncertainty: null, component: null, placement: null, candidates: [], continuity: null, isolate: null, would: null };
  }
  function stop(r, status, code, message, badge, kind) {
    r.status = status; r.code = code; r.message = message; r.value = null; r.text = status === 'overload' || status === 'open' ? 'OL' : status === 'error' ? 'ERR' : DASH;
    if (badge) r.badges.push({ kind: kind || 'bad', text: badge });
    return r;
  }
  /* coloca o número no visor, na escala pedida */
  function show(r, req, value, unit) {
    var fitted = fit(r.fn, value, r.fn === 'C' ? 'auto' : req.range, req.counts);
    r.value = value; r.text = fitted.text; r.unit = fitted.unit;
    r.range = { index: fitted.range.index, label: fitted.range.label, auto: r.fn === 'C' || typeof req.range !== 'number' };
    r.model = precise(value, unit);
    if (fitted.over) {
      r.status = 'overload'; r.code = 'range'; r.value = value;
      r.badges.push({ kind: 'bad', text: 'SOBRECARGA' });
      r.message = r.range.auto ? 'O valor passa da maior escala do instrumento.' : 'O valor não cabe na escala de ' + fitted.range.label + '. Escolha uma escala maior ou use a automática.';
      return r;
    }
    r.status = 'ok';
    if (fitted.belowResolution) r.notes.push('Há um valor muito pequeno, abaixo da resolução desta escala. Use uma escala menor.');
    if (req.tolerance) {
      var u = req.tolerance.pct / 100 * Math.abs(value) + req.tolerance.digits * fitted.range.resolution;
      r.uncertainty = '± ' + L.eng(u, unit, 3) + ' (especificação configurada: ' + comma(req.tolerance.pct) + ' % da leitura + ' + req.tolerance.digits + ' dígito(s))';
    }
    return r;
  }

  var CONFLICT = {
    'shorted-source': 'Há uma fonte ideal em curto-circuito. A corrente seria infinita, então o circuito não tem solução.',
    'source-conflict': 'Há fontes ideais de valores diferentes impondo tensões contraditórias nos mesmos pontos. O circuito não tem solução.'
  };
  function noSolution(r, solved) {
    var c = solved.conflicts.filter(function (x) { return x.code !== 'indeterminate'; })[0];
    return stop(r, 'error', 'no-solution', c ? CONFLICT[c.code] : 'O circuito não tem solução.', 'SEM SOLUÇÃO');
  }
  var unsolved = function (solved, nets) { return nets.some(function (n) { return solved.islandOf.hasOwnProperty(n) && solved.islands[solved.islandOf[n]].status === 'no-solution'; }); };

  /* ---------- tensão: entre dois nós, em paralelo ---------- */
  function volts(r, net, req, na, nb) {
    var base = S.cached(net.elements), v = base.voltage(na, nb);
    if (v.state === 'no-solution') return noSolution(r, base);
    if (v.state === 'floating') {
      return stop(r, 'invalid', 'floating', 'Não há ligação elétrica entre as duas pontas, então a tensão entre elas não é definida.' + (net.supply ? '' : ' A fonte está desligada, com a saída desconectada.'), 'SEM REFERÊNCIA', 'warn');
    }
    var value = v.value;
    if (req.rv > 0 && na !== nb) {
      var loaded = S.cached(net.elements.concat({ id: '__meter', kind: 'R', a: na, b: nb, q: N.exact(req.rv) })).voltage(na, nb);
      value = loaded.value;
      if (Math.abs(value - v.value) > 1e-9 * Math.max(1, Math.abs(v.value))) r.notes.push('Carga do voltímetro: com ' + L.eng(req.rv, 'Ω') + ' de entrada a leitura é ' + precise(value, 'V') + '. Com um voltímetro ideal seria ' + precise(v.value, 'V') + '.');
    }
    var gaps = openGaps(net, na, nb);
    if (gaps.length) r.notes.push('Há interruptor aberto entre os pontos medidos (' + names(gaps) + ').');
    if (na === nb) r.notes.push('As duas pontas estão no mesmo nó (ligadas por fio): a diferença de potencial é zero.');
    if (!net.supply) r.notes.push('Fonte desligada: sem fonte ativa não há tensão.');
    if (value < 0) r.notes.push('Leitura negativa: a ponta vermelha está no ponto de menor potencial.');
    return show(r, req, value, 'V');
  }

  /* ---------- corrente: em série, com resistência interna ---------- */
  function placementOf(net, req, na, nb) {
    if (req.inserted) return { kind: 'series', how: 'wire' };
    var direct = between(net.all, na, nb);
    if (direct.length) return { kind: 'parallel', parts: direct };
    if (openGaps(net, na, nb).length || terminalsOn(net.all, na) <= 1 || terminalsOn(net.all, nb) <= 1) return { kind: 'series', how: 'gap' };
    return { kind: 'branch' };
  }
  /* o amperímetro como peça do circuito: a resistência interna ou, no ideal, uma fonte de 0 V */
  function ammeter(a, b, ra) { return ra > 0 ? { id: '__meter', kind: 'R', a: a, b: b, q: N.exact(ra) } : { id: '__meter', kind: 'V', a: a, b: b, q: N.ZERO }; }
  /* o que o instrumento acrescenta ao circuito mostrado na análise: só o amperímetro bem ligado, em série (senão null) */
  function inCircuit(net, req) {
    var has = function (k) { return !!k && net.netOf.hasOwnProperty(k); };
    if (req.fn !== 'A' || !has(req.red) || !has(req.black)) return null;
    var a = net.netOf[req.red], b = net.netOf[req.black], ra = req.ra > 0 ? req.ra : 0;
    if (a === b || placementOf(net, req, a, b).kind !== 'series') return null;
    return { resistance: ra, element: ammeter(a, b, ra) };
  }
  function amps(r, net, req, na, nb) {
    if (na === nb) {
      return stop(r, 'invalid', 'bypass', req.inserted ? 'Abrir só este fio não interrompe o caminho: outro fio (ou interruptor fechado) liga os mesmos dois pontos, e a corrente passa por ele. Escolha outro fio.' : 'As duas pontas estão ligadas por fio: a corrente passa pelo fio, e não por dentro do medidor. Para medir corrente, abra um fio e coloque o medidor no lugar dele (em série).', 'MEDIÇÃO INVÁLIDA');
    }
    var ra = req.ra > 0 ? req.ra : 0;
    var meter = function (resistance) { return ammeter(na, nb, resistance); };
    /* corrente que entra pela ponta vermelha e sai pela preta */
    var through = function (solved, resistance) { var m = solved.elements.__meter; return m.I === null ? null : (resistance > 0 ? m.I : -m.I) || 0; };
    var place = placementOf(net, req, na, nb);
    r.placement = place.kind;
    var solved = S.cached(net.elements.concat(meter(ra)));
    if (unsolved(solved, [na, nb])) {
      var before = S.cached(net.elements);
      if (unsolved(before, [na, nb])) return noSolution(r, before);
      stop(r, 'overload', 'short', 'CURTO PELO AMPERÍMETRO: o medidor de resistência quase nula ficou ligado direto sobre uma fonte. A corrente não teria limite; num multímetro real o fusível queima (ou algo pior). Retire as pontas e meça em série.', 'CURTO');
      return r;
    }
    if (solved.elements.__meter.state === 'indeterminate') return stop(r, 'error', 'indeterminate', 'A corrente se divide entre caminhos ideais (sem resistência) de forma indefinida. Não existe um valor único para mostrar.', 'INDETERMINADO');
    var value = through(solved, ra), limit = SPAN.A.cap;
    if (place.kind !== 'series') {
      var why = place.kind === 'parallel'
        ? 'O amperímetro está em PARALELO com ' + names(place.parts) + '. Assim ele cria um atalho e muda o circuito. Corrente se mede em série: abra um fio e coloque o medidor no lugar dele.'
        : 'As pontas ligam dois pontos diferentes do circuito, criando um caminho novo. Corrente se mede em série: abra um fio e coloque o medidor no lugar dele.';
      r.would = precise(value, 'A');
      if (Math.abs(value) > limit) return stop(r, 'overload', 'fuse', why + ' Neste ponto passariam mais de ' + limit + ' A pelo medidor: o fusível queimaria.', 'FUSÍVEL');
      return stop(r, 'invalid', place.kind, why, 'MEDIÇÃO INVÁLIDA');
    }
    if (Math.abs(value) > limit) {
      stop(r, 'overload', 'fuse', 'A corrente passa do limite de ' + limit + ' A do instrumento: num multímetro real o fusível queimaria.', 'SOBRECARGA');
      r.model = precise(value, 'A');
      return r;
    }
    /* o circuito está aberto? decide-se pela topologia, com todas as fontes no lugar */
    var shape = S.cached(net.all.concat(meter(ra))), isOpen = !unsolved(shape, [na, nb]) && shape.elements.__meter.branch === 'open';
    show(r, req, value, 'A');
    if (isOpen && r.status === 'ok') {
      r.status = 'open'; r.code = 'open-circuit';
      r.badges.push({ kind: 'warn', text: 'CIRCUITO ABERTO' });
      var open = net.switches.filter(function (s) { return !s.closed; });
      r.message = 'Não há caminho fechado passando pelo medidor: a corrente neste ramo é nula.' + (open.length ? ' Interruptor(es) aberto(s): ' + names(open) + '.' : '');
    } else if (!net.supply) r.notes.push('Fonte desligada: não há corrente.');
    else if (solved.elements.__meter.branch === 'zero') r.notes.push('Existe caminho fechado, mas a corrente aqui é zero: não há diferença de potencial resultante (ponte em equilíbrio ou fontes que se anulam).');
    if (ra > 0) {
      var ideal = S.cached(net.elements.concat(meter(0)));
      var without = unsolved(ideal, [na, nb]) || ideal.elements.__meter.state === 'indeterminate' ? null : through(ideal, 0);
      r.notes.push('Resistência interna do amperímetro: ' + L.eng(ra, 'Ω') + '. Queda de tensão no medidor: ' + precise(Math.abs(value * ra), 'V') + '.' + (without !== null && Math.abs(without - value) > 1e-9 * Math.max(1e-12, Math.abs(without)) ? ' Com um amperímetro ideal a corrente seria ' + precise(without, 'A') + '.' : ''));
    }
    if (value < 0) r.notes.push('Leitura negativa: a corrente entra pela ponta preta. Inverta as pontas para ler positivo.');
    return r;
  }

  /* ---------- resistência e continuidade: sem fonte, só com os resistores ---------- */
  function ohms(r, net, req, na, nb) {
    var what = r.fn === 'C' ? 'testar continuidade' : 'medir resistência';
    if (net.supply) {
      var base = S.cached(net.elements);
      var live = [na, nb].some(function (n) { return base.islandOf.hasOwnProperty(n) && base.islands[base.islandOf[n]].powered; });
      if (live) return stop(r, 'invalid', 'powered', 'Há uma fonte ligada neste trecho. Desligue a fonte antes de ' + what + '. Num multímetro real, isso daria leitura errada e poderia danificar o instrumento.', 'FONTE LIGADA');
    }
    var resistors = net.elements.filter(function (e) { return e.kind === 'R'; }), value = null;
    if (na === nb) value = N.ZERO;
    else {
      var test = S.cached(resistors.concat({ id: '__test', kind: 'V', a: na, b: nb, q: N.ONE }));
      var current = test.elements.__test.exact.i;
      if (!N.isZero(current)) value = N.div(N.ONE, current);
    }
    var under = partUnderProbes(req), direct = between(resistors, na, nb);
    var target = resistors.filter(function (e) { return e.id === under; })[0] || (direct.length === 1 ? direct[0] : null);
    if (target) r.component = { id: target.id, name: target.name, kind: 'R' };
    if (!net.supply) r.notes.push('Fonte desligada, com a saída desconectada do circuito.');
    if (value !== null && na !== nb) {
      if (target && S.path(resistors.filter(function (e) { return e !== target; }), na, nb) !== null) {
        r.badges.push({ kind: 'warn', text: 'NÃO ISOLADO' });
        r.isolate = target.id;
        r.notes.push('A leitura é a resistência EQUIVALENTE entre as pontas: há outro caminho além de ' + target.name + '. Para medir só ' + target.name + ', solte um dos terminais dele.');
      } else if (target) r.notes.push(target.name + ' é o único caminho entre as pontas: a leitura é a resistência só dele.');
      else r.notes.push('A leitura é a resistência equivalente de tudo o que liga os dois pontos.');
    } else if (value !== null) {
      r.notes.push('As duas pontas estão ligadas direto por fio ou interruptor fechado.');
      if (target) r.notes.push(target.name + ' está em curto neste circuito: solte um terminal para medir o resistor.');
      if (target) r.isolate = target.id;
    }

    if (r.fn === 'C') {
      var limit = req.threshold > 0 ? req.threshold : 30;
      if (value === null) {
        r.continuity = false;
        stop(r, 'open', 'open-circuit', 'Circuito aberto: não há caminho entre as pontas.', 'SEM CONTINUIDADE (ABERTO)');
        return r;
      }
      r.continuity = N.num(value) <= limit * (1 + 1e-12);
      show(r, req, N.num(value), 'Ω');
      r.badges.unshift(r.continuity ? { kind: 'ok', text: 'CONTINUIDADE' } : { kind: 'warn', text: 'SEM CONTINUIDADE' });
      r.message = (r.continuity ? 'Há caminho de baixa resistência' : 'Há caminho, mas a resistência passa do limite') + ' (limite: ' + L.eng(limit, 'Ω') + ').';
      return r;
    }
    if (value === null) return stop(r, 'open', 'open-circuit', 'Circuito aberto: não há caminho entre as pontas (resistência infinita).', 'CIRCUITO ABERTO', 'warn');
    return show(r, req, N.num(value), 'Ω');
  }

  /* ---------- potência: calculada a partir de V e I de um componente (não é medida direta) ---------- */
  function watts(r, net, req, na, nb) {
    var under = partUnderProbes(req), list = net.all.filter(function (e) { return e.id === under; });
    if (!list.length) list = between(net.all, na, nb);
    if (!list.length) return stop(r, 'invalid', 'not-component', 'A potência é de um componente. Encoste as pontas nos dois terminais de um resistor ou de uma fonte.', 'MEDIÇÃO INVÁLIDA');
    var chosen = list.filter(function (e) { return e.id === req.target; })[0] || (list.length === 1 ? list[0] : null);
    r.candidates = list.length > 1 ? list.map(function (e) { return { id: e.id, name: e.name }; }) : [];
    if (!chosen) return stop(r, 'invalid', 'choose', 'Há mais de um componente entre as pontas (' + names(list) + '). Escolha de qual deles calcular a potência.', 'ESCOLHA UM', 'warn');
    r.component = { id: chosen.id, name: chosen.name, kind: chosen.kind };
    var base = S.cached(net.elements), probe = base.voltage(na, nb);
    if (unsolved(base, [na, nb])) return noSolution(r, base);
    var data = base.elements[chosen.id], v, i, p;
    if (!data) { v = 0; i = 0; p = 0; r.notes.push('Fonte desligada: ' + chosen.name + ' não fornece nem recebe energia.'); }
    else {
      if (data.state === 'indeterminate') return stop(r, 'error', 'indeterminate', 'A corrente de ' + chosen.name + ' não tem valor único (fontes ideais dividem a corrente de forma indefinida), então a potência também não.', 'INDETERMINADO');
      v = probe.value; i = data.I; p = data.P;
      if (!net.supply) r.notes.push('Fonte desligada: não há potência.');
    }
    /* abaixo de 1 pW o visor continua em pW, sem notação científica */
    var size = Math.abs(p) || 0, tiny = size > 0 && size < 1e-12;
    var shown = !tiny ? L.eng(size, 'W', 4) : (size < 1e-15 ? '< 0,001' : L.fmt(size / 1e-12, 3)) + ' pW', cut = shown.lastIndexOf(' ');
    r.status = 'ok'; r.value = Math.abs(p) || 0; r.text = shown.slice(0, cut); r.unit = shown.slice(cut + 1); r.model = precise(Math.abs(p) || 0, 'W');
    r.badges.push({ kind: 'info', text: 'CALCULADA' });
    var role = chosen.kind === 'R' ? 'dissipada por ' : p > 0 ? 'fornecida por ' : p < 0 ? 'recebida por ' : 'em ';
    r.message = 'Potência ' + role + chosen.name + '.';
    r.notes.push('P = V × I = ' + precise(Math.abs(v), 'V') + ' × ' + precise(Math.abs(i), 'A') + ' = ' + r.model + '. V é a tensão entre as pontas; I é a corrente de ' + chosen.name + ' calculada pelo modelo.');
    return r;
  }

  /* req: {fn, red, black, range, counts, rv, ra, threshold, tolerance, inserted, target} */
  function measure(net, req) {
    var r = blank(req.fn);
    var info = FUNCTIONS.filter(function (f) { return f.id === req.fn; })[0];
    if (!info) throw new Error('Função desconhecida no multímetro.');
    r.unit = info.unit;
    var has = function (k) { return !!k && net.netOf.hasOwnProperty(k); };
    if (!has(req.red) || !has(req.black)) {
      r.message = !has(req.red) && !has(req.black) ? 'Conecte as pontas vermelha e preta.' : !has(req.red) ? 'Falta conectar a ponta vermelha.' : 'Falta conectar a ponta preta.';
      return r;
    }
    var na = net.netOf[req.red], nb = net.netOf[req.black];
    if (req.fn === 'V') return volts(r, net, req, na, nb);
    if (req.fn === 'A') return amps(r, net, req, na, nb);
    if (req.fn === 'P') return watts(r, net, req, na, nb);
    return ohms(r, net, req, na, nb);
  }

  var api = { FUNCTIONS: FUNCTIONS, COUNTS: COUNTS, DASH: DASH, ranges: ranges, fit: fit, measure: measure, inCircuit: inCircuit };
  if (node) module.exports = api; else root.Meter = api;
})(this);
