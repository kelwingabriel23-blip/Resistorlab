/* Resistor Lab: catálogo técnico da Bancada de Componentes (dados e símbolos; sem tela).
   Mostrar um componente aqui NÃO significa que ele é simulado: quem decide isso é o motor (sim.js),
   pela lista de modelos matemáticos implementados. */
(function (root) {
  'use strict';
  var node = typeof module !== 'undefined' && module.exports;
  var Sim = node ? require('./sim.js') : root.Sim;
  var Builder = node ? require('./builder.js') : root.Builder;

  var INK = '#9fc4ff', CYAN = '#25e3ff', TEXT = '#e6f1ff';
  var path = function (d, color) { return '<path d="' + d + '" fill="none" stroke="' + (color || INK) + '" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>'; };
  var text = function (x, y, t, color, anchor, size) { return '<text x="' + x + '" y="' + y + '" text-anchor="' + (anchor || 'middle') + '" font-size="' + (size || 12) + '" font-family="monospace" fill="' + (color || TEXT) + '">' + t + '</text>'; };
  var dot = function (x, y) { return '<circle cx="' + x + '" cy="' + y + '" r="4" fill="' + CYAN + '"/>'; };
  var ends = function (left, right) {
    var wide = left.length > 2;
    return dot(30, 65) + dot(210, 65) + text(wide ? 6 : 30, wide ? 108 : 90, left, CYAN, wide ? 'start' : 'middle') + text(wide ? 234 : 210, wide ? 108 : 90, right, CYAN, wide ? 'end' : 'middle');
  };
  var triangle = path('M30 65H100M140 65H210M140 45V85') + '<path d="M100 45L140 65L100 85Z" fill="#2f7bff55" stroke="' + INK + '" stroke-width="2.5" stroke-linejoin="round"/>';
  /* transistor bipolar: a seta fica sempre no emissor (para fora no NPN, para dentro no PNP) */
  var bjt = function (pnp) {
    var arrow = '<path d="' + (pnp ? 'M118 81.7L135.2 84.7L127.4 96.3Z' : 'M146.3 100.5L129.1 97.4L136.9 85.8Z') + '" fill="' + CYAN + '"/>';
    return '<circle cx="128" cy="65" r="40" fill="none" stroke="#1b335c" stroke-width="2"/>' + path('M40 65H108M108 40V90M108 55L150 27V14M108 75L150 103V118') + arrow +
      dot(40, 65) + dot(150, 14) + dot(150, 118) + text(28, 69, 'B', CYAN, 'end') + text(164, 20, 'C', CYAN, 'start') + text(164, 122, 'E', CYAN, 'start') + text(200, 69, pnp ? 'PNP' : 'NPN', TEXT);
  };
  var SYMBOLS = {
    R: function () { return path('M30 65H80l5 -14l10 28l10 -28l10 28l10 -28l10 28l10 -28l10 28l5 -14H210') + ends('1', '2'); },
    C: function () { return path('M30 65H110M130 65H210M110 38V92M130 38V92') + ends('1', '2'); },
    L: function () { return path('M30 65H70a12.5 12.5 0 0 1 25 0a12.5 12.5 0 0 1 25 0a12.5 12.5 0 0 1 25 0a12.5 12.5 0 0 1 25 0H210') + ends('1', '2'); },
    D: function () { return triangle + ends('Ânodo (A)', 'Cátodo (K)'); },
    LED: function () { return triangle + path('M126 40l18 -18m-9 0h9v9M144 46l18 -18m-9 0h9v9', '#3ce6a4') + ends('Ânodo (A)', 'Cátodo (K)'); },
    NPN: function () { return bjt(false); },
    PNP: function () { return bjt(true); },
    S: function () { return path('M30 65H92M148 65H210M92 65L140 38') + '<circle cx="92" cy="65" r="4" fill="#0a1529" stroke="' + INK + '" stroke-width="2"/><circle cx="148" cy="65" r="4" fill="#0a1529" stroke="' + INK + '" stroke-width="2"/>' + ends('1', '2'); },
    V: function () { return path('M30 65H96M144 65H210') + '<circle cx="120" cy="65" r="24" fill="#0a1529" stroke="' + INK + '" stroke-width="2.5"/>' + text(109, 71, '+', CYAN, 'middle', 18) + text(132, 71, '−', TEXT, 'middle', 18) + ends('+', '−'); }
  };

  var LIST = [
    { id: 'R', name: 'Resistor', role: 'Limita a corrente, divide tensão e transforma energia elétrica em calor.',
      terminals: [['1 e 2', 'Dois terminais equivalentes.']], polarity: 'Não tem polaridade: pode ser ligado em qualquer sentido.',
      params: [['Resistência (Ω)', 'O valor nominal.'], ['Tolerância (%)', 'Quanto o valor real pode variar.'], ['Potência nominal (W)', 'O máximo de calor que suporta continuamente, nas condições do fabricante.'], ['Coeficiente de temperatura (ppm/°C)', 'Quanto a resistência muda com a temperatura.']],
      formulas: [['V = R × I', 'Lei de Ohm.'], ['P = V × I = R × I² = V² / R', 'Potência dissipada.'], ['Série: Req = R1 + R2 + …', ''], ['Paralelo: 1/Req = 1/R1 + 1/R2 + …', '']],
      uses: ['Limitar a corrente de um LED.', 'Divisor de tensão.', 'Polarização de transistores.', 'Pull-up e pull-down em entradas digitais.'],
      cautions: ['Escolha potência nominal com folga em relação à calculada.', 'Um resistor em uso pode ficar quente o bastante para queimar.', 'Para medir a resistência, desligue a fonte e solte um terminal.'], articles: ['resistores-1', 'resistores-2', 'resistores-3'] },
    { id: 'C', name: 'Capacitor', role: 'Armazena energia no campo elétrico; opõe-se a mudanças bruscas de tensão.',
      terminals: [['1 e 2', 'Duas placas separadas por um isolante (dielétrico).']], polarity: 'Cerâmicos e de filme não têm polaridade. Eletrolíticos e de tântalo normalmente têm. No eletrolítico de alumínio a faixa costuma marcar o NEGATIVO; em muitos de tântalo a marca indica o POSITIVO. Confira sempre a folha de dados.',
      params: [['Capacitância (F)', 'Carga armazenada por volt.'], ['Tensão máxima (V)', 'Não deve ser ultrapassada.'], ['ESR (Ω)', 'Resistência série equivalente.'], ['Tolerância e dielétrico', 'Afetam a precisão e a estabilidade.']],
      formulas: [['Q = C × V', 'Carga armazenada.'], ['E = C × V² / 2', 'Energia armazenada.'], ['i = C × (dv/dt)', 'A corrente depende da variação da tensão.'], ['τ = R × C', 'Constante de tempo RC (cerca de 63 % da carga em 1 τ).'], ['Xc = 1 / (2π × f × C)', 'Reatância em corrente alternada.'], ['Paralelo: Ceq = C1 + C2 + …', ''], ['Série: 1/Ceq = 1/C1 + 1/C2 + …', '']],
      uses: ['Filtragem e desacoplamento de fontes.', 'Temporização.', 'Acoplamento de sinais e filtros.'],
      cautions: ['Respeite a tensão máxima e a polaridade: um eletrolítico invertido pode aquecer, vazar ou estourar.', 'Pode continuar carregado com o circuito desligado. Descarregue por um resistor antes de tocar ou medir.'], articles: ['capacitores-1', 'capacitores-2', 'capacitores-3'] },
    { id: 'D', name: 'Diodo', role: 'Conduz com facilidade em um sentido (do ânodo para o cátodo) e bloqueia no outro.',
      terminals: [['Ânodo (A)', 'Entrada da corrente na polarização direta.'], ['Cátodo (K)', 'Saída; no componente costuma ser marcado por uma faixa.']], polarity: 'Tem polaridade. Invertido, praticamente não conduz (até a tensão de ruptura).',
      params: [['Queda direta Vf (V)', 'Em silício, valor típico perto de 0,6 a 0,7 V em corrente moderada; Schottky costuma ser menor.'], ['Corrente direta máxima (A)', ''], ['Tensão reversa máxima (V)', ''], ['Tempo de recuperação', 'Importa em frequências altas.']],
      formulas: [['I = Is × (e^(V / (n × Vt)) − 1)', 'Equação de Shockley (Vt ≈ 25,85 mV a 300 K).'], ['R = (Vfonte − Vf) / I', 'Aproximação para o resistor em série.']],
      uses: ['Retificação.', 'Proteção contra inversão de polaridade.', 'Diodo de roda livre em bobinas e relés.'],
      cautions: ['Limite a corrente direta.', 'Não ultrapasse a tensão reversa nem a potência.', 'A queda de 0,7 V é só uma aproximação: varia com corrente, temperatura e modelo.'], articles: ['diodos-1', 'diodos-2', 'diodos-3'] },
    { id: 'LED', name: 'LED', role: 'Diodo que emite luz quando polarizado diretamente.',
      terminals: [['Ânodo (A)', 'Em LEDs novos de furo passante, costuma ser a perna mais longa.'], ['Cátodo (K)', 'Costuma ficar do lado chanfrado (achatado) do encapsulamento.']], polarity: 'Tem polaridade. Só acende com o ânodo positivo em relação ao cátodo.',
      params: [['Queda direta Vf (V)', 'Depende da cor e do modelo; vermelhos costumam ficar perto de 2 V e azuis ou brancos perto de 3 V.'], ['Corrente de operação (mA)', 'LEDs indicadores comuns usam poucos miliampères até cerca de 20 mA.'], ['Tensão reversa máxima (V)', 'Normalmente baixa; muitos indicam 5 V.']],
      formulas: [['R = (Vfonte − Vf) / I', 'Resistor limitador.'], ['P_R = R × I²', 'Potência no resistor.']],
      uses: ['Indicação.', 'Iluminação.', 'Optoacopladores e comunicação por luz.'],
      cautions: ['Nunca ligue direto numa fonte sem limitar a corrente.', 'Confira Vf e correntes na folha de dados.', 'Não olhe diretamente para LEDs de alta potência.'], articles: ['leds-1', 'leds-2', 'leds-3'] },
    { id: 'NPN', name: 'Transistor NPN', role: 'Transistor bipolar: uma pequena corrente de base controla uma corrente maior entre coletor e emissor.',
      terminals: [['Base (B)', 'Terminal de controle.'], ['Coletor (C)', 'Por onde entra a corrente principal.'], ['Emissor (E)', 'Por onde sai a corrente; no símbolo, a seta aponta para fora.']], polarity: 'Conduz quando a base fica positiva em relação ao emissor (em silício, cerca de 0,6 a 0,7 V).',
      params: [['β (hFE)', 'Ganho de corrente; varia muito entre peças, corrente e temperatura.'], ['VCE máxima (V)', ''], ['IC máxima (A)', ''], ['Potência máxima (W)', '']],
      formulas: [['IE = IC + IB', ''], ['IC ≈ β × IB', 'Só na região ativa.'], ['Saturação: VCE baixa (tipicamente décimos de volt)', 'Aqui IC é limitada pela carga, não por β.']],
      uses: ['Chave para cargas.', 'Amplificação.', 'Acionamento de relés e LEDs.'],
      cautions: ['A ordem dos terminais muda entre encapsulamentos e fabricantes: confira a folha de dados.', 'Use resistor na base.', 'Em cargas indutivas, use diodo de roda livre.', 'Respeite tensão, corrente e potência.'], articles: ['transistores-1', 'transistores-2', 'transistores-3'] },
    { id: 'PNP', name: 'Transistor PNP', role: 'Transistor bipolar complementar do NPN, com tensões e correntes de sentido contrário.',
      terminals: [['Base (B)', 'Terminal de controle; a corrente de base SAI do transistor.'], ['Emissor (E)', 'Por onde entra a corrente principal; no símbolo, a seta aponta para dentro.'], ['Coletor (C)', 'Por onde sai a corrente principal.']], polarity: 'Conduz quando a base fica abaixo do emissor (em silício, cerca de 0,6 a 0,7 V).',
      params: [['β (hFE)', 'Ganho de corrente; varia muito.'], ['VEC máxima (V)', ''], ['IC máxima (A)', ''], ['Potência máxima (W)', '']],
      formulas: [['IE = IC + IB', 'Com os sentidos do PNP.'], ['IC ≈ β × IB', 'Só na região ativa.']],
      uses: ['Chave do lado positivo da carga.', 'Pares complementares em amplificadores.'],
      cautions: ['Confira a pinagem na folha de dados.', 'Use resistor na base.', 'Atenção às polaridades: são o inverso do NPN.'], articles: ['transistores-1', 'transistores-3'] },
    { id: 'L', name: 'Indutor', role: 'Armazena energia no campo magnético; opõe-se a mudanças bruscas de corrente.',
      terminals: [['1 e 2', 'As duas pontas do enrolamento.']], polarity: 'Em geral não tem polaridade. Em indutores acoplados, um ponto marca o sentido dos enrolamentos.',
      params: [['Indutância (H)', ''], ['Corrente máxima (A)', ''], ['Corrente de saturação (A)', 'Acima dela a indutância cai.'], ['Resistência do fio, DCR (Ω)', '']],
      formulas: [['v = L × (di/dt)', 'A tensão depende da variação da corrente.'], ['E = L × I² / 2', 'Energia armazenada.'], ['τ = L / R', 'Constante de tempo RL.'], ['XL = 2π × f × L', 'Reatância em corrente alternada.'], ['Série: Leq = L1 + L2 + …', 'Sem acoplamento entre eles.'], ['Paralelo: 1/Leq = 1/L1 + 1/L2 + …', 'Sem acoplamento entre eles.']],
      uses: ['Fontes chaveadas.', 'Filtros.', 'Relés, solenoides e motores têm enrolamentos indutivos.'],
      cautions: ['Interromper a corrente gera um pico de tensão alto: proteja a chave (por exemplo, com diodo de roda livre).', 'Respeite a corrente máxima e a de saturação.'], articles: [] },
    { id: 'S', name: 'Interruptor', role: 'Abre ou fecha um caminho do circuito.',
      terminals: [['1 e 2', 'Os dois contatos de um interruptor simples.']], polarity: 'O interruptor mecânico simples não tem polaridade.',
      params: [['Tensão máxima (V)', 'Os limites em CA e em CC costumam ser diferentes.'], ['Corrente máxima (A)', ''], ['Resistência de contato (Ω)', 'No modelo ideal é zero.'], ['Tipo', 'Simples, reversível, de pulso (NA ou NF).']],
      formulas: [['Fechado (ideal): R = 0 e V = 0', ''], ['Aberto (ideal): I = 0', 'A tensão disponível aparece entre os contatos.']],
      uses: ['Ligar e desligar.', 'Botões e chaves de seleção.'],
      cautions: ['O limite em corrente contínua costuma ser bem menor que em alternada.', 'Contatos mecânicos trepidam ao fechar (bounce).'], articles: [] },
    { id: 'V', name: 'Fonte de tensão', role: 'Mantém uma diferença de potencial e fornece energia ao circuito.',
      terminals: [['+', 'Polo de maior potencial.'], ['−', 'Polo de menor potencial.']], polarity: 'Tem polaridade. A corrente convencional sai pelo + e volta pelo −, quando a fonte fornece energia.',
      params: [['Tensão (V)', ''], ['Resistência interna (Ω)', 'Existe nas fontes reais; no modelo do app é zero.'], ['Corrente máxima (A)', '']],
      formulas: [['Ideal: V constante para qualquer corrente', ''], ['Real: V = E − r × I', 'E é a força eletromotriz e r a resistência interna.'], ['P = V × I', 'Potência fornecida.'], ['Em série: as tensões se somam, respeitando a polaridade', '']],
      uses: ['Alimentação de circuitos.', 'Baterias, pilhas e fontes de bancada.'],
      cautions: ['Nunca ligue os polos direto um no outro: curto-circuito aquece fios e baterias.', 'Não ligue em paralelo fontes de tensões diferentes.', 'Confira a polaridade antes de ligar.'], articles: ['tensao-3', 'serie-3'] }
  ];

  /* situação real de cada componente na simulação */
  function simulation(id) {
    if (id === 'S') return { supported: true, text: 'Simulado no montador e no laboratório como interruptor ideal: fechado é um fio, aberto é uma interrupção.' };
    if (Sim.supports(id)) return { supported: true, text: 'Simulado em corrente contínua: ' + Sim.MODELS[id].name.toLowerCase() + ' (' + Sim.MODELS[id].law + ').' + (id === 'V' ? ' Sem resistência interna nem limite de corrente.' : ' Sem tolerância, aquecimento nem potência máxima.') };
    var why = id === 'C' || id === 'L' ? 'exige análise no tempo ou em frequência, que o motor ainda não faz' : 'exige um modelo não linear, que o motor ainda não tem';
    return { supported: false, text: 'Ainda NÃO é simulado: ' + why + '. Aqui há apenas a ficha de estudo.' };
  }
  function get(id) {
    var base = LIST.filter(function (c) { return c.id === id; })[0];
    if (!base) return null;
    var out = {}; Object.keys(base).forEach(function (k) { out[k] = base[k]; });
    out.sim = simulation(id); out.inBuilder = Object.prototype.hasOwnProperty.call(Builder.TYPES, id);
    return out;
  }
  function symbol(id) {
    var c = get(id);
    return c ? '<svg viewBox="0 0 240 132" role="img" aria-label="Símbolo: ' + c.name + '" style="width:100%;height:auto;display:block;max-width:300px;margin:0 auto">' + SYMBOLS[id]() + '</svg>' : '';
  }

  var api = { IDS: LIST.map(function (c) { return c.id; }), get: get, symbol: symbol, simulation: simulation };
  if (node) module.exports = api; else root.Parts = api;
})(this);
