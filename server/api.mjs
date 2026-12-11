import { estoque } from './repositorio.mjs';
import { erro, traduzirFalha } from './regras.mjs';

const json = (dados, status=200) => Response.json(dados, { status, headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'} });
async function formulario(r) {
  if (r.headers.get('content-type')?.split(';')[0].toLowerCase()!=='application/json') throw erro(415,'Envie os dados como JSON.');
  const reader=r.body?.getReader(); let dados='', tamanho=0;
  if (!reader) throw erro(400,'O formulário está vazio.');
  const decoder=new TextDecoder();
  for (;;) {
    const {done,value}=await reader.read(); if(done) break;
    tamanho+=value.byteLength; if(tamanho>8192){await reader.cancel();throw erro(413,'O formulário é muito grande.');}
    dados+=decoder.decode(value,{stream:true});
  }
  try {return JSON.parse(dados+decoder.decode());} catch {throw erro(400,'JSON inválido.');}
}
export async function atender(r,db) {
  try {
    const u=new URL(r.url), m=r.method, p=u.pathname, s=estoque(db);
    if(m!=='GET'){
      const origem=r.headers.get('origin');
      if((origem&&origem!==u.origin)||r.headers.get('sec-fetch-site')==='cross-site') throw erro(403,'Origem da requisição não permitida.');
    }
    if(p==='/api/exemplos'){
      if(m==='POST'){const dados=await formulario(r);if(dados?.confirmar!==true)throw erro(422,'Confirme a carga dos exemplos.');return json(await s.exemplificar(),201);}
    } else if(p==='/api/produtos') {
      if(m==='GET') return json(await s.listar(u.searchParams.get('codigo'),u.searchParams.get('status')||'todos'));
      if(m==='POST') return json(await s.cadastrar(await formulario(r)),201);
    } else if(p==='/api/movimentos'){
      if(m==='GET') return json(await s.historico(u.searchParams.get('codigo')));
      if(m==='POST') return json(await s.movimentar(await formulario(r)),201);
    } else {
      const item=/^\/api\/produtos\/([^/]+)(\/situacao)?$/.exec(p);
      if(!item) throw erro(404,'Recurso não encontrado.');
      const c=item[1];
      if(!item[2] && m==='GET') return json(await s.obter(c));
      if(!item[2] && m==='PUT') return json(await s.editar(c,await formulario(r)));
      if(item[2] && m==='PATCH') return json(await s.situacao(c,await formulario(r)));
    }
    throw erro(405,'Operação não permitida neste recurso.');
  } catch(causa){const e=traduzirFalha(causa);return json({erro:e.message},e.status);}
}
