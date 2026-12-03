# ARES-EXP-013-R2 · Registro da importação

Este ramo preserva uma seleção do experimento offline Argonaut R2 do Projeto Centurião. Não altera o ARES v0.4 existente, páginas publicadas ou infraestrutura.

- Commit original: `224c2107d0cef21c5f3e61530cea83aef64391c4`, ramo `argonaut-r2`, tag `ares-exp-013-r2-v0.1`.
- Base original: `94de92415d9396436e33802f70a3c09dc3fcc95e`, tag `ares-exp-013-v1.0`.
- Bundle original: `ares-research-exp001-exp013-r2.bundle`, 4 199 758 bytes, SHA-256 `418ac12bf610ed7e90b498fd0746729a0e95bfefe7c71141b17a06f686e64dd3`.
- Histórico e 14 tags de origem verificados; seus nomes e identificadores estão em [ORIGINAL-REFS.txt](ORIGINAL-REFS.txt). Não foram criadas tags no repositório de destino. O commit desta importação é diferente do original.
- Foram incluídos somente fontes, fixtures, manifestos finais, resultados agregados dos dois ensaios principais e os seis pré-requisitos congelados de EXP-009/013. CSVs brutos, binários, logs de ambiente e histórico completo permanecem no bundle original, não neste ramo. Para reauditar exatamente os registros da execução histórica, use o bundle completo.

## Verificação desta importação

Em Linux com GCC 14.2.0: 17 entradas do manifesto de fontes/fixtures coincidiram; build C17 estrito e teste de controladores independentes passaram; auditoria de controlador simulou quatro falhas parciais de inicialização. A auditoria offline do bundle confirmou 124 800 decisões sintéticas e 480 decisões do piloto TCP. Em novas execuções rápidas: 960 decisões sintéticas; 48 decisões e 96 execuções TCP de loopback; 10 432 respostas HTTP e 1 818/1 818 descritores. ASan/UBSan passou no teste do controlador com vazamentos desativados: LeakSanitizer não funciona no executor observado. Clang e TSan não foram reexecutados nesta importação; o [relato original](README.md) registra o escopo da execução histórica.

Com GCC e Python 3, sem tráfego externo:

```sh
cd ares/research/exp013-r2
sha256sum -c hashes.sha256
make r2-gcc
./r2-gcc test
python3 evaluate.py synthetic --quick
make engine-2303
# Para o modo `live`: `make live` compila todos os motores necessários
# e executa o piloto de loopback; não é a matriz longa C1–C4.
```

Conclusão: aprovação funcional no escopo reproduzido. O piloto TCP não demonstra superioridade adaptativa ou equivalência, nem valida uso público ou de produção. Cassandra/EXP-014 continua fora do escopo.
