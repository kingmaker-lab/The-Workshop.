# Reconciliação da versão 24 em produção — 02/01/2027

No momento da auditoria, o Worker `workshop-limiar` estava na versão `ad7a8ac4-62af-40fe-af3d-cc7af6801510` (100% do tráfego; implantação `cf721b18-c558-4516-82f4-07a69976a5b1`). A fonte foi recuperada da entrega `Limiar-2027-Fontes.zip` (SHA-256 `6dc83e73c54f89f86c351cd4630534162c53e85160f77f0f3e6c7b4e70fde507`).

Este diretório contém os arquivos-fonte completos, os recursos locais, as licenças, os testes e o manifesto original. Os dois artefatos de distribuição são gerados, não versionados. Reproduzir em Node.js 24.24.0:

```sh
node scripts/build.mjs
sha256sum -c SHA256SUMS
node --test scripts/check.mjs
```

Resultado: 23 verificações SHA-256 passaram antes e depois do build; oito testes passaram. O módulo `dist/worker.mjs` reproduzido é idêntico em SHA-256 ao módulo de produção recuperado da API Cloudflare, ambos com 768386 bytes: `d502bac176a801af608e6a58ce4820371584b2ce6d9f537f3d823d45ece81c2d`. A prévia HTML reproduzida também corresponde ao manifesto da entrega.

A verificação automatizada cobre preservação do conteúdo, rotas, GET/HEAD, respostas JSON, CSP, recursos e empacotamento. A revisão desta rodada não refez o teste visual: o trabalho anterior registrou validação em 320, 390 e 1280 px. Nenhum recurso de produção foi modificado, nenhum novo deploy foi efetuado e a linha de base da PR #93 permanece disponível separadamente no histórico.
