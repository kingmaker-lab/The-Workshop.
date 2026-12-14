# ARES R2 | C4 e C3 no N4020 (2026-12-09)

Rodada de 40 janelas por seed, 10 seeds por cenário. C4 era a lacuna da rodada anterior e C3 foi repetido do início. Ambos concluíram sem atingir a trava térmica: pico **71 °C** no sensor amostrado. Foram **6.400 execuções TCP**, **649.600 respostas HTTP validadas** e **139.360/139.360 descritores de rede** abertos/fechados.

| Cenário | Seeds | Execuções | Respostas | Estático de referência | FULL: delta médio | IC 95% exploratório | Seeds em que FULL custou menos |
| --- | ---: | ---: | ---: | --- | ---: | ---: | ---: |
| C4 | 10/10 | 3.200 | 391.040 | poll | +4,23% | -0,54 a 9,00% | 3/10 |
| C3 | 10/10 | 3.200 | 258.560 | epoll | +1,70% | -0,14 a 3,54% | 2/10 |

O adaptativo não demonstrou vantagem neste recorte; Cassandra/EXP-014 segue congelado. As métricas resumidas por seed estão em [results.csv](results.csv), não em logs de usuário.

## Método

- Intel Celeron N4020 (2 núcleos), Debian 13, kernel 6.12.118+deb13-amd64. Fonte ARES fixada em `2b237af4b5a7ecc257c4de2ab1b7c8f57ce7bc99`. Compilação C17 estrita, GCC, `nice -n 10`. Teste funcional do controlador passou antes da matriz.
- C4 foi executado primeiro por estar pendente; depois C3 desde a primeira seed. Cada seed tem 40 janelas, quatro políticas adaptativas e quatro referências fixas, em ordem aleatória por janela. O motor usou conexões apenas em loopback. Cada processo conferiu as respostas esperadas e os descritores; cada seed concluída gravou métricas separadamente.
- O script conserva o motor, o controlador e as fixtures. Em memória, limita o harness `evaluate.py` a um cenário e uma seed por chamada, com 40 janelas e manifesto restrito ao executável usado. As medições históricas de C1/C2 e as nove seeds antigas, incompletas, de C3 não entraram no cálculo desta rodada.
- Sensor de pacote amostrado a cada 200 ms; início somente abaixo do limite e espera de resfriamento acima de 72 °C entre seeds; interrupção a partir de 85 °C. Limite de 300 s e proteção adicional de memória. Não houve mudança na configuração da máquina ou deploy.
- “Custo” é a métrica composta do harness, em segundos equivalentes, não latência por requisição nem tempo de parede da sessão. FULL inclui custo de decisão, observação, transferência e carregamento dos priors conforme o harness; não inclui o custo histórico integral de gerar os priors.
- Diferença percentual: média simples das diferenças pareadas por seed contra o estático com menor soma no cenário. O IC t bilateral, quando exibido, é **exploratório**: o comparador foi escolhido nos dados e não há correção para multiplicidade. O recorte de 40 janelas não substitui a matriz longa prevista no protocolo. Não é evidência de equivalência nem de superioridade em produção.

## Reproduzir

Em um checkout que contenha a revisão fixada, exporte os arquivos para uma pasta temporária e execute o [runner](run-seeds.py) a partir de `ares/research/exp013-r2` na cópia, sem a pasta histórica `results/runs`. O runner exige o sensor `x86_pkg_temp` no caminho da máquina testada (ajuste o caminho para outro hardware, mantendo os limites de segurança).

```sh
runner="$(realpath ares/research/exp013-r2/results/n4020-20261209/run-seeds.py)"
work=$(mktemp -d)
git archive 2b237af4b5a7ecc257c4de2ab1b7c8f57ce7bc99 \
  ares/research/exp013-r2 ares/research/exp013 ares/research/exp009/matrix.sh | tar -x -C "$work"
cd "$work/ares/research/exp013-r2"
test ! -d results/runs || mv results/runs "$work/prior-runs"
nice -n 10 python3 "$runner"
```
