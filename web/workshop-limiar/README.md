# Portal Projeto Limiar

A versão publicada em 02/01/2027 (Worker versão 24) tem suas fontes reproduzíveis em [`v24/`](v24/). Consulte a [reconciliação com produção](v24/RECONCILIACAO.md) e o [guia de build](v24/README.md).

`worker.js` e `tests/` na raiz preservam a revisão anterior da PR #93, que não foi implantada. Não utilize esse arquivo como referência da versão 24 em produção. Para reconstruir a revisão publicada, execute em `v24/`: `node scripts/build.mjs`, `sha256sum -c SHA256SUMS` e `node --test scripts/check.mjs`.

Este registro não aciona publicação nem substitui a versão ativa no Cloudflare.
