/* Resistor Lab: telas do Modo Desafios. */
window.ChallengesUI = function (ui) {
  'use strict';
  var L = window.Lab, C = window.Challenges, h = ui.h, btn = ui.btn, card = ui.card, add = ui.add, field = ui.field, select = ui.select, numInput = ui.numInput, store = ui.store, toast = ui.toast;
  var choice = null;
  var load = function () { return C.restore(store.get('game', null)); };
  var save = function (s) { store.set('game', s); };
  var newSeed = function () { return 1 + Math.floor(Math.random() * 2000000000); };
  var levelName = function (n) { return C.LEVELS[n - 1].name; };
  var stat = function (name, value) { return h('div', { className: 'stat' }, h('span', {}, name), h('b', {}, String(value))); };
  var summary = function () { var s = load(); return 'Nível ' + C.playerLevel(s.xp).level + ' · ' + s.xp + ' XP'; };

  function progressCard(s) {
    var p = C.playerLevel(s.xp), pct = Math.round(100 * p.into / p.need);
    return card(h('div', { className: 'rank' }, h('span', { className: 'medal' }, String(p.level)), h('div', { className: 'grow' }, h('b', {}, 'Nível de jogador ' + p.level), h('div', { className: 'bar', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(p.need), 'aria-valuenow': String(p.into), 'aria-label': 'XP até o próximo nível' }, h('i', { style: 'width:' + pct + '%' })), h('span', { className: 'muted' }, p.into + ' de ' + p.need + ' XP para o nível ' + (p.level + 1)))),
      h('div', { className: 'stats', id: 'gameStats' }, stat('Pontuação', s.score), stat('XP total', s.xp), stat('Sequência atual', s.streak), stat('Melhor sequência', s.best), stat('Acertos', s.right + ' de ' + s.answered), stat('Aproveitamento', s.answered ? Math.round(100 * s.right / s.answered) + '%' : '—')));
  }

  function screen() {
    choice = choice || { level: 1, confirm: null };
    choice.confirm = null;
    ui.go('Modo Desafios', function (main) {
      var s = load();
      var begin = function (type) {
        if (s.pending && choice.confirm !== type) { choice.confirm = type; ui.render(false); toast('Há um desafio sem resposta. Toque de novo para pular e começar outro.'); return; }
        var wanted = type === 'random' ? C.TYPES[Math.floor(Math.random() * C.TYPES.length)][0] : type;
        var r = C.start(s, choice.level, wanted, newSeed()); save(r.state); choice.confirm = null; play();
      };
      add(main, progressCard(s));
      if (s.pending) add(main, card(h('h2', {}, 'Desafio em aberto'), h('p', {}, C.typeName(s.pending.type) + ' · ' + levelName(s.pending.level)), btn('Continuar desafio', function () { play(); }, 'primary')));
      add(main,
        card(h('h2', {}, '1. Escolha a dificuldade'), h('div', { className: 'levels' }, C.LEVELS.map(function (l) { var b = btn(l.name + ' · ' + l.points + ' pts', function () { choice.level = l.n; choice.confirm = null; ui.render(false); }, 'small' + (choice.level === l.n ? ' on' : '')); b.setAttribute('aria-pressed', String(choice.level === l.n)); return b; })),
          h('p', { className: 'muted' }, ['2 resistores em série ou paralelo.', '3 resistores e primeiros circuitos mistos.', 'Circuitos mistos com vários níveis.', 'Pontes, várias fontes e mistos grandes (método nodal).'][choice.level - 1])),
        card(h('h2', {}, '2. Escolha o desafio'), h('div', { className: 'levels types' }, C.TYPES.map(function (t) {
          var st = s.stats[choice.level + ':' + t[0]];
          var b = h('button', { type: 'button', className: 'btn small', 'data-type': t[0], on: { click: function () { begin(t[0]); } } }, choice.confirm === t[0] ? 'Pular e começar' : t[1], h('span', { className: 'muted block' }, st ? st[0] + ' de ' + st[1] + ' certos' : 'ainda não jogado'));
          return b;
        })), btn(choice.confirm === 'random' ? 'Pular e começar' : '🎲 Desafio aleatório', function () { begin('random'); }, 'primary')),
        card(h('h2', {}, 'Como funciona a pontuação'), h('ul', {}, ['Cada acerto vale os pontos da dificuldade, que também viram XP.', 'Sequência: +10% de bônus na pontuação para cada acerto anterior seguido, até +50%.', 'Erro ou desafio pulado zera a sequência. Cada questão vale uma única vez.', 'Respostas numéricas aceitam até 1% de diferença.', 'Nível do jogador: 100 XP para o nível 2, 300 para o 3, 600 para o 4, e assim por diante.'].map(function (t) { return h('li', {}, t); }))),
        btn('↺ Histórico dos desafios (' + s.history.length + ')', historyScreen));
    });
  }

  function question(q) {
    var kind = q.circuit.kind;
    return [h('div', { className: 'badge' }, C.typeName(q.type) + ' · ' + levelName(q.level)), ui.problemCard(kind, q.circuit.input)];
  }
  function stepList(steps) { return h('ol', { className: 'solution' }, steps.map(function (s) { return h('li', {}, h('span', {}, s.title), h('div', { className: 'mono' }, s.text)); })); }

  /* explicação mostrada depois de responder (e na revisão do histórico) */
  function explanation(q, entry) {
    var nodes = [], right = entry.result === 'right';
    nodes.push(h('div', { className: 'verdict ' + (right ? 'ok' : 'bad'), id: 'verdict' }, h('b', {}, right ? '✓ Resposta correta!' : entry.result === 'skip' ? '↷ Desafio pulado. Veja a resolução.' : '✗ Resposta incorreta.'),
      h('p', {}, (entry.result === 'skip' ? '' : 'Sua resposta: ' + entry.given + ' · ') + 'Correta: ' + entry.expected)));
    if (q.type === 'error') {
      var e = q.error, i = e.errorIndex;
      nodes.push(card(h('h2', {}, 'Onde está o erro'), h('p', {}, h('b', {}, 'Passo ' + (i + 1) + ': '), e.shown[i].title),
        h('div', { className: 'verdict bad' }, h('p', {}, 'Escrito: ' + e.shown[i].text)),
        h('p', {}, e.why),
        /* o que a conta certa daria usando os valores do próprio enunciado errado: os passos anteriores estão certos */
        h('div', { className: 'verdict ok' }, h('p', {}, 'Correto: ' + e.correct[i].text)),
        !right && entry.answer !== null ? h('p', { className: 'muted' }, entry.answer < i ? 'O passo ' + (entry.answer + 1) + ' que você marcou está certo.' : 'O passo ' + (entry.answer + 1) + ' que você marcou pode até mostrar um número diferente do correto, mas só porque usa o resultado do passo ' + (i + 1) + '.') : null));
      nodes.push(card(h('h2', {}, 'Resolução correta completa'), stepList(e.correct)));
    } else {
      if (entry.result === 'wrong') {
        var d = L.diagnose(q.solved, q.key, entry.answer, (function () { var o = {}; o[q.key] = entry.answer; return o; })());
        nodes.push(card(h('h2', {}, 'O que pode ter acontecido'), h('p', { id: 'diagnosis' }, d.message)));
      }
      nodes.push(card(h('h2', {}, 'Resolução correta'), L.lesson(q.solved).map(function (s, k) {
        return h('details', { open: true }, h('summary', {}, (k + 1) + '. ' + s.title), s.formula ? h('div', { className: 'formula' }, s.formula) : null, s.subs.length ? h('div', { className: 'mono' }, s.subs.join('\n')) : null, s.result ? h('p', {}, h('b', {}, s.result)) : null);
      }), h('p', {}, h('b', {}, (q.label || '') + ' = ' + entry.expected))));
    }
    nodes.push(h('div', { className: 'row' }, btn('🎓 Aula passo a passo', function () { ui.lessonScreen(q.solved); }, 'small learn'), btn('🔧 Montar no simulador', function () {
      try { var r = C.toBuilder(q); ui.openBuilder(r.doc, ''); if (r.note) toast(r.note); } catch (x) { toast(x.message); }
    }, 'small')));
    if (q.circuit.kind === 'network' && q.circuit.input.mode === 'req') nodes.push(h('p', { className: 'muted' }, 'No simulador entra uma fonte de teste de 12 V entre ' + q.circuit.input.terminals.join(' e ') + ': Req = 12 V ÷ corrente da fonte.'));
    return nodes;
  }

  function play() {
    var q = null, outcome = null;
    var open = function () { var p = load().pending; if (!p) return false; q = C.generate(p.level, p.type, p.seed); outcome = null; return true; };
    if (!open()) return;
    ui.go('Desafio', function (main) {
      var s = load();
      add(main, h('div', { className: 'hud', id: 'hud' }, h('span', {}, '★ ' + s.score), h('span', {}, 'XP ' + s.xp), h('span', {}, '🔥 ' + s.streak)), question(q));
      var next = function (label) {
        return btn(label, function () { var now = load(); var r = C.start(now, q.level, q.type, newSeed()); save(r.state); open(); ui.render(true); window.scrollTo(0, 0); }, 'primary');
      };
      if (outcome) {
        add(main, outcome.result === 'right' ? h('p', { className: 'gain', id: 'gain' }, '+' + outcome.entry.points + ' pontos (' + outcome.gain.base + (outcome.gain.bonus ? ' + ' + outcome.gain.bonus + ' de sequência' : '') + ') · +' + outcome.entry.xp + ' XP' + (outcome.levelUp ? ' · 🎉 você chegou ao nível ' + outcome.levelUp + '!' : '')) : null,
          explanation(q, outcome.entry), next('Próximo desafio →'));
        return;
      }
      var p = s.pending;
      if (!p || p.seed !== q.seed || p.level !== q.level || p.type !== q.type) { add(main, card(h('p', {}, 'Este desafio já foi encerrado.')), next('Novo desafio')); return; }
      var err = ui.errorBox();
      var finish = function (how, answer) {
        try {
          var r = C.finish(load(), q, how, answer); save(r.state); outcome = r; ui.render(false);
          var el = document.getElementById('verdict'); if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
        } catch (x) { toast(x.message); ui.render(false); }
      };
      var gain = C.reward(q.level, s.streak);
      add(main, card(h('p', {}, q.prompt), h('p', { className: 'muted' }, 'Vale ' + (gain.base + gain.bonus) + ' pontos' + (gain.bonus ? ' (com bônus de sequência)' : '') + ' e ' + gain.xp + ' XP.')));
      if (q.type === 'error') {
        var picked = null, buttons = [], send = btn('Confirmar resposta', function () { if (picked !== null) finish('answer', picked); }, 'primary');
        send.disabled = true;
        add(main, card(q.error.shown.map(function (step, i) {
          var b = h('button', { type: 'button', className: 'pickstep', 'data-step': String(i), 'aria-pressed': 'false', on: { click: function () { picked = i; send.disabled = false; buttons.forEach(function (x, k) { x.className = 'pickstep' + (k === i ? ' on' : ''); x.setAttribute('aria-pressed', String(k === i)); }); } } },
            h('b', {}, 'Passo ' + (i + 1)), h('span', {}, step.title), h('code', {}, step.text));
          buttons.push(b); return b;
        })), send);
      } else {
        var text = '', mult = '1';
        var input = numInput('', function (v) { text = v; }); input.id = 'answer'; input.placeholder = q.signed ? 'Pode ser negativo' : 'Sua resposta';
        if (q.signed) input.inputMode = 'text';
        var respond = function () {
          try { var value = ui.read(text, 'A resposta') * Number(mult); err.hidden = true; finish('answer', value); } catch (x) { ui.showError(err, x); }
        };
        input.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') respond(); });
        add(main, card(field(q.label, input, select(ui.units[q.unit], '1', function (v) { mult = v; }, 'Unidade da resposta'))), err, btn('Responder', respond, 'primary'));
      }
      add(main, btn('Não sei: pular e ver a resolução', function () { finish('skip', null); }, 'small'));
    });
  }

  function historyScreen() {
    ui.go('Histórico dos desafios', function (main) {
      var list = load().history;
      if (!list.length) add(main, card(h('p', { className: 'muted' }, 'Os desafios que você resolver aparecem aqui.')));
      list.forEach(function (e) {
        add(main, card(h('h3', {}, (e.result === 'right' ? '✓ ' : e.result === 'skip' ? '↷ ' : '✗ ') + C.typeName(e.type) + ' · ' + levelName(e.level)),
          h('p', {}, e.prompt + ' · ' + (e.result === 'right' ? '+' + e.points + ' pontos' : e.result === 'skip' ? 'pulado' : 'errado')),
          h('p', { className: 'muted' }, 'Sua resposta: ' + e.given + ' · correta: ' + e.expected + ' · ' + new Date(e.at).toLocaleString('pt-BR')),
          btn('Rever explicação', function () { review(e); }, 'small')));
      });
    });
  }
  function review(entry) {
    var q;
    try { q = C.generate(entry.level, entry.type, entry.seed); if (C.answerText(q, q.type === 'error' ? q.error.errorIndex : q.answer) !== entry.expected) throw new Error(); }
    catch (x) { toast('Esta questão é de uma versão anterior e não pode ser refeita.'); return; }
    ui.go('Revisão', function (main) {
      add(main, question(q), card(h('p', {}, q.prompt), q.type === 'error' ? stepList(q.error.shown) : null), explanation(q, entry));
    });
  }
  return { screen: screen, summary: summary };
};
