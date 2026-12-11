// Versão para a disciplina: Node 24 + SQLite em arquivo. Não requer npm install.
import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { readFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { atender } from './server/api.mjs';
import { abrirBanco } from './server/sqlite-local.mjs';

const raiz=new URL('./',import.meta.url);
const arquivos = new Map([
  ['/', ['src/tela.html','text/html; charset=utf-8']],
  ['/public-interface.css',['public/public-interface.css','text/css; charset=utf-8']],
  ['/interface.mjs',['public/interface.mjs','text/javascript; charset=utf-8']],
  ['/marca.svg',['public/marca.svg','image/svg+xml']],
  ['/favicon.ico',['public/marca.svg','image/svg+xml']],
]);
export function criarServidor(arquivo) {
  const db=abrirBanco(arquivo);
  const app=createServer(async (req,res)=>{
    try{
      const pedido=new URL(req.url,'http://127.0.0.1');
      res.setHeader('X-Content-Type-Options','nosniff');
      res.setHeader('Referrer-Policy','same-origin');
      res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
      // Nunca use o cabeçalho Host como caminho de arquivo. O servidor é local, sem login.
      if(!/^(localhost|127\.0\.0\.1|\[::1\])(:[0-9]+)?$/i.test(req.headers.host||'')){
        res.writeHead(403);res.end('Host não permitido.');return;
      }
      if(pedido.pathname.startsWith('/api/')){
        const muta=!['GET','HEAD'].includes(req.method);
        const r=new Request('http://'+req.headers.host+pedido.pathname+pedido.search,{
          method:req.method,headers:req.headers,...(muta?{body:Readable.toWeb(req),duplex:'half'}:{})
        });
        const resp=await atender(r,db);res.writeHead(resp.status,Object.fromEntries(resp.headers));res.end(await resp.text());return;
      }
      if(!['GET','HEAD'].includes(req.method)){res.writeHead(405,{Allow:'GET, HEAD'});res.end();return;}
      const a=arquivos.get(pedido.pathname);
      if(!a){res.writeHead(404);res.end('Página não encontrada.');return;}
      const bytes=await readFile(new URL(a[0],raiz));res.writeHead(200,{'Content-Type':a[1],'Cache-Control':'no-cache'});res.end(req.method==='HEAD'?undefined:bytes);
    }catch(err){console.error('Falha ao atender a solicitação:',err.message);if(!res.headersSent)res.writeHead(500);res.end();}
  });
  app.on('close',()=>db.close());
  return app;
}
export const bancoPadrao=fileURLToPath(new URL('.lume-data/estoque.sqlite',raiz));
if(process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  const porta=Number(process.env.PORT||3000);
  if(!Number.isInteger(porta)||porta<0||porta>65535) throw Error('PORT inválida.');
  const app=criarServidor(resolve(process.env.LUME_DB||bancoPadrao));
  app.on('error',e=>{console.error(e.code==='EADDRINUSE'?'Porta ocupada. Feche a outra instância do LUME ou altere PORT.':e.message);process.exitCode=1;});
  app.listen(porta,'127.0.0.1',()=>console.log('LUME Stock: http://127.0.0.1:'+app.address().port+'   (Ctrl+C para encerrar)'));
  for(const sinal of ['SIGINT','SIGTERM'])process.once(sinal,()=>{app.close();app.closeIdleConnections();});
}
