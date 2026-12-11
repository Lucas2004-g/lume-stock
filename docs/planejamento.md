# LUME Stock — Planejamento e desenho da implementação

**Grupo 20 | Brenda Mel Rocha de Oliveira e Lucas Afonso Teixeira Rodrigues**

**Problema:** a mesma camiseta pode ter saldos diferentes por tamanho e cor. Quando as anotações não distinguem essas variações, é fácil prometer uma peça que não está disponível. **Proposta:** controlar o estoque da LUME Moda por código de variação e permitir que a pessoa responsável reconstrua cada alteração de quantidade.

## Histórias e critérios de aceitação

| Como responsável pelo estoque, quero… | Para… | Considero atendido quando… |
|---|---|---|
| Cadastrar e localizar uma variação | saber quantas unidades daquela peça tenho | consigo buscar por código, inclusive em minúsculas, e um código repetido é recusado. |
| Editar a descrição e tirar peças de linha | manter o catálogo atual sem perder registros | posso mudar nome, categoria, tamanho ou cor e alternar situação sem apagar o saldo. |
| Lançar reposições, retiradas e vendas | manter a contagem fiel às peças que circulam | uma movimentação aceita altera o saldo e aparece no histórico; uma venda impossível não altera nenhum deles. |
| Consultar lançamentos por peça | entender por que o saldo mudou | vejo data, hora, tipo e quantidade, da mais recente à mais antiga, mesmo se a peça estiver inativa. |
| Retomar o trabalho no dia seguinte | não depender de anotações à parte | ao fechar e reabrir a aplicação local, a busca recupera a peça, o saldo e seus lançamentos. |

## Desenho das telas e navegação

| Tela | Organização da interface | Próxima ação |
|---|---|---|
| Produtos | Título, botão **Novo produto**, busca por código, filtro de situação e catálogo. Cada linha ou cartão exibe peça, categoria, tamanho, cor, saldo e situação. | **Detalhes** abre edição, inativação/reativação, movimentação ou histórico da peça. |
| Movimentações | Formulário com produto ativo, tipo e quantidade; ficha da peça e previsão de saldo ao lado em tela ampla e abaixo no celular. | **Confirmar movimentação** grava tudo ou exibe o motivo da recusa. |
| Histórico | Busca por código e lista de registros com data/hora, peça, tipo e quantidade com sinal. | Limpar a busca devolve o histórico de todos os produtos. Não há edição de registros. |

A etiqueta de roupa é a marca; ameixa e terracota destacam a navegação e a ação principal sobre um fundo creme. A situação da peça e o tipo de movimento são legíveis por texto, sem depender da cor.

## Modelo de dados

Um **produto** tem zero ou muitas **movimentações**. Uma movimentação pertence a exatamente um produto.

| Tabela | Identificação | Demais campos e restrições |
|---|---|---|
| `produtos` | `codigo` (chave primária única) | `nome`, `categoria`, `tamanho`, `cor`: textos obrigatórios. `ativo`: 0 ou 1. `saldo`: inteiro não negativo, inicialmente zero no banco. |
| `movimentos` | `id` (chave primária); `produto_codigo` (chave estrangeira) | `tipo`: entrada, saída ou venda; `quantidade`: inteiro positivo; `inicial`: marca a primeira entrada proveniente do cadastro; `instante`: data/hora UTC fornecida pelo banco e mostrada no fuso do navegador. |

O código identifica uma variação e é imutável na aplicação. A quantidade inicial, se positiva, entra no saldo pelo mesmo mecanismo das entradas posteriores. O banco verifica situação e saldo, grava o lançamento e atualiza a quantidade na mesma transação. Se uma etapa falhar, nenhuma alteração parcial fica salva. O histórico tem índices por data e por código/data; em caso de empate no instante, prevalece o maior ID. A chave do produto permanece reservada mesmo após inativação.

## Implementação e correspondência com a Etapa 3

| Requisitos | Onde verificar |
|---|---|
| RF-01 a RF-04 · cadastro, consulta, edição e inativação/reativação | Produtos e Detalhes; testes de duplicidade, edição, bloqueio e reativação. |
| RF-05 a RF-07 · entrada, saída, venda e integridade do saldo | Movimentações; testes de saldo insuficiente, concorrência e falha transacional. |
| RF-08 e RF-09 · registro e consulta ao histórico | Histórico geral ou filtrado; teste de ordenação e imutabilidade. |
| RF-10 e RF-11 · validação e persistência | Formulários, API e teste de reinicialização de um processo com SQLite em disco. |
| RNF-01, RNF-03, RNF-05 e RNF-06 · web, disco, integridade e validação | Navegador → API HTTP → SQLite; testes de transação, dados inválidos e consultas com parâmetros. |
| RNF-02, RNF-04 e RNF-07 · telas responsivas, resposta e compatibilidade | Roteiro manual de avaliação para computador, celular e diferentes navegadores em `avaliacao-de-uso.md`. |
| RNF-08 · organização e identidade | Separação entre interface, regras e acesso a dados; as três áreas compartilham o mesmo estilo. |

**API:** `GET/POST /api/produtos` (listar/cadastrar); `GET/PUT /api/produtos/:codigo` (consultar/editar); `PATCH /api/produtos/:codigo/situacao` (inativar/reativar); `GET/POST /api/movimentos` (consultar/registrar). As listagens aceitam o filtro `codigo`. O corpo das operações de escrita é JSON. O servidor diferencia entrada inválida, recurso ausente e conflito de estoque.

**Fora da primeira versão:** autenticação e perfis, compradores e fornecedores, pagamentos, preços, nota fiscal, alertas, relatórios analíticos e aplicativo nativo. A venda é apenas uma baixa de estoque. A demonstração local é de uma loja, para um responsável, e não deve ser exposta como serviço público.
