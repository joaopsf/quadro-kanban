# Quadro Kanban

Resolve o teste técnico clássico de front sênior, "faça um Trello com arrastar e soltar", e um avaliador deve reparar em quatro coisas: o arrasto é feito à mão com Pointer Events (mouse, toque e teclado), a ordem usa índice fracionário, a tela é otimista com rollback de verdade, e duas abas convergem pro mesmo estado. Feito em **Vue 3 + TypeScript + Pinia + Vite**.

**[Ver funcionando](https://joaopsf.github.io/quadro-kanban/)** · tem um painel "Simular" pra deixar o servidor lento ou recusando, e um botão "Nova aba" pra ver a sincronização.

## O problema

Quadro Kanban parece simples até a primeira lista de requisitos real. Arrastar com biblioteca resolve o mouse, mas costuma quebrar no toque ou ignorar o teclado. Guardar a posição como número (0, 1, 2…) obriga a regravar a coluna inteira a cada movimento. E quando o servidor demora ou recusa, a tela ou trava esperando ou fica mentindo.

## O que dá pra fazer

- Arrastar cartões entre colunas e dentro da coluna, com mouse, dedo ou caneta. Um marcador mostra onde vai cair, e a tela rola sozinha perto da borda.
- Arrastar pelo teclado: espaço pega, setas movem entre posições e colunas, espaço solta, Esc cancela. Cada passo é lido pelo leitor de tela.
- Desfazer e refazer com Ctrl+Z e Ctrl+Shift+Z (ou os botões do topo).
- Abrir um cartão pra editar título, etiquetas e responsável, mover pra outra coluna ou excluir (com "Desfazer" no aviso, sem caixa de confirmação).
- Definir limite de WIP por coluna. Passar do limite é permitido, mas a coluna fica vermelha, e durante o arrasto o marcador avisa antes de soltar.
- Filtrar por etiqueta e responsável e buscar no título (sem ligar pra acento).
- Abrir em duas abas e ver uma acompanhar a outra. Tudo fica salvo no navegador.

## Decisões técnicas

**Toda mudança é uma operação.**
Mover, editar, criar, excluir e mudar limite viram um objeto `Operacao` ([`dominio/tipos.ts`](src/dominio/tipos.ts)) que sabe se aplicar e gerar o próprio inverso ([`dominio/quadro.ts`](src/dominio/quadro.ts)). A mesma operação vai pro servidor, pro histórico e pras outras abas. Não existe um caminho especial pra cada recurso, e é por isso que desfazer, rollback e sincronização ficaram pequenos.

**Índice fracionário em vez de posição numérica** ([`dominio/ordem.ts`](src/dominio/ordem.ts)).
Cada cartão guarda uma chave de texto em base 62 e a coluna é ordenada por ela. Pra pôr um cartão entre A e B, gera-se uma chave entre as duas: o envio leva **só o cartão movido** (dá pra ver em Simular, nos últimos envios). Dois cuidados que costumam virar bug:
- a comparação é por código do caractere (`a < b`), nunca `localeCompare`, que ordena maiúscula e minúscula de outro jeito;
- duas abas soltando no mesmo vão geram a mesma chave. O desempate pelo id deixa a ordem igual pra todo mundo, e se alguém tentar soltar entre dois cartões empatados a coluna é renumerada nesse único movimento.

**Atualização otimista com duas camadas** ([`estado/quadro.ts`](src/estado/quadro.ts)).
A store guarda o `confirmado` (o que o servidor aceitou) e a lista de `pendentes`. A tela mostra o confirmado com as pendentes aplicadas por cima. Quando o servidor recusa uma, ela só sai da lista e a tela é recalculada: o cartão volta pro lugar sem ninguém "desmover" nada na mão, e as outras pendentes continuam valendo. O aviso oferece **Tentar de novo**. É o mesmo modelo de Replicache e do Linear, e evita o bug clássico de rollback que desfaz a mudança errada quando há duas no ar.

**Desfazer que conversa com o servidor** ([`dominio/historico.ts`](src/dominio/historico.ts)).
Desfazer manda o inverso como uma operação nova, como no Trello. Se o servidor recusar o desfazer, a entrada volta pra pilha de onde saiu; uma ação recusada some do histórico. O histórico é por aba: desfazer aqui não desfaz o que a outra aba fez.

**Duas abas sempre terminam iguais.**
O BroadcastChannel ([`sync/canal.ts`](src/sync/canal.ts)) só leva operações já confirmadas. Cada operação tem um carimbo (relógio de Lamport + id da aba) e cada cartão guarda o carimbo da última mudança de posição e o da última mudança de dados, separados. Operação mais velha que o carimbo é ignorada, então a ordem em que as mensagens chegam não muda o resultado (tem teste com as mensagens cruzadas). Excluir ganha sempre, senão uma aba apagaria e a outra não.

**Arrastar à mão com Pointer Events** ([`arrastar/usarArrastoPonteiro.ts`](src/arrastar/usarArrastoPonteiro.ts)).
Um código só pra mouse, toque e caneta:
- no mouse, vira arrasto depois de 5px (clique continua abrindo o cartão);
- no toque, vira arrasto segurando parado 220ms; antes disso o dedo rola a tela normalmente. A alça ⠿ tem `touch-action: none` e arrasta na hora;
- uma cópia do cartão segue o ponteiro, o original fica apagado no lugar;
- o marcador é desenhado no vão entre cartões, sem ocupar espaço, então a lista não pula enquanto o ponteiro anda;
- a rolagem automática cresce conforme o ponteiro entra na borda, e o alvo é recalculado a cada quadro com a posição real dos cartões.

As contas (quando começa, onde cai, velocidade da rolagem) ficam em funções puras em [`arrastar/geometria.ts`](src/arrastar/geometria.ts), testadas sem DOM.

**Teclado como máquina de estados pura** ([`arrastar/teclado.ts`](src/arrastar/teclado.ts)).
Recebe as colunas como a pessoa vê (já filtradas) e a tecla, devolve o novo estado e a frase pro `aria-live`: "Coluna Fazendo, posição 1 de 4. Passa do limite de 3 da coluna." O índice é contado do mesmo jeito que no arrasto com ponteiro, então os dois caminhos gravam pela mesma função.

**Filtro não atrapalha o arrasto.**
Com filtro ligado, o cartão cai entre os vizinhos visíveis. Como a chave é fracionária, basta gerar uma chave entre esses dois, mesmo que existam cartões escondidos no meio.

**API simulada com contrato de verdade** ([`sync/servidor.ts`](src/sync/servidor.ts)).
O app roda no GitHub Pages, sem back-end. A "API" demora e recusa conforme o painel Simular, que vale por aba: dá pra deixar uma aba falhando e a outra saudável.

**Acessibilidade.**
Cartão com `role="button"`, `aria-roledescription` e instruções ligadas por `aria-describedby`. Anúncios do arrasto e do desfazer num `aria-live`. Detalhes num `<dialog>` nativo (prende o foco e fecha no Esc). Filtros com `aria-pressed`, foco visível em tudo, botões com pelo menos 40px pra dedo.

## Estrutura

```
src/
  dominio/
    ordem.ts            índice fracionário (puro)
    quadro.ts           mover, aplicar, inverter, filtrar, WIP (puro)
    historico.ts        desfazer/refazer e o que fazer quando o servidor recusa (puro)
    tipos.ts            formato dos dados e das operações
  arrastar/
    geometria.ts        quando começa, onde cai, rolagem automática (puro)
    teclado.ts          arrastar pelo teclado, com as frases do leitor de tela (puro)
    usarArrastoPonteiro.ts  Pointer Events, cópia que segue o ponteiro, rolagem
  estado/
    quadro.ts           store Pinia: otimista, histórico, sincronização, persistência
    dependencias.ts     API, canal e armazenamento (os testes trocam aqui)
    avisos.ts, simulacao.ts
  sync/
    servidor.ts         API simulada
    canal.ts            BroadcastChannel atrás de uma interface
  componentes/          telas (Vue SFC)
```

## Como rodar

```bash
npm install
npm run dev        # http://localhost:5192
npm test           # testes
npm run typecheck  # tipos (vue-tsc)
npm run lint       # oxlint, falha com qualquer aviso
npm run build
```

Node 24 ou mais novo.

## Testes

Vitest + Vue Test Utils, 61 testes, sem `sleep`: o servidor falso responde quando o teste manda.

- **índice fracionário**: chave entre duas, 500 inserções no mesmo vão, topo e fim repetidos, chave inválida recusada, ordenação por código.
- **mover**: só o cartão movido muda, outra coluna, coluna vazia, soltar no mesmo lugar, vizinhos visíveis com filtro, vizinhos empatados, inverso exato, nada é alterado no lugar.
- **conflito**: mesma operação em ordens diferentes dá o mesmo resultado; excluir ganha de edição.
- **otimista com rollback**: tela muda antes do servidor, recusa volta o cartão e oferece tentar de novo, uma falha no meio não derruba as outras pendentes, envio leva só um cartão.
- **desfazer/refazer**: sequência de mover, editar e limite; desfazer recusado; ação nova apaga o refazer; duas ações no mesmo milissegundo.
- **sincronização entre abas** (canal falso em memória): confirmada chega na outra aba, recusada nunca chega, desfazer é por aba, mensagens cruzadas convergem, pendência local por cima da remota, aba nova abre do localStorage, localStorage com lixo não trava.
- **teclado**: frases de cada passo, topo e fim, troca de coluna com aviso de WIP, Esc, e o fluxo completo pela tela (pegar, mover, soltar, foco volta pro cartão, Ctrl+Z e Ctrl+Shift+Z).

O CI (GitHub Actions) roda lint, tipos, testes e build a cada push e publica no GitHub Pages quando passa na `main`.

## O que muda num produto real

- O servidor dá a ordem das operações (número de sequência) e devolve as que a aba perdeu enquanto estava fechada. Aqui o localStorage faz esse papel.
- WebSocket ou SSE pra sincronizar entre pessoas, não só entre abas.
- Chaves de ordem com parte inteira (como na biblioteca `fractional-indexing`), pra que inserir sempre no fim não aumente a chave aos poucos, e uma renumeração de vez em quando no servidor.
- Virtualização da coluna se ela passar de algumas centenas de cartões.

## Autor

João Paulo da Silva Ferreira · [joaopaulo.omniahub.com.br](https://joaopaulo.omniahub.com.br) · [LinkedIn](https://www.linkedin.com/in/jo%C3%A3o-paulo-da-silva-ferreira-682aa423/)

Licença MIT.
