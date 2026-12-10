# ARES R2 · Decomposição exploratória de custo

**Decisão de engenharia:** manter estratégia fixa como referência e padrão recomendado. O material físico arquivado não estabelece um regime em que o custo de trocar se pague. Isto não é um ajuste na política em produção.

## O que a evidência permite separar

O [avaliador fixado](https://github.com/kingmaker-lab/The-Workshop./blob/2b237af4b5a7ecc257c4de2ab1b7c8f57ce7bc99/ares/research/exp013-r2/evaluate.py) registra decisão, observação e gestão/transferência de conhecimento por janela e a carga inicial dos priors por seed. O CSV publicado do [recorte N4020 de 09/12](../n4020-20261209/results.csv) só preservou o custo composto por seed; as linhas detalhadas temporárias não estavam disponíveis para esta análise. Não reconstruímos componentes que não foram preservados.

Reanálise dos CSVs históricos versionados de 01/12, FULL:

| Ensaio | Janelas / trocas | Referência retrospectiva | Execução, delta | Controle | Carga inicial | Saldo |
| --- | ---: | --- | ---: | ---: | ---: | ---: |
| C4 físico, piloto histórico | 120 / 0 | pool | +1,371 ms | +0,348 ms | +0,479 ms | +2,198 ms (+0,149%) |
| C3 sintético, modelo existente | 12.000 / 1.435 | poll | −142.940,449 ms | +5,217 ms | +0,781 ms | −142.934,451 ms (−17,724%) |

A decomposição usa a soma por cenário: **delta líquido = delta de execução + controle + carga inicial**. O percentual é a razão das somas (não a média dos percentuais por seed). São unidades equivalentes da métrica composta; não representam o tempo de parede de uma sessão, nem o p99 por requisição. A referência de menor custo foi escolhida depois de olhar os dados; as tabelas acima não são comparação confirmatória.

No C4 físico, controle e carga inicial somaram 0,827 ms, e o FULL **não mudou de braço**. Portanto esse piloto não mede o custo de mudar de estratégia. No C3 sintético, o aparente ganho depende de reutilizar a calibração. Ao contabilizar o custo histórico integral registrado, o saldo muda para **+79,348 s**. Isso identifica uma condição a testar, não uma vantagem física. Os dois ensaios não devem ser somados nem tratados como o mesmo hardware.

## Próxima evidência necessária

O [plano da próxima rodada](PROXIMA-RODADA.md) fixa a comparação antes da coleta e limita a bancada ao custo da troca.

Não há migração de conexão ativa no R2: a política só escolhe o motor em uma fronteira de lote. Para uma sondagem física curta de C3, fixar epoll antes de rodar, repetir as mesmas janelas com ordem aleatória e comparar com uma sequência fixa. Preservar por janela: regime de teste, braço anterior/atual, mudança observada, decisão, observação, transferência, custo e p99 do lote; registrar carga de priors separadamente. Separar também o wall time dos subprocessos, sem confundi-lo com custo de migração. Comparar o ganho acumulado após a troca, descontando o custo incremental medido em contrastes troca versus permanência; sem esse contraste, registrar “ponto de equilíbrio não medido”. A sondagem teria caráter exploratório, sem publicação de superioridade. Se não houver troca, registrar precisamente essa limitação.

A tentativa de sondagem física de 10/12 não iniciou por proteção do ambiente; uma leitura separada registrou 82 °C antes de qualquer carga de benchmark. Nenhum resultado novo foi imputado.

## Reproduzir somente a análise

Use [audit-cost.py](audit-cost.py), que só lê CSV e não executa o ARES. Fontes no commit fixado:

- [C4 físico: ablation.csv](https://github.com/kingmaker-lab/The-Workshop./blob/2b237af4b5a7ecc257c4de2ab1b7c8f57ce7bc99/ares/research/exp013-r2/results/runs/20261201T182105.412176Z_94de924_live_985/ablation.csv), com `--case C4`.
- [C3 sintético: ablation.csv](https://github.com/kingmaker-lab/The-Workshop./blob/2b237af4b5a7ecc257c4de2ab1b7c8f57ce7bc99/ares/research/exp013-r2/results/runs/20261201T182036.211822Z_94de924_synthetic_733/ablation.csv), com `--case C3`.

```sh
python3 audit-cost.py /caminho/para/ablation.csv --case C4
```

As duas decomposições foram recalculadas e conferidas contra a identidade de custo. O analisador também foi verificado com referência explícita e rejeição de seed duplicada.
