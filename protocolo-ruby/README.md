# Protocolo Ruby · Triagem local v1.0.0

Primeira versão utilizável para uma tarefa defensiva delimitada: analisar um arquivo local comum, imprimir tamanho em bytes, SHA-256 e um indício de formato baseado em assinatura inicial. O JSON não inclui o caminho do arquivo, tem esquema versionado e é estável para o mesmo conteúdo.

Esta entrega não é Ruby Orion/Mintaka. Também não promove o servidor de staging: o caminho v1 é uma CLI local, sem serviço Web, dependências externas, envio de arquivo ou execução de conteúdo.

## Usar no Linux

Com Ruby 3.3 ou superior, a partir de `protocolo-ruby/`:

```sh
ruby bin/protocolo-ruby --version
exemplo=$(mktemp)
printf abc > "$exemplo"
ruby bin/protocolo-ruby "$exemplo"
rm -- "$exemplo"
ruby test/test_cli.rb
```

Para o texto `abc`, espere `size_bytes: 3`, SHA-256 `ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad`, formato `unknown` e veredito `indeterminate`. Para nomes começando com hífen, use `--` antes do caminho.

- Até 32 MiB por arquivo, leitura em blocos de 64 KiB; diretórios, links simbólicos finais e arquivos especiais são recusados.
- Assinatura de prefixo é dica, não validação estrutural; `dos-mz` não distingue MZ de PE, por exemplo. `indeterminate` não diz que um arquivo é seguro ou malicioso.
- O retorno é 0 em sucesso, 1 para erro de entrada/leitura e 2 para uso inválido. Erros emitidos como JSON em stderr, sem relatório parcial em stdout.
- Não há descompactação, extração de indicadores, varredura em lote, antivírus, isolamento de amostras ou diagnóstico de malware. O SHA-256 identifica conteúdo, não sua autenticidade ou intenção.

## Usar o relatório em scripts

No sucesso, a CLI emite um único objeto JSON em stdout. No esquema `1`, `version` identifica a versão da CLI, `size_bytes` é inteiro e `sha256` tem 64 dígitos hexadecimais minúsculos. Ao comparar duas cópias do mesmo conteúdo, os relatórios são iguais mesmo que os nomes dos arquivos sejam diferentes. `format_hint` pode ser `unknown`, inclusive para um arquivo vazio ou um prefixo reconhecível, mas incompleto. `zip-empty` indica apenas a assinatura inicial associada a um ZIP vazio: não confirma a estrutura do arquivo.

O limite de 32 MiB é inclusivo. A suíte cobre o limite exato, a recusa de um byte além dele e o uso de nomes com espaços e caracteres não ASCII em Linux.
