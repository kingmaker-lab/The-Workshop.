# HEART_006 · Decoder causal forward-only

## Pergunta

Empilhar blocos com atenção, projeção, residuais e FFN preserva o isolamento
temporal do HEART_005? Quanto custa a operação no Python puro?

## Invariantes

- Mudar ou estender o sufixo deixa **idênticos** os vetores do prefixo e os
  pesos de atenção do prefixo em todas as camadas. Testes: 3 sementes
  no teste de regressão, 3 cortes por semente, com PAD no interior.
- Modificar um token anterior altera contexto posterior: o teste impede
  aceitar um modelo trivialmente constante.
- PAD tem vetor zero, não é chave nem consulta. Os demais pesos somam 1 e
  não ultrapassam a posição da consulta. Rodar sem trace não altera a saída.
- O novo kernel compartilhado passou a suíte antiga. As 24 combinações de
  casos do HEART_005 no teste local diferencial produziram o mesmo SHA-256:
  `0ac3f51e8a4007d551eeddeb455c4f07be46e56e80cc6c36763386803a441b29`.
  `python -m scripts.heart005_snapshot` imprime o digest no ambiente atual.

## Medição

`python -m scripts.heart_decoder --seed 2301 --bench`: 2 blocos, 1 cabeça
por bloco, largura 16, FFN 32, sem capturar a atenção. Cada comprimento tem
3 aquecimentos e 21 passagens; reporte de mediana de CPU e de parede e p95
de parede por posto mais próximo. Medição de heap separada com `tracemalloc`;
exclui modelo/embeddings já criados, não equivale a RSS total nem inclui
tempo de importação. Nenhuma chamada de rede e nenhuma coleta de texto.

- [Baseline na nuvem, Xeon 8573C](xeon-8573c-seed-2301.json): 8 a 64 tokens
  em uma única sessão. É uma linha de base, não uma comparação entre CPUs.
- [Baseline no Celeron N4020 físico](n4020-seed-2301.json): 68,21 ms de
  parede na mediana, p95 de 134,76 ms, 61,36 ms de CPU na mediana e
  303.176 bytes de alocação Python em 64 tokens. Uma sessão, sem controle
  de carga/frequência; não é bound de tempo real. A máquina executou a mesma
  revisão em memória, sem instalar pacotes ou criar arquivos.
- O hash de evidência cobre a saída sintética, não as medições. O determinismo
  exato foi testado dentro do mesmo ambiente; não se promete equivalência
  bit a bit entre versões de Python/arquiteturas.
- Não há avaliação de qualidade semântica, treino, geração ou implantação.
  O custo em contexto longo inclui atenção quadrática; 64 tokens é o limite
  experimental, não um limite para produção.

A suite de 54 testes inclui 10 novos testes do decoder. O CI também executa
o comando de demonstração duas vezes e compara as saídas byte a byte.
