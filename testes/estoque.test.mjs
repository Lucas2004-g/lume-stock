import {test, beforeEach, afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,stat,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {DatabaseSync} from 'node:sqlite';
import {abrirBanco} from '../server/sqlite-local.mjs';
import {atender} from '../server/api.mjs';
import {fileURLToPath} from 'node:url';

const base={codigo:'CAM-010',nome:'Camiseta básica',categoria:'Camisetas',tamanho:'M',cor:'Areia',inicial:10};
let dir,arquivo,db;
const req=(rota,m='GET',b,extras={})=>new Request('http://localhost:3000/api/'+rota,{method:m,headers:{'Content-Type':'application/json',...extras},...(b===undefined?{}:{body:JSON.stringify(b)})});
async function chamada(rota,m,b,esperado=200){
  const r=await atender(req(rota,m,b),db), resposta=await r.json();assert.equal(r.status,esperado,JSON.stringify(resposta));return resposta;
}
const add=(p=base)=>chamada('produtos','POST',p,201);
const get=()=>chamada('produtos/CAM-010');
const hist=(q='')=>chamada('movimentos'+q);
const mov=(tipo,q,esperado=201,c=base.codigo)=>chamada('movimentos','POST',{codigo:c,tipo,quantidade:q},esperado);
const status=ativo=>chamada('produtos/CAM-010/situacao','PATCH',{ativo});
beforeEach(async()=>{dir=await mkdtemp(join(tmpdir(),'lume-qa-'));arquivo=join(dir,'estoque.sqlite');db=abrirBanco(arquivo);});
afterEach(async()=>{db.close();await rm(dir,{recursive:true,force:true});});

test('RF-01/08 • estoque inicial positivo gera uma única entrada com data',async()=>{
  const p=await add();assert.equal(p.ativo,1);assert.equal(p.saldo,10);const [h]=await hist();
  assert.deepEqual([h.codigo,h.tipo,h.quantidade,h.inicial],[base.codigo,'entrada',10,1]);assert.ok(Number.isFinite(Date.parse(h.instante)));assert.equal((await hist()).length,1);
});
test('estoque zero não produz registro artificial',async()=>{await add({...base,inicial:0});assert.equal((await get()).saldo,0);assert.deepEqual(await hist(),[]);});
test('RF-02 • código sem distinguir caixa; filtro e ausência de resultados',async()=>{
  await add();await add({...base,codigo:'CAL-011'});await status(false);
  assert.equal((await chamada('produtos')).length,2);assert.equal((await chamada('produtos?codigo=cam-010'))[0].codigo,base.codigo);
  assert.deepEqual(await chamada('produtos?codigo=NAO-EXISTE'),[]);assert.equal((await chamada('produtos?status=ativos'))[0].codigo,'CAL-011');
  assert.equal((await chamada('produtos?status=inativos')).length,1);await chamada('produtos/NAO-EXISTE','GET',undefined,404);
});
test('código reservado mesmo após inativação',async()=>{
  await add();await status(false);await chamada('produtos','POST',{...base,codigo:' cam-010 '},409);
  assert.equal((await hist()).length,1);
});
test('RF-03 • editar dados não muda código, saldo nem histórico',async()=>{
  await add();const dados={nome:'Camiseta canelada',categoria:'Malhas',cor:'Azul',tamanho:'G'};
  const p=await chamada('produtos/CAM-010','PUT',dados);assert.equal(p.nome,dados.nome);assert.equal(p.cor,'Azul');assert.equal(p.saldo,10);
  for(const k of ['codigo','saldo','ativo','inicial'])await chamada('produtos/CAM-010','PUT',{...dados,[k]:1},422);
  assert.equal((await hist()).length,1);
});
test('RF-04 • inativar e reativar conserva cadastro e histórico',async()=>{
  await add();await status(false);for(const tipo of ['entrada','saida','venda'])await mov(tipo,1,409);
  assert.equal((await get()).ativo,0);assert.equal((await hist()).length,1);await status(true);assert.equal((await mov('venda',1)).saldo,9);
});
test('RF-05/06/07 • entrada, venda e saída fecham o saldo da demonstração',async()=>{
  await add();assert.equal((await mov('entrada',5)).saldo,15);assert.equal((await mov('venda',3)).saldo,12);
  assert.equal((await mov('saida',12)).saldo,0);await mov('venda',1,409);assert.equal((await hist()).length,4);
});
test('venda acima do estoque não escreve metade da operação',async()=>{
  await add();const antes=await hist();await mov('venda',11,409);assert.equal((await get()).saldo,10);assert.deepEqual(await hist(),antes);
});
test('RF-09 • histórico por código, mais recente primeiro, desempate pelo ID',async()=>{
  await add();await add({...base,codigo:'JAQ-022'});await mov('entrada',3);await mov('venda',1);
  const h=await hist('?codigo=cam-010');assert.deepEqual(h.map(r=>r.tipo),['venda','entrada','entrada']);
  assert.ok(h.every(m=>m.codigo==='CAM-010'));assert.ok(h.every((m,i)=>!i||m.id<h[i-1].id));
  assert.deepEqual(await hist('?codigo=NAO-EXISTE'),[]);
});
test('RF-10 • campos obrigatórios, formato de código e limites de texto',async()=>{
  for(const k of ['codigo','nome','categoria','tamanho','cor','inicial']){
    const dados={...base};delete dados[k];await chamada('produtos','POST',dados,422);
  }
  for(const alteracao of [{codigo:'CAM 01'},{nome:'   '},{cor:'x'.repeat(51)},{ativo:0},{codigo:'x'.repeat(33)}]){
    await chamada('produtos','POST',{...base,...alteracao},422);
  }
  assert.deepEqual(await chamada('produtos'),[]);
});
test('inteiros e limites: negativos, frações, strings, zero e estouro',async()=>{
  for(const n of [-1,1.5,'10',true,null,1e16])await chamada('produtos','POST',{...base,inicial:n},422);
  await add();for(const n of [0,-1,1.5,'2',false,1e16])await mov('entrada',n,422);
  await mov('entrada',Number.MAX_SAFE_INTEGER,422);assert.equal((await get()).saldo,10);
});
test('requisições desconhecidas ou inválidas são rejeitadas',async()=>{
  await add();await mov('outro',2,422);await mov('entrada',2,404,'NENHUM');
  await chamada('produtos/CAM-010/situacao','PATCH',{ativo:1},422);
  await chamada('movimentos/1','DELETE',undefined,404);await chamada('produtos/CAM-010','DELETE',undefined,405);
  await chamada('produtos?status=tanto-faz','GET',undefined,422);
  assert.equal((await hist()).length,1);
});
test('consultas parametrizadas preservam apóstrofos e nomes com acento',async()=>{
  await add({...base,nome:"Camisa d'água",cor:'Pérola'});assert.equal((await get()).nome,"Camisa d'água");
});
test('aceita apenas JSON e mesma origem nas mutações',async()=>{
  assert.equal((await atender(req('produtos','POST',base,{'Content-Type':'text/plain'}),db)).status,415);
  assert.equal((await atender(req('produtos','POST',base,{Origin:'http://outra-loja.example'}),db)).status,403);
  assert.equal((await atender(new Request('http://localhost/api/produtos',{method:'POST',headers:{'Content-Type':'application/json'},body:'{'}),db)).status,400);
  assert.equal((await atender(req('produtos','POST',{nome:'a'.repeat(9000)}),db)).status,413);
  assert.deepEqual(await chamada('produtos'),[]);
});
test('histórico confirmado é imutável no banco; correção é um novo registro',async()=>{
  await add();const cx=new DatabaseSync(arquivo);try{
    assert.throws(()=>cx.prepare('UPDATE movimentos SET quantidade=99').run(),/HISTORICO_IMUTAVEL/);
    assert.throws(()=>cx.prepare('DELETE FROM movimentos').run(),/HISTORICO_IMUTAVEL/);
    assert.throws(()=>cx.prepare('DELETE FROM produtos').run(),/USE_INATIVACAO/);
  }finally{cx.close();}
  await mov('saida',2);assert.equal((await hist()).length,2);assert.equal((await get()).saldo,8);
});
test('RNF-05 • falha no segundo passo desfaz todo o lote',async()=>{
  const cx=new DatabaseSync(arquivo);cx.exec("CREATE TRIGGER qa_falha BEFORE INSERT ON movimentos BEGIN SELECT RAISE(ABORT,'TESTE_ROLLBACK'); END;");cx.close();
  assert.throws(()=>db.batch([['INSERT INTO produtos(codigo,nome,categoria,tamanho,cor) VALUES(?,?,?,?,?)',['PR','Peça','Roupas','M','Azul']],['INSERT INTO movimentos(produto_codigo,tipo,quantidade) VALUES(?,?,?)',['PR','entrada',1]]]),/TESTE_ROLLBACK/);
  assert.deepEqual(await chamada('produtos'),[]);assert.deepEqual(await hist(),[]);
});
test('duas vendas concorrentes não consomem as mesmas unidades',async()=>{
  await add();const requisicao=()=>atender(req('movimentos','POST',{codigo:base.codigo,tipo:'venda',quantidade:8}),db);
  const rs=await Promise.all([requisicao(),requisicao()]);assert.deepEqual(rs.map(r=>r.status).sort(),[201,409]);
  assert.equal((await get()).saldo,2);assert.equal((await hist()).length,2);
});
test('exemplos são opcionais, transacionais e não misturam com dados existentes',async()=>{
  assert.deepEqual(await hist(),[]);await chamada('exemplos','POST',{confirmar:false},422);
  await chamada('exemplos','POST',{confirmar:true},201);assert.equal((await chamada('produtos')).length,5);
  await chamada('exemplos','POST',{confirmar:true},409);assert.equal((await hist()).length,4);assert.equal((await chamada('produtos/CAM-001')).saldo,25);
});
test('exemplos não alteram um produto cadastrado manualmente',async()=>{
  await add({...base,codigo:'CAM-001'});await chamada('exemplos','POST',{confirmar:true},409);
  assert.equal((await chamada('produtos/CAM-001')).saldo,10);assert.equal((await hist()).length,1);
});

async function processo(arquivo){
  const p=spawn(process.execPath,[fileURLToPath(new URL('../servidor.mjs',import.meta.url))],{env:{...process.env,LUME_DB:arquivo,PORT:'0'},stdio:['ignore','pipe','pipe']});
  const url=await new Promise((res,rej)=>{p.once('error',rej);p.once('exit',c=>rej(Error('Processo interrompido: '+c)));p.stdout.on('data',s=>{const m=String(s).match(/http:\/\/127\.0\.0\.1:\d+/);if(m)res(m[0]);});});
  return {url,async parar(){const fim=once(p,'exit');p.kill('SIGTERM');await fim;}};
}
test('RF-11 • HTTP real, disco e reinicialização em novo processo', {timeout:15000},async()=>{
  const f=join(dir,'processo.sqlite');const a=await processo(f);
  try {
    const home=await fetch(a.url);assert.match(await home.text(),/LUME Stock/);
    for(const asset of ['public-interface.css','interface.mjs','marca.svg'])assert.equal((await fetch(a.url+'/'+asset)).status,200);
    const r=await fetch(a.url+'/api/produtos',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(base)});assert.equal(r.status,201);
    const v=await fetch(a.url+'/api/movimentos',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({codigo:base.codigo,tipo:'venda',quantidade:4})});assert.equal(v.status,201);
    assert.equal((await fetch(a.url+'/.lume-data/estoque.sqlite')).status,404);
  }finally{await a.parar();}
  assert.ok((await stat(f)).size>0);assert.equal((await readFile(f)).subarray(0,15).toString(),'SQLite format 3');
  const b=await processo(f);try{
    const p=await (await fetch(b.url+'/api/produtos/CAM-010')).json();assert.equal(p.saldo,6);
    const h=await (await fetch(b.url+'/api/movimentos?codigo=CAM-010')).json();assert.deepEqual(h.map(i=>i.tipo),['venda','entrada']);
  }finally{await b.parar();}
});
