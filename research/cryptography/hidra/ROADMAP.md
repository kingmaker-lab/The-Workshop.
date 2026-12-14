# Hidra · Roteiro matemático

[Nota de pesquisa](PAPER.md)

**Pergunta central:** o que se ganha ao observar fase e emaranhamento de uma rodada de Feistel além das estatísticas clássicas na base computacional?

**Escopo:** matemática exata primeiro, somente parâmetros sintéticos e públicos. Nenhum hardware quântico, serviço externo, benchmark no notebook ou aplicação em dados reais nesta fase. As métricas não são testes de segurança.

| Marco | Trabalho | Critério de conclusão | Estado |
| --- | --- | --- | --- |
| HIDRA-000 · Contrato | Fixar convenção de bits, XOR, ordem de rodada, inversa e levantamento unitário. Distinguir uma permutação sem fase de outras extensões com a mesma saída clássica. | Demonstrar bijeção e unitariedade; declarar o que se preserva para cada entrada clássica. | Demonstrado na nota; equivalência bit a bit com o modelo de 16 bits ainda pendente. |
| HIDRA-001 · Duas bases | Derivar estado de Bell em dois qubits, compará-lo com a fase oposta e com a mistura clássica. | Histogramas Z coincidem; correlação X distingue os três. Usar o observável combinado para o critério de emaranhamento nesse recorte. | Demonstrado. |
| HIDRA-002 · Uma rodada | Derivar critério por posto de Schmidt e fórmula de pureza; cobrir entrada de base, de Walsh e funções com fibras iguais e desiguais. | Casos extremos concordam com fórmulas exatas. Qualquer contradição em dimensão pequena bloqueia a etapa seguinte. | Teoremas e controles básicos demonstrados; ampliar os controles de fase complexa. |
| HIDRA-003 · Encadeamento | Estudar duas ou mais rodadas inicialmente para $m=1,2$. Propagar amplitudes e calcular a matriz reduzida do estado completo. | Conferir norma, inversa, controles e ordem de composição. Comparar com cadeias identidade e SWAP. | Planejado. |
| HIDRA-004 · Linha de base Ouroboros | Fixar a revisão, o mapeamento de bits e os parâmetros da rede sintética de 16 bits do Ouroboros Fase II. Antes de medir coerência, comparar saídas de base com o oráculo. | Demonstrar concordância na base computacional; documentar separadamente se a conferência foi exaustiva ou amostral. Divergência impede a comparação de fases. | Planejado. |
| HIDRA-005 · Comparação pré-fixada | Antes de olhar os resultados, registrar entradas, famílias sintéticas, sequências de 8, 9 e 12 rodadas, orçamento, cortes e controles por permutação pública da mesma dimensão. | Para cada entrada, publicar a estatística clássica lado a lado com pureza, fase observada e limites. Preservar resultados nulos e discordantes. | Planejado. |
| HIDRA-006 · Reprodução | Conferir o mesmo protocolo por outro cálculo independente; reconciliar resultados exatos ou diferenças numéricas com tolerância declarada. | Publicar definições, matrizes de pequeno porte, totais, controles, revisão e procedimento suficiente para um leitor reconstruir as tabelas. | Planejado. |

## O que medir e o que não concluir

- **Comportamento clássico:** use as mesmas convenções da linha de base para contagens de difusão. Conte pares ordenados e não ordenados separadamente.
- **Emaranhamento:** para saídas globais puras, use pureza marginal e, quando o espectro for obtido, entropia de Schmidt. Não use pureza marginal isolada em estados mistos.
- **Fase:** registre observáveis em bases diferentes antes de olhar os dados. Uma diferença de fase não implica necessariamente diferença de segurança nem emaranhamento.
- **Relato:** marque cada item como demonstração, verificação numérica, hipótese ou etapa pendente. A execução sintética não estabelece comportamento de hardware ou aplicações reais.

## Próxima entrega

Fechar HIDRA-003 sem pular para 16 bits: mostrar exemplos de duas rodadas que preservam e que desfazem o emaranhamento e justificar as condições de cada caso. Antes de escolher entradas, determinar quais resultados já seguem algebricamente da composição, para que a etapa registre controles úteis em vez de redescobrir identidades.
