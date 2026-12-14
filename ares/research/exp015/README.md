# ARES EXP-015 · Retorno da troca de dispatcher

**Estado:** ensaio exploratório de bancada. Não altera política padrão, serviço, EXP-014 ou EXP-013-R2. A hipótese avaliada é **um único custo de escolha entre lotes**; não há previsão nem migração de conexões ativas.

## Rodada e decisão

Compara três sequências predefinidas: **epoll→epoll** (referência), **epoll→pool** (mudança comandada) e **pool→pool** (controle descritivo). Duas seeds (2305, 2309), oito lotes pipeline e dezesseis burst por braço, em loopback com HTTP válido. Uma mudança de carga por sequência, com ordem dos braços aleatorizada por seed; máximo de 144 lotes. As duas seeds usam o mesmo estilo de fase C3 sustentada, sem a reversão final da matriz histórica. Não é a matriz C1–C4.

O saldo acumulado é a soma do tempo de parede dos lotes após a fronteira no braço fixo menos a soma correspondente na troca; incluir inicialização e finalização uma única vez. O primeiro lote de retorno sustentado é aquele com saldo positivo dali até o fim observado. Um retorno ao último lote fica censurado pelo fim da janela. Uma incorreção no trabalho, no modelo ou nos descritores impede publicar o resultado como válido. p99 de lote permanece separado; mediana de p99 de lotes não é percentil global.

O motor é iniciado de novo em cada lote. O resultado é o **efeito líquido da escolha entre lotes**, e não o sobrecusto incremental isolado da troca nem o custo de migração. O custo de um controlador de previsão não é zero: não está presente neste desenho, e permanece **não medido**. O modo fixo segue como padrão; duas seeds não sustentam promoção.

## Verificação em nuvem · 10/12/2026

AMD EPYC 9V45, Linux 6.18.64, GCC 14.2, sensor térmico de pacote não exposto pelo executor. Perfil de smoke explícito, sem equivalência com o N4020. Foram **144 lotes, 7.296 respostas HTTP verificadas e 3.280/3.280 descritores de rede**. A verificação independente recalculou saldo, contagens e marcas de troca a partir do CSV; o perfil N4020 recusou execução na máquina de nuvem.

| Seed | Saldo no primeiro lote após a fronteira | Saldo acumulado em até 16 lotes | Retorno sustentado |
| --- | ---: | ---: | --- |
| 2305 | +0,097 ms | +4,217 ms | a partir do lote 10 |
| 2309 | −1,687 ms | −10,569 ms | não se pagou em até 16 lotes |

O sinal foi inconsistente. Os artefatos são [CSV por lote](evidence/cloud-smoke.csv) e [resumo JSON](evidence/cloud-smoke.json). Esta evidência não promove o adaptativo nem mede ganho em produção.

## Ensaio no Celeron N4020 · 10/12/2026

O [runner fixado](https://github.com/kingmaker-lab/The-Workshop./blob/a63861e3f5c66750b1d8555780bd0a7103a8dcce/ares/research/exp015/run-exp015.py) verificou os seis blobs do motor, compilou com GCC 14.2 e concluiu no Debian 13 (kernel 6.12.118). Foram **144 lotes em loopback, 7.296 respostas HTTP verificadas e 3.280/3.280 descritores de rede**. Pico térmico amostrado de **74 °C**, abaixo do corte de 82 °C. RAM disponível mínima: 902.768 KiB. O piloto de nuvem permanece separado.

| Seed | Saldo no primeiro lote após a fronteira | Saldo acumulado em 16 lotes | Retorno sustentado |
| --- | ---: | ---: | --- |
| 2305 | −0,959 ms | −67,499 ms | não se pagou |
| 2309 | −22,967 ms | −64,544 ms | não se pagou |

O saldo é tempo de permanecer em epoll menos tempo de trocar para pool. Nenhum prefixo após a mudança ficou positivo nessas duas seeds. Evidência: [CSV por lote](evidence/n4020-20261210.csv) e [resumo JSON](evidence/n4020-20261210.json). Recontagem independente confirmou integridade, duas marcas de troca e os saldos acumulados.

**Decisão:** manter o fixo como padrão neste recorte e não promover previsão a partir deste resultado. É o custo líquido da escolha entre lotes nesta transição, não o sobrecusto isolado da troca nem prova sobre migração de conexões. Os demais gates históricos continuam explicitamente sem execução aqui.

## O que veio do Cassandra (EXP-014)

Cassandra segue histórico e congelado; foi proposta científica, não suíte executável em espera. Seu antecedente [Argonaut R2](https://github.com/kingmaker-lab/The-Workshop./blob/81fa1987d88f778eed4efedd1bf1d156c3c506c2/ares/research/exp013-r2/README.md) documenta o estado e a validação TCP ampliada ainda pendente. A [decomposição de 10/12](https://github.com/kingmaker-lab/The-Workshop./blob/cb24add52a1ceb9471d9d39ab516a343b2b5b44f/ares/research/exp013-r2/results/cost-decomposition-20261210/README.md) e o [plano aprovado do recorte](https://github.com/kingmaker-lab/The-Workshop./blob/b7e50c0a9a917fcf8486ec9d481b26ba7e4b3d44/ares/research/exp013-r2/results/cost-decomposition-20261210/PROXIMA-RODADA.md) fixam a prioridade desta rodada.

| Gate histórico | O que faltaria testar | Estado neste EXP-015 |
| --- | --- | --- |
| Temporal Forecasting | Prever pressão futura a partir de observações passadas, sem vazamento de rótulos. | Não executado; sem preditor. |
| Predictive Scheduling | Comparar antecipação com reação e estratégia fixa, contabilizando custo integral. | Não executado; escolha comandada não é antecipação. |
| Early Warning | Medir antecipação útil e falsos sinais em regimes estáveis. | Não executado; ponto da fronteira é fornecido pelo protocolo. |
| Prediction Error | Medir a penalidade de agir após uma previsão equivocada versus preservar o estado. | Não executado; não há previsão. |
| Confidence Gating | Verificar abstenção e custo quando a evidência de transição é insuficiente. | Não executado; nenhuma confiança é calculada. |
| Adaptive Horizon | Estimar janela de previsão escolhida causalmente e seu custo. | Não executado; 16 lotes são o limite de observação, não horizonte escolhido por algoritmo. |
| Predictive Regret | Comparar antecipação, reação e referência fixa fora do laço de decisão. | Parcialmente fundamentado; temos contraste forçado contra fixo, sem arrependimento preditivo. |

**Gate de promoção:** a transição foi testada no N4020 e não se pagou em nenhuma das duas seeds, para esta carga. Sem saldo sustentado consistente, não promover. Confirmação positiva apenas autoriza aprofundar uma pergunta, não declarar superioridade nem reabrir os demais gates automaticamente.

## Reproduzir

Com Git, Python 3.10+ e GCC, usar os arquivos C congelados na revisão `81fa1987d88f778eed4efedd1bf1d156c3c506c2`, sem tocar a árvore principal:

```bash
runner="$(realpath ares/research/exp015/run-exp015.py)"
work="$(mktemp -d)"
git archive 81fa1987d88f778eed4efedd1bf1d156c3c506c2 \
  ares/research/exp013/{exp009.c,parser.inc,aegis_guard.inc,strategos_sched.inc,metis_control.inc} \
  ares/research/exp009/matrix.sh | tar -x -C "$work"
nice -n 10 python3 "$runner" --profile n4020 --source-root "$work" --csv "$work/n4020.csv"
```

Perfil N4020 exige CPU compatível e sensor de pacote; início abaixo de 74 °C, interrupção em 82 °C, no mínimo 420.000 KiB de RAM livre para uso e limite total de 55 s. Não se sobrescreve CSV. O perfil `cloud-smoke` é apenas para verificação funcional em executor separado; se não houver sensor, o resultado registra essa limitação explicitamente. Nenhum alocador, preditor novo ou lógica de produção é instalado.

## Revalidação funcional em nuvem · 14/12/2026

Nova execução do mesmo runner e dos mesmos seis blobs de entrada, com `--profile cloud-smoke` em AMD EPYC 9V45, GCC 14.2, sem sensor de pacote exposto. A recontagem independente confirmou **144 lotes, 7.296 respostas, 3.280/3.280 descritores e duas marcas de troca**.

O retorno líquido em 16 lotes foi de **+4,378 ms** para 2305 e **+3,106 ms** para 2309. A seed 2309 mudou de sinal em relação ao smoke de 10/12. Isso sustenta somente que o contraste de tempo de parede variou entre execuções em nuvem. Não identifica a causa, não substitui os resultados negativos no N4020 e não muda a decisão de manter o modo fixo.

[CSV por lote desta revalidação](evidence/cloud-smoke-20261214.csv). SHA-256: `d587ecb4d2817dfe106549a5967645f99e800c02c8912f279275e05aac2b6d86`.
