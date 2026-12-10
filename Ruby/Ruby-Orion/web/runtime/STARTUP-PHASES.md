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
