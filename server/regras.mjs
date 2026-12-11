export class ErroDeNegocio extends Error {
  constructor(status, mensagem) { super(mensagem); this.status = status; }
}
export const erro = (status, mensagem) => new ErroDeNegocio(status, mensagem);
const invalidar = (mensagem) => { throw erro(422, mensagem); };

export function campos(dados, permitidos) {
  if (!dados || typeof dados !== 'object' || Array.isArray(dados)) invalidar('Envie um formulário válido.');
  if (Object.keys(dados).some(k => !permitidos.includes(k))) invalidar('O formulário contém um campo que não pode ser alterado.');
}
export function codigo(valor) {
  if (typeof valor !== 'string' || !/^[a-zA-Z0-9_-]{1,32}$/.test(valor.trim())) {
    invalidar('Use de 1 a 32 letras, números, hífens ou sublinhados no código.');
  }
  return valor.trim().toUpperCase();
}
export function quantidade(valor, permiteZero = false) {
  if (!Number.isSafeInteger(valor) || valor < (permiteZero ? 0 : 1)) {
    invalidar(permiteZero ? 'O estoque inicial deve ser um inteiro igual ou maior que zero.' : 'A quantidade deve ser um inteiro maior que zero.');
  }
  return valor;
}
export function descritores(dados) {
  const camposTexto = [['nome','Nome',100],['categoria','Categoria',50],['tamanho','Tamanho',20],['cor','Cor',50]];
  return camposTexto.map(([chave, rotulo, max]) => {
    const v = dados[chave];
    if (typeof v !== 'string' || !v.trim() || v.trim().length > max) invalidar(rotulo + ': informe de 1 a ' + max + ' caracteres.');
    return v.trim();
  });
}
export function tipo(valor) {
  if (!['entrada','saida','venda'].includes(valor)) invalidar('Escolha entrada, saída ou venda.');
  return valor;
}
export function traduzirFalha(causa) {
  if (causa instanceof ErroDeNegocio) return causa;
  const msg = [causa?.message, causa?.cause?.message].join(' ');
  for (const [trecho, status, descricao] of [
    ['UNIQUE constraint failed: produtos.codigo',409,'Já existe um produto com esse código, mesmo que esteja inativo.'],
    ['SALDO_INSUFICIENTE',409,'Saldo insuficiente para essa movimentação. Nenhuma peça foi retirada.'],
    ['PRODUTO_INATIVO',409,'Produto inativo. Reative-o antes de movimentar o estoque.'],
    ['PRODUTO_AUSENTE',404,'Produto não encontrado.'],
    ['LIMITE_SALDO',422,'A entrada ultrapassa o limite de unidades permitido.'],
    ['database is locked',503,'Estoque temporariamente ocupado. Tente novamente.'],
  ]) if (msg.includes(trecho)) return erro(status, descricao);
  console.error('Falha interna no estoque:', causa?.name ?? 'erro', msg.slice(0, 220));
  return erro(500,'Não foi possível concluir a operação no banco de dados.');
}
