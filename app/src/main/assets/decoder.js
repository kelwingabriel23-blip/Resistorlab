/* Resistor Lab: código de cores de resistores (IEC 60062:2016). */
(function (root) {
  'use strict';
  var node = typeof module !== 'undefined' && module.exports;
  var L = node ? require('./engine.js') : root.Lab;
  /* id, nome, cor na tela, dígito, expoente do multiplicador (×10^n), tolerância (±%), coeficiente (ppm/K) */
  var COLORS = [
    ['black', 'Preto', '#17181c', 0, 0, null, 250],
    ['brown', 'Marrom', '#7a4521', 1, 1, 1, 100],
    ['red', 'Vermelho', '#d32f2f', 2, 2, 2, 50],
    ['orange', 'Laranja', '#f57c00', 3, 3, 0.05, 15],
    ['yellow', 'Amarelo', '#fdd835', 4, 4, 0.02, 25],
    ['green', 'Verde', '#2e9d4c', 5, 5, 0.5, 20],
    ['blue', 'Azul', '#1e63d6', 6, 6, 0.25, 10],
    ['violet', 'Violeta', '#8e44c9', 7, 7, 0.1, 5],
    ['grey', 'Cinza', '#8b9098', 8, 8, 0.01, 1],
    ['white', 'Branco', '#f4f6fa', 9, 9, null, null],
    ['gold', 'Dourado', '#c9a227', null, -1, 5, null],
    ['silver', 'Prateado', '#c3c9d4', null, -2, 10, null],
    ['pink', 'Rosa', '#ff8fbc', null, -3, null, null]
  ].map(function (c) { return { id: c[0], name: c[1], hex: c[2], digit: c[3], exp: c[4], tolerance: c[5], tcr: c[6] }; });
  var byId = {}; COLORS.forEach(function (c) { byId[c.id] = c; });
  var LAYOUT = {
    4: ['digit', 'digit', 'mult', 'tol'],
    5: ['digit', 'digit', 'digit', 'mult', 'tol'],
    6: ['digit', 'digit', 'digit', 'mult', 'tol', 'tcr']
  };
  var EXAMPLE = { 4: ['brown', 'black', 'red', 'gold'], 5: ['yellow', 'violet', 'black', 'brown', 'brown'], 6: ['brown', 'black', 'black', 'red', 'brown', 'red'] };

  function layout(count) { if (!LAYOUT[count]) throw new Error('O decodificador aceita 4, 5 ou 6 faixas.'); return LAYOUT[count]; }
  function bandName(count, i) {
    var role = layout(count)[i];
    return (i + 1) + 'ª faixa: ' + (role === 'digit' ? (i + 1) + 'º dígito' : role === 'mult' ? 'multiplicador' : role === 'tol' ? 'tolerância' : 'coef. de temperatura');
  }
  /* cores válidas em cada posição. A primeira faixa não pode ser preta. */
  function options(count, i) {
    var role = layout(count)[i];
    return COLORS.filter(function (c) {
      if (role === 'digit') return c.digit !== null && !(i === 0 && c.digit === 0);
      if (role === 'mult') return true;
      return role === 'tol' ? c.tolerance !== null : c.tcr !== null;
    });
  }
  function meaning(count, i, color) {
    var role = layout(count)[i], c = byId[color];
    if (role === 'digit') return String(c.digit);
    if (role === 'mult') return '× ' + ({ '-3': '0,001', '-2': '0,01', '-1': '0,1', 0: '1', 1: '10', 2: '100', 3: '1 k', 4: '10 k', 5: '100 k', 6: '1 M', 7: '10 M', 8: '100 M', 9: '1 G' })[c.exp];
    return role === 'tol' ? '± ' + L.fmt(c.tolerance, 4) + '%' : c.tcr + ' ppm/K';
  }
  var clean = function (x) { return Number(x.toPrecision(12)); };
  function decode(count, bands) {
    var roles = layout(count);
    if (!Array.isArray(bands) || bands.length !== count) throw new Error('Escolha as ' + count + ' faixas.');
    bands.forEach(function (id, i) {
      if (!id) throw new Error('Escolha a cor da ' + (i + 1) + 'ª faixa.');
      if (!options(count, i).some(function (c) { return c.id === id; })) throw new Error('A cor escolhida não vale para a ' + (i + 1) + 'ª faixa.');
    });
    var digits = '', mult, tol, tcr = null;
    bands.forEach(function (id, i) {
      var c = byId[id];
      if (roles[i] === 'digit') digits += c.digit; else if (roles[i] === 'mult') mult = c; else if (roles[i] === 'tol') tol = c.tolerance; else tcr = c.tcr;
    });
    var base = Number(digits), ohms = clean(mult.exp >= 0 ? base * Math.pow(10, mult.exp) : base / Math.pow(10, -mult.exp));
    return {
      count: count, bands: bands.slice(), digits: digits, exponent: mult.exp, ohms: ohms, kohms: clean(ohms / 1000), mohms: clean(ohms / 1e6),
      tolerance: tol, tcr: tcr, min: clean(ohms * (1 - tol / 100)), max: clean(ohms * (1 + tol / 100))
    };
  }
  /* valor na unidade mais natural, para levar às calculadoras e ao montador */
  function asResistor(ohms) {
    var unit = ohms >= 1e6 ? 'MΩ' : ohms >= 1e3 ? 'kΩ' : 'Ω';
    return { value: clean(ohms / L.MULT[unit]), unit: unit };
  }
  var api = { COLORS: COLORS, color: function (id) { return byId[id]; }, LAYOUT: LAYOUT, EXAMPLE: EXAMPLE, bandName: bandName, options: options, meaning: meaning, decode: decode, asResistor: asResistor };
  if (node) module.exports = api; else root.Decoder = api;
})(this);
