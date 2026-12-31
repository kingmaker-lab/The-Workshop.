# Workshop Kids · Estação de descobertas

A abertura usa React 19 com marcação pré-renderizada. O catálogo exibe as seis atividades mesmo sem JavaScript. O menu compacto, os filtros, a pausa e o sorteio entram em funcionamento quando o React assume a página. A preferência por movimento reduzido é respeitada. Nenhuma escolha é gravada.

## Desenvolvimento

Use Node.js 22 ou mais recente. Na pasta `web/workshop-kids/homepage`, execute os comandos abaixo.

```sh
npm ci --ignore-scripts
npm run build
npm test
node preview.mjs /tmp/Workshop-Kids-Estacao.html
```

O build atualiza as constantes da página, as mídias e o JavaScript em `../worker.js`. Execute o build antes de gerar a prévia. O arquivo HTML reúne a abertura, as ilustrações, as fontes e o Detetive de Padrões. Os links para as demais páginas levam ao Worker oficial. A prévia não precisa de servidor para abrir.

A unidade de implantação continua sendo o Worker da pasta superior. O build preserva o código das outras rotas. Os arquivos de fontes, ilustrações e licenças são servidos pela própria origem. Apenas o início, o seu alias e o recurso de hidratação aceitam fontes da própria origem em sua política de conteúdo. Os jogos e as conversas mantêm as políticas anteriores. Os recursos de IA e os limites de uso não mudaram.

## Manutenção

- `entry.jsx` contém a abertura, a navegação, o sorteio e os filtros. `missions.js` define títulos, categorias, destinos e faixas indicativas. A escolha seguinte exclui a missão exibida.
- `icons.jsx` contém o símbolo da oficina e os ícones em SVG. `template.html` mantém os guias, o jogo de padrões, o quadrinho e a área das famílias.
- `base.css` e `extra.css` controlam o visual e as adaptações para telas menores. As artes da abertura e das missões são `estacao.webp` e `missoes.webp`. Esta última contém três colunas e duas linhas. Os retratos originais continuam disponíveis nas rotas versionadas.
- Os recortes latinos de Fredoka e Nunito acompanham as licenças SIL OFL em `../assets`. As fontes vêm de [Fredoka](https://github.com/google/fonts/tree/main/ofl/fredoka) e [Nunito](https://github.com/google/fonts/tree/main/ofl/nunito).
- A suíte em `../tests` usa apenas o Node. Os testes em `tests` usam JSDOM para executar o fluxo no documento. Para uma verificação manual, alterne os filtros, sorteie duas missões, feche com Esc, verifique o menu estreito e conclua os quatro desafios de padrões.
