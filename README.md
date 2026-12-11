# LUME Stock | Estoque da LUME Moda

**Grupo 20 · CSI606 — Sistemas Web I · UFOP**  
Brenda Mel Rocha de Oliveira — 22.1.8033  
Lucas Afonso Teixeira Rodrigues — 24.1.8112

Aplicação web para quem cuida do estoque de uma loja de roupas. Cada variação de peça (por exemplo, camiseta areia tamanho M) tem um código. O sistema mostra o saldo e explica sua origem por meio das entradas, saídas e vendas registradas.

## 1. Abrir no computador

1. Tenha **Node.js 24 ou superior** instalado. Abra o terminal e rode `node --version`: o resultado deve começar com `v24` ou um número maior. Se não reconhecer o comando, instale o Node.js e abra outro terminal.
2. Extraia o ZIP inteiro para uma pasta em que possa gravar arquivos. Não tente executar de dentro do ZIP.
3. No Windows, abra **INICIAR-WINDOWS.cmd**. No Windows, macOS ou Linux, outra opção é abrir o terminal na pasta que contém `servidor.mjs` e executar:

   ```sh
   node servidor.mjs
   ```

4. Deixe o terminal aberto e visite **http://127.0.0.1:3000** no navegador desse computador. Para encerrar, volte ao terminal e pressione **Ctrl+C**.

Com o Node instalado, não é preciso instalar pacotes, configurar banco, compilar ou ter internet. O sistema abre com catálogo vazio. Para cadastrar peças fictícias, use **Produtos → Usar peças de exemplo** e confirme. A opção não substitui nem mistura dados com os de um catálogo em uso.

**Se não abrir:** se o terminal disser “Porta ocupada”, verifique se já há uma instância do LUME aberta. Para escolher outra porta no PowerShell, digite `$env:PORT="3100"` antes de `node servidor.mjs` e acesse `http://127.0.0.1:3100`. Se aparecer erro de permissão, extraia a pasta em um local gravável, como Documentos. O aviso de versão experimental do SQLite em algumas versões do Node não é erro de abertura.

## 2. Usar pela primeira vez

| Quero… | Onde fazer | O que conferir |
|---|---|---|
| Cadastrar uma peça | **Produtos → Novo produto** | Código, nome, categoria, tamanho, cor e quantidade inicial. Com quantidade maior que zero o sistema registra uma entrada inicial. |
| Encontrar ou editar uma variação | **Produtos → Buscar → Detalhes** | Informe o código completo. **Editar dados** altera nome, categoria, tamanho e cor; não altera código nem saldo. |
| Atualizar o saldo | **Movimentações** ou **Detalhes → Movimentar** | Entrada soma; saída e venda subtraem. Confira a previsão e confirme. Não há preço nem cobrança. |
| Tirar uma peça de linha | **Detalhes → Inativar produto** | A confirmação bloqueia novos lançamentos, mas preserva saldo e histórico. O filtro **Inativos** permite achar e reativar a peça. |
| Conferir lançamentos | **Histórico** ou **Detalhes → Ver histórico** | O mais recente aparece primeiro; é possível filtrar pelo código. Não se apaga um lançamento: um erro de quantidade é compensado por outro lançamento. |

## 3. Guardar seus dados

O arquivo `.lume-data/estoque.sqlite`, criado na pasta do projeto na primeira execução, contém tanto os produtos quanto o histórico. Fechar o navegador ou reiniciar o servidor não apaga os dados. Para fazer backup, **encerre o servidor e copie a pasta inteira `.lume-data`** para um local seguro. Se mudar a instalação de lugar, leve essa pasta junto. Não a coloque no repositório de código.

O endereço `127.0.0.1` só atende neste computador. Não publique este servidor na internet sem uma camada de acesso: login e perfis não fazem parte desta versão. A demonstração hospedada, quando usada, mantém um **banco separado**; peças cadastradas nela não aparecem no banco local. Para ensaiar sem alterar um estoque existente, extraia uma segunda cópia do ZIP em outra pasta e execute apenas uma cópia por vez.

## 4. Verificar e apresentar

- **Testes:** na pasta do projeto, execute `node --test testes/estoque.test.mjs`. A suíte usa bancos isolados: não modifica o seu estoque. Um dos testes inicia um servidor, cadastra uma peça, registra uma venda, encerra o processo e reabre o mesmo arquivo para verificar a persistência.
- **Planejamento, modelo e requisitos:** [docs/planejamento.md](docs/planejamento.md).
- **Pitch de 5 minutos em dupla:** [docs/roteiro-de-apresentacao.md](docs/roteiro-de-apresentacao.md).
- **Avaliação com pessoas e formulário de registro:** [docs/avaliacao-de-uso.md](docs/avaliacao-de-uso.md). O formulário está em branco para a dupla registrar resultados reais.
- **Versionamento:** o pacote acompanha `lume-stock.bundle`, um repositório Git portátil da versão local. Para trabalhar com histórico, extraia o ZIP, abra um terminal na pasta que contém o bundle e execute `git clone lume-stock.bundle LUME-Stock-versionado`. O Git não é necessário para usar o sistema. Novos commits podem ser feitos nessa cópia e enviados ao repositório da disciplina pela dupla.

## 5. Como o projeto está organizado

| Arquivo ou pasta | Responsabilidade |
|---|---|
| `src/tela.html`, `public/` | Estrutura, estilo, identidade visual e interações das três telas. |
| `servidor.mjs` | Servidor HTTP local e entrega da interface ao navegador. |
| `server/api.mjs` | Rotas HTTP, leitura dos formulários JSON e respostas de erro. |
| `server/regras.mjs`, `server/repositorio.mjs` | Validações, normalização dos códigos e operações de estoque. |
| `server/sqlite-local.mjs`, `drizzle/0001_estoque.sql` | Acesso ao arquivo SQLite, tabelas, índices e gatilhos que protegem o saldo e o histórico. |
| `testes/`, `docs/` | Verificações automatizadas e materiais de planejamento, avaliação e apresentação. |
