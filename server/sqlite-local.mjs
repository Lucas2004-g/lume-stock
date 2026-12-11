import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
const schema=readFileSync(new URL('../drizzle/0001_estoque.sql',import.meta.url),'utf8');

export function abrirBanco(arquivo) {
  if(arquivo!==':memory:') mkdirSync(dirname(arquivo),{recursive:true});
  const cx=new DatabaseSync(arquivo);
  try {
    cx.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;');
    cx.exec('BEGIN IMMEDIATE');
    const versao=cx.prepare('PRAGMA user_version').get().user_version;
    if(versao===0) {cx.exec(schema);cx.exec('PRAGMA user_version=1');}
    else if(versao!==1) throw new Error('Esta versão do banco não é compatível. Utilize uma cópia de segurança.');
    cx.exec('COMMIT');
  } catch(e){cx.close();throw e;}
  return {
    first:(sql,args=[])=>cx.prepare(sql).get(...args)??null,
    all:(sql,args=[])=>cx.prepare(sql).all(...args),
    batch(stmts) {
      cx.exec('BEGIN IMMEDIATE');
      try {
        const out=stmts.map(([sql,args])=>cx.prepare(sql).all(...args));
        cx.exec('COMMIT');return out;
      } catch(e){cx.exec('ROLLBACK');throw e;}
    },
    close:()=>cx.close()
  };
}
