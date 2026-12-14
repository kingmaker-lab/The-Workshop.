# HIDRA: coerência e emaranhamento em uma rodada de Feistel reversível

**The Workshop · Projeto Hidra · Nota de pesquisa 0.1 · 14 de dezembro de 2026**

[Roteiro matemático](ROADMAP.md)

## Resumo

O Ouroboros Fase II analisa difusão em uma rede de Feistel sintética de 16 bits. A Hidra toma a permutação de cada rodada e a trata como operador unitário, mantendo o comportamento clássico na base computacional. Derivamos um critério necessário e suficiente de separabilidade para uma rodada com entrada produto e uma expressão de pureza em função da autocorrelação das amplitudes. Um exemplo de dois qubits mostra que histogramas clássicos idênticos podem esconder diferenças de fase e emaranhamento. Os resultados desta nota são matemáticos e de dimensão pequena; ainda não há conclusão sobre o modelo de 16 bits após várias rodadas, nem alegação de segurança criptográfica.

## 1. Modelo e escopo

Seja $G=\mathbb F_2^m$ e seja $f:G\to G$ uma função determinística fixada. Uma chave, se usada por uma instância de referência, apenas seleciona $f$ e permanece um parâmetro clássico fixo. Todos os parâmetros propostos para avaliação são sintéticos e públicos. A rodada e sua inversa são

$$
F_f(\ell,r)=(r,\ell\oplus f(r)),\qquad
F_f^{-1}(a,b)=(b\oplus f(a),a).
$$

A inversão não exige que $f$ seja injetiva. Como $F_f$ é uma bijeção, seu levantamento canônico

$$
U_f=\sum_{\ell,r\in G}|r,\ell\oplus f(r)\rangle\langle\ell,r|
$$

permuta uma base ortonormal e é unitário. Para várias rodadas, a ordem é $U_{f_t}\cdots U_{f_1}$, com o operador mais à direita aplicado primeiro. Essa extensão especifica amplitudes sem introduzir fases adicionais. Outros operadores podem induzir a mesma permutação em probabilidades: acrescentar fases de saída pode mudar a coerência sem mudar o histograma na base computacional.

O vínculo com o [Ouroboros Fase II](https://github.com/kingmaker-lab/Projeto-Limiar/tree/88b7f2485d50aa967396248a9aca4a2488056144/ouroboros/phase2) é a estrutura de Feistel e a linha de base clássica. Esta nota não assume correspondência bit a bit com uma implementação, nem confunde a máquina de estados histórica do Ouroboros Low Level com o Feistel sintético posterior. BB84 [1] inspira a comparação entre bases, mas não integra a rodada nem fornece uma prova de segurança à Hidra.

## 2. Resultado: separabilidade em uma rodada

Tome uma entrada produto normalizada $|\psi\rangle|\phi\rangle$, com $b_r=\langle r|\phi\rangle$. Denote por $T_d$ a translação $T_d|x\rangle=|x\oplus d\rangle$. A saída é

$$
|\Psi\rangle=\sum_{r\in G} b_r|r\rangle\,T_{f(r)}|\psi\rangle.
$$

**Proposição 1.** A saída é separável se, e somente se, os vetores $T_{f(r)}|\psi\rangle$, para todos os $r$ com $b_r\ne0$, forem proporcionais entre si.

**Prova.** Os vetores condicionais da saída na base do primeiro registrador são $b_rT_{f(r)}|\psi\rangle$. O posto de Schmidt é a dimensão do espaço gerado pelos vetores condicionais. A saída normalizada é produto exatamente quando esse posto é um. $\square$

Dois casos que delimitam o resultado:

- Se $|\psi\rangle=|\ell_0\rangle$, duas translações distintas produzem estados ortogonais. A saída é separável exatamente quando $f$ é constante no suporte de $|\phi\rangle$. Ao agrupar os termos pelo valor $y=f(r)$, os pesos de Schmidt ao quadrado são $p_y=\sum_{r:f(r)=y}|b_r|^2$, omitindo pesos nulos. A entropia de emaranhamento é $-\sum_y p_y\log_2 p_y$.
- Se $|\psi\rangle=|\chi_s\rangle=2^{-m/2}\sum_x(-1)^{s\cdot x}|x\rangle$, então $T_d|\chi_s\rangle=(-1)^{s\cdot d}|\chi_s\rangle$. A saída continua produto para todo $|\phi\rangle$; a assinatura de $f$ aparece nas fases relativas do primeiro registrador. Portanto, ter vários valores de $f$ no suporte não basta para gerar emaranhamento com uma entrada esquerda arbitrária.

## 3. Resultado: pureza e autocorrelação

Defina $C_\psi(d)=\langle\psi|T_d|\psi\rangle$. Ao descartar o segundo registrador, a entrada $(r,q)$ da matriz reduzida do primeiro é $b_r\overline{b_q}C_\psi(f(r)\oplus f(q))$. A pureza fica

$$
\operatorname{Tr}(\rho_1^2)=
\sum_{r,q\in G}|b_r|^2|b_q|^2|C_\psi(f(r)\oplus f(q))|^2 .
$$

A expressão segue da soma dos quadrados dos módulos da matriz reduzida [2]. Cada termo de autocorrelação tem módulo no máximo um e a soma dos pesos é um. Logo, a pureza é um precisamente quando todas as translações com peso não nulo são colineares, em concordância com a Proposição 1. Na base de Walsh, $C_\psi(d)=\sum_s|\widehat\psi(s)|^2(-1)^{s\cdot d}$, com $\widehat\psi(s)=\langle\chi_s|\psi\rangle$. Para a entrada esquerda de base computacional, a pureza reduz a $\sum_y p_y^2$.

A fórmula é de **uma** rodada e **entrada produto**. Não se deve reaplicá-la rodada a rodada após a entrada se tornar emaranhada. Para o caso encadeado, calcula-se a matriz reduzida do estado completo a cada corte.

## 4. HIDRA-001: mesmo histograma, sinais diferentes

Para $m=1$, $f(r)=r$ e entrada $|0\rangle|+\rangle$, a saída é $|\Phi^+\rangle=(|00\rangle+|11\rangle)/\sqrt2$. Compare com $|\Phi^-\rangle=(|00\rangle-|11\rangle)/\sqrt2$ e com a mistura $\rho_{\rm mix}=(|00\rangle\langle00|+|11\rangle\langle11|)/2$. Aqui $X$ troca 0 por 1, e $Z$ dá fase $+1$ a 0 e $-1$ a 1.

| Estado | Probabilidades de 00, 01, 10, 11 na base Z | $\langle X\otimes X\rangle$ | $\langle Z\otimes Z\rangle$ |
| --- | --- | ---: | ---: |
| $\Phi^+$ | (1/2, 0, 0, 1/2) | +1 | +1 |
| $\Phi^-$ | (1/2, 0, 0, 1/2) | −1 | +1 |
| Mistura sem coerência | (1/2, 0, 0, 1/2) | 0 | +1 |

As duas primeiras linhas diferem em fase relativa. A terceira preserva as probabilidades da primeira, mas perde suas entradas fora da diagonal na base Z. A mistura é separável e tem a mesma pureza marginal (1/2) dos estados de Bell; por isso não se pode usar a pureza marginal, isoladamente, para concluir emaranhamento quando o estado global pode ser misto.

Para este recorte de dois qubits, toda mistura de estados produto satisfaz $|\langle X\otimes X\rangle|+|\langle Z\otimes Z\rangle|\le 1$. Para produto, isso decorre de Cauchy–Schwarz para os componentes X e Z de cada vetor de Bloch; para mistura, segue da desigualdade triangular. Assim, os estados de Bell excedem o limite, ao contrário da mistura. O valor de $X\otimes X$ sozinho não certifica emaranhamento.

## 5. Controles, verificação e limites

- Uma entrada de base computacional segue sendo um estado produto de base em qualquer número de rodadas canônicas. A translação de uma entrada esquerda de Walsh também dá uma saída produto em uma rodada. Esses são controles negativos para alegações universais.
- Para $m=2$, entrada esquerda de base e entrada direita uniforme: $f$ constante dá pureza 1; $f$ bijetiva dá 1/4; $f$ com duas fibras de tamanho dois dá 1/2. São resultados exatos, sem amostragem.
- A prova algébrica foi complementada por uma conferência numérica da inversa e da expressão de Gram em 1.024 casos de dimensão pequena: todas as 256 funções $G\to G$ para $m=2$, quatro estados de entrada esquerda e uma entrada direita fixada. A verificação não substitui as provas e não cobre o modelo de 16 bits após várias rodadas.
- A difusão clássica, a pureza e os observáveis de fase respondem a perguntas distintas. Sem par previamente definido, não se deve inferir causalidade nem escolher a melhor métrica depois de ver os dados.
- Não há reivindicação de vantagem computacional quântica, segurança pós-quântica, resistência de um produto real ou validação em hardware.

## Referências

1. C. H. Bennett e G. Brassard. [Quantum cryptography: Public key distribution and coin tossing](https://arxiv.org/abs/2003.06557), trabalho original de 1984, reedição disponível no arXiv.
2. IBM Quantum Learning. [Multiple systems and reduced states](https://quantum.cloud.ibm.com/learning/en/courses/general-formulation-of-quantum-information/density-matrices/multiple-systems).
3. IBM Quantum Learning. [Quantum information: operações e matrizes de permutação](https://quantum.cloud.ibm.com/learning/en/courses/basics-of-quantum-information/single-systems/quantum-information).
