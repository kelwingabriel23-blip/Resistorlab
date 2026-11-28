/* Resistor Lab: conteúdo da Biblioteca de Eletrônica (somente dados e busca).
   Cada exemplo mostra as contas por extenso; os testes recalculam todas elas. */
(function (root) {
  'use strict';
  var node = typeof module !== 'undefined' && module.exports;
  var CATEGORIES = [
    ['fundamentos', 'Fundamentos'], ['tensao', 'Tensão'], ['corrente', 'Corrente'], ['resistencia', 'Resistência'], ['ohm', 'Lei de Ohm'], ['resistores', 'Resistores'],
    ['serie', 'Circuitos em série'], ['paralelo', 'Circuitos em paralelo'], ['mistos', 'Circuitos mistos'], ['potencia', 'Potência'],
    ['capacitores', 'Capacitores'], ['diodos', 'Diodos'], ['leds', 'LEDs'], ['transistores', 'Transistores']
  ];
  var LEVELS = ['Iniciante', 'Intermediário', 'Avançado'];
  var ARTICLES = [];
  /* exemplo: enunciado e passos */
  function E(q, steps) { return { q: q, steps: steps }; }
  /* exercício numérico: pergunta, resposta, unidade, expressão que confere a resposta, resolução */
  function N(q, a, unit, expr, sol) { return { type: 'num', q: q, a: a, unit: unit, expr: expr, sol: sol }; }
  /* exercício de escolha: pergunta, opções, índice da correta, explicação */
  function M(q, options, correct, why) { return { type: 'choice', q: q, options: options, correct: correct, why: why }; }
  function A(cat, level, title, text, formulas, vars, examples, exercises, extra) {
    var a = { id: cat + '-' + level, cat: cat, level: level, title: title, text: text, formulas: formulas, vars: vars, examples: examples, exercises: exercises, diagram: null, tool: null };
    Object.keys(extra || {}).forEach(function (k) { a[k] = extra[k]; });
    ARTICLES.push(a);
  }

  /* ===== Fundamentos ===== */
  A('fundamentos', 1, 'O que é um circuito',
    ['Um circuito é um caminho fechado por onde cargas elétricas circulam. Ele precisa de uma fonte (pilha, bateria ou fonte de bancada), de condutores (fios) e de uma carga, que usa a energia (resistor, LED, motor).', 'Se o caminho é interrompido, o circuito está aberto e não há corrente. Se os dois polos da fonte são ligados por um caminho quase sem resistência, há um curto-circuito: a corrente fica muito alta e pode aquecer fios e danificar a fonte.', 'Use só pilhas e fontes de baixa tensão para praticar. Nunca faça experiências na rede elétrica.'],
    ['Q = I × t'], [['Q', 'carga elétrica, em coulombs (C)'], ['I', 'corrente, em ampères (A)'], ['t', 'tempo, em segundos (s)']],
    [E('Uma corrente de 0,5 A passa por um fio durante 60 s. Quanta carga passou?', ['Use Q = I × t.', 'Q = 0,5 × 60 = 30 C'])],
    [M('Em um circuito aberto, o que acontece?', ['A corrente aumenta', 'Não há corrente', 'A fonte entra em curto'], 1, 'Sem caminho fechado, as cargas não circulam.'), N('Uma corrente de 2 A circula por 15 s. Qual é a carga?', 30, 'C', '2*15', 'Q = I × t = 2 × 15 = 30 C')],
    { diagram: 'loop', tool: 'builder' });
  A('fundamentos', 2, 'Leis de Kirchhoff',
    ['A lei das correntes diz que, em um nó (ponto onde fios se encontram), a soma das correntes que chegam é igual à soma das que saem. Ela expressa a conservação da carga.', 'A lei das tensões diz que, percorrendo uma malha fechada, a soma das tensões, considerando os sinais, é zero. Ela expressa a conservação da energia.', 'Antes de montar as equações, escolha um sentido para cada corrente. Se o resultado sair negativo, o sentido real é o contrário do escolhido.'],
    ['ΣI que entra = ΣI que sai', 'ΣV na malha = 0'], [['ΣI', 'soma das correntes em um nó'], ['ΣV', 'soma das tensões, com sinal, em um caminho fechado']],
    [E('Num nó entram 3 A. Saem dois ramos, e um deles leva 1,2 A. Quanto leva o outro?', ['O que entra é igual ao que sai: 3 = 1,2 + I.', 'I = 3 − 1,2 = 1,8 A']), E('Uma fonte de 12 V alimenta dois resistores em série. No primeiro há 4,5 V. E no segundo?', ['Na malha: 12 − 4,5 − V2 = 0.', 'V2 = 12 − 4,5 = 7,5 V'])],
    [N('Entram 5 A e 2 A em um nó, e há um único ramo de saída. Qual é a corrente de saída?', 7, 'A', '5+2', 'Tudo o que entra precisa sair: 5 + 2 = 7 A'), N('Fonte de 9 V com três resistores em série. Dois têm 2 V e 3,5 V. Qual é a tensão do terceiro?', 3.5, 'V', '9-2-3.5', 'V3 = 9 − 2 − 3,5 = 3,5 V')],
    { diagram: 'node', tool: 'builder' });
  A('fundamentos', 3, 'Teorema de Thévenin',
    ['Qualquer rede linear com fontes e resistores, vista de dois terminais, pode ser trocada por uma fonte de tensão (Vth) em série com uma resistência (Rth). Para a carga ligada ali, o efeito é o mesmo.', 'Vth é a tensão entre os terminais sem a carga. Rth é a resistência vista pelos terminais com as fontes independentes anuladas: fonte de tensão vira fio e fonte de corrente vira circuito aberto.', 'O equivalente de Norton é a forma irmã: uma fonte de corrente In = Vth ÷ Rth em paralelo com Rth.'],
    ['Vth = tensão em aberto', 'IL = Vth ÷ (Rth + RL)', 'In = Vth ÷ Rth'], [['Vth', 'tensão de Thévenin (V)'], ['Rth', 'resistência de Thévenin (Ω)'], ['RL', 'resistência da carga (Ω)'], ['IL', 'corrente na carga (A)'], ['In', 'corrente de Norton (A)']],
    [E('Fonte de 12 V, R1 = 100 Ω em cima e R2 = 100 Ω embaixo. Qual é o equivalente visto sobre R2? E a corrente com uma carga de 150 Ω?', ['Sem carga é um divisor: Vth = 12 × 100 ÷ (100 + 100) = 6 V', 'Com a fonte virando fio, R1 e R2 ficam em paralelo: Rth = 100 × 100 ÷ (100 + 100) = 50 Ω', 'IL = 6 ÷ (50 + 150) = 0,03 A'])],
    [N('Com Vth = 10 V, Rth = 40 Ω e carga de 160 Ω, qual é a corrente na carga, em mA?', 50, 'mA', '10/(40+160)*1000', 'IL = 10 ÷ (40 + 160) = 0,05 A = 50 mA'), M('Para calcular Rth, o que se faz com uma fonte de tensão ideal?', ['Substitui por um fio', 'Deixa o lugar aberto', 'Dobra o valor'], 0, 'A fonte de tensão anulada tem 0 V entre os terminais, como um fio.')],
    { diagram: 'thevenin' });

  /* ===== Tensão ===== */
  A('tensao', 1, 'O que é tensão',
    ['Tensão, ou diferença de potencial, é a energia que cada unidade de carga recebe ou entrega entre dois pontos. É medida em volts (V).', 'Tensão sempre é entre dois pontos. O voltímetro é ligado em paralelo com o que se quer medir.', 'Como comparação inicial, pense na pressão que empurra a água em um cano. A analogia ajuda, mas não explica tudo.'],
    ['V = W ÷ Q'], [['V', 'tensão (V)'], ['W', 'energia, em joules (J)'], ['Q', 'carga (C)']],
    [E('São gastos 24 J para levar 2 C de um ponto a outro. Qual é a tensão?', ['V = 24 ÷ 2 = 12 V'])],
    [N('Uma bateria entrega 45 J a 5 C. Qual é a tensão?', 9, 'V', '45/5', 'V = 45 ÷ 5 = 9 V'), M('Como se liga um voltímetro?', ['Em série, abrindo o circuito', 'Em paralelo com o componente', 'Só em um terminal'], 1, 'Ele compara o potencial de dois pontos, então vai em paralelo.')],
    { diagram: 'meters' });
  A('tensao', 2, 'Divisor de tensão',
    ['Dois resistores em série dividem a tensão da fonte na proporção das resistências. A saída é tirada sobre um deles.', 'A fórmula simples vale sem carga na saída. Uma carga ligada fica em paralelo com R2 e reduz a tensão de saída. Por isso um divisor não serve para alimentar cargas que puxam muita corrente.'],
    ['Vs = V × R2 ÷ (R1 + R2)'], [['V', 'tensão de entrada (V)'], ['Vs', 'tensão de saída, sobre R2 (V)'], ['R1', 'resistor de cima (Ω)'], ['R2', 'resistor de baixo (Ω)']],
    [E('V = 9 V, R1 = 200 Ω e R2 = 100 Ω. Qual é a saída?', ['Vs = 9 × 100 ÷ (200 + 100) = 3 V']), E('Agora uma carga de 100 Ω é ligada na saída do mesmo divisor.', ['R2 e a carga em paralelo: 100 × 100 ÷ (100 + 100) = 50 Ω', 'Vs = 9 × 50 ÷ (200 + 50) = 1,8 V', 'A saída caiu de 3 V para 1,8 V.'])],
    [N('V = 12 V, R1 = 1.000 Ω, R2 = 3.000 Ω, sem carga. Qual é Vs?', 9, 'V', '12*3000/(1000+3000)', 'Vs = 12 × 3.000 ÷ 4.000 = 9 V'), N('V = 5 V com dois resistores iguais, sem carga. Qual é Vs?', 2.5, 'V', '5/2', 'Resistores iguais dividem a tensão ao meio: 2,5 V')],
    { diagram: 'divider' });
  A('tensao', 3, 'Fonte real e resistência interna',
    ['Uma bateria real se comporta aproximadamente como uma fonte ideal de valor ε (força eletromotriz) em série com uma resistência interna r.', 'Quanto maior a corrente, maior a queda em r e menor a tensão nos terminais. O modelo é uma aproximação: r muda com a carga, a temperatura e o desgaste.'],
    ['Vt = ε − r × I', 'I = ε ÷ (r + R)'], [['Vt', 'tensão nos terminais (V)'], ['ε', 'força eletromotriz (V)'], ['r', 'resistência interna (Ω)'], ['R', 'carga (Ω)'], ['I', 'corrente (A)']],
    [E('Bateria com ε = 9 V e r = 2 Ω ligada a 16 Ω.', ['I = 9 ÷ (2 + 16) = 0,5 A', 'Vt = 9 − 2 × 0,5 = 8 V'])],
    [N('Sem carga uma pilha mede 1,5 V. Com 0,2 A, mede 1,4 V. Qual é r?', 0.5, 'Ω', '(1.5-1.4)/0.2', 'r = (1,5 − 1,4) ÷ 0,2 = 0,5 Ω'), N('ε = 12 V, r = 1 Ω e R = 5 Ω. Qual é a tensão nos terminais?', 10, 'V', '12/(1+5)*5', 'I = 12 ÷ 6 = 2 A; Vt = 12 − 1 × 2 = 10 V')],
    { diagram: 'internal' });

  /* ===== Corrente ===== */
  A('corrente', 1, 'O que é corrente',
    ['Corrente elétrica é a quantidade de carga que passa por um ponto a cada segundo. Um ampère é um coulomb por segundo.', 'Por convenção, a corrente vai do polo positivo para o negativo por fora da fonte. Nos fios metálicos os elétrons se movem no sentido contrário.', 'O amperímetro é ligado em série. Ligado direto nos polos de uma fonte, ele provoca um curto-circuito.'],
    ['I = Q ÷ t'], [['I', 'corrente (A)'], ['Q', 'carga (C)'], ['t', 'tempo (s)']],
    [E('Passam 12 C em 4 s. Qual é a corrente?', ['I = 12 ÷ 4 = 3 A'])],
    [N('Passam 6 C em 30 s. Qual é a corrente, em mA?', 200, 'mA', '6/30*1000', 'I = 6 ÷ 30 = 0,2 A = 200 mA'), M('Como se liga um amperímetro?', ['Em paralelo com a fonte', 'Em série no caminho da corrente', 'Em qualquer terminal solto'], 1, 'A corrente a medir precisa passar por dentro dele.')],
    { diagram: 'meters' });
  A('corrente', 2, 'Prefixos e carga de baterias',
    ['Em eletrônica é comum usar miliampère (mA = 0,001 A) e microampère (µA = 0,000001 A).', 'A capacidade de uma bateria é indicada em mAh. Dividir a capacidade pela corrente dá uma estimativa do tempo de uso. Na prática o tempo costuma ser menor, porque a capacidade muda com a corrente, a temperatura e a idade.'],
    ['t ≈ capacidade ÷ I'], [['t', 'tempo, em horas (h)'], ['capacidade', 'em mAh'], ['I', 'corrente média, em mA']],
    [E('Uma bateria de 2.000 mAh alimenta um circuito de 50 mA.', ['t = 2.000 ÷ 50 = 40 h (estimativa ideal)']), E('Converta 0,025 A para mA.', ['0,025 × 1.000 = 25 mA'])],
    [N('Quantas horas, no ideal, 1.200 mAh duram a 80 mA?', 15, 'h', '1200/80', 't = 1.200 ÷ 80 = 15 h'), N('Quantos µA são 0,35 mA?', 350, 'µA', '0.35*1000', '0,35 × 1.000 = 350 µA')]);
  A('corrente', 3, 'Divisor de corrente',
    ['Em dois ramos em paralelo, a corrente total se divide. O ramo de menor resistência recebe a maior parte.', 'Para dois resistores, a corrente em um deles usa no numerador a resistência do outro. Com mais ramos, é mais seguro usar condutâncias (G = 1 ÷ R).'],
    ['I1 = I × R2 ÷ (R1 + R2)', 'Ik = I × Gk ÷ ΣG'], [['I', 'corrente total (A)'], ['I1', 'corrente em R1 (A)'], ['G', 'condutância, em siemens (S)']],
    [E('I = 3 A entra em R1 = 20 Ω e R2 = 40 Ω em paralelo.', ['I1 = 3 × 40 ÷ (20 + 40) = 2 A', 'I2 = 3 × 20 ÷ (20 + 40) = 1 A', 'Conferência: 2 + 1 = 3 A'])],
    [N('I = 90 mA divide-se entre 100 Ω e 200 Ω. Quanto passa no resistor de 100 Ω, em mA?', 60, 'mA', '90*200/300', 'I1 = 90 × 200 ÷ 300 = 60 mA'), N('I = 12 A divide-se entre três resistores iguais. Quanto passa em cada um?', 4, 'A', '12/3', 'Ramos iguais recebem partes iguais: 4 A')],
    { diagram: 'parallel', tool: 'parallel' });

  /* ===== Resistência ===== */
  A('resistencia', 1, 'O que é resistência',
    ['Resistência é a oposição à passagem da corrente. É medida em ohms (Ω).', 'Com a mesma tensão, mais resistência significa menos corrente. Também são usados quilo-ohm (1 kΩ = 1.000 Ω) e mega-ohm (1 MΩ = 1.000.000 Ω).'],
    ['R = V ÷ I'], [['R', 'resistência (Ω)'], ['V', 'tensão (V)'], ['I', 'corrente (A)']],
    [E('Um componente tem 6 V e passa 0,02 A.', ['R = 6 ÷ 0,02 = 300 Ω'])],
    [N('Quantos ohms são 4,7 kΩ?', 4700, 'Ω', '4.7*1000', '4,7 × 1.000 = 4.700 Ω'), N('Com 12 V passam 0,5 A. Qual é a resistência?', 24, 'Ω', '12/0.5', 'R = 12 ÷ 0,5 = 24 Ω')],
    { tool: 'ohm' });
  A('resistencia', 2, 'Do que depende a resistência de um fio',
    ['A resistência de um fio aumenta com o comprimento e diminui quando a área da seção aumenta. O material entra pela resistividade ρ.', 'Para o cobre a 20 °C, ρ vale cerca de 0,0172 Ω·mm²/m. Com essa unidade, use o comprimento em metros e a área em mm².'],
    ['R = ρ × L ÷ A'], [['ρ', 'resistividade (Ω·mm²/m)'], ['L', 'comprimento (m)'], ['A', 'área da seção (mm²)']],
    [E('Um fio de cobre tem 100 m e 1 mm² de seção.', ['R = 0,0172 × 100 ÷ 1 = 1,72 Ω'])],
    [N('Cobre (ρ = 0,0172), L = 50 m e A = 2 mm². Qual é R?', 0.43, 'Ω', '0.0172*50/2', 'R = 0,0172 × 50 ÷ 2 = 0,43 Ω'), M('Se o comprimento do fio dobra, a resistência…', ['cai pela metade', 'dobra', 'não muda'], 1, 'R é proporcional ao comprimento.')]);
  A('resistencia', 3, 'Resistência e temperatura',
    ['Nos metais a resistência costuma aumentar com a temperatura. Em uma faixa moderada, a variação é quase linear e usa o coeficiente α.', 'No cobre, α é cerca de 0,0039 por °C perto de 20 °C. Em resistores, o coeficiente aparece em ppm/K: 100 ppm/K é 0,0001 por grau.', 'Termistores variam muito mais e não seguem bem essa reta em faixas largas.'],
    ['R = R0 × (1 + α × ΔT)', 'ΔR = R0 × ppm × ΔT ÷ 1.000.000'], [['R0', 'resistência na temperatura de referência (Ω)'], ['α', 'coeficiente de temperatura (1/°C)'], ['ΔT', 'variação de temperatura (°C)']],
    [E('Um enrolamento de cobre tem 10 Ω a 20 °C. Quanto terá a 70 °C?', ['ΔT = 70 − 20 = 50 °C', 'R = 10 × (1 + 0,0039 × 50) = 11,95 Ω']), E('Resistor de 10.000 Ω com 50 ppm/K aquece 40 °C.', ['ΔR = 10.000 × 50 × 40 ÷ 1.000.000 = 20 Ω'])],
    [N('R0 = 100 Ω, α = 0,0039 e ΔT = 25 °C. Qual é R?', 109.75, 'Ω', '100*(1+0.0039*25)', 'R = 100 × (1 + 0,0975) = 109,75 Ω'), N('Resistor de 1.000 Ω, 100 ppm/K, ΔT = 30 °C. Qual é a variação máxima?', 3, 'Ω', '1000*100*30/1e6', 'ΔR = 1.000 × 100 × 30 ÷ 1.000.000 = 3 Ω')],
    { tool: 'decoder' });

  /* ===== Lei de Ohm ===== */
  A('ohm', 1, 'A Lei de Ohm',
    ['Em um resistor ôhmico, a corrente é proporcional à tensão. A constante dessa proporção é a resistência.', 'Escolha a forma da fórmula de acordo com o que você quer descobrir. Antes de calcular, converta tudo para V, A e Ω.'],
    ['V = R × I', 'I = V ÷ R', 'R = V ÷ I'], [['V', 'tensão (V)'], ['I', 'corrente (A)'], ['R', 'resistência (Ω)']],
    [E('Um resistor de 220 Ω recebe 11 V.', ['I = 11 ÷ 220 = 0,05 A', '0,05 × 1.000 = 50 mA'])],
    [N('R = 100 Ω e I = 0,2 A. Qual é V?', 20, 'V', '100*0.2', 'V = 100 × 0,2 = 20 V'), N('V = 5 V e R = 250 Ω. Qual é I, em mA?', 20, 'mA', '5/250*1000', 'I = 5 ÷ 250 = 0,02 A = 20 mA')],
    { diagram: 'loop', tool: 'ohm' });
  A('ohm', 2, 'Lei de Ohm com unidades diferentes',
    ['Muitos erros vêm das unidades. Um atalho útil: volts divididos por quilo-ohms resultam em miliampères.', 'Estime a ordem de grandeza antes de aceitar o resultado. Uma corrente de dezenas de ampères em um resistor de bancada quase sempre indica conversão esquecida.'],
    ['mA = V ÷ kΩ', 'V = mA × kΩ'], [['mA', 'corrente em miliampères'], ['kΩ', 'resistência em quilo-ohms']],
    [E('12 V sobre 4 kΩ.', ['I = 12 ÷ 4 = 3 mA', 'Conferindo em unidades básicas: 12 ÷ 4.000 = 0,003 A'])],
    [N('Qual é a queda de tensão com 2 mA em 3,3 kΩ?', 6.6, 'V', '2*3.3', 'V = 2 × 3,3 = 6,6 V'), N('9 V produzem 0,5 mA. Qual é a resistência, em kΩ?', 18, 'kΩ', '9/0.5', 'R = 9 ÷ 0,5 = 18 kΩ')],
    { tool: 'ohm' });
  A('ohm', 3, 'Componentes não ôhmicos',
    ['A relação V = R × I com R constante não vale para todos os componentes. Em diodos, LEDs e transistores, a corrente não é proporcional à tensão.', 'A resistência estática é V ÷ I em um ponto. A resistência dinâmica é a razão entre pequenas variações, ΔV ÷ ΔI, perto desse ponto. Em um componente não ôhmico, os dois valores são diferentes.'],
    ['Rest = V ÷ I', 'rd = ΔV ÷ ΔI'], [['Rest', 'resistência estática (Ω)'], ['rd', 'resistência dinâmica (Ω)'], ['ΔV', 'variação de tensão (V)'], ['ΔI', 'variação de corrente (A)']],
    [E('Em um ensaio ilustrativo, um diodo vai de 0,68 V e 5 mA para 0,70 V e 10 mA.', ['Estática no segundo ponto: 0,70 ÷ 0,010 = 70 Ω', 'Dinâmica: (0,70 − 0,68) ÷ (0,010 − 0,005) = 4 Ω'])],
    [N('Um componente varia de 2,0 V a 2,1 V quando a corrente vai de 10 mA a 20 mA. Qual é rd?', 10, 'Ω', '(2.1-2.0)/(0.020-0.010)', 'rd = 0,1 ÷ 0,010 = 10 Ω'), M('Qual destes é claramente não ôhmico?', ['Um resistor de filme em temperatura estável', 'Um fio curto de cobre em temperatura estável', 'Um diodo'], 2, 'A curva do diodo cresce de forma aproximadamente exponencial.')],
    { diagram: 'diodecurve' });

  /* ===== Resistores ===== */
  A('resistores', 1, 'Para que serve um resistor',
    ['O resistor limita corrente, divide tensão e define pontos de funcionamento. Ele não tem polaridade: pode ser ligado nos dois sentidos.', 'Nos resistores com faixas coloridas, os primeiros anéis são dígitos, o seguinte é o multiplicador e depois vem a tolerância. Use o Decodificador para praticar.'],
    ['Valor = dígitos × multiplicador'], [['dígitos', 'números das primeiras faixas'], ['multiplicador', 'faixa que indica por quanto multiplicar']],
    [E('Marrom, preto, vermelho e dourado.', ['Marrom = 1, preto = 0, vermelho = multiplicar por 100.', 'Valor = 10 × 100 = 1.000 Ω, com ±5%.'])],
    [N('Amarelo, violeta, marrom, dourado. Qual é o valor?', 470, 'Ω', '47*10', '47 × 10 = 470 Ω'), M('Um resistor comum tem lado positivo?', ['Sim, o da faixa dourada', 'Não, ele não tem polaridade', 'Sim, o terminal mais longo'], 1, 'O resistor funciona igual nos dois sentidos.')],
    { diagram: 'bands', tool: 'decoder' });
  A('resistores', 2, 'Tolerância e potência nominal',
    ['A tolerância indica quanto o valor real pode se afastar do nominal. Um resistor de 1.000 Ω com ±5% pode medir entre 950 Ω e 1.050 Ω.', 'A potência nominal é o máximo que o resistor dissipa nas condições da ficha técnica. Uma regra prática é escolher pelo menos o dobro da potência calculada. Em temperaturas altas, o limite diminui.'],
    ['mín = R × (1 − t ÷ 100)', 'máx = R × (1 + t ÷ 100)'], [['R', 'valor nominal (Ω)'], ['t', 'tolerância em %']],
    [E('Resistor de 220 Ω com ±5%.', ['mín = 220 × (1 − 5 ÷ 100) = 209 Ω', 'máx = 220 × (1 + 5 ÷ 100) = 231 Ω']), E('Há 10 V sobre 470 Ω. Que potência nominal usar?', ['P = 10 × 10 ÷ 470 ≈ 0,213 W', 'O dobro é cerca de 0,43 W: um de 0,5 W atende com folga prática.'])],
    [N('Qual é o valor máximo de um resistor de 4.700 Ω ±1%?', 4747, 'Ω', '4700*1.01', '4.700 × 1,01 = 4.747 Ω'), N('Há 12 V sobre 100 Ω. Qual é a potência dissipada?', 1.44, 'W', '12*12/100', 'P = 144 ÷ 100 = 1,44 W')],
    { tool: 'decoder' });
  A('resistores', 3, 'Séries comerciais e associação',
    ['Os resistores são fabricados em séries de valores. A série E12 tem, por década: 10, 12, 15, 18, 22, 27, 33, 39, 47, 56, 68 e 82.', 'Quando o valor calculado não existe, escolha o comercial seguro para a aplicação ou associe resistores. Em um limitador de corrente, arredondar para cima reduz a corrente.', 'Tolerância e aquecimento precisam entrar na análise de pior caso.'],
    ['Série: R = R1 + R2', 'Dois em paralelo: R = R1 × R2 ÷ (R1 + R2)'], [['R1, R2', 'resistores associados (Ω)']],
    [E('Monte 500 Ω com valores da série E12.', ['Em série: 470 + 15 + 15 = 500 Ω']), E('Qual é o resultado de 1.000 Ω em paralelo com 1.500 Ω?', ['R = 1.000 × 1.500 ÷ (1.000 + 1.500) = 600 Ω'])],
    [M('O cálculo de um limitador pediu 350 Ω. Na série E12, qual escolha limita a corrente com segurança?', ['330 Ω', '390 Ω', '270 Ω'], 1, 'Com resistência maior, a corrente fica abaixo da calculada.'), N('Qual é o equivalente de dois resistores de 680 Ω em paralelo?', 340, 'Ω', '680/2', 'Dois iguais em paralelo valem a metade: 340 Ω')]);

  /* ===== Série ===== */
  A('serie', 1, 'Como funciona a ligação em série',
    ['Em série há um único caminho. A mesma corrente passa por todos os componentes.', 'A resistência total é a soma das resistências. Se o caminho abrir em qualquer ponto, a corrente para em todos.'],
    ['Req = R1 + R2 + … + Rn', 'I = V ÷ Req'], [['Req', 'resistência equivalente (Ω)'], ['V', 'tensão da fonte (V)'], ['I', 'corrente (A)']],
    [E('R1 = 100 Ω e R2 = 200 Ω em uma fonte de 12 V.', ['Req = 100 + 200 = 300 Ω', 'I = 12 ÷ 300 = 0,04 A'])],
    [N('Qual é o equivalente de 10 Ω, 22 Ω e 33 Ω em série?', 65, 'Ω', '10+22+33', '10 + 22 + 33 = 65 Ω'), M('Em série, o que é igual em todos os resistores?', ['A tensão', 'A corrente', 'A potência'], 1, 'Há um só caminho para a corrente.')],
    { diagram: 'series', tool: 'series' });
  A('serie', 2, 'Tensões e potências em série',
    ['A tensão da fonte se reparte entre os resistores. O maior resistor fica com a maior tensão e, como a corrente é a mesma, também dissipa a maior potência.'],
    ['Vn = I × Rn', 'V = V1 + V2 + … + Vn', 'Pn = Vn × I'], [['Vn', 'tensão no resistor n (V)'], ['Pn', 'potência no resistor n (W)']],
    [E('Fonte de 24 V com 40 Ω e 80 Ω.', ['I = 24 ÷ (40 + 80) = 0,2 A', 'V1 = 0,2 × 40 = 8 V', 'V2 = 0,2 × 80 = 16 V', 'Conferência: 8 + 16 = 24 V', 'P2 = 16 × 0,2 = 3,2 W'])],
    [N('Fonte de 9 V com 100 Ω e 200 Ω. Qual é a tensão no de 200 Ω?', 6, 'V', '9*200/300', 'I = 30 mA; V2 = 0,03 × 200 = 6 V'), N('No mesmo circuito, qual é a potência total, em mW?', 270, 'mW', '9*9/300*1000', 'P = 81 ÷ 300 = 0,27 W = 270 mW')],
    { diagram: 'series', tool: 'series' });
  A('serie', 3, 'Fontes em série',
    ['Fontes de tensão em série se somam quando empurram a corrente no mesmo sentido e se subtraem quando estão opostas.', 'Com uma fonte oposta de valor menor, ela passa a receber energia. Não faça isso com pilhas comuns: carregar uma pilha não recarregável é perigoso.'],
    ['Vliq = ΣV (com sinal)', 'I = Vliq ÷ ΣR'], [['Vliq', 'tensão líquida da malha (V)'], ['ΣR', 'soma das resistências (Ω)']],
    [E('Duas fontes opostas, de 12 V e 5 V, com 35 Ω no total.', ['Vliq = 12 − 5 = 7 V', 'I = 7 ÷ 35 = 0,2 A', 'A fonte de 5 V recebe: 5 × 0,2 = 1 W'])],
    [N('Fontes de 9 V e 6 V no mesmo sentido, com 150 Ω. Qual é a corrente, em mA?', 100, 'mA', '(9+6)/150*1000', 'I = 15 ÷ 150 = 0,1 A = 100 mA'), N('Fontes opostas de 10 V e 10 V com 50 Ω. Qual é a corrente?', 0, 'A', '(10-10)/50', 'A tensão líquida é zero, então não há corrente.')],
    { tool: 'builder' });

  /* ===== Paralelo ===== */
  A('paralelo', 1, 'Como funciona a ligação em paralelo',
    ['Em paralelo, os componentes estão ligados entre os mesmos dois nós. Por isso todos recebem a mesma tensão.', 'Cada ramo puxa sua própria corrente, e a total é a soma. Ao acrescentar um ramo resistivo, a resistência equivalente diminui.'],
    ['In = V ÷ Rn', 'I = I1 + I2 + … + In'], [['V', 'tensão comum (V)'], ['In', 'corrente no ramo n (A)']],
    [E('Fonte de 12 V com 100 Ω e 200 Ω em paralelo.', ['I1 = 12 ÷ 100 = 0,12 A', 'I2 = 12 ÷ 200 = 0,06 A', 'I = 0,12 + 0,06 = 0,18 A'])],
    [M('Em paralelo, o que é igual em todos os ramos?', ['A corrente', 'A tensão', 'A resistência'], 1, 'Os ramos compartilham os mesmos dois nós.'), N('Em 6 V há ramos de 30 Ω e 60 Ω. Qual é a corrente total, em mA?', 300, 'mA', '(6/30+6/60)*1000', '200 mA + 100 mA = 300 mA')],
    { diagram: 'parallel', tool: 'parallel' });
  A('paralelo', 2, 'Resistência equivalente em paralelo',
    ['Some os inversos das resistências e depois inverta o resultado. Para dois resistores existe o atalho produto dividido pela soma.', 'O resultado é sempre menor que o menor resistor do grupo. Use isso para conferir.'],
    ['1 ÷ Req = 1 ÷ R1 + 1 ÷ R2 + …', 'Req = R1 × R2 ÷ (R1 + R2)', 'n iguais: Req = R ÷ n'], [['Req', 'resistência equivalente (Ω)'], ['n', 'número de resistores iguais']],
    [E('60 Ω em paralelo com 30 Ω.', ['Req = 60 × 30 ÷ (60 + 30) = 20 Ω']), E('100 Ω, 200 Ω e 200 Ω em paralelo.', ['Os dois de 200 Ω: 200 ÷ 2 = 100 Ω', 'Com o outro de 100 Ω: 100 ÷ 2 = 50 Ω'])],
    [N('Qual é o equivalente de 120 Ω em paralelo com 40 Ω?', 30, 'Ω', '120*40/160', '4.800 ÷ 160 = 30 Ω'), N('Qual é o equivalente de quatro resistores de 1.000 Ω em paralelo?', 250, 'Ω', '1000/4', '1.000 ÷ 4 = 250 Ω')],
    { diagram: 'parallel', tool: 'parallel' });
  A('paralelo', 3, 'Condutância e efeito de cada ramo',
    ['Condutância é o inverso da resistência e é medida em siemens (S). Em paralelo, as condutâncias simplesmente se somam.', 'Para descobrir o resistor que falta, subtraia condutâncias: o inverso de Rx é o inverso do total menos o inverso do conhecido.'],
    ['G = 1 ÷ R', 'Geq = G1 + G2 + …', '1 ÷ Rx = 1 ÷ Req − 1 ÷ R1'], [['G', 'condutância (S)'], ['Rx', 'resistor desconhecido (Ω)']],
    [E('Que resistor, em paralelo com 300 Ω, resulta em 120 Ω?', ['Rx = 120 × 300 ÷ (300 − 120) = 200 Ω', 'Conferência: 200 × 300 ÷ (200 + 300) = 120 Ω'])],
    [N('Que resistor em paralelo com 100 Ω produz 80 Ω?', 400, 'Ω', '80*100/(100-80)', 'Rx = 80 × 100 ÷ 20 = 400 Ω'), N('Qual é a condutância de 250 Ω, em mS?', 4, 'mS', '1000/250', 'G = 1 ÷ 250 = 0,004 S = 4 mS')]);

  /* ===== Mistos ===== */
  A('mistos', 1, 'Reconhecendo um circuito misto',
    ['Um circuito misto combina trechos em série e em paralelo.', 'Dois resistores estão em série quando a mesma corrente passa por um e depois pelo outro, sem nenhum ramo entre eles. Estão em paralelo quando ligam os mesmos dois nós.'],
    ['R1 + (R2 ∥ R3)'], [['∥', 'significa "em paralelo com"']],
    [E('R1 = 50 Ω em série com o grupo R2 = 100 Ω ∥ R3 = 100 Ω.', ['Primeiro o paralelo: 100 × 100 ÷ (100 + 100) = 50 Ω', 'Depois a série: 50 + 50 = 100 Ω'])],
    [N('10 Ω em série com o paralelo de 60 Ω e 30 Ω. Qual é Req?', 30, 'Ω', '10+60*30/90', 'Paralelo = 20 Ω; Req = 10 + 20 = 30 Ω'), M('Em R1 + (R2 ∥ R3), o que se calcula primeiro?', ['R1 + R2', 'R2 ∥ R3', 'R1 ∥ R3'], 1, 'Comece pelo grupo mais interno.')],
    { diagram: 'mixed', tool: 'mixed' });
  A('mistos', 2, 'Reduzir e voltar',
    ['Reduza o circuito até uma única resistência e calcule a corrente total. Depois volte desfazendo as reduções.', 'Nos grupos em série, os itens têm a mesma corrente. Nos grupos em paralelo, a mesma tensão.'],
    ['I = V ÷ Req', 'Vgrupo = I × Rgrupo'], [['Rgrupo', 'resistência equivalente do trecho (Ω)']],
    [E('Fonte de 12 V, R1 = 20 Ω em série com 60 Ω ∥ 30 Ω.', ['Rp = 60 × 30 ÷ (60 + 30) = 20 Ω', 'Req = 20 + 20 = 40 Ω', 'I = 12 ÷ 40 = 0,3 A', 'Vp = 0,3 × 20 = 6 V', 'I no de 60 Ω: 6 ÷ 60 = 0,1 A', 'I no de 30 Ω: 6 ÷ 30 = 0,2 A'])],
    [N('Fonte de 18 V, 40 Ω em série com 100 Ω ∥ 100 Ω. Qual é a corrente total, em mA?', 200, 'mA', '18/(40+50)*1000', 'Req = 90 Ω; I = 0,2 A = 200 mA'), N('No mesmo circuito, qual é a tensão no grupo paralelo?', 10, 'V', '18/90*50', 'V = 0,2 × 50 = 10 V')],
    { diagram: 'mixed', tool: 'mixed' });
  A('mistos', 3, 'Quando série e paralelo não bastam: a ponte',
    ['Na ponte de Wheatstone, um resistor liga os pontos médios de dois ramos. Em geral ele não está em série nem em paralelo com os outros.', 'Use análise nodal ou a conversão triângulo-estrela. Há um caso especial: com a ponte equilibrada, os pontos médios têm a mesma tensão e o resistor central fica sem corrente.'],
    ['Equilíbrio: R1 × R4 = R2 × R3', 'Em cada nó: Σ (Va − Vb) ÷ R = 0'], [['R1, R3', 'um dos ramos'], ['R2, R4', 'o outro ramo'], ['Va, Vb', 'tensões dos nós']],
    [E('R1 = 100, R3 = 200, R2 = 300 e R4 = 600 Ω. A ponte está equilibrada?', ['R1 × R4 = 100 × 600 = 60.000', 'R2 × R3 = 300 × 200 = 60.000', 'Os produtos são iguais: a ponte está equilibrada.'])],
    [N('Ponte com R1 = 100, R3 = 150 e R2 = 200 Ω. Que R4 a equilibra?', 300, 'Ω', '200*150/100', 'R4 = 200 × 150 ÷ 100 = 300 Ω'), M('Com a ponte equilibrada, a corrente no resistor central é…', ['máxima', 'zero', 'igual à total'], 1, 'Os dois lados dele estão no mesmo potencial.')],
    { diagram: 'bridge', tool: 'builder' });

  /* ===== Potência ===== */
  A('potencia', 1, 'O que é potência',
    ['Potência é a rapidez com que a energia é transformada. É medida em watts (W): um watt é um joule por segundo.', 'Em um resistor, essa energia vira calor.'],
    ['P = V × I'], [['P', 'potência (W)'], ['V', 'tensão (V)'], ['I', 'corrente (A)']],
    [E('Um aparelho de 12 V puxa 1,5 A.', ['P = 12 × 1,5 = 18 W'])],
    [N('Com 5 V e 0,4 A, qual é a potência?', 2, 'W', '5*0.4', 'P = 5 × 0,4 = 2 W'), N('Uma carga de 24 W funciona em 12 V. Qual é a corrente?', 2, 'A', '24/12', 'I = P ÷ V = 24 ÷ 12 = 2 A')],
    { tool: 'power' });
  A('potencia', 2, 'Potência em resistores e consumo de energia',
    ['Juntando P = V × I com a Lei de Ohm surgem duas formas úteis. Note que a corrente e a tensão entram ao quadrado.', 'A energia consumida é potência multiplicada pelo tempo. Em quilowatt-hora: potência em kW vezes horas.'],
    ['P = R × I²', 'P = V² ÷ R', 'E = P × t'], [['E', 'energia (J ou kWh)'], ['t', 'tempo (s ou h)']],
    [E('Resistor de 100 Ω com 0,2 A.', ['P = 100 × 0,2² = 4 W']), E('Uma carga de 60 W fica ligada 5 h por dia durante 30 dias.', ['E = 60 × 5 × 30 = 9.000 Wh', '9.000 ÷ 1.000 = 9 kWh'])],
    [N('Qual é a potência de 9 V sobre 81 Ω?', 1, 'W', '81/81', 'P = 9² ÷ 81 = 1 W'), N('Quantos kWh consomem 100 W ligados por 40 h?', 4, 'kWh', '100*40/1000', '100 × 40 = 4.000 Wh = 4 kWh')],
    { tool: 'power' });
  A('potencia', 3, 'Rendimento e máxima transferência de potência',
    ['O rendimento compara a potência útil com a potência consumida. A diferença geralmente vira calor.', 'Uma fonte com resistência interna r entrega a maior potência à carga quando R = r. Nesse ponto o rendimento é só 50%. Por isso sistemas de energia não operam assim.'],
    ['η = Pútil ÷ Ptotal × 100%', 'Pmáx = Vth² ÷ (4 × Rth)'], [['η', 'rendimento (%)'], ['Vth, Rth', 'equivalente de Thévenin da fonte']],
    [E('Fonte com Vth = 12 V e Rth = 8 Ω.', ['A carga ideal para potência máxima é 8 Ω.', 'Pmáx = 12 × 12 ÷ (4 × 8) = 4,5 W']), E('Um conversor consome 25 W e entrega 20 W.', ['η = 20 ÷ 25 × 100 = 80%'])],
    [N('Qual é a potência máxima de uma fonte com Vth = 10 V e Rth = 5 Ω?', 5, 'W', '100/20', 'Pmáx = 100 ÷ (4 × 5) = 5 W'), N('Entram 50 W e saem 42 W úteis. Qual é o rendimento, em %?', 84, '%', '42/50*100', 'η = 42 ÷ 50 × 100 = 84%')],
    { diagram: 'internal' });

  /* ===== Capacitores ===== */
  A('capacitores', 1, 'O que faz um capacitor',
    ['O capacitor guarda energia no campo elétrico entre duas placas separadas por um isolante. A capacitância é medida em farads (F). São comuns µF, nF e pF.', 'Capacitores eletrolíticos têm polaridade. Ligá-los invertidos ou acima da tensão nominal pode estufá-los ou estourá-los. Um capacitor pode continuar carregado depois que a fonte é desligada.'],
    ['Q = C × V'], [['Q', 'carga armazenada (C)'], ['C', 'capacitância (F)'], ['V', 'tensão (V)']],
    [E('Um capacitor de 100 µF está com 10 V. Quanta carga ele guarda, em mC?', ['100 µF = 0,0001 F', 'Q = 0,0001 × 10 = 0,001 C', '0,001 × 1.000 = 1 mC'])],
    [N('Quanta carga, em µC, há em 10 µF com 5 V?', 50, 'µC', '10*5', 'Q = 10 µF × 5 V = 50 µC'), M('Qual cuidado vale para um capacitor eletrolítico?', ['Respeitar a polaridade e a tensão nominal', 'Ligar sempre invertido', 'Nenhum, ele é igual a um resistor'], 0, 'Ele é polarizado e tem limite de tensão.')],
    { diagram: 'capacitor' });
  A('capacitores', 2, 'Carga RC e constante de tempo',
    ['Carregado por um resistor, o capacitor sobe rápido no começo e depois cada vez mais devagar.', 'A constante de tempo τ = R × C marca o ritmo. Após 1τ ele chega a cerca de 63,2% da tensão da fonte; após 5τ, a mais de 99%. Isso vale para um capacitor que começa descarregado.'],
    ['τ = R × C', 'Vc = V × (1 − e^(−t ÷ τ))'], [['τ', 'constante de tempo (s)'], ['Vc', 'tensão no capacitor (V)'], ['t', 'tempo desde o início (s)']],
    [E('R = 10.000 Ω e C = 100 µF, fonte de 5 V.', ['τ = 10.000 × 0,0001 = 1 s', 'Após 1 s: Vc ≈ 5 × 0,632 = 3,16 V', 'Após cerca de 5 s ele está praticamente carregado.'])],
    [N('R = 47.000 Ω e C = 10 µF. Qual é τ, em segundos?', 0.47, 's', '47000*10e-6', 'τ = 47.000 × 0,00001 = 0,47 s'), N('Com τ = 2 ms, quantos ms são 5τ?', 10, 'ms', '5*2', '5 × 2 = 10 ms')],
    { diagram: 'rc' });
  A('capacitores', 3, 'Associação, energia e reatância',
    ['Em paralelo, as capacitâncias se somam. Em série, somam-se os inversos: é o contrário dos resistores.', 'Em corrente alternada senoidal, o capacitor ideal apresenta uma reatância que diminui quando a frequência aumenta. Em contínua estável, depois de carregado, ele se comporta como circuito aberto.'],
    ['Paralelo: C = C1 + C2', 'Série: C = C1 × C2 ÷ (C1 + C2)', 'E = C × V² ÷ 2', 'Xc = 1 ÷ (2 × π × f × C)'], [['E', 'energia armazenada (J)'], ['Xc', 'reatância capacitiva (Ω)'], ['f', 'frequência (Hz)']],
    [E('Dois capacitores de 100 µF.', ['Em paralelo: 100 + 100 = 200 µF', 'Em série: 100 × 100 ÷ (100 + 100) = 50 µF']), E('Energia em 1.000 µF com 10 V.', ['E = 0,001 × 10² ÷ 2 = 0,05 J'])],
    [N('Qual é o equivalente de 30 µF em série com 60 µF, em µF?', 20, 'µF', '30*60/90', 'C = 1.800 ÷ 90 = 20 µF'), N('Qual é a reatância de 1 µF a 1.000 Hz, aproximadamente?', 159.15, 'Ω', '1/(2*Math.PI*1000*1e-6)', 'Xc = 1 ÷ (2π × 1.000 × 0,000001) ≈ 159 Ω')],
    { diagram: 'capacitor' });

  /* ===== Diodos ===== */
  A('diodos', 1, 'O que é um diodo',
    ['O diodo conduz bem em um sentido (do ânodo para o cátodo) e quase não conduz no outro. No corpo do componente, a faixa costuma marcar o cátodo.', 'Como aproximação inicial, um diodo de silício conduzindo tem cerca de 0,7 V. O valor real depende da corrente, da temperatura e do modelo. Use sempre algo que limite a corrente.'],
    ['I = (V − Vd) ÷ R'], [['Vd', 'queda no diodo conduzindo (V)'], ['R', 'resistor em série (Ω)']],
    [E('Fonte de 5 V, diodo de silício (0,7 V) e 430 Ω.', ['I = (5 − 0,7) ÷ 430 = 0,01 A', '0,01 × 1.000 = 10 mA'])],
    [N('Com 12 V, Vd = 0,7 V e R = 1.130 Ω, qual é a corrente, em mA?', 10, 'mA', '(12-0.7)/1130*1000', 'I = 11,3 ÷ 1.130 = 0,01 A = 10 mA'), M('Ligado ao contrário, dentro dos limites, um diodo comum…', ['conduz normalmente', 'quase não conduz', 'vira uma fonte'], 1, 'Na polarização reversa passa apenas uma corrente muito pequena.')],
    { diagram: 'diode' });
  A('diodos', 2, 'Retificação',
    ['Retificar é transformar corrente alternada em corrente de um só sentido. Com um diodo, passa meio ciclo. Com uma ponte de quatro diodos, os dois meios ciclos são aproveitados.', 'Na ponte, a corrente atravessa dois diodos por vez. Um capacitor na saída reduz a ondulação. Faça isso apenas em baixa tensão, com um transformador ou fonte isolada.'],
    ['Meia onda: Vpico saída ≈ Vp − 0,7', 'Ponte: Vpico saída ≈ Vp − 1,4', 'ΔV ≈ I ÷ (fo × C)'], [['Vp', 'tensão de pico da entrada (V)'], ['fo', 'frequência da ondulação (Hz)'], ['ΔV', 'ondulação de pico a pico (V)']],
    [E('Ponte alimentada com pico de 12 V, 60 Hz, corrente de 120 mA e 1.000 µF.', ['Pico na saída: 12 − 1,4 = 10,6 V', 'Na onda completa a ondulação tem 120 Hz.', 'ΔV ≈ 0,12 ÷ (120 × 0,001) = 1 V'])],
    [N('Qual é o pico aproximado na saída de uma ponte com pico de entrada de 17 V?', 15.6, 'V', '17-1.4', '17 − 1,4 = 15,6 V'), M('Em um retificador de onda completa ligado a 60 Hz, a ondulação tem…', ['60 Hz', '120 Hz', '30 Hz'], 1, 'Há um pulso a cada meio ciclo.')],
    { diagram: 'rectifier' });
  A('diodos', 3, 'Diodo Zener como regulador',
    ['Polarizado ao contrário na região de ruptura, o Zener mantém uma tensão aproximadamente constante, desde que a corrente fique entre o mínimo e o máximo da ficha técnica.', 'O resistor em série fornece a corrente do Zener mais a da carga. O pior caso para o Zener é a carga desligada: toda a corrente passa por ele. Esse regulador serve para cargas pequenas.'],
    ['Rs = (Vin − Vz) ÷ (Iz + IL)', 'Pz = Vz × Iz'], [['Vz', 'tensão Zener (V)'], ['Iz', 'corrente no Zener (A)'], ['IL', 'corrente da carga (A)']],
    [E('Vin = 12 V, Vz = 5,1 V, carga de 20 mA e 10 mA no Zener.', ['Rs = (12 − 5,1) ÷ (0,010 + 0,020) = 230 Ω', 'Sem carga, o Zener recebe 30 mA: Pz = 5,1 × 0,030 = 0,153 W'])],
    [N('Vin = 9 V, Vz = 3,3 V, Iz = 5 mA e IL = 14 mA. Qual é Rs?', 300, 'Ω', '(9-3.3)/0.019', 'Rs = 5,7 ÷ 0,019 = 300 Ω'), M('Quando o Zener desse regulador dissipa mais potência?', ['Com a carga máxima', 'Com a carga desligada', 'Com a entrada zerada'], 1, 'A corrente que iria para a carga passa pelo Zener.')],
    { diagram: 'zener' });

  /* ===== LEDs ===== */
  A('leds', 1, 'Acendendo um LED',
    ['LED é um diodo que emite luz. Tem polaridade: em muitos modelos novos, o terminal mais longo é o ânodo (+) e o lado chanfrado do corpo marca o cátodo (−). Confirme na ficha técnica.', 'Um LED comum precisa de algo que limite a corrente, normalmente um resistor em série. Sem isso, ele pode queimar.', 'Quedas típicas aproximadas: vermelho de 1,8 a 2,2 V; azul e branco de 2,8 a 3,4 V.'],
    ['R = (V − Vf) ÷ I'], [['V', 'tensão da fonte (V)'], ['Vf', 'queda no LED (V)'], ['I', 'corrente desejada (A)']],
    [E('Fonte de 9 V, LED vermelho com Vf = 2 V e 10 mA.', ['R = (9 − 2) ÷ 0,010 = 700 Ω', 'Na série E12, o valor acima é 820 Ω, que deixa a corrente um pouco menor.', 'I = 7 ÷ 820 ≈ 0,0085 A'])],
    [N('Fonte de 5 V, Vf = 2 V e 15 mA. Qual é o resistor?', 200, 'Ω', '(5-2)/0.015', 'R = 3 ÷ 0,015 = 200 Ω'), M('Por que usar um resistor em série com o LED?', ['Para limitar a corrente', 'Para aumentar a tensão da fonte', 'Para inverter a polaridade'], 0, 'A corrente do LED cresce muito com pequenas mudanças de tensão.')],
    { diagram: 'led' });
  A('leds', 2, 'Vários LEDs',
    ['Em série, a mesma corrente passa por todos os LEDs e as quedas se somam. A fonte precisa ter folga acima dessa soma.', 'Em paralelo, evite um único resistor para vários LEDs: pequenas diferenças fazem um puxar mais corrente que os outros. Use um resistor por ramo.'],
    ['R = (V − n × Vf) ÷ I', 'PR = (V − n × Vf) × I'], [['n', 'número de LEDs em série'], ['PR', 'potência no resistor (W)']],
    [E('Três LEDs vermelhos (2 V cada) em série, 12 V e 20 mA.', ['Queda nos LEDs: 3 × 2 = 6 V', 'R = (12 − 6) ÷ 0,020 = 300 Ω', 'PR = 6 × 0,020 = 0,12 W'])],
    [N('Dois LEDs brancos de 3 V em série, fonte de 12 V e 20 mA. Qual é o resistor?', 300, 'Ω', '(12-2*3)/0.02', 'R = 6 ÷ 0,02 = 300 Ω'), M('Para três LEDs em paralelo, o mais indicado é…', ['um resistor para cada ramo', 'um só resistor para os três', 'nenhum resistor'], 0, 'Cada ramo tem sua corrente limitada.')],
    { diagram: 'led' });
  A('leds', 3, 'Brilho com PWM e potência',
    ['No PWM, o LED é ligado e desligado rapidamente. A razão entre o tempo ligado e o período é o ciclo de trabalho D. Com frequência alta o bastante, o olho percebe um brilho médio.', 'A corrente média é D vezes a corrente durante o pulso. O pico também precisa respeitar a ficha técnica. LEDs de potência pedem um driver de corrente constante e dissipador.'],
    ['D = ton ÷ T', 'Imed = D × Ipico'], [['ton', 'tempo ligado'], ['T', 'período'], ['D', 'ciclo de trabalho (0 a 1)']],
    [E('Pulsos de 20 mA, ligado 1 ms a cada 4 ms.', ['D = 1 ÷ 4 = 0,25', 'Imed = 0,25 × 20 = 5 mA'])],
    [N('Com D = 60% e pico de 15 mA, qual é a corrente média, em mA?', 9, 'mA', '0.6*15', 'Imed = 0,6 × 15 = 9 mA'), N('ton = 2 ms e T = 10 ms. Qual é o ciclo de trabalho, em %?', 20, '%', '2/10*100', 'D = 2 ÷ 10 = 0,2 = 20%')],
    { diagram: 'pwm' });

  /* ===== Transistores ===== */
  A('transistores', 1, 'O que é um transistor',
    ['O transistor permite que um sinal pequeno controle uma corrente maior. É usado como chave e como amplificador.', 'No tipo bipolar (BJT) os terminais são base, coletor e emissor. No MOSFET são gate, dreno e source. A posição dos pinos muda de um modelo para outro: confira a ficha técnica.'],
    ['IE = IB + IC'], [['IB', 'corrente de base'], ['IC', 'corrente de coletor'], ['IE', 'corrente de emissor']],
    [E('Num BJT, IB = 0,1 mA e IC = 10 mA. Qual é IE?', ['IE = 0,1 + 10 = 10,1 mA'])],
    [N('IB = 0,2 mA e IC = 24 mA. Qual é IE, em mA?', 24.2, 'mA', '0.2+24', 'IE = 0,2 + 24 = 24,2 mA'), M('Quais são os terminais de um BJT?', ['Ânodo e cátodo', 'Base, coletor e emissor', 'Fase, neutro e terra'], 1, 'São três: base, coletor e emissor.')],
    { diagram: 'bjt' });
  A('transistores', 2, 'BJT como chave',
    ['Para um NPN ligar uma carga do lado de baixo, a carga fica entre a alimentação e o coletor, e o emissor vai ao terra.', 'Como chave, ele trabalha saturado. O ganho β varia muito, então não se projeta contando com o valor típico: usa-se uma corrente de base com folga, frequentemente IC ÷ 10. Com relé ou motor, coloque um diodo de roda livre em antiparalelo com a bobina.'],
    ['IB ≈ IC ÷ 10', 'RB = (Vin − 0,7) ÷ IB'], [['Vin', 'tensão do sinal de controle (V)'], ['RB', 'resistor de base (Ω)']],
    [E('Carga de 100 mA comandada por um sinal de 5 V.', ['IB ≈ 100 ÷ 10 = 10 mA', 'RB = (5 − 0,7) ÷ 0,010 = 430 Ω', 'Confira se a saída que gera o sinal fornece 10 mA.'])],
    [N('Carga de 20 mA, sinal de 3,3 V e IB = IC ÷ 10. Qual é RB?', 1300, 'Ω', '(3.3-0.7)/0.002', 'IB = 2 mA; RB = 2,6 ÷ 0,002 = 1.300 Ω'), M('Por que usar um diodo em paralelo (invertido) com a bobina de um relé?', ['Para proteger do pico de tensão ao desligar', 'Para aumentar o brilho', 'Para substituir o resistor de base'], 0, 'A bobina tenta manter a corrente e gera um pico quando é desligada.')],
    { diagram: 'switch' });
  A('transistores', 3, 'Polarização e MOSFET',
    ['Na região ativa, IC ≈ β × IB. Uma polarização com divisor na base e resistor no emissor depende pouco de β, desde que a corrente do divisor seja bem maior que a de base.', 'No MOSFET, a tensão entre gate e source controla a condução. Para usá-lo como chave, a ficha deve especificar RDS(on) na tensão de comando disponível. A tensão de limiar sozinha não garante que ele esteja totalmente ligado.'],
    ['VB ≈ VCC × R2 ÷ (R1 + R2)', 'IE ≈ (VB − 0,7) ÷ RE', 'PMOS ≈ ID² × RDS(on)'], [['VCC', 'tensão de alimentação (V)'], ['RE', 'resistor de emissor (Ω)'], ['RDS(on)', 'resistência do MOSFET ligado (Ω)']],
    [E('VCC = 12 V, R1 = 90 kΩ, R2 = 30 kΩ e RE = 1.000 Ω.', ['VB ≈ 12 × 30 ÷ (90 + 30) = 3 V', 'IE ≈ (3 − 0,7) ÷ 1.000 = 0,0023 A', '0,0023 × 1.000 = 2,3 mA']), E('MOSFET conduzindo 3 A com RDS(on) de 0,05 Ω.', ['P = 3² × 0,05 = 0,45 W (perda de condução)'])],
    [N('VB = 2,7 V e RE = 400 Ω. Qual é IE, em mA?', 5, 'mA', '(2.7-0.7)/400*1000', 'IE = 2 ÷ 400 = 0,005 A = 5 mA'), N('Um MOSFET com RDS(on) = 0,02 Ω conduz 5 A. Qual é a perda, em W?', 0.5, 'W', '25*0.02', 'P = 5² × 0,02 = 0,5 W')],
    { diagram: 'bjt' });

  var EXTRA_VARS = {
    'corrente-3': [['R1, R2', 'resistências dos dois ramos (Ω)'], ['Ik', 'corrente no ramo k (A)'], ['Gk', 'condutância do ramo k (S)'], ['ΣG', 'soma das condutâncias (S)']],
    'resistencia-2': [['R', 'resistência do fio (Ω)']],
    'resistencia-3': [['R', 'resistência na nova temperatura (Ω)'], ['ΔR', 'variação da resistência (Ω)'], ['ppm', 'coeficiente em partes por milhão por grau (ppm/K)']],
    'ohm-2': [['V', 'tensão (V)']],
    'ohm-3': [['V', 'tensão no ponto (V)'], ['I', 'corrente no ponto (A)']],
    'resistores-2': [['mín, máx', 'menor e maior valor dentro da tolerância (Ω)']],
    'resistores-3': [['R', 'resistência equivalente (Ω)']],
    'serie-1': [['R1, R2, Rn', 'resistores da série (Ω)']],
    'serie-2': [['I', 'corrente comum (A)'], ['Rn', 'resistor n (Ω)'], ['V', 'tensão da fonte (V)']],
    'serie-3': [['ΣV', 'soma das fontes, cada uma com seu sinal (V)'], ['I', 'corrente da malha (A)']],
    'paralelo-1': [['Rn', 'resistor do ramo n (Ω)'], ['I', 'corrente total (A)']],
    'paralelo-2': [['R1, R2', 'resistores dos ramos (Ω)'], ['R', 'valor de cada um dos resistores iguais (Ω)']],
    'paralelo-3': [['R', 'resistência (Ω)'], ['Geq', 'condutância equivalente (S)'], ['Req', 'resistência equivalente desejada (Ω)'], ['R1', 'resistor conhecido (Ω)']],
    'mistos-1': [['R1, R2, R3', 'resistores do circuito (Ω)']],
    'mistos-2': [['I', 'corrente total (A)'], ['V', 'tensão da fonte (V)'], ['Req', 'resistência equivalente total (Ω)'], ['Vgrupo', 'tensão no trecho (V)']],
    'mistos-3': [['R', 'resistência entre os nós (Ω)'], ['Σ', 'soma sobre todos os ramos do nó']],
    'potencia-2': [['P', 'potência (W)'], ['R', 'resistência (Ω)'], ['I', 'corrente (A)'], ['V', 'tensão (V)']],
    'potencia-3': [['Pútil', 'potência entregue de forma útil (W)'], ['Ptotal', 'potência consumida (W)'], ['Pmáx', 'maior potência possível na carga (W)']],
    'capacitores-2': [['R', 'resistência (Ω)'], ['C', 'capacitância (F)'], ['V', 'tensão da fonte (V)'], ['e', 'número de Euler, cerca de 2,718']],
    'capacitores-3': [['C', 'capacitância (F)'], ['C1, C2', 'capacitores associados (F)'], ['V', 'tensão (V)'], ['π', 'número pi, cerca de 3,1416']],
    'diodos-1': [['I', 'corrente (A)'], ['V', 'tensão da fonte (V)']],
    'diodos-2': [['I', 'corrente da carga (A)'], ['C', 'capacitor de filtro (F)']],
    'diodos-3': [['Rs', 'resistor em série (Ω)'], ['Vin', 'tensão de entrada (V)'], ['Pz', 'potência no Zener (W)']],
    'leds-1': [['R', 'resistor em série (Ω)']],
    'leds-2': [['R', 'resistor em série (Ω)'], ['V', 'tensão da fonte (V)'], ['Vf', 'queda em cada LED (V)'], ['I', 'corrente nos LEDs (A)']],
    'leds-3': [['Imed', 'corrente média (A)'], ['Ipico', 'corrente durante o pulso (A)']],
    'transistores-2': [['IB', 'corrente de base (A)'], ['IC', 'corrente de coletor, a da carga (A)']],
    'transistores-3': [['IC', 'corrente de coletor (A)'], ['IB', 'corrente de base (A)'], ['β', 'ganho de corrente'], ['VB', 'tensão na base (V)'], ['R1, R2', 'resistores do divisor da base (Ω)'], ['IE', 'corrente de emissor (A)'], ['PMOS', 'perda de condução no MOSFET (W)'], ['ID', 'corrente de dreno (A)']]
  };
  ARTICLES.forEach(function (a) { (EXTRA_VARS[a.id] || []).forEach(function (v) { if (!a.vars.some(function (x) { return x[0] === v[0]; })) a.vars.push(v); }); });

  /* ---------- busca ---------- */
  var plain = function (t) { return String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); };
  var categoryName = function (id) { return CATEGORIES.filter(function (c) { return c[0] === id; })[0][1]; };
  var index = {};
  ARTICLES.forEach(function (a) {
    index[a.id] = { head: plain(a.title + ' ' + categoryName(a.cat)), body: plain(a.text.concat(a.formulas, a.vars.map(function (v) { return v.join(' '); }), a.examples.map(function (e) { return e.q; })).join(' ')) };
  });
  /* todas as palavras precisam aparecer; título e categoria vêm primeiro */
  function search(query, level, cat) {
    var words = plain(query || '').split(/\s+/).filter(Boolean);
    var found = ARTICLES.filter(function (a) {
      if (level && a.level !== level) return false;
      if (cat && a.cat !== cat) return false;
      return words.every(function (w) { return index[a.id].head.indexOf(w) >= 0 || index[a.id].body.indexOf(w) >= 0; });
    });
    var order = function (a) { return words.length && words.every(function (w) { return index[a.id].head.indexOf(w) >= 0; }) ? 0 : 1; };
    var catIndex = function (a) { return CATEGORIES.map(function (c) { return c[0]; }).indexOf(a.cat); };
    return found.sort(function (a, b) { return order(a) - order(b) || catIndex(a) - catIndex(b) || a.level - b.level; });
  }
  var api = { CATEGORIES: CATEGORIES, LEVELS: LEVELS, ARTICLES: ARTICLES, categoryName: categoryName, search: search, get: function (id) { return ARTICLES.filter(function (a) { return a.id === id; })[0] || null; } };
  if (node) module.exports = api; else root.Library = api;
})(this);
