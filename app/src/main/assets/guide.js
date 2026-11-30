/* Resistor Lab: serviço de aprendizagem do laboratório. Passo a passo, orientação das pontas e
   explicação de cada leitura. Não calcula nada por conta própria: os números vêm do motor e do
   instrumento. Não conhece tela nem armazenamento. */
(function (root) {
  'use strict';
  var node = typeof module !== 'undefined' && module.exports;
  var L = node ? require('./network.js') : root.Lab;
  var S = node ? require('./sim.js') : root.Sim;
  var Bench = node ? require('./bench.js') : root.Bench;

  var IDEA = {
    V: 'A tensão é a diferença de potencial ENTRE dois pontos. O voltímetro encosta nesses dois pontos, em paralelo: não é preciso abrir o circuito.',
    A: 'A corrente precisa passar POR DENTRO do medidor. Por isso o caminho é aberto e o amperímetro entra no lugar do fio, em série.',
    R: 'O ohmímetro usa um sinal próprio para descobrir a resistência. Por isso a fonte do circuito precisa estar desligada e o componente, isolado de outros caminhos.',
    C: 'O teste de continuidade responde se há um caminho de baixa resistência entre dois pontos.',
    P: 'O multímetro comum não mede potência. O aplicativo CALCULA P = V × I com a tensão e a corrente do componente escolhido.'
  };

  var step = function (text, done) { return { text: text, done: !!done }; };

  function stepsFor(session, prefs, reading, run) {
    var fn = prefs.fn, red = !!session.probes.red, black = !!session.probes.black, started = run !== 'stopped';
    var start = step('Toque em ▶ Iniciar para o multímetro começar a ler.', started);
    if (fn === 'V') return [step('Deixe a fonte ligada.', session.supply), step('Toque no ponto da ponta VERMELHA (o que você quer medir).', red), step('Toque no ponto da ponta PRETA (a referência).', black), start];
    if (fn === 'A') {
      var series = !!session.inserted || (red && black && reading && reading.placement === 'series');
      return [step('Deixe a fonte ligada.', session.supply), step('Toque num FIO do desenho: ele é aberto e o amperímetro entra no lugar dele.', series), start];
    }
    if (fn === 'R' || fn === 'C') {
      var list = [step('Desligue a fonte no botão ⚡.', !session.supply), step('Toque no primeiro ponto (ponta vermelha).', red), step('Toque no segundo ponto (ponta preta).', black), start];
      if (fn === 'R' && reading && reading.isolate) list.push(step('Para medir um componente sozinho, solte um dos terminais dele.', false));
      return list;
    }
    return [step('Deixe a fonte ligada.', session.supply), step('Toque no corpo de um resistor ou da fonte (ou coloque as pontas nos dois terminais dele).', red && black && !!(reading ? reading.component : true)), start];
  }

  /* componente que está exatamente entre as duas pontas (para ligar a leitura à lei de Ohm) */
  function componentBetween(net, session) {
    var a = net.netOf[session.probes.red], b = net.netOf[session.probes.black];
    if (a === undefined || b === undefined || a === b) return null;
    var found = net.elements.filter(function (e) { return e.kind === 'R' && ((e.a === a && e.b === b) || (e.a === b && e.b === a)); });
    return found.length === 1 ? found[0] : null;
  }

  function explain(session, prefs, reading) {
    var fn = prefs.fn, out = [IDEA[fn]];
    if (!reading || reading.status === 'waiting') return out;
    var net = Bench.netlist(session);
    if (reading.status === 'ok' && fn === 'V') {
      if (reading.value === 0) {
        if (net.netOf[session.probes.red] === net.netOf[session.probes.black]) out.push('Pontos ligados só por fio têm o mesmo potencial, por isso a leitura é zero.');
        else if (!session.supply) out.push('Sem fonte ligada não existe tensão no circuito resistivo.');
        else out.push('Zero significa que os dois pontos têm o mesmo potencial. Num resistor, isso quer dizer que não passa corrente por ele.');
      }
      var r = componentBetween(net, session), solved = r && S.cached(net.elements).elements[r.id];
      if (r && solved && solved.state === 'ok' && solved.I !== 0 && prefs.mode === 'edu') out.push('Confira pela lei de Ohm em ' + r.name + ': V = R × I = ' + L.eng(r.value, 'Ω') + ' × ' + L.eng(Math.abs(solved.I), 'A') + ' = ' + L.eng(Math.abs(solved.V), 'V') + '.');
      if (net.switches.some(function (s) { return !s.closed; }) && reading.notes.join(' ').indexOf('interruptor aberto') >= 0) out.push('Pelo interruptor aberto não passa corrente, mas pode haver tensão entre os seus dois lados.');
    }
    if (fn === 'A') {
      if (reading.status === 'ok') out.push((session.inserted ? 'O medidor está no lugar do fio: ' : 'O medidor completa o caminho: ') + 'toda a corrente desse trecho passa por ele. Leitura positiva significa corrente entrando pela ponta vermelha.');
      if (reading.status === 'open') out.push('Corrente precisa de um caminho fechado da fonte até a fonte. Com o caminho interrompido, ela é zero no ramo todo.');
      if (reading.code === 'parallel' || reading.code === 'short' || reading.code === 'fuse') out.push('O amperímetro ideal tem resistência zero. Ligado em paralelo ele vira um atalho: a corrente desvia por ele e pode ficar enorme.');
      if (reading.code === 'bypass') out.push('Se existe um fio ao lado do medidor, a corrente prefere o fio, que não tem resistência.');
    }
    if (fn === 'R') {
      if (reading.isolate) out.push('Com outro caminho em paralelo, o medidor enxerga os dois juntos, e a resistência lida é MENOR que a do componente sozinho.');
      if (reading.code === 'powered') out.push('Primeiro desligue a fonte. Depois a leitura aparece sozinha.');
      if (reading.status === 'open') out.push('Resistência infinita: não há por onde o sinal do medidor passar.');
    }
    if (fn === 'C' && reading.continuity !== null) out.push(reading.continuity ? 'A resistência está dentro do limite de ' + L.eng(prefs.threshold, 'Ω') + '. Em um aparelho real, você ouviria o bipe.' : reading.status === 'open' ? 'Nenhum caminho liga os dois pontos.' : 'Existe um caminho, mas a resistência dele é maior que o limite configurado. Continuidade não é o mesmo que "estar ligado".');
    if (fn === 'P' && reading.status === 'ok') out.push('Num resistor a potência vira calor. Na fonte, é a energia que ela entrega (ou recebe) por segundo.');
    return out;
  }

  /* devolve {steps, next, explain}; run: 'stopped' | 'running' | 'paused' */
  function build(session, prefs, reading, run) {
    var steps = stepsFor(session, prefs, reading, run), pending = steps.filter(function (s) { return !s.done; })[0];
    return { steps: steps, next: pending ? pending.text : 'Tudo pronto. Mude o circuito ou as pontas e veja a leitura se atualizar.', explain: explain(session, prefs, reading) };
  }

  var api = { build: build, IDEA: IDEA };
  if (node) module.exports = api; else root.Guide = api;
})(this);
