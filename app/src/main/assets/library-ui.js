/* Resistor Lab: telas da Biblioteca de Eletrônica (lista, busca, artigo e exercícios). */
window.LibraryUI = function (ui) {
  'use strict';
  var L = window.Lab, Lib = window.Library, h = ui.h, btn = ui.btn, card = ui.card, add = ui.add, field = ui.field, select = ui.select, numInput = ui.numInput, store = ui.store;
  var filter = { query: '', level: 0, cat: '' };
  var done = function () { var d = store.get('library.done', {}); return d && typeof d === 'object' ? d : {}; };
  var solved = function (a, map) { return a.exercises.filter(function (x, i) { return map[a.id + ':' + i]; }).length; };
  var totalExercises = Lib.ARTICLES.reduce(function (s, a) { return s + a.exercises.length; }, 0);

  function screen() {
    ui.go('Biblioteca de Eletrônica', function (main) {
      var list = h('div', { className: 'stack', id: 'libList' }), tabs = [];
      function paint() {
        list.textContent = '';
        tabs.forEach(function (t, i) { t.className = 'btn small' + (filter.level === i ? ' on' : ''); t.setAttribute('aria-pressed', String(filter.level === i)); });
        var found = Lib.search(filter.query, filter.level, filter.cat), map = done(), last = null;
        add(list, h('p', { className: 'muted', 'aria-live': 'polite' }, found.length ? found.length + ' conteúdo(s)' : 'Nada encontrado. Tente outra palavra ou mude o nível.'));
        found.forEach(function (a) {
          if (!filter.query && a.cat !== last) { add(list, h('h2', {}, Lib.categoryName(a.cat))); last = a.cat; }
          var n = solved(a, map);
          add(list, h('button', { type: 'button', className: 'tile lesson', 'data-article': a.id, on: { click: function () { article(a.id); } } },
            h('b', {}, a.title), h('span', {}, (filter.query ? Lib.categoryName(a.cat) + ' · ' : '') + Lib.LEVELS[a.level - 1] + ' · exercícios ' + n + '/' + a.exercises.length + (n === a.exercises.length ? ' ✓' : ''))));
        });
      }
      var search = h('input', { type: 'search', id: 'libSearch', value: filter.query, maxLength: 60, placeholder: 'Pesquisar: zener, divisor, LED…', 'aria-label': 'Pesquisar na biblioteca', autocomplete: 'off', on: { input: function () { filter.query = search.value; paint(); } } });
      ['Todos', 'Iniciante', 'Intermediário', 'Avançado'].forEach(function (name, i) { tabs.push(btn(name, function () { filter.level = i; paint(); }, 'small')); });
      var cat = select([['', 'Todas as categorias']].concat(Lib.CATEGORIES), filter.cat, function (v) { filter.cat = v; paint(); }, 'Categoria');
      var count = Object.keys(done()).length;
      add(main, card(search, h('div', { className: 'levels' }, tabs), cat, h('p', { className: 'muted' }, 'Exercícios acertados: ' + Math.min(count, totalExercises) + ' de ' + totalExercises)), list);
      paint();
    });
  }

  function exercise(a, i) {
    var x = a.exercises[i], key = a.id + ':' + i, feedback = h('div', { style: 'display:contents' }), mark = h('span', { className: 'muted' }, done()[key] ? ' ✓ já acertado' : '');
    function show(ok, extra, solution) {
      feedback.textContent = '';
      if (ok) { var d = done(); d[key] = true; store.set('library.done', d); mark.textContent = ' ✓ já acertado'; }
      add(feedback, h('div', { className: 'verdict ' + (ok ? 'ok' : 'bad') }, h('p', {}, h('b', {}, ok ? '✓ Correto!' : '✗ Ainda não.')), extra ? h('p', {}, extra) : null, solution ? h('p', {}, solution) : null));
    }
    var body;
    if (x.type === 'choice') {
      body = h('div', { className: 'stack' }, x.options.map(function (o, k) { return btn(o, function () { show(k === x.correct, k === x.correct ? null : 'Pense de novo ou veja a explicação.', k === x.correct ? x.why : null); if (k !== x.correct) add(feedback.firstChild, h('details', {}, h('summary', {}, 'Ver resposta'), h('p', {}, x.options[x.correct] + '. ' + x.why))); }, 'small option'); }));
    } else {
      var text = '', input = numInput('', function (v) { text = v; }); input.placeholder = 'Sua resposta em ' + x.unit;
      var check = function () {
        var r = L.parseNumber(text);
        if (!r.ok) { feedback.textContent = ''; add(feedback, h('div', { className: 'error', role: 'alert' }, 'A resposta ' + r.error)); return; }
        var ok = Math.abs(r.value - x.a) <= Math.max(Math.abs(x.a) * 0.01, 1e-9);
        show(ok, null, ok ? x.sol : null);
        if (!ok) add(feedback.firstChild, h('details', {}, h('summary', {}, 'Ver resolução'), h('p', {}, x.sol)));
      };
      input.addEventListener('keydown', function (e) { if (e.key === 'Enter') check(); });
      body = h('div', { className: 'field' }, h('div', { className: 'grow' }, input), h('b', { className: 'unit' }, x.unit), btn('Conferir', check, 'small primary'));
    }
    return h('div', { className: 'exercise', 'data-exercise': key }, h('p', {}, h('b', {}, (i + 1) + '. '), x.q, mark), body, feedback);
  }

  var TOOLS = { series: 'Abrir a calculadora em série', parallel: 'Abrir a calculadora em paralelo', mixed: 'Abrir o circuito misto', ohm: 'Abrir a Lei de Ohm', power: 'Abrir a calculadora de potência', decoder: 'Abrir o decodificador', builder: 'Experimentar no montador' };
  function article(id) {
    var a = Lib.get(id);
    ui.go(Lib.categoryName(a.cat), function (main) {
      add(main,
        h('div', { className: 'tabs' }, [1, 2, 3].map(function (n) { return btn(Lib.LEVELS[n - 1], function () { a = Lib.get(a.cat + '-' + n); ui.render(true); window.scrollTo(0, 0); }, 'small' + (a.level === n ? ' on' : '')); })),
        card(h('h2', {}, a.title), a.text.map(function (t) { return h('p', {}, t); })),
        a.diagram ? card(h('div', { className: 'diagram', html: window.Diagrams.svg(a.diagram) }), h('p', { className: 'muted' }, window.Diagrams.title(a.diagram) + '.')) : null,
        card(h('h2', {}, 'Fórmulas'), a.formulas.map(function (f) { return h('div', { className: 'formula' }, f); }), h('h3', {}, 'Variáveis'), h('ul', {}, a.vars.map(function (v) { return h('li', {}, h('b', {}, v[0]), ': ' + v[1]); }))),
        card(h('h2', {}, 'Exemplos passo a passo'), a.examples.map(function (e) { return h('div', { className: 'stack' }, h('p', {}, e.q), h('ol', { className: 'mono steps' }, e.steps.map(function (s) { return h('li', {}, s); }))); })),
        card(h('h2', {}, 'Exercícios'), a.exercises.map(function (x, i) { return exercise(a, i); })),
        a.tool ? btn(TOOLS[a.tool], function () { ui.tool(a.tool); }, 'learn') : null);
    });
  }
  return { screen: screen, article: article };
};
