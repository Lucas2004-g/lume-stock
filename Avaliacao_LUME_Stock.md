# LUME Stock — Avaliação de Uso Simulada

**Universidade Federal de Ouro Preto · Sistemas Web I · Grupo 20**  
**Integrantes:** Brenda Mel Rocha de Oliveira (22.1.8033) e Lucas Afonso Teixeira Rodrigues (24.1.8112)  
**Data:** 11/12/2026

## Metodologia

Foram executados três cenários na versão local do LUME Stock, com banco de teste e a mesma peça: camiseta básica areia, tamanho M, código `DEMO-101`. Os perfis são fictícios. As operações foram verificadas diretamente no servidor; não houve entrevistas nem testes com pessoas reais.

## Cenários e resultados

- **Lívia — Cadastro, consulta e reposição:** cadastrou 10 unidades. A busca por `DEMO` não encontrou o produto, mas `demo-101` localizou a peça. A reposição de 5 unidades elevou o saldo para 15.
- **Caio — Venda e validação de estoque:** a venda de 3 unidades reduziu o saldo para 12. A tentativa de vender 13 foi recusada por estoque insuficiente, sem alterar o saldo ou gerar lançamento indevido.
- **Renata — Histórico e situação do produto:** o histórico exibiu, da mais recente para a mais antiga, a venda de 3, a reposição de 5 e a entrada inicial de 10 unidades. Após a inativação, o produto permaneceu visível no filtro de inativos e novas entradas foram bloqueadas. A reativação preservou as 12 unidades e os três registros.

## Conclusão e melhorias

O saldo final foi consistente com as movimentações: **10 + 5 − 3 = 12**. A venda recusada e a alteração de situação não modificaram o estoque. Os **20 testes automatizados** passaram, incluindo o teste de persistência após reiniciar o servidor.

**Melhorias sugeridas:**
1. Substituir “Buscar por código” por “Digite o código completo (ex.: DEMO-101)”.
2. Diferenciar “Venda” de “Saída”, incluindo um exemplo de retirada por avaria.

As melhorias foram identificadas na simulação, não em depoimentos de usuários.
