/* Resistor Lab: desenho da grade de circuitos, usado pelo Montador Visual e pelo Laboratório.
   Gera SVG a partir do mesmo documento do montador; não guarda circuito nem decide nada elétrico. */
(function (root) {
  'use strict';
  var node = typeof module !== 'undefined' && module.exports;
  var B = node ? require('./builder.js') : root.Builder;
  var L = node ? require('./network.js') : root.Lab;
  var U = 20;                      /* unidades do desenho por casa da grade */
  var esc = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  function label(x, y, text, color, anchor, size) { return '<text x="' + x + '" y="' + y + '" text-anchor="' + (anchor || 'middle') + '" font-size="' + (size || 12) + '" font-family="monospace" fill="' + (color || '#e6f1ff') + '" paint-order="stroke" stroke="#040a17" stroke-width="3">' + esc(text) + '</text>'; }
  var pos = function (d, end) { var t = B.terminal(B.find(d, end[0]), end[1]); return { x: t.x * U, y: t.y * U }; };
  /* traçados guardados: durante o arraste, só os fios da peça que se move são recalculados */
  var cache = { doc: null, routes: {} };
  function route(d, w, committed) {
    var key = w.id + ' ' + [w.a, w.b].map(function (e) { var t = B.terminal(B.find(d, e[0]), e[1]); return e[0] + ':' + e[1] + '@' + t.x + ',' + t.y; }).join(' ');
    if ((!committed || d === committed) && cache.doc !== d) cache = { doc: d, routes: {} };
    return cache.routes[key] || (cache.routes[key] = B.route(d, w).map(function (c) { return { x: c.x * U, y: c.y * U }; }));
  }
  var path = function (pts) { return 'M' + pts.map(function (p) { return p.x + ' ' + p.y; }).join('L'); };

  function drawing(d, sim, opts) {
    var hidden = opts.hidden || {};
    var bad = {}, out = '', size = B.SIZE * U;
    sim.issues.forEach(function (i) { if (i.level === 'error') i.ids.forEach(function (id) { bad[id] = true; }); });
    var open = {}; sim.open.forEach(function (e) { open[e[0] + ':' + e[1]] = true; });
    out += '<defs><pattern id="bgrid" width="' + U + '" height="' + U + '" patternUnits="userSpaceOnUse"><path d="M' + U + ' 0H0V' + U + '" fill="none" stroke="#16325f" stroke-width="1"/></pattern></defs>';
    out += '<rect x="0" y="0" width="' + size + '" height="' + size + '" fill="url(#bgrid)" stroke="#27487d" stroke-width="1" stroke-dasharray="2 10"/>'; /* limite da área: apagado e tracejado, para não parecer fio */
    d.wires.forEach(function (w) {
      if (hidden[w.id]) return;
      var sel = opts.selected === w.id, color = bad[w.id] ? '#ff6b81' : sel ? '#ffffff' : '#25e3ff';
      out += '<path data-wire="' + w.id + '" d="' + path(route(d, w, opts.committed)) + '" fill="none" stroke="' + color + '" stroke-width="' + (sel || bad[w.id] ? 4 : 2.5) + '" stroke-linejoin="round"' + (bad[w.id] ? ' stroke-dasharray="8 4"' : '') + '/>';
    });
    d.parts.forEach(function (p) {
      var x = p.x * U, y = p.y * U, sel = opts.selected === p.id, r = sim.results[p.id];
      var color = bad[p.id] ? '#ff6b81' : sel ? '#ffffff' : '#9fc4ff', body = '';
      if (p.type === 'V') body = '<path d="M-40 0H-17M17 0H40"/><circle r="17" fill="#0a1529"/>';
      if (p.type === 'R') body = '<path d="M-40 0H-24l4 -10l8 20l8 -20l8 20l8 -20l8 20l4 -10H40"/>';
      if (p.type === 'S') body = '<path d="M-40 0H-17M17 0H40' + (p.closed ? 'M-17 0H17' : 'M-17 0L13 -18') + '"/><circle cx="-17" cy="0" r="3"/><circle cx="17" cy="0" r="3"/>';
      out += '<g data-part="' + p.id + '" data-type="' + p.type + '" data-name="' + p.name + '">';
      if (sel && p.type !== 'J') out += '<rect x="-46" y="-24" width="92" height="48" rx="10" fill="#2f7bff2e" stroke="#25e3ff" stroke-dasharray="5 4" transform="translate(' + x + ' ' + y + ') rotate(' + p.rot * 90 + ')"/>';
      if (p.type !== 'J') out += '<g transform="translate(' + x + ' ' + y + ') rotate(' + p.rot * 90 + ')" fill="none" stroke="' + color + '" stroke-width="2.5" stroke-linejoin="round">' + body + '</g>';
      if (p.type === 'V') { /* sinais sempre em pé: + do lado do terminal 0 */
        var a = pos(d, [p.id, 0]), dx = (a.x - x) / 40, dy = (a.y - y) / 40;
        out += label(x + dx * 8, y + dy * 8 + 5, '+', '#25e3ff', 'middle', 15) + label(x - dx * 8, y - dy * 8 + 5, '−', '#e6f1ff', 'middle', 15);
      }
      if (p.type !== 'J') {
        var title = p.name + (p.type === 'S' ? (p.closed ? ' fechado' : ' aberto') : ''), value = p.type === 'S' ? '' : L.fmt(p.value) + ' ' + p.unit;
        var live = opts.values && r && p.type !== 'S' ? L.eng(Math.abs(r.I), 'A', 3) : '';
        if (p.rot % 2 === 0) out += label(x, y - 23, title + (value ? ' · ' + value : ''), color) + (live ? label(x, y + 31, live, '#3ce6a4') : '');
        else out += label(x + 24, y - 8, title, color, 'start') + (value ? label(x + 24, y + 7, value, color, 'start') : '') + (live ? label(x + 24, y + 22, live, '#3ce6a4', 'start') : '');
        if (opts.values && p.type === 'R' && r && Math.abs(r.I) > 1e-12) { /* seta: sentido da corrente convencional */
          var from = pos(d, [p.id, r.I > 0 ? 0 : 1]), ux = (x - from.x) / 40, uy = (y - from.y) / 40, cx = x - ux * 31, cy = y - uy * 31;
          out += '<path class="flow" d="M' + (cx + ux * 6) + ' ' + (cy + uy * 6) + 'L' + (cx - ux * 4 - uy * 6) + ' ' + (cy - uy * 4 + ux * 6) + 'L' + (cx - ux * 4 + uy * 6) + ' ' + (cy - uy * 4 - ux * 6) + 'Z" fill="#3ce6a4"/>';
        }
      } else out += label(x, y - 11, p.name, sel ? '#ffffff' : '#8fa8cc', 'middle', 10);
      for (var t = 0; t < B.terminalCount(p); t++) {
        var q = pos(d, [p.id, t]), k = p.id + ':' + t, isOpen = open[k];
        var pend = opts.pending && opts.pending[0] === p.id && opts.pending[1] === t, target = opts.target && opts.target[0] === p.id && opts.target[1] === t;
        if (pend || target) out += '<circle cx="' + q.x + '" cy="' + q.y + '" r="13" fill="#ffffff22" stroke="#ffffff" stroke-width="2"/>';
        out += '<circle data-terminal="' + k + '" cx="' + q.x + '" cy="' + q.y + '" r="' + (p.type === 'J' ? 6 : 5) + '" fill="' + (isOpen ? '#040a17' : bad[p.id] ? '#ff6b81' : '#25e3ff') + '" stroke="' + (isOpen ? '#ffc857' : bad[p.id] ? '#ff6b81' : '#25e3ff') + '" stroke-width="' + (isOpen ? 2.5 : 1) + '"/>';
      }
      out += '</g>';
    });
    if (opts.rubber) out += '<path d="M' + opts.rubber[0].x + ' ' + opts.rubber[0].y + 'L' + opts.rubber[1].x + ' ' + opts.rubber[1].y + '" stroke="#ffffff" stroke-width="2.5" stroke-dasharray="6 5" fill="none"/>';
    return out;
  }

  /* ---------- o que está sob o dedo ---------- */
  function segmentDistance(p, a, b) {
    var dx = b.x - a.x, dy = b.y - a.y, len = dx * dx + dy * dy, t = len ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len)) : 0;
    return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
  }
  function terminalAt(d, point, radius) {
    var best = null, dist = radius;
    d.parts.forEach(function (p) { for (var t = 0; t < B.terminalCount(p); t++) { var q = pos(d, [p.id, t]), s = Math.hypot(point.x - q.x, point.y - q.y); if (s <= dist) { dist = s; best = [p.id, t]; } } });
    return best;
  }
  function hit(d, point, scale, committed) {
    var term = terminalAt(d, point, Math.min(24, Math.max(13, 18 / scale))), part = null, near = Infinity;
    d.parts.forEach(function (p) {
      var s = p.type === 'J' ? Math.hypot(point.x - p.x * U, point.y - p.y * U) : segmentDistance(point, pos(d, [p.id, 0]), pos(d, [p.id, 1]));
      if (s <= Math.max(18, 14 / scale) && s < near) { near = s; part = p; }
    });
    if (term) {
      var owner = B.find(d, term[0]);
      if (owner.type === 'J') return { kind: 'junction', id: term[0], terminal: term };
      return { kind: 'terminal', id: term[0], terminal: term };
    }
    if (part) return { kind: part.type === 'J' ? 'junction' : 'part', id: part.id, terminal: part.type === 'J' ? [part.id, 0] : null };
    var wireHit = wireAt(d, point, Math.max(9, 11 / scale), committed);
    return wireHit ? { kind: 'wire', id: wireHit } : { kind: 'empty' };
  }
  function wireAt(d, point, radius, committed) {
    var found = null, best = radius;
    d.wires.forEach(function (w) { var pts = route(d, w, committed); for (var i = 1; i < pts.length; i++) { var s = segmentDistance(point, pts[i - 1], pts[i]); if (s < best) { best = s; found = w.id; } } });
    return found;
  }

  /* ---------- enquadramento ---------- */
  var MIN = 0.28, MAX = 2.5;
  var clampScale = function (s) { return Math.max(MIN, Math.min(MAX, s)); };
  /* extra: folga a mais, em casas, para o que a tela desenha em volta das peças (etiquetas das pontas) */
  function fit(d, width, height, extra) {
    var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, mx = 4 + (extra ? extra.x : 0), my = 3 + (extra ? extra.y : 0);
    d.parts.forEach(function (p) { x0 = Math.min(x0, p.x - mx); x1 = Math.max(x1, p.x + mx); y0 = Math.min(y0, p.y - my); y1 = Math.max(y1, p.y + my); });
    if (!d.parts.length) { x0 = 0; y0 = 0; x1 = 18; y1 = 20; }
    var scale = Math.max(Math.min(width / ((x1 - x0) * U), height / ((y1 - y0) * U), 1.25), MIN);
    return { cx: (x0 + x1) / 2 * U, cy: (y0 + y1) / 2 * U, scale: scale };
  }
  function viewBox(view, width, height) {
    var w = width / view.scale, h = height / view.scale;
    return (view.cx - w / 2) + ' ' + (view.cy - h / 2) + ' ' + w + ' ' + h;
  }
  /* ponto da tela -> coordenadas do desenho; rect é o retângulo do SVG na tela */
  function toWorld(view, rect, clientX, clientY) {
    return { x: view.cx + (clientX - rect.left - rect.width / 2) / view.scale, y: view.cy + (clientY - rect.top - rect.height / 2) / view.scale };
  }

  /* O desenho trata o toque pelos eventos de ponteiro. Sem isto, o navegador ainda gera um "clique" depois
     do toque e, como a tela já foi redesenhada, ele pode cair num botão que se moveu para baixo do dedo. */
  function noGhostClick(svg) { svg.addEventListener('touchend', function (e) { if (e.cancelable) e.preventDefault(); }, { passive: false }); }

  var api = { noGhostClick: noGhostClick, U: U, esc: esc, label: label, pos: pos, route: route, drawing: drawing, segmentDistance: segmentDistance, terminalAt: terminalAt, wireAt: wireAt, hit: hit, clampScale: clampScale, fit: fit, viewBox: viewBox, toWorld: toWorld };
  if (node) module.exports = api; else root.Board = api;
})(this);
