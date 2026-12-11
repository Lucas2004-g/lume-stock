import { campos, codigo, descritores, erro, quantidade, tipo } from './regras.mjs';

// Um adaptador executa a mesma SQL no SQLite do computador ou no D1 da versão hospedada.
const lerProduto = 'SELECT codigo,nome,categoria,tamanho,cor,ativo,saldo FROM produtos';
const addProduto = 'INSERT INTO produtos(codigo,nome,categoria,tamanho,cor) VALUES(?,?,?,?,?)';
const addMov = 'INSERT INTO movimentos(produto_codigo,tipo,quantidade,inicial) VALUES(?,?,?,?)';
const porCodigo = lerProduto + ' WHERE codigo=?';
const buscaMov = 'SELECT m.id,m.produto_codigo AS codigo,p.nome,m.tipo,m.quantidade,m.instante,m.inicial FROM movimentos m JOIN produtos p ON p.codigo=m.produto_codigo';
const ordemMov = ' ORDER BY m.instante DESC,m.id DESC';
const porStatus = { todos: '', ativos: 'ativo=1', inativos: 'ativo=0' };
// Dados fictícios e opcionais; não são migração nem são carregados no início.
const exemplo=[
  ['CAM-001','Camiseta básica','Camisetas','M','Areia',25],
  ['CAL-002','Calça jeans reta','Calças','40','Índigo',12],
  ['MOL-003','Moletom de algodão','Moletons','G','Preto',8],
  ['VES-004','Vestido midi','Vestidos','P','Terracota',0],
  ['JAQ-005','Jaqueta de sarja','Jaquetas','M','Oliva',5]
];

export function estoque(db) {
  async function obter(c) {
    const p = await db.first(porCodigo, [codigo(c)]);
    if (!p) throw erro(404,'Produto não encontrado.');
    return p;
  }
  return {
    obter,
    async exemplificar() {
      const vals=exemplo.map(()=>'(?,?,?,?,?)').join(',');
      const valsMov=exemplo.filter(p=>p[5]>0);
      const r=await db.batch([
        ['WITH itens(c,n,g,t,cor) AS (VALUES '+vals+') INSERT INTO produtos(codigo,nome,categoria,tamanho,cor) SELECT * FROM itens WHERE NOT EXISTS(SELECT 1 FROM produtos) RETURNING codigo',exemplo.flatMap(p=>p.slice(0,5))],
        ["WITH itens(c,q) AS (VALUES "+valsMov.map(()=>'(?,?)').join(',')+") INSERT INTO movimentos(produto_codigo,tipo,quantidade,inicial) SELECT c,'entrada',q,1 FROM itens WHERE changes()=?", [...valsMov.flatMap(p=>[p[0],p[5]]),exemplo.length]]
      ]);
      if(!r[0].length)throw erro(409,'Os exemplos só podem ser carregados em um catálogo vazio.');
      return {produtos:r[0].length};
    },
    async listar(busca, status='todos') {
      if (!Object.hasOwn(porStatus,status)) throw erro(422,'Filtro de situação inválido.');
      const w=[]; const args=[];
      if (busca) { w.push('codigo=?'); args.push(codigo(busca)); }
      if (porStatus[status]) w.push(porStatus[status]);
      return db.all(lerProduto + (w.length ? ' WHERE '+w.join(' AND ') : '')+' ORDER BY nome COLLATE NOCASE,codigo', args);
    },
    async cadastrar(d) {
      campos(d,['codigo','nome','categoria','tamanho','cor','inicial']);
      const c=codigo(d.codigo), q=quantidade(d.inicial,true);
      const sql=[[addProduto,[c,...descritores(d)]]];
      if (q>0) sql.push([addMov,[c,'entrada',q,1]]);
      sql.push([porCodigo,[c]]);
      const rs=await db.batch(sql); return rs.at(-1)[0];
    },
    async editar(c,d) {
      c=codigo(c); campos(d,['nome','categoria','tamanho','cor']);
      const rs=await db.batch([['UPDATE produtos SET nome=?,categoria=?,tamanho=?,cor=? WHERE codigo=?',[...descritores(d),c]],[porCodigo,[c]]]);
      if (!rs[1][0]) throw erro(404,'Produto não encontrado.'); return rs[1][0];
    },
    async situacao(c,d) {
      c=codigo(c); campos(d,['ativo']); if (typeof d.ativo!=='boolean') throw erro(422,'Situação inválida.');
      const rs=await db.batch([['UPDATE produtos SET ativo=? WHERE codigo=?',[+d.ativo,c]],[porCodigo,[c]]]);
      if (!rs[1][0]) throw erro(404,'Produto não encontrado.'); return rs[1][0];
    },
    async movimentar(d) {
      campos(d,['codigo','tipo','quantidade']);
      const c=codigo(d.codigo);
      // A verificação do saldo e sua atualização ocorrem nos gatilhos do próprio INSERT.
      const rs=await db.batch([[addMov,[c,tipo(d.tipo),quantidade(d.quantidade),0]],[porCodigo,[c]]]);
      return rs[1][0];
    },
    async historico(c) {
      return db.all(buscaMov+(c?' WHERE m.produto_codigo=?':'')+ordemMov,c?[codigo(c)]:[]);
    }
  };
}
