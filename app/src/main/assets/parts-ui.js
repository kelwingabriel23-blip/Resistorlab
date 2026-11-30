/* Resistor Lab: telas da Bancada de Componentes (fichas técnicas; os dados vêm de parts.js). */
window.PartsUI = function (ui) {
  'use strict';
  var P = window.Parts, Lib = window.Library, h = ui.h, btn = ui.btn, card = ui.card, add = ui.add;
  var seal = function (supported) { return h('span', { className: 'tag ' + (supported ? 'ok' : 'warn') }, supported ? '✔ simulado em CC' : 'só ficha de estudo'); };

  function screen() {
    ui.go('Bancada de Componentes', function (main) {
      add(main, h('p', { className: 'muted' }, 'Toque em um componente para ver a ficha. O selo mostra o que o aplicativo realmente simula.'),
        h('div', { className: 'grid parts' }, P.IDS.map(function (id) {
          var c = P.get(id);
          return h('button', { type: 'button', className: 'tile parttile', 'data-component': id, on: { click: function () { detail(id); } } },
            h('div', { className: 'diagram', html: P.symbol(id), 'aria-hidden': 'true' }), h('b', {}, c.name), seal(c.sim.supported));
        })));
    });
  }
  function pairs(list) { return h('ul', {}, list.map(function (x) { return h('li', {}, h('b', {}, x[0]), x[1] ? ': ' + x[1] : ''); })); }
  function bullets(list) { return h('ul', {}, list.map(function (x) { return h('li', {}, x); })); }
  function detail(id) {
    var c = P.get(id);
    ui.go(c.name, function (main) {
      add(main,
        card(h('div', { className: 'diagram', html: P.symbol(id) }), seal(c.sim.supported), h('p', { id: 'partSim', className: c.sim.supported ? 'muted' : 'say warn' }, c.sim.text)),
        card(h('h2', {}, 'Função'), h('p', {}, c.role)),
        card(h('h2', {}, 'Terminais'), pairs(c.terminals), h('h2', {}, 'Polaridade'), h('p', {}, c.polarity)),
        card(h('h2', {}, 'Parâmetros'), pairs(c.params)),
        card(h('h2', {}, 'Fórmulas'), c.formulas.map(function (f) { return h('div', { className: 'stack' }, h('div', { className: 'formula' }, f[0]), f[1] ? h('p', { className: 'muted' }, f[1]) : null); }),
          c.sim.supported ? null : h('p', { className: 'muted' }, 'Fórmulas para estudo: o laboratório ainda não calcula o comportamento deste componente.')),
        card(h('h2', {}, 'Aplicações'), bullets(c.uses)),
        card(h('h2', {}, 'Cuidados'), bullets(c.cautions)),
        c.articles.length ? card(h('h2', {}, 'Na Biblioteca'), c.articles.map(function (a) { var b = btn(Lib.get(a).title, function () { ui.openArticle(a); }, 'small'); b.setAttribute('data-article', a); return b; })) : null,
        c.inBuilder ? h('div', { className: 'row' }, btn('🔬 Abrir o Laboratório', ui.openLab, 'learn'), btn('🛠 Abrir o Montador', ui.openBuilder, 'small')) : null);
    });
  }
  return { screen: screen, detail: detail };
};
