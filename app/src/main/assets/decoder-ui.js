/* Resistor Lab: tela do decodificador de cores. */
window.DecoderUI = function (ui) {
  'use strict';
  var L = window.Lab, D = window.Decoder, h = ui.h, btn = ui.btn, card = ui.card, add = ui.add, field = ui.field, select = ui.select, store = ui.store;

  function restore() {
    var s = store.get('decoder', null), out = { count: 4, bands: {} };
    [4, 5, 6].forEach(function (n) { out.bands[n] = D.EXAMPLE[n].slice(); });
    if (s && D.LAYOUT[s.count] && s.bands) {
      out.count = s.count;
      [4, 5, 6].forEach(function (n) {
        var b = s.bands[n];
        if (Array.isArray(b) && b.length === n) out.bands[n] = b.map(function (id, i) { return D.options(n, i).some(function (c) { return c.id === id; }) ? id : ''; });
      });
    }
    return out;
  }

  function picture(count, bands) {
    var xs = count === 4 ? [92, 118, 144, 218] : count === 5 ? [88, 111, 134, 157, 222] : [86, 107, 128, 149, 196, 226];
    var body = '<path d="M4 50H66M254 50H316" stroke="#9aa8c4" stroke-width="5" stroke-linecap="round" fill="none"/>' +
      '<path d="M66 32q0 -14 15 -14h12q10 0 18 8h98q8 -8 18 -8h12q15 0 15 14v36q0 14 -15 14h-12q-10 0 -18 -8h-98q-8 8 -18 8H81q-15 0 -15 -14z" fill="#d9bd8c" stroke="#8a7350" stroke-width="2"/>';
    bands.forEach(function (id, i) {
      var c = id && D.color(id), y = 26, hh = 48;
      if (xs[i] < 108 || xs[i] > 206) { y = 19; hh = 62; }
      body += '<rect data-band="' + i + '" data-color="' + (id || '') + '" x="' + xs[i] + '" y="' + y + '" width="11" height="' + hh + '" fill="' + (c ? c.hex : 'none') + '" stroke="' + (c ? '#00000055' : '#5a4a30') + '"' + (c ? '' : ' stroke-dasharray="3 3"') + '/>';
      body += '<text x="' + (xs[i] + 5.5) + '" y="97" text-anchor="middle" font-size="11" font-family="monospace" fill="#8fa8cc">' + (i + 1) + '</text>';
    });
    var names = bands.map(function (id) { return id ? D.color(id).name : 'sem cor'; }).join(', ');
    return '<svg viewBox="0 0 320 104" role="img" aria-label="Resistor com faixas: ' + names + '" style="width:100%;height:auto;display:block">' + body + '</svg>';
  }

  function screen() {
    var state = restore();
    ui.go('Decodificador de Resistores', function (main) {
      var figure = h('div', {}), output = h('div', { style: 'display:contents' }), swatches = [], selects = [];
      var current = function () { return state.bands[state.count]; };
      function update() {
        store.set('decoder', state);
        figure.innerHTML = picture(state.count, current());
        current().forEach(function (id, i) { swatches[i].style.background = id ? D.color(id).hex : 'transparent'; });
        output.textContent = '';
        var missing = current().filter(function (id) { return !id; }).length;
        if (missing) { add(output, card(h('p', { className: 'muted' }, 'Escolha as cores. Falta(m) ' + missing + ' faixa(s).'))); return; }
        var r = D.decode(state.count, current()), digits = r.digits + ' × 10^' + r.exponent;
        var stat = function (name, value) { return h('div', { className: 'stat' }, h('span', {}, name), h('b', {}, value)); };
        var plain = function (v) { return L.fmt(v, 10); };
        var share = D.asResistor(r.ohms);
        add(output,
          card(h('h2', {}, 'Valor nominal'), h('div', { className: 'big', id: 'decoded' }, L.eng(r.ohms, 'Ω') + ' ± ' + L.fmt(r.tolerance, 4) + '%'),
            h('div', { className: 'stats', id: 'conversions' }, stat('Em ohms', plain(r.ohms) + ' Ω'), stat('Em quilo-ohms', plain(r.kohms) + ' kΩ'), stat('Em mega-ohms', plain(r.mohms) + ' MΩ'), stat('Tolerância', '± ' + L.fmt(r.tolerance, 4) + '%'), stat('Mínimo aceitável', L.eng(r.min, 'Ω', 6)), stat('Máximo aceitável', L.eng(r.max, 'Ω', 6)), r.tcr === null ? null : stat('Coef. de temperatura', r.tcr + ' ppm/K')),
            h('div', { className: 'mono' }, 'Dígitos ' + digits + ' = ' + plain(r.ohms) + ' Ω'),
            r.tcr === null ? null : h('p', { className: 'muted' }, r.tcr + ' ppm/K quer dizer que, a cada 1 °C de mudança, a resistência pode variar até ' + r.tcr + ' partes por milhão. Em 10 °C: até ' + L.eng(r.ohms * r.tcr * 1e-5, 'Ω', 3) + '.')),
          card(h('h2', {}, 'Usar este valor'), h('div', { className: 'row' },
            btn('Calcular em série', function () { ui.useSeries('series', share); }, 'small'), btn('Calcular em paralelo', function () { ui.useSeries('parallel', share); }, 'small'),
            btn('Usar na Lei de Ohm', function () { ui.useOhm(share); }, 'small'), btn('Colocar no montador', function () { ui.useBuilder(share); }, 'small learn'))));
      }
      var rows = current().map(function (id, i) {
        var opts = [['', 'Escolha a cor']].concat(D.options(state.count, i).map(function (c) { return [c.id, c.name + ' (' + D.meaning(state.count, i, c.id) + ')']; }));
        var s = select(opts, id, function (v) { current()[i] = v; update(); }, D.bandName(state.count, i));
        var sw = h('span', { className: 'swatch', 'aria-hidden': 'true' }); swatches.push(sw); selects.push(s);
        var f = field(D.bandName(state.count, i), s, sw); return f;
      });
      add(main,
        h('div', { className: 'tabs' }, [4, 5, 6].map(function (n) { return btn(n + ' faixas', function () { state.count = n; store.set('decoder', state); ui.render(false); }, state.count === n ? 'on' : ''); })),
        card(figure, h('p', { className: 'muted' }, 'Leia a partir da ponta onde as faixas estão mais juntas. A faixa de tolerância costuma ficar mais afastada.')),
        card(rows, h('div', { className: 'row' }, btn('Limpar', function () { state.bands[state.count] = D.LAYOUT[state.count].map(function () { return ''; }); selects.forEach(function (s) { s.value = ''; }); update(); }), btn('Ver exemplo', function () { state.bands[state.count] = D.EXAMPLE[state.count].slice(); selects.forEach(function (s, i) { s.value = current()[i]; }); update(); }))),
        output,
        h('details', { className: 'card' }, h('summary', {}, 'Sobre o padrão de cores'), h('p', {}, 'Tabela da norma IEC 60062:2016. Na tolerância, o cinza vale ±0,01%; tabelas antigas mostram ±0,05%. Confira a ficha do fabricante em peças de precisão. Resistores de 3 faixas (sem faixa de tolerância, ±20%) e o resistor de 0 Ω com uma faixa não são decodificados aqui.')));
      update();
    });
  }
  return { screen: screen };
};
