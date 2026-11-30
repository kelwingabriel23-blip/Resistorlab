# Resistor Lab

App de estudo, montagem, simulação e experimentação em eletrônica, com o Professor de Cálculos (versão 2.0). App Android que funciona sem internet (só o Professor com IA, opcional, usa a rede).

## Como gerar o APK

### Opção A: Android Studio (computador)
1. Extraia o zip e abra a pasta `ResistorLab` em **File > Open**.
2. Aguarde a sincronização do Gradle (precisa de internet na primeira vez). Instale o SDK 35 se for pedido.
3. Use **Build > Build App Bundle(s) / APK(s) > Build APK(s)**.
4. O arquivo fica em `app/build/outputs/apk/debug/app-debug.apk`.

### Opção B: GitHub
1. Crie um repositório e envie o **conteúdo** da pasta `ResistorLab`, incluindo a pasta oculta `.github`.
2. Abra a aba **Actions > Gerar APK** e aguarde terminar.
3. Baixe `ResistorLab-apk` em **Artifacts**, extraia e instale `app-debug.apk` no celular.
   O Android pedirá permissão para instalar apps dessa origem.

Se a aba **Actions** mostrar só a página "Get started", o arquivo do fluxo não foi enviado (pastas que começam com
ponto costumam ficar ocultas). Use **Add file > Create new file**, digite o nome `.github/workflows/gerar-apk.yml`
e cole o conteúdo desse arquivo.

O APK de depuração serve para testes e uso pessoal. Para publicar na Play Store, é preciso gerar uma versão assinada (AAB).
Cada compilação no GitHub pode usar uma chave de depuração diferente. Se a instalação de uma atualização falhar,
desinstale a versão anterior (isso apaga o histórico).

## Laboratório Eletrônico (2.0)
- Abre o rascunho ou um circuito salvo do Montador, ou um exemplo. A bancada trabalha numa cópia: o original não muda.
- Multímetro virtual: tensão DC, corrente DC (abrindo um fio e pondo o medidor em série), resistência (com a fonte
  desligada), continuidade com limite configurável e potência calculada.
- Sem leitura válida, o visor não mostra número: mostra traços, `OL` ou `ERR`, com o motivo.
- Modo educativo (passo a passo e instrumento ideal) e modo avançado (escala manual, 2.000 ou 20.000 contagens,
  resistência interna, tolerância informativa e tabela de tensões e correntes por ramo).
- Bancada de Componentes: fichas de 9 componentes. Só resistor, interruptor e fonte são simulados.

## Estrutura (em `app/src/main/assets/`)
Camadas: tela (`*-ui.js`, `board.js`), domínio (`builder.js`, `bench.js`), motor (`network.js`, `sim.js`),
instrumento (`meter.js`), aprendizagem (`guide.js`, `parts.js`, `library.js`, `challenges.js`) e persistência (`app.js`).

- `sim.js`: motor de corrente contínua (ramo aberto, curto, sem solução, indeterminado, Kirchhoff)
- `bench.js`: sessão da bancada (pontas, fio aberto, terminais soltos, fonte, preferências, registro)
- `meter.js`: regras de medição do multímetro virtual
- `guide.js`: orientação e explicações do modo educativo
- `board.js`: desenho do circuito, usado pelo Montador e pelo Laboratório
- `lab-ui.js`, `parts.js`, `parts-ui.js`: tela do laboratório e bancada de componentes
- `engine.js`: série, paralelo, Lei de Ohm, potência e base do Professor
- `mixed.js`, `mixed-ui.js`: circuitos mistos e desafios mistos
- `network.js`, `network-ui.js`: ponte, triângulo/estrela, várias fontes (análise nodal) e seus desafios
- `builder.js`, `builder-ui.js`: Montador Visual (dados, ligações, curto/aberto, simulação nodal e tela com arraste)
- `decoder.js`, `decoder-ui.js`: decodificador de cores de 4, 5 e 6 faixas (IEC 60062:2016)
- `library.js`, `library-ui.js`, `diagrams.js`: Biblioteca de Eletrônica
- `challenges.js`, `challenges-ui.js`: Modo Desafios (pontos, XP, sequência, histórico)
- `ai.js`, `ai-ui.js`: Professor com IA (opcional)
- `app.js`, `style.css`: telas e aparência
- `java/.../MainActivity.java`, `AiBridge.java`, `AiClient.java`: app Android, chave criptografada e chamada à API
- `tests/`: testes (`node --test tests/*.test.js`)

## Professor com IA (opcional)
1. Crie uma chave em https://platform.claude.com (conta de API, cobrada conforme o uso). Prefira uma chave de um único workspace e defina um limite de gastos.
2. No app instalado, abra **Professor com IA**, leia o aviso, cole a chave e ative.
3. A chave é cifrada com o Android Keystore. Cada pergunta envia à Anthropic o texto, os passos do cálculo e até 4 perguntas e respostas anteriores da aula.
4. Modelos: Claude Haiku 5.5 (padrão) e Claude Sonnet 5.5. Confira os preços atuais em https://platform.claude.com/docs/en/about-claude/pricing

Esse modelo (cada pessoa com a própria chave) serve para uso pessoal. Para distribuir o app a outras pessoas com IA incluída,
é preciso um servidor próprio que guarde a chave. Nunca coloque uma chave dentro do APK nem no repositório.

## Dados salvos no aparelho
Cálculos recentes e salvos, preferências, circuitos do montador (e o rascunho da grade), cores do decodificador,
exercícios acertados, o progresso dos desafios, a sessão da bancada e as preferências do laboratório ficam no
armazenamento local do app. A versão 2.0 não altera o formato dos dados anteriores; ela só acrescenta
`rl.lab.session` e `rl.lab.prefs`. Desinstalar o app apaga tudo.

## Limites
- Laboratório: só corrente contínua em regime permanente, com resistor, fonte de tensão ideal, interruptor e fio.
  Capacitor, indutor, diodo, LED e transistor não são simulados. As fontes não têm resistência interna.
- Para um componente novo ser simulado, é preciso incluir o modelo em `sim.js` com testes. Componentes reativos pedem
  também análise no tempo, e não lineares pedem um método iterativo; o motor ainda não tem nenhum dos dois.
- Montador: fonte de tensão contínua, resistor, interruptor, emenda e fios ideais; até 60 componentes e 120 fios.
  Não tem fonte de corrente, capacitor, diodo, LED nem transistor. Esses componentes aparecem só na Biblioteca.
- A aula passo a passo do montador funciona com um único circuito alimentado, com até 16 nós e 40 componentes.
- Circuitos de corrente contínua com resistores e fontes ideais. Sem capacitores, indutores, diodos, corrente alternada ou fontes controladas.
- Circuito livre: até 40 componentes e 16 nós.
- A redução passo a passo entre dois pontos usa série, paralelo e estrela → triângulo. Em redes que isso não reduz, o valor e a explicação vêm do método nodal.
- Sem IA, o professor responde por regras. A correção identifica os erros mais comuns e aceita até 1% de diferença.
- A IA pode errar; os valores da calculadora são a referência.
