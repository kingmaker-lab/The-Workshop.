# Ruby Orion Mintaka: promoção controlada e contingência operacional

Data: 2026-11-30. A promoção da interface padrão **não constitui**
um segundo release Ruby/Wasm. O manifesto `/runtime/releases.v1.json`
permanece com `channels.previous: null`.

## Rotas e seleção de motor

| URL | Motor | Comportamento |
| --- | --- | --- |
| `/` | `mintaka-0.4.1` | Playground e Test Bench usam `ExecutionFacade` first-party |
| `/index.html` | `mintaka-0.4.1` | Alias da raiz |
| `/mintaka/` | `mintaka-0.4.1` | Ambiente histórico de aceitação, sem quebra de links |
| `/legacy/` | `legacy-0.4.0` | HTML antigo, CSP antigo, executor antigo |
| `/?engine=v0.4.0` | `legacy-0.4.0` | Override explícito da raiz, não persistido |
| `/?engine=mintaka-0.4.1` | `mintaka-0.4.1` | Override explícito, útil durante reversão |

A preferência é **por rota/query**, não por gravação permanente em
`localStorage`. A v0.4 está sempre acessível via `/legacy/`.
O motor Mintaka **nunca chama o legado automaticamente** por falha de hash,
quarentena ou smoke test. O usuário precisa escolher explicitamente.

## Componentes e invariantes

- O HTML do v0.4.0 e os seis recursos históricos de código/dados
  permanecem byte-exatos. O HTML histórico é servido em `/legacy/`;
  o HTML de `/` muda deliberadamente para Mintaka.
- O `ExecutionFacade` é compartilhado pelos dois painéis da UI;
  `OrionRuntimeCoordinator` mantém `TRUSTED_RELEASES`, a quarentena
  da sessão e o único `WebAssembly.Module` validado.
- Cada caso usa VM limpa e Worker descartável; os dois loops de 9 s,
  o botão Parar, o erro Ruby e o `stdin` devem ser exercitados no Chromium.
- O Wasm continua com 30.635.497 bytes, SHA-256
  `4b814fc9d13505ea5b4c1f3bd3a7cc7ccca137f551196b9b21f0a7caf9cc5878`.
  O loader JS mantém SHA-256
  `342f9f2773f6b8b955a547e6184811a19fb225b59b679cff35c93aea4a1a7932`.
- A distribuição continua usando dois fragmentos KV first-party. R2
  ainda não está habilitado. Cache imutável de artefatos não substitui
  a verificação SHA-256 no cliente antes de compilar.

## Checklist de aceite pós-promoção

Execute o GitHub Actions **Orion Mintaka official promoted root and
opt-in UI acceptance** e **Orion Mintaka official runtime and legacy
acceptance** depois do deploy no domínio oficial. Ambos são disparados
quando `runtime/promotion-state.json` é atualizado após a publicação.

O primeiro job precisa passar:
1. `/`: oito laboratórios, 22 casos intermediários, três básicos;
   isolamento de constante/global e leitura de STDIN.
2. Dois loops infinitos encerrados pelo watchdog de ~9 s, cada um
   acompanhado por uma execução limpa; Stop com recuperação.
3. Erro Ruby em `stderr` sem quarentena, uma compilação Wasm,
   nenhuma requisição externa e nenhum erro JS não tratado.
4. Repetição da mesma regressão em `/mintaka/`.

O segundo verifica:
1. `/legacy/` e `/?engine=v0.4.0` com HTML antigo idêntico;
   CSS, JS e dados históricos inalterados.
2. A raiz com HTML Mintaka, CSP first-party e botão/link de
   contingência explícito.
3. Manifesto com `no-cache` e `previous:null`; cabeçalhos
   Wasm, ETag forte e pin do loader.
4. A compilação/execução first-party independente pelo Chromium.

## Rollback operacional (sem mexer na quarentena)

Caso haja falha no aceite ou incidente em produção:

1. **Mantenha `/mintaka/`, `/legacy/`, os hashes e objetos KV
   intocados.** Não edite `previous` e não limpe a quarentena existente.
2. Reproduza o build com o motor antigo como padrão:
   ```sh
   cd Ruby/Ruby-Orion/web
   ruby scripts/build-worker.rb
   ORION_DEFAULT_ENGINE=legacy-0.4.0 node scripts/build-mintaka-facade.mjs
   node --test test/mintaka-operational-rollback.test.mjs
   ```
3. Publique novamente **os três módulos em conjunto** no script Cloudflare
   `orion`: `dist/mintaka/main.mjs`, `dist/mintaka/legacy.mjs`,
   `dist/mintaka/runtime-route.mjs`, mantendo a binding existente
   `RUNTIME_KV` e a mesma `compatibility_date`. Nunca publique
   `main.mjs` isoladamente se os imports ficarem inconsistentes.
4. Verifique `/` com HTML v0.4 e CSP legado; execute um caso Ruby
   básico, consulte `/mintaka/` e confira as rotas first-party.
   Os testes `test/mintaka-operational-rollback.test.mjs` validam
   o comportamento em nível de código. A reversão em produção exige
   nova verificação HTTP/navegador, não basta o teste local.
5. Corrija o incidente na prévia. Para reativar a Mintaka como padrão:
   `node scripts/build-mintaka-facade.mjs` (sem override),
   teste tudo e publique os três módulos novamente.

Esse rollback troca **o roteamento do Worker**. Ele não finge que
houve um `previous` confiável e não executa automaticamente código
não aprovado.

## Gate de publicação

A sequência é **GitHub → CI de preview → deploy preview →
regressão de preview → merge → deploy `orion` → acceptance oficial →
registro de promoção**. O estado final só deve ser marcado como
"promoted" quando os workflows oficiais terminarem verdes.
