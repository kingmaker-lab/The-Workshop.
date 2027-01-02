# Projeto Limiar 2027

A versão 24 do Worker workshop-limiar contém a página inicial, a página do HADES e os recursos necessários para servir as duas. O envio ao histórico de versões não muda o tráfego. A referência anterior é c1ae3134-ed53-41dc-8b94-900228bf8afb. O identificador desta revisão é ad7a8ac4-62af-40fe-af3d-cc7af6801510.

## Prévia e desenvolvimento

Abra `dist/Limiar-2027.html` para navegar pela página inicial sem instalar dependências. Nesse arquivo, os links para o HADES abrem o serviço público. Para inspecionar também a nova interface do HADES, use Node.js 22 ou posterior na raiz do pacote.

```sh
node scripts/build.mjs
node --test scripts/check.mjs
node scripts/serve.mjs
```

O servidor local atende em http://127.0.0.1:4174/ e na rota /hades. Fora do ambiente de Workers, a API de cache pode estar ausente. Nesse caso o HADES informa que a comparação é inconclusiva. O teste de equivalência compara a lógica original e as respostas locais e não consulta dados de terceiros.

## Código e manutenção

- `src/original.mjs` preserva o conteúdo, o histórico da bancada, as referências e o serviço de dados da versão em produção no início da edição. O build verifica o hash da fonte e incorpora as rotas existentes.
- `src/templates.mjs` organiza o catálogo, os resultados, o acervo e o manifesto. A ficha revisada informa 4 GB instalados. A primeira medição WAX continua registrando 3,66 GiB reconhecidos pelo sistema.
- `src/client.js` fornece navegação, busca em React, menu móvel e alternância entre grade e lista. A tecla / ou Ctrl + K abre a busca. Use as setas e Enter para abrir um resultado e Esc para fechar.
- `src/orbit.js` projeta partículas com vetores e quatérnios de Three.js sobre uma ilustração estática. A animação pausa fora da tela e com a aba oculta. O visitante pode pausá-la ou ampliar a cena. O modo leve reduz o número de partículas e a frequência dos quadros.
- `assets/` reúne as artes em WebP. `vendor/` contém React e React DOM 18.3.1, os módulos matemáticos do Three.js r160 e as licenças. O build não precisa acessar um registro externo.
- `dist/worker.mjs` é o módulo completo para Cloudflare Workers, com data de compatibilidade 2026-11-24 e sem vínculos externos. A versão adotada pelo serviço usa o nome de módulo worker.js.

## Verificação

Os oito testes de Node verificam o conteúdo de pesquisa, os destinos, as rotas HTTP, as respostas JSON, a integridade dos recursos e a prévia. O último build foi reproduzido com Node.js 24.24.0.

O comando de teste também gera `dist/check.html`, que exercita a interface sem carregar as imagens. Os testes de interação foram conferidos em 320, 390 e 1.280 pixels de largura. As duas campanhas Hélios têm âncoras distintas. O estudo histórico usa #helios e o de continuidade de serviço usa #helios-2027.

O arquivo SHA256SUMS permite verificar a integridade do pacote com `sha256sum -c SHA256SUMS`.
