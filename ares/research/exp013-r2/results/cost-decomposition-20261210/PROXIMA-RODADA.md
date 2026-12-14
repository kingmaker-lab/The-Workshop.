# ARES R2 · Próxima rodada: custo da troca

**Plano, não resultado.** Esta rodada não procura promover FULL, reabrir EXP-014 ou repetir a matriz TCP. A [análise anterior](README.md) não isolou custo de troca no material já disponível.

## Uma pergunta e uma mudança

Em uma única transição de carga C3, quanto custa sair de **epoll para pool** na fronteira do lote, e até qual lote subsequente a economia recupera esse custo? Pool é uma escolha exploratória feita agora, antes da rodada, não uma previsão de vantagem física. Uma repetição usa somente tráfego HTTP válido em loopback.

- **Referência:** epoll → epoll; usa o mesmo caminho de observação/decisão, inclusive no ponto da transição.
- **Mudança:** epoll → pool; tudo antes da fronteira deve ser igual à referência. A troca é comandada pelo experimento, sem acesso a resultados futuros.
- **Controle de execução:** pool → pool, para estimar o trabalho normal com o motor de destino. Não é o comparador principal e sua história anterior é diferente.

Uma sequência pareada usa 8 lotes estáveis e até 16 no novo regime, com a mesma carga dentro do par, ordem dos braços aleatorizada e duas seeds de exploração do mesmo tipo de workload. Teto: 144 lotes físicos se os três braços estiverem íntegros. Não incluir C4, outros controladores ou novas cargas. Realizar apenas em host com margem térmica e de RAM, sem desativar as travas que bloquearam a última tentativa.

## O que medir e o que pode ser concluído

1. Medir de forma compatível custo de decisão, observação e troca, e marcar a fronteira em um relógio monotônico. Guardar por lote o braço efetivo, contagens HTTP, descritores, p99 por lote e custo total. Preservar CSV por janela, não só a soma. Registrar carga dos priors à parte; divulgar se está sendo amortizada.
2. A métrica primária é o tempo acumulado desde o início da transição até concluir a mesma quantidade de trabalho em cada braço. O saldo em cada horizonte é **tempo de permanecer − tempo de trocar**; positivo favorece trocar. Caso o tempo inclusivo já cubra decisão e troca, não somar esses custos de novo. Usar componentes como diagnóstico, não como dupla cobrança.
3. Reportar a primeira janela em que o saldo vira positivo e permanece positivo até o fim do recorte, por seed. Se não cruzar, registrar **“não se pagou em até 16 lotes”**; se cruzar e voltar, registrar **“sem cruzamento sustentado”**. Com duas seeds, nada de generalizar. Reportar integridade das respostas, equilíbrio de descritores e p99 de lote separado do saldo.
4. O harness atual inicia um motor por lote. Se o caminho de aplicar a mudança não puder ser cronometrado separadamente com a mesma instrumentação no braço fixo, classificar a medição como **efeito líquido da escolha entre lotes; sobrecusto isolado não identificado**. Não inferir custo de migração de conexões ativas: o R2 não a faz.

**Gate de decisão:** qualquer diferença de integridade invalida a conclusão de desempenho daquele par. Sem saldo sustentado observado de forma consistente e sem piora relevante de latência, o modo fixo continua como recomendação. Um sinal positivo só justifica confirmação focada, não deploy.
