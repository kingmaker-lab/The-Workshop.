# Ruby Orion Mintaka 0.4.1: primeira saída no Celeron N4020

Medição feita em 2026-12-07 na URL pública do Ruby Orion Studio, servindo Mintaka 0.4.1 via KV. Hardware: Intel Celeron N4020, 2 núcleos, Debian 13; Google Chrome 158.0.8127.107 headless. O processo ficou com prioridade reduzida (nice 8), sem limitação artificial de rede. A temperatura de pacote ficou entre 51 °C no início e 62 °C nas amostras. São três pares em uma máquina e uma conexão, não um teste de carga nem de latência global.

## Método e reprodução

Em Linux com Python 3 e Google Chrome, na raiz do projeto:

```sh
nice -n 8 python3 Ruby/Ruby-Orion/web/scripts/measure-mintaka-first-output.py
```

Cada par abre o site num perfil temporário novo (cache local frio), executa `puts "ORION-BENCH-42"` com o botão do Playground, navega novamente para a mesma página no mesmo perfil (cache HTTP quente, página nova) e executa o mesmo código. O clique acontece assim que a página e os oito labs estão disponíveis, sem tempo de reação humano. O script mede até a primeira saída no DOM e observa a transferência do Wasm pelos eventos de rede do Chrome. O perfil temporário é removido ao fim de cada par.

Frio refere-se apenas ao navegador, não ao cache da Cloudflare, ao resolvedor DNS ou ao armazenamento do servidor. A fase depois do download inclui verificação, compilação/inicialização que ainda restar, execução do trecho e renderização; não isola cada uma e não pressupõe que não houve sobreposição. Uma tentativa de instrumentação que pausava novos Workers não produziu saída e foi excluída; a coleta abaixo não os pausa.

## Resultados (ms)

| Par | Cache | Navegação → UI pronta | Navegação → saída | Clique → saída | Requisição Wasm | Fim do download → saída |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | Frio | 814 | 7611 | 6791 | 2985 | 3546 |
| 1 | Quente | 192 | 1567 | 1371 | 177 | 1132 |
| 2 | Frio | 742 | 4210 | 3460 | 861 | 2523 |
| 2 | Quente | 151 | 1579 | 1424 | 175 | 1169 |
| 3 | Frio | 543 | 3891 | 3345 | 716 | 2544 |
| 3 | Quente | 178 | 1567 | 1388 | 186 | 1185 |
| **Mediana** | **Frio** | **742** | **4210** | **3460** | **861** | **2544** |
| **Mediana** | **Quente** | **178** | **1567** | **1388** | **177** | **1169** |

O Chrome registrou aproximadamente 8,50–8,52 MB transferidos pela rede para o Wasm com cache frio e zero bytes de rede nas três recargas quentes. Uma recarga não reutiliza a mesma VM Ruby da página anterior.

## Próxima decisão

Medir separadamente SHA-256, compilação WebAssembly e inicialização da VM. Depois do download, ainda houve cerca de 2,54 s no cenário frio e 1,17 s no quente. Mudar o armazenamento na borda não eliminaria essas fases locais, e a evidência atual não justifica trocar KV por R2. Não houve mudança no Studio ou no deploy.
