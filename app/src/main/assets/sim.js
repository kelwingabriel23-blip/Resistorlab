/* Resistor Lab: motor de simulação em corrente contínua.
   Camada pura: recebe uma lista de elementos ligados a nós e devolve tensões e correntes.
   Não conhece tela, armazenamento nem o desenho do circuito. */
(function (root) {
  'use strict';
  var node = typeof module !== 'undefined' && module.exports;
  var L = node ? require('./network.js') : root.Lab;
  var N = L.nodal;

  /* Modelos matemáticos implementados e testados. Só o que está aqui pode ser simulado.
     Capacitor, indutor, diodo, LED e transistor NÃO têm modelo: eles precisam de análise no tempo
     ou iterativa (não linear), que este motor ainda não faz. */
  var MODELS = {
    R: { name: 'Resistor ideal', law: 'V = R × I', analysis: 'dc-linear' },
    V: { name: 'Fonte de tensão contínua ideal', law: 'Va − Vb = E', analysis: 'dc-linear' }
  };
  var supports = function (kind) { return Object.prototype.hasOwnProperty.call(MODELS, kind); };

  function finder() {
    var up = {};
    var find = function (x) { while (up[x] !== undefined && up[x] !== x) x = up[x]; return x; };
    return { find: find, join: function (a, b) { var x = find(a), y = find(b); if (x === y) return false; up[x] = y; return true; } };
  }

  /* caminho entre dois nós usando só os elementos aceitos por "use"; devolve [{e, from}] ou null */
  function path(elements, from, to, use) {
    if (from === to) return [];
    var seen = {}, queue = [[from, []]]; seen['$' + from] = true;
    while (queue.length) {
      var item = queue.shift();
      for (var i = 0; i < elements.length; i++) {
        var e = elements[i];
        if (use && !use(e)) continue;
        var next = e.a === item[0] ? e.b : e.b === item[0] ? e.a : null;
        if (next === null || seen['$' + next]) continue;
        var way = item[1].concat({ e: e, from: item[0] });
        if (next === to) return way;
        seen['$' + next] = true; queue.push([next, way]);
      }
    }
    return null;
  }

  /* Blocos (componentes biconexos). Corrente só circula em um bloco que contenha uma fonte:
     é assim que se distingue um ramo interrompido de uma corrente nula por equilíbrio. */
  function blocks(elements) {
    var edges = elements.filter(function (e) { return e.a !== e.b; }), at = {};
    edges.forEach(function (e) { (at['$' + e.a] = at['$' + e.a] || []).push(e); (at['$' + e.b] = at['$' + e.b] || []).push(e); });
    var index = {}, low = {}, time = 0, stack = [], used = {}, out = [];
    function visit(u) {
      index['$' + u] = low['$' + u] = ++time;
      (at['$' + u] || []).forEach(function (e) {
        if (used['$' + e.id]) return;
        used['$' + e.id] = true;
        var v = e.a === u ? e.b : e.a;
        stack.push(e);
        if (!index['$' + v]) {
          visit(v);
          low['$' + u] = Math.min(low['$' + u], low['$' + v]);
          if (low['$' + v] >= index['$' + u]) {
            var block = [], top;
            do { top = stack.pop(); block.push(top); } while (top !== e);
            out.push(block);
          }
        } else low['$' + u] = Math.min(low['$' + u], index['$' + v]);
      });
    }
    edges.forEach(function (e) { if (!index['$' + e.a]) visit(e.a); });
    return out;
  }

  /* elements: [{id, kind:'R'|'V', a, b, q}] com q = fração exata (Ω ou V).
     Fonte: a é o polo +. Uma fonte de 0 V representa um condutor ideal que mede corrente. */
  function solve(elements) {
    var ids = {};
    elements.forEach(function (e) {
      if (!supports(e.kind)) throw new Error('Componente sem modelo de simulação: ' + e.kind + '.');
      if (ids['$' + e.id]) throw new Error('Há elementos repetidos no circuito.');
      ids['$' + e.id] = true;
      if (e.kind === 'R' && !(N.num(e.q) > 0)) throw new Error('Resistência precisa ser maior que zero.');
    });

    /* ilhas: partes eletricamente ligadas entre si */
    var u = finder();
    elements.forEach(function (e) { u.join('$' + e.a, '$' + e.b); });
    var islands = [], byRoot = {}, islandOf = {};
    var ordered = elements.filter(function (e) { return e.a !== e.b; }).concat(elements.filter(function (e) { return e.a === e.b; }));
    ordered.forEach(function (e) {
      var r = u.find('$' + e.a), island = byRoot[r];
      if (!island) { island = byRoot[r] = { nodes: [], elements: [], status: 'ok', ground: null, hasSource: false, powered: false }; islands.push(island); }
      island.elements.push(e);
      if (e.kind === 'V') { island.hasSource = true; if (!N.isZero(e.q)) island.powered = true; }
      [e.a, e.b].forEach(function (n) { if (!islandOf.hasOwnProperty(n)) { islandOf[n] = islands.indexOf(island); island.nodes.push(n); } });
    });

    var out = { islands: islands, islandOf: islandOf, elements: {}, potential: {}, conflicts: [], checks: { kcl: true, kvl: true, power: true } };
    var driven = {};
    blocks(elements).forEach(function (block) {
      if (block.length < 2) return; /* um elemento sozinho no bloco não fecha caminho nenhum */
      if (!block.some(function (e) { return e.kind === 'V' && !N.isZero(e.q); })) return;
      block.forEach(function (e) { driven['$' + e.id] = true; });
    });

    islands.forEach(function (island) {
      /* fontes ideais formando malha entre si: ou há contradição (sem solução) ou a divisão de corrente é indefinida */
      var tree = [], redundant = {}, unknownCurrent = {};
      island.elements.forEach(function (e) {
        if (e.kind !== 'V') return;
        var way = path(tree, e.a, e.b);
        if (way === null) { tree.push(e); return; }
        var drop = N.ZERO;
        way.forEach(function (s) { drop = N.add(drop, s.from === s.e.a ? s.e.q : N.neg(s.e.q)); });
        var involved = [e.id].concat(way.map(function (s) { return s.e.id; }));
        if (N.isZero(N.sub(drop, e.q))) {
          redundant['$' + e.id] = true;
          involved.forEach(function (id) { unknownCurrent['$' + id] = true; });
          if (island.status === 'ok') island.status = 'indeterminate';
          out.conflicts.push({ code: 'indeterminate', ids: involved });
        } else {
          island.status = 'no-solution';
          out.conflicts.push({ code: e.a === e.b ? 'shorted-source' : 'source-conflict', ids: involved });
        }
      });
      if (island.status === 'no-solution') {
        island.elements.forEach(function (e) { out.elements[e.id] = { id: e.id, kind: e.kind, state: 'no-solution', branch: null, V: null, I: null, P: null, exact: null }; });
        return;
      }

      var active = island.elements.filter(function (e) { return e.a !== e.b && !redundant['$' + e.id]; });
      var names = {}, list = active.map(function (e, i) {
        var name = e.kind + (i + 1); names['$' + e.id] = name;
        return { type: e.kind, name: name, a: e.a, b: e.b, q: e.q, value: N.num(e.q), id: e.id };
      });
      var first = list.filter(function (c) { return c.type === 'V'; })[0];
      island.ground = first ? first.b : island.nodes[0];
      var sol = { v: {}, j: {} };
      if (list.length) sol = N.potentials(list, island.nodes, island.ground);
      else sol.v[island.ground] = N.ZERO;
      island.nodes.forEach(function (n) { out.potential[n] = sol.v[n]; });

      var exact = {};
      island.elements.forEach(function (e) {
        var volts = N.sub(sol.v[e.a], sol.v[e.b]), current;
        if (e.kind === 'R') current = N.div(volts, e.q);
        else current = names['$' + e.id] ? sol.j[names['$' + e.id]] : N.ZERO; /* fonte: corrente que sai pelo polo a */
        var power = N.mul(volts, current), unknown = !!unknownCurrent['$' + e.id];
        exact[e.id] = { u: volts, i: current, p: power };
        var branch = e.a === e.b ? 'short' : !driven['$' + e.id] ? 'open' : N.isZero(current) ? 'zero' : 'live';
        out.elements[e.id] = {
          id: e.id, kind: e.kind, state: unknown ? 'indeterminate' : 'ok', branch: branch,
          V: N.num(volts), I: unknown ? null : N.num(current), P: unknown ? null : N.num(power),
          exact: { u: volts, i: unknown ? null : current, p: unknown ? null : power }
        };
      });

      /* conferências exatas com a solução encontrada (nas malhas indefinidas vale a solução particular) */
      island.nodes.forEach(function (n) {
        var total = N.ZERO;
        list.forEach(function (c) {
          if (c.a !== n && c.b !== n) return;
          var i = exact[c.id].i, leaving = c.type === 'R' ? (c.a === n ? i : N.neg(i)) : (c.a === n ? N.neg(i) : i);
          total = N.add(total, leaving);
        });
        if (!N.isZero(total)) out.checks.kcl = false;
      });
      N.loops(list, island.nodes).forEach(function (cycle) {
        var total = N.ZERO;
        cycle.forEach(function (s) { var v = s.c.type === 'V' ? s.c.q : N.mul(exact[s.c.id].i, s.c.q); total = N.add(total, s.from === s.c.a ? v : N.neg(v)); });
        if (!N.isZero(total)) out.checks.kvl = false;
      });
      var given = N.ZERO, taken = N.ZERO;
      list.forEach(function (c) { if (c.type === 'R') taken = N.add(taken, exact[c.id].p); else given = N.add(given, exact[c.id].p); });
      if (!N.isZero(N.sub(given, taken))) out.checks.power = false;
    });

    /* tensão entre dois nós: só existe se houver ligação elétrica entre eles */
    out.voltage = function (a, b) {
      if (a === b) {
        var own = islandOf.hasOwnProperty(a) ? islands[islandOf[a]] : null;
        return own && own.status === 'no-solution' ? { state: 'no-solution' } : { state: 'ok', value: 0, exact: N.ZERO };
      }
      var ia = islandOf.hasOwnProperty(a) ? islandOf[a] : null, ib = islandOf.hasOwnProperty(b) ? islandOf[b] : null;
      if ((ia !== null && islands[ia].status === 'no-solution') || (ib !== null && islands[ib].status === 'no-solution')) return { state: 'no-solution' };
      if (ia === null || ib === null || ia !== ib) return { state: 'floating' };
      var d = N.sub(out.potential[a], out.potential[b]);
      return { state: 'ok', value: N.num(d), exact: d };
    };
    return out;
  }

  /* No mesmo toque o visor, o guia, a análise e o desenho pedem a mesma rede. Guarda as últimas soluções,
     identificadas pela descrição completa dos elementos. Quem recebe o resultado só lê, nunca altera. */
  var recent = [], KEEP = 8;
  var describe = function (elements) { return JSON.stringify(elements, function (k, v) { return typeof v === 'bigint' ? v.toString() : v; }); };
  function cached(elements) {
    var key = describe(elements);
    for (var i = 0; i < recent.length; i++) if (recent[i].key === key) { var hit = recent.splice(i, 1)[0]; recent.unshift(hit); return hit.result; }
    var result = solve(elements);
    recent.unshift({ key: key, result: result });
    if (recent.length > KEEP) recent.pop();
    return result;
  }

  var api = { MODELS: MODELS, supports: supports, solve: solve, cached: cached, path: path };
  if (node) module.exports = api; else root.Sim = api;
})(this);
