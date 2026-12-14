# Mintaka 0.4.1 · Perfil das fases de startup

**KV permanece como origem.** Este diagnóstico não muda armazenamento, Worker, bytes do carregador, pins, runtime ou deploy. A rodada histórica do [N4020](STARTUP-BENCHMARK-N4020.md) mediu o tempo até a primeira saída, mas não atribuiu essa duração aos componentes.

## Reproduzir

Da pasta `Ruby/Ruby-Orion/web`, com Node 24, Ruby e Chrome/Chromium:

```sh
npm ci
ruby scripts/build-worker.rb
node scripts/build-mintaka-loader.mjs
node scripts/build-mintaka-facade.mjs
nice -n 8 env ORION_PROFILE_PAIRS=3 node scripts/measure-mintaka-phases.mjs
```

No modo padrão, servir a própria fachada Mintaka por loopback, com KV simulado em dois fragmentos e o Wasm fixado por comprimento e SHA-256. `ORION_CHROMIUM` aceita o caminho de um executável Chromium em vez do canal Chrome padrão. Apenas para uma leitura diagnóstica de um ambiente já existente, use `ORION_PROFILE_ORIGIN=https://orion.wolfpackworkshop.workers.dev`; nenhuma publicação é feita. Medições locais não estimam latência do KV na borda.

Cada par começa em um contexto de navegador novo. O medidor clica no Playground real e aguarda a linha emitida no DOM: **frio** (novo contexto), **recarga** (nova página no mesmo contexto), **repetição** (mesma página). A recarga não reusa a VM Ruby nem o módulo em memória. A repetição preserva o módulo, mas ainda cria um Worker de execução descartável.

## Interpretação das fases

- `wasm_sha256` e `loader_sha256`: tempo da chamada Web Crypto, separados pelo tamanho dos dois artefatos fixados. Inclui fila/resolução da promessa; não é CPU exclusiva do hash. A validação de confiança do manifesto e a comparação de tamanhos/digests permanecem inalteradas.
- `wasm_compile`: tempo da chamada WebAssembly.compile no processo da página. Não mede CPU exclusiva do compilador.
- `workers[].init_to_ready_ms`: relógio monotônico da página, do envio de INIT à recepção de SMOKE_OK ou READY. Cada duração inclui inicialização do Worker, transporte de módulo, boot Ruby, consulta de versão e retorno; o ramo smoke inclui seu autoteste. É o **envelope** de inicialização, não tempo interno puro de DefaultRubyVM.
- `worker_eval_and_capture_reported_ms`: campo de duração emitido pelo Worker após execução e captura, arredondado; não mede quando uma chamada puts ocorreu. Mintaka retorna a saída em lote.
- `click_to_first_dom_output_ms`: desfecho visto no navegador, clique → primeira linha de referência no DOM, incluindo o tratamento da mensagem e a escrita da UI.
- `*_fetch_body`: inclui obter a resposta e agregar seus bytes; os dois downloads podem se sobrepor. Não somar fases como se fossem exclusivas. `wasm_resources` registra também os campos de transferência da Resource Timing, sem deduzir latência de armazenamento.

Ausência de fase na repetição é registrada como dado ausente (não zero). A sonda opera só no objeto do teste, sem trocar a implementação dos cálculos ou os bytes executados. Valida em cada amostra a versão 0.4.1, um módulo em cache, isolamento de startup (workers distintos por finalidade), saída Ruby e ausência de requisições HTTP externas. O próximo comparativo de desempenho no N4020 deve usar a mesma revisão e condições do relatório anterior; com piloto local não se autoriza migração para R2.

## Resultado do piloto (10/12/2026)

Chromium Headless Shell 143.0.7499.0, Linux x64/cloud com kernel 6.18.64, página principal Mintaka, KV simulado em loopback. O carregador reproduzido tem SHA-256 `342f9f2773f6b8b955a547e6184811a19fb225b59b679cff35c93aea4a1a7932` e o Wasm de 30.635.497 bytes bateu com o pin oficial. São **9 amostras** em três trios; os [registros JSONL](STARTUP-PHASES-CHROMIUM-143.jsonl) preservam os tempos, o tipo de entrega e os bytes de transferência. Não foi o N4020, nem uma amostra de produção.

| Medianas (ms) | Contexto frio | Recarga no mesmo contexto | Repetição na mesma página |
| --- | ---: | ---: | ---: |
| SHA-256 Wasm | 270,6 | 282,6 | — |
| SHA-256 carregador | 1,0 | 1,0 | — |
| WebAssembly.compile | 19,9 | 19,6 | — |
| Smoke: INIT → SMOKE_OK | 460,4 | 395,1 | — |
| Execução: INIT → READY | 112,3 | 129,9 | 105,0 |
| RUN → RESULT | 12,9 | 13,2 | 11,9 |
| Clique → primeira saída no DOM | 959,2 | 1.015,0 | 117,4 |

O Wasm foi transferido nas três recargas do teste local. **Recarga no mesmo contexto não foi cache HTTP quente nesse piloto**, embora seja página nova dentro do contexto anterior. O medidor confirma a transferência registrada na Resource Timing; no benchmark histórico do N4020, o Chrome registrou zero bytes na recarga. Não comparar as duas condições como equivalentes. A repetição na mesma página descontou download, hashes, compilação e smoke, mas o Worker de execução permaneceu descartável; nenhuma redução de verificação ou mudança de isolamento é proposta.

`node --check`, builds Mintaka próprios e **31/31 testes** do coordenador e das fachadas passaram. Para o piloto, a etapa que gera somente o módulo legado foi reconstruída a partir dos mesmos arquivos de origem porque a nuvem não tinha Ruby nativo; loader, pins, primeira página e rotas Mintaka vieram dos scripts de build do repositório. O teste real não executou código de usuários, só o marcador Ruby fixo.

**Decisão:** manter KV. No piloto, o envelope do smoke e a verificação do Wasm consumiram mais tempo que a chamada de compilação. Repetir a sonda no N4020 antes de priorizar otimizações; não tratar o envelope como custo isolado da VM nem encurtar verificação ou isolamento com base neste recorte.

## Revalidação em ambiente isolado (14/12/2026)

O mesmo medidor completou três trios com Chromium Headless Shell 156.0.8078.79, Node 24.24.0, Ruby 3.3.8 no build do módulo legado e KV simulado em loopback. A versão Ruby **executada no navegador** continua 3.4 via o runtime Mintaka 0.4.1 com o mesmo pin. Passaram 44 testes de JavaScript no build padrão, três após construir o perfil de rollback, e sete testes Ruby da vitrine (375 asserções). O perfil padrão foi restaurado na cópia isolada após o teste.

| Medianas (ms) | Contexto frio | Recarga no mesmo contexto | Repetição na mesma página |
| --- | ---: | ---: | ---: |
| SHA-256 Wasm | 23,6 | 25,2 | — |
| WebAssembly.compile | 22,5 | 21,0 | — |
| Smoke: INIT → SMOKE_OK | 409,3 | 110,3 | — |
| Clique → primeira saída no DOM | 654,8 | 345,8 | 106,2 |

O Wasm voltou a ser transferido em 3/3 recargas; a repetição na mesma página não transferiu o módulo. A diferença de tempos frente à rodada anterior não mede ganho de código nem efeito causal da versão de Chromium: ambiente e versão não foram pareados. O resultado confirma o comportamento funcional do medidor e o envelope do smoke como candidato a medir de novo. **KV permanece como origem; não houve execução no N4020, acesso à origem de produção ou deploy.**

[JSONL da revalidação](STARTUP-PHASES-CHROMIUM-156.jsonl); metadado da porta efêmera omitido. SHA-256: `7e927a620820111500d0c51fb02405ea22a4c54422cb42484157bcf2437a6a0d`.
