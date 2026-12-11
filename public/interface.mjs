const $=s=>document.querySelector(s);
const conteudo=$('#conteudo'), aviso=$('#mensagem'), janela=$('#janela'), caixa=$('#campos-janela');
const icones={
  tag:'<path d="M3 12 12 3h7l2 2v7l-9 9z"/><circle cx="16.5" cy="7.5" r="1"/>',
  mov:'<path d="M3 7h16m-4-4 4 4-4 4M21 17H5m4-4-4 4 4 4"/>',
  hist:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8.5 8h7m-7 4h7m-7 4h4"/>',
  busca:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>', plus:'<path d="M12 4v16M4 12h16"/>',
  camisa:'<path d="m8 3-6 4 3 5 3-2v11h8V10l3 2 3-5-6-4c-1 3-7 3-8 0Z"/>',
  calca:'<path d="M6 3h12l1 18h-5l-2-12-2 12H5z"/><path d="M6 6h12m-6 0v3"/>',
  casaco:'<path d="m8 4-4 3-2 12 4 1 2-9v10h8V11l2 9 4-1-2-12-4-3-4 3-4-3z"/><path d="M12 7v14"/>',
  vestido:'<path d="m9 3 3 2 3-2 2 4-3 4 5 10H5l5-10-3-4z"/><path d="M10 11h4"/>',
};
const icon=k=>'<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icones[k]+'</svg>';
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>Number(n).toLocaleString('pt-BR');
const stamp=new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'medium'});
const situ=p=>'<span class="chip status '+(p.ativo?'on':'off')+'">'+(p.ativo?'Ativo':'Inativo')+'</span>';
const nomes={entrada:'Entrada',saida:'Saída',venda:'Venda'};
const conf={
  produtos:['CATÁLOGO DA LOJA','Produtos','Consulte as peças por código e acompanhe o saldo de cada variação.'],
  movimentacoes:['OPERAÇÃO DE ESTOQUE','Movimentações','Registre o que chegou, saiu ou foi vendido na loja.'],
  historico:['REGISTRO DE ESTOQUE','Histórico','Confira quando o estoque mudou e quais peças foram movimentadas.']
};
let pagina='produtos', produtos=[], movimentos=[], carga=0, gravando=false, ultimoFoco=null, produtoDialogo=null;
let codigoProdutos='', filtroStatus='todos', codigoHistorico='', escolhido='', avisoPendente='';
function toast(m,erro=false) {aviso.textContent=m||'';aviso.className='aviso'+(erro?' erro':'');aviso.hidden=!m;}
function mensagemForm(el,e) {const a=el.querySelector('[data-erro]');if(a){a.hidden=false;a.textContent=e.message;a.focus();}else toast(e.message,true);}
async function api(path,method='GET',dados) {
  let r;
  try{r=await fetch('/api/'+path,{method,cache:'no-store',...(dados===undefined?{}:{headers:{'Content-Type':'application/json'},body:JSON.stringify(dados)})});}
  catch{throw Error('Sem conexão com o servidor. Confira se o sistema está em execução.');}
  let body;try{body=await r.json();}catch{throw Error('O servidor não retornou os dados. Tente novamente.');}
  if(!r.ok)throw Error(body.erro||'Não foi possível concluir a operação.');return body;
}
function lerRota(){const [p,q='']=location.hash.slice(1).split('?');return {p:Object.hasOwn(conf,p)?p:'produtos',q:new URLSearchParams(q)};}
function ir(p,c=''){const dest=p+(c?'?codigo='+encodeURIComponent(c):'');if(location.hash.slice(1)===dest)recarregar();else location.hash=dest;}
function qtd(n){return '<span class="saldo">'+fmt(n)+'</span><span class="unid"> un.</span>';}
function peca(p){
  const desc=(p.categoria+' '+p.nome).toLocaleLowerCase('pt-BR');
  const [k,t]=/calça|jeans|bermuda/.test(desc)?['calca',1]:/moletom|jaqueta|casaco/.test(desc)?['casaco',2]:/vestido|saia/.test(desc)?['vestido',3]:['camisa',0];
  return '<div class="produto-id"><span class="tile t'+t+'">'+icon(k)+'</span><span><strong>'+esc(p.nome)+'</strong><small>'+esc(p.categoria)+' · '+esc(p.tamanho)+' · '+esc(p.cor)+'</small></span></div>';
}
function vazio(k,t,d,b=''){return '<div class="vazio">'+icon(k)+'<h3>'+t+'</h3><p>'+d+'</p>'+b+'</div>';}
function botao(rot,acao,cl='',c=''){return '<button type="button" class="botao '+cl+'" data-acao="'+acao+'"'+(c?' data-codigo="'+esc(c)+'"':'')+'>'+rot+'</button>';}
function pesquisa(id,valor){return '<form id="'+id+'" role="search"><label class="sr" for="'+id+'-q">Buscar pelo código do produto</label><div class="busca">'+icon('busca')+'<input id="'+id+'-q" name="codigo" placeholder="Buscar por código" type="search" maxlength="32" value="'+esc(valor)+'"></div><button class="botao" type="submit">Buscar</button>'+(valor?botao('Limpar','limpar'):'')+'</form>';}
function abaStatus(){return '<div class="tabs" aria-label="Situação dos produtos">'+['todos','ativos','inativos'].map((s,i)=>'<button type="button" data-status="'+s+'" aria-pressed="'+(s===filtroStatus)+'">'+['Todos','Ativos','Inativos'][i]+'</button>').join('')+'</div>';}
function tabelaProdutos() {
  const filtrado=codigoProdutos||filtroStatus!=='todos';
  const miolo=produtos.length?'<table class="tabela"><caption class="sr">Catálogo de produtos</caption><thead><tr><th scope="col">Peça</th><th scope="col">Código</th><th scope="col">Saldo</th><th scope="col">Situação</th><th scope="col" class="sr-acao"><span class="sr">Ações</span></th></tr></thead><tbody>'+produtos.map(p=>'<tr><td class="destaque-td">'+peca(p)+'</td><td data-rotulo="Código"><span class="codigo">'+esc(p.codigo)+'</span></td><td data-rotulo="Saldo">'+qtd(p.saldo)+'</td><td data-rotulo="Situação">'+situ(p)+'</td><td class="acoes-td"><div class="acao">'+botao('Detalhes','detalhes','suave',p.codigo)+'</div></td></tr>').join('')+'</tbody></table><div class="fim-lista">Cada código identifica uma combinação de peça, tamanho e cor.</div>':
    filtrado?vazio('busca','Nenhuma peça encontrada','Confira o código ou altere o filtro de situação.',botao('Ver todos os produtos','todos')):
    vazio('tag','Seu catálogo começa com uma peça','Cadastre a primeira variação com código, tamanho e cor. Para ensaiar a apresentação, você também pode carregar cinco peças fictícias.',botao('Cadastrar primeira peça','novo','suave')+' '+botao('Usar peças de exemplo','exemplos'));
  conteudo.innerHTML='<section class="painel"><div class="cab"><h2>Catálogo <span class="total">'+fmt(produtos.length)+'</span></h2>'+botao(icon('plus')+' Novo produto','novo','prim')+'</div><div class="controles">'+pesquisa('busca-prod',codigoProdutos)+abaStatus()+'</div>'+miolo+'</section>';
}
function historico() {
  const miolo=movimentos.length?'<table class="tabela"><caption class="sr">Histórico do mais recente para o mais antigo</caption><thead><tr><th>Data e hora</th><th>Peça</th><th>Movimentação</th><th>Quantidade</th></tr></thead><tbody>'+movimentos.map(m=>'<tr><td data-rotulo="Data e hora">'+esc(stamp.format(new Date(m.instante)))+'</td><td class="destaque-td"><strong class="texto">'+esc(m.nome)+'</strong><small class="detalhe codigo">'+esc(m.codigo)+'</small></td><td data-rotulo="Movimentação"><span class="chip '+m.tipo+'">'+nomes[m.tipo]+(m.inicial?' inicial':'')+'</span></td><td data-rotulo="Quantidade"><span class="saldo">'+(m.tipo==='entrada'?'+':'−')+fmt(m.quantidade)+'</span><span class="unid"> un.</span></td></tr>').join('')+'</tbody></table><div class="fim-lista">Do mais recente ao mais antigo · Horário local do navegador.</div>':
    vazio('hist',codigoHistorico?'Nenhum registro para esse código':'Ainda não há movimentações',codigoHistorico?'Confira o código. Uma peça cadastrada com saldo zero só aparece após a primeira movimentação.':'Entradas, saídas e vendas aparecerão aqui depois da confirmação.',codigoHistorico?botao('Limpar busca','limpar'):'');
  conteudo.innerHTML='<section class="painel"><div class="cab"><h2>Movimentações registradas <span class="total">'+fmt(movimentos.length)+'</span></h2></div><div class="controles">'+pesquisa('busca-hist',codigoHistorico)+'</div>'+miolo+'</section>';
}
const campo=(id,rot,val='',max=50,extra='')=>'<div class="campo"><label for="'+id+'">'+rot+'</label><input id="'+id+'" name="'+id+'" required maxlength="'+max+'" value="'+esc(val)+'" '+extra+'></div>';
const erroForm='<p data-erro role="alert" tabindex="-1" class="aviso erro" hidden></p>';
function mostrarDialogo(titulo,html,alvo) {
  if(!janela.open)ultimoFoco=document.activeElement;
  $('#titulo-janela').textContent=titulo;caixa.innerHTML=html;
  if(!janela.open)janela.showModal();(alvo?caixa.querySelector(alvo):$('#fechar'))?.focus();
}
function editar(p=null){
  produtoDialogo=p;const edit=!!p;
  mostrarDialogo(edit?'Editar produto':'Novo produto','<form id="produto-form">'+erroForm+'<div class="form-grid">'+campo('codigo','Código',p?.codigo,32,edit?'readonly':'pattern="[A-Za-z0-9_\\-]{1,32}" title="Letras, números, hífen ou sublinhado" placeholder="Ex.: CAM-001"')+campo('tamanho','Tamanho',p?.tamanho,20,'placeholder="Ex.: M"')+'<div class="largo">'+campo('nome','Nome da peça',p?.nome,100,'placeholder="Ex.: Camiseta básica"')+'</div>'+campo('categoria','Categoria',p?.categoria,50,'placeholder="Ex.: Camisetas"')+campo('cor','Cor',p?.cor,50,'placeholder="Ex.: Areia"')+(edit?'<p class="aviso-linha largo">O código é fixo. Para mudar o saldo, registre uma movimentação.</p>':'<div class="campo largo"><label for="inicial">Quantidade inicial</label><input id="inicial" name="inicial" type="number" inputmode="numeric" min="0" step="1" max="9007199254740991" value="0" required><small>Com saldo acima de zero, o sistema registra uma entrada inicial.</small></div>')+'</div><div class="grupo-botoes">'+botao('Cancelar','fechar')+'<button class="botao prim" type="submit">'+(edit?'Salvar alterações':'Cadastrar produto')+'</button></div></form>',edit?'#nome':'#codigo');
}
function detalhes(p){
  produtoDialogo=p;
  mostrarDialogo('Detalhes da peça','<div class="aviso-linha">'+situ(p)+'<span class="codigo">'+esc(p.codigo)+'</span></div><h3 class="nome-ficha">'+esc(p.nome)+'</h3><dl class="info"><div><dt>Categoria</dt><dd>'+esc(p.categoria)+'</dd></div><div><dt>Saldo atual</dt><dd>'+qtd(p.saldo)+'</dd></div><div><dt>Tamanho</dt><dd>'+esc(p.tamanho)+'</dd></div><div><dt>Cor</dt><dd>'+esc(p.cor)+'</dd></div></dl><div class="grupo-botoes">'+botao('Ver histórico','ir-hist','',p.codigo)+(p.ativo?botao('Movimentar','ir-mov','prim',p.codigo):'')+'</div><div class="grupo-botoes abaixo">'+botao('Editar dados','editar','suave',p.codigo)+botao(p.ativo?'Inativar produto':'Reativar produto','situacao','',p.codigo)+'</div>');
}
function confirmarStatus(p){
  produtoDialogo=p;const verbo=p.ativo?'Inativar':'Reativar';
  mostrarDialogo(verbo+' produto?','<form id="status-form">'+erroForm+'<p><strong>'+esc(p.nome)+'</strong> · <span class="codigo">'+esc(p.codigo)+'</span></p><p>'+(p.ativo?'O saldo e o histórico serão preservados. Novas movimentações ficam bloqueadas até a reativação.':'A peça voltará a aceitar entradas, saídas e vendas. O saldo e o histórico serão preservados.')+'</p><div class="grupo-botoes">'+botao('Cancelar','fechar')+'<button type="submit" class="botao prim">Confirmar '+(p.ativo?'inativação':'reativação')+'</button></div></form>');
}
function telaMov(){
  let ativos=produtos.filter(p=>p.ativo);
  if(!ativos.length){conteudo.innerHTML='<section class="painel">'+vazio('mov','Nenhuma peça ativa para movimentar','Cadastre uma peça ou reative um produto no catálogo.',botao('Abrir catálogo','todos','prim'))+'</section>';return;}
  const ok=ativos.some(p=>p.codigo===escolhido);
  conteudo.innerHTML='<div class="mov-grid"><section class="painel bloco"><h2>Registrar movimentação</h2><form id="mov-form">'+erroForm+'<div class="form-grid"><div class="campo largo"><label for="produto-mov">Produto ativo</label><input id="produto-mov" name="codigo" list="opcoes" autocomplete="off" placeholder="Digite ou selecione o código" maxlength="32" required value="'+esc(ok?escolhido:'')+'"><datalist id="opcoes">'+ativos.map(p=>'<option value="'+esc(p.codigo)+'">'+esc(p.nome)+' · '+esc(p.tamanho)+' · '+esc(p.cor)+'</option>').join('')+'</datalist><small>Use o código exato da variação de tamanho e cor.</small></div><fieldset class="largo"><legend>Tipo de movimentação</legend><div class="tipos">'+['entrada','saida','venda'].map((t,i)=>'<label><input type="radio" name="tipo" value="'+t+'" '+(!i?'checked':'')+'>'+nomes[t]+'</label>').join('')+'</div></fieldset><div class="campo"><label for="qt">Quantidade</label><input type="number" name="quantidade" id="qt" value="1" required min="1" max="9007199254740991" step="1" inputmode="numeric"></div></div><div id="previsao" class="resumo" aria-live="polite"></div><div class="grupo-botoes"><button class="botao prim" type="submit">Confirmar movimentação</button></div></form></section><aside class="painel bloco ficha" id="ficha" aria-label="Peça selecionada"></aside></div>';
  previa();
}
function previa() {
  const f=$('#mov-form');if(!f)return;
  const p=produtos.find(p=>p.ativo&&p.codigo===f.elements.codigo.value.trim().toUpperCase());
  const n=f.elements.quantidade.valueAsNumber,sg=f.elements.tipo.value==='entrada'?1:-1;
  $('#ficha').innerHTML=p?'<span class="mini">PEÇA SELECIONADA</span><h2>'+esc(p.nome)+'</h2><p class="codigo">'+esc(p.codigo)+'</p><p>Categoria: '+esc(p.categoria)+'<br>Tamanho: '+esc(p.tamanho)+' · Cor: '+esc(p.cor)+'</p><hr><div class="detalhe">Saldo atual</div><div class="saldo-grande">'+fmt(p.saldo)+' <small>un.</small></div>':'<span class="mini">FICHA DA PEÇA</span><h2>Saldo atual</h2><p>Selecione um código para conferir a peça e o saldo antes de confirmar.</p>';
  $('#previsao').textContent=!p?'Nenhuma movimentação foi gravada.':!Number.isSafeInteger(n)||n<1?'Informe uma quantidade inteira positiva.':p.saldo+sg*n<0?'Saldo insuficiente: estão disponíveis '+fmt(p.saldo)+' unidades.':!Number.isSafeInteger(p.saldo+sg*n)?'Quantidade acima do limite.':'Após a confirmação: '+fmt(p.saldo)+' → '+fmt(p.saldo+sg*n)+' unidades.';
}
async function recarregar(){
  const n=++carga;const rota=lerRota();pagina=rota.p;
  if(pagina==='historico')codigoHistorico=rota.q.get('codigo')||'';
  if(pagina==='movimentacoes'&&rota.q.has('codigo'))escolhido=rota.q.get('codigo')||'';
  const [k,t,d]=conf[pagina];$('#chapeu').textContent=k;$('#titulo').textContent=t;$('#subtitulo').textContent=d;document.title='LUME Stock · '+t;
  document.querySelectorAll('[data-nav]').forEach(a=>a.dataset.nav===pagina?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
  toast(avisoPendente);avisoPendente='';conteudo.setAttribute('aria-busy','true');conteudo.innerHTML='<p class="carregar">Carregando…</p>';
  try{
    const q=new URLSearchParams();
    if(pagina==='historico'){if(codigoHistorico)q.set('codigo',codigoHistorico);const result=await api('movimentos?'+q);if(n!==carga)return;movimentos=result;historico();}
    else {if(pagina==='produtos'){if(codigoProdutos)q.set('codigo',codigoProdutos);q.set('status',filtroStatus);}else q.set('status','ativos');
      const result=await api('produtos?'+q);if(n!==carga)return;produtos=result;pagina==='produtos'?tabelaProdutos():telaMov();}
  }catch(e){if(n===carga){toast(e.message,true);conteudo.innerHTML='<section class="painel">'+vazio('hist','Não foi possível carregar os dados','Tente novamente ou limpe o filtro de busca.',botao('Tentar novamente','tentar')+' '+botao('Limpar filtro','limpar'))+'</section>';}}
  finally{if(n===carga)conteudo.setAttribute('aria-busy','false');}
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-acao],[data-status]');if(!b||gravando)return;
  if(b.dataset.status){filtroStatus=b.dataset.status;recarregar();return;}
  const a=b.dataset.acao,c=b.dataset.codigo,p=produtos.find(x=>x.codigo===c);
  if(a==='exemplos')mostrarDialogo('Carregar peças de exemplo?','<form id="exemplos-form">'+erroForm+'<p>O sistema cadastrará cinco peças fictícias e as respectivas entradas iniciais neste estoque. Esta opção só funciona se o catálogo estiver vazio.</p><div class="grupo-botoes">'+botao('Cancelar','fechar')+'<button type="submit" class="botao prim">Carregar exemplos</button></div></form>');
  else if(a==='novo')editar();else if(a==='detalhes'&&p)detalhes(p);else if(a==='editar'&&p)editar(p);
  else if(a==='situacao'&&p)confirmarStatus(p);else if(a==='fechar')janela.close();
  else if(a==='ir-hist'||a==='ir-mov'){janela.close();ir(a==='ir-hist'?'historico':'movimentacoes',c);}
  else if(a==='todos'){codigoProdutos='';filtroStatus='todos';ir('produtos');}
  else if(a==='limpar'){if(pagina==='historico'){codigoHistorico='';ir('historico');}else{codigoProdutos='';recarregar();}}
  else if(a==='tentar')recarregar();
});
$('.skip').addEventListener('click',e=>{e.preventDefault();$('#principal').focus();});
document.addEventListener('input',e=>{
  const f=e.target.closest('form');
  if(f){toast('');const er=f.querySelector('[data-erro]');if(er)er.hidden=true;}
  if(f?.id==='mov-form')previa();
});
document.addEventListener('submit',async e=>{
  const f=e.target;if(!(f instanceof HTMLFormElement))return;e.preventDefault();if(gravando)return;const dados=Object.fromEntries(new FormData(f));
  if(f.id.startsWith('busca-')){const q=dados.codigo.trim().toUpperCase();if(pagina==='historico'){codigoHistorico=q;ir('historico',q);}else{codigoProdutos=q;recarregar();}return;}
  gravando=true;toast('');const b=f.querySelector('button[type=submit]');if(b)b.disabled=true;const er=f.querySelector('[data-erro]');if(er)er.hidden=true;
  try{
    if(f.id==='exemplos-form'){await api('exemplos','POST',{confirmar:true});avisoPendente='Cinco peças de exemplo cadastradas.';janela.close();}
    else if(f.id==='produto-form'){const p=produtoDialogo;
      if(p){delete dados.codigo;await api('produtos/'+encodeURIComponent(p.codigo),'PUT',dados);}
      else{dados.inicial=Number(dados.inicial);await api('produtos','POST',dados);codigoProdutos='';filtroStatus='todos';}
      avisoPendente=p?'Dados do produto atualizados.':'Produto '+dados.codigo.trim().toUpperCase()+' cadastrado.';janela.close();
    }else if(f.id==='status-form'){const p=produtoDialogo;await api('produtos/'+encodeURIComponent(p.codigo)+'/situacao','PATCH',{ativo:!p.ativo});avisoPendente=p.ativo?'Produto inativado. O histórico foi preservado.':'Produto reativado.';janela.close();
    }else if(f.id==='mov-form'){const p=await api('movimentos','POST',{...dados,quantidade:Number(dados.quantidade)});escolhido=p.codigo;avisoPendente='Movimentação registrada. Novo saldo de '+p.codigo+': '+fmt(p.saldo)+' un.';}
    await recarregar();if(!aviso.hidden)aviso.focus();
  }catch(err){mensagemForm(f,err);}finally{gravando=false;if(b)b.disabled=false;}
});
$('#fechar').addEventListener('click',()=>{if(!gravando)janela.close();});
janela.addEventListener('cancel',e=>{if(gravando)e.preventDefault();});
janela.addEventListener('close',()=>{if(ultimoFoco?.isConnected)ultimoFoco.focus();});
window.addEventListener('hashchange',()=>{if(janela.open)janela.close();recarregar();});recarregar();
