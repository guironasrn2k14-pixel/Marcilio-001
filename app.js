'use strict';
const CHAVE='marcilio-001';
const CATS={despesa:['Alimentação','Moradia','Transporte','Saúde','Lazer','Educação','Contas','Outros'],receita:['Salário','Entregas','Poker','Freelance','Outros']};
const FORMAS=['Pix','Cartão de Crédito','Débito','Dinheiro','Boleto'];
const CORES=['#8ab4ff','#46d39a','#f4c04e','#ff7575','#c49bff','#4fd0e0','#ff9f68','#9aa5b1'];
const $=s=>document.querySelector(s);
const brl=c=>(c/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const dataBR=iso=>iso.split('-').reverse().join('/');
const esc=s=>String(s).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const soma=a=>a.reduce((t,x)=>t+x.valor,0);
const novoId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);

function lerData(txt){
  const m=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(txt.trim());if(!m)return null;
  const [,d,mes,a]=m.map(Number),dt=new Date(a,mes-1,d);
  return a>=2000&&dt.getMonth()===mes-1&&dt.getDate()===d?`${m[3]}-${m[2]}-${m[1]}`:null;
}
function lerValor(txt){
  const t=txt.replace(/R\$|\s/g,'');
  if(!/^(\d{1,3}(\.\d{3})+|\d+)(,\d{1,2})?$/.test(t))return null;
  const c=Math.round(Number(t.replace(/\./g,'').replace(',','.'))*100);
  return c>0&&Number.isSafeInteger(c)?c:null;
}
function valido(d){
  return !!d&&Array.isArray(d.itens)&&!!d.metas&&typeof d.metas==='object'&&
    Object.values(d.metas).every(v=>Number.isSafeInteger(v)&&v>0)&&
    d.itens.every(x=>x&&/^[a-z0-9]+$/.test(x.id)&&typeof x.desc==='string'&&x.desc.trim()&&
      Number.isSafeInteger(x.valor)&&x.valor>0&&CATS.hasOwnProperty(x.tipo)&&CATS[x.tipo].includes(x.cat)&&
      FORMAS.includes(x.forma)&&['Pago','Pendente'].includes(x.status)&&
      typeof x.data==='string'&&lerData(dataBR(x.data))===x.data);
}

let db={itens:[],metas:{},tema:'escuro'},editando=null,bloqueado=false;
try{
  const bruto=localStorage.getItem(CHAVE);
  if(bruto){const d=JSON.parse(bruto);if(!valido(d))throw new Error('inválido');db=d;}
}catch(e){bloqueado=true;}
const hoje=new Date();let ref=new Date(hoje.getFullYear(),hoje.getMonth(),1);
const chaveMes=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
const doMes=m=>db.itens.filter(x=>x.data.startsWith(m));
const porTipo=(a,t)=>a.filter(x=>x.tipo===t);

let timer;
function toast(msg){$('#toast').textContent=msg;clearTimeout(timer);timer=setTimeout(()=>$('#toast').textContent='',3500);}
function salvar(msg){
  render();
  try{if(bloqueado)throw 0;localStorage.setItem(CHAVE,JSON.stringify(db));toast(msg);}
  catch(e){toast('Não foi possível salvar neste navegador.');}
}

function render(){
  document.documentElement.dataset.tema=db.tema==='claro'?'claro':'escuro';
  const m=chaveMes(ref),itens=doMes(m),rec=soma(porTipo(itens,'receita')),desp=porTipo(itens,'despesa'),gasto=soma(desp);
  const ate=db.itens.filter(x=>x.status==='Pago'&&x.data.slice(0,7)<=m);
  const saldo=soma(porTipo(ate,'receita'))-soma(porTipo(ate,'despesa'));
  const eco=rec?Math.round((rec-gasto)/rec*100):null;
  $('#mes').textContent=ref.toLocaleDateString('pt-BR',{month:'long',year:'numeric'});
  const card=(n,v,c)=>`<div><small>${n}</small><b class="${c}">${v}</b></div>`;
  $('#cards').innerHTML=card('Saldo atual',brl(saldo),saldo<0?'ruim':'ok')+card('Receitas',brl(rec),'ok')+card('Despesas',brl(gasto),'ruim')+card('Economia do mês',eco===null?'sem receita':eco+'%',eco<0?'ruim':'ok');

  const porCat=CATS.despesa.map((c,i)=>({c,cor:CORES[i],v:soma(desp.filter(x=>x.cat===c))}));
  let ac=0;
  const fatias=porCat.filter(p=>p.v).map(p=>`${p.cor} ${ac/gasto*100}% ${(ac+=p.v)/gasto*100}%`);
  $('#rosca').innerHTML=gasto?`<div class="rosca" style="background:conic-gradient(${fatias})"></div>`+porCat.filter(p=>p.v).map(p=>`<div class="leg"><span><i style="background:${p.cor}"></i>${p.c} (${Math.round(p.v/gasto*100)}%)</span><span>${brl(p.v)}</span></div>`).join(''):'<p>Nenhuma despesa neste mês.</p>';

  const meses=[5,4,3,2,1,0].map(n=>{const d=new Date(ref.getFullYear(),ref.getMonth()-n,1),a=doMes(chaveMes(d));return{n:d.toLocaleDateString('pt-BR',{month:'short'}),r:soma(porTipo(a,'receita')),d:soma(porTipo(a,'despesa'))};});
  const max=Math.max(1,...meses.flatMap(x=>[x.r,x.d]));
  const barra=(v,cor,n)=>`<span style="height:${v/max*100}%;background:var(--${cor})" title="${n}: ${brl(v)}"></span>`;
  $('#barras').innerHTML=`<div class="barras">${meses.map(x=>`<div><div class="par">${barra(x.r,'ok','Receitas')}${barra(x.d,'ruim','Despesas')}</div>${x.n}</div>`).join('')}</div><p><span class="ok">■ Receitas</span> <span class="ruim">■ Despesas</span></p>`;

  $('#metas').innerHTML=porCat.filter(p=>db.metas[p.c]).map(p=>{const lim=db.metas[p.c],r=p.v/lim;
    return `<div class="${r>1?'ruim':''}">${p.c}: ${brl(p.v)} de ${brl(lim)} (${Math.round(r*100)}%)${r>1?' Limite ultrapassado':r>=.8?' Atenção':''}<progress class="${r>1?'vermelho':r>=.8?'amarelo':''}" max="${lim}" value="${Math.min(p.v,lim)}"></progress></div>`;}).join('')||'<p>Defina um limite para acompanhar seus gastos.</p>';

  const q=$('#busca').value.trim().toLocaleLowerCase('pt-BR'),t=$('#fTipo').value,c=$('#fCat').value,s=$('#fStatus').value;
  const vis=itens.filter(x=>x.desc.toLocaleLowerCase('pt-BR').includes(q)&&(!t||x.tipo===t)&&(!c||x.cat===c)&&(!s||x.status===s)).sort((a,b)=>b.data.localeCompare(a.data));
  $('#lista').innerHTML=vis.map(x=>`<li><div>${esc(x.desc)}<small>${dataBR(x.data)}, ${x.cat}, ${x.forma}, ${x.status}${x.serie?', fixo':''}</small></div><div><b class="${x.tipo==='receita'?'ok':'ruim'}">${x.tipo==='receita'?'+':'−'} ${brl(x.valor)}</b><div data-id="${x.id}"><button data-a="editar">Editar</button> <button data-a="duplicar">Duplicar</button> <button data-a="excluir">Excluir</button></div></div></li>`).join('')||`<li>${itens.length?'Nada encontrado com esses filtros.':'Nenhum lançamento neste mês. Toque em “Novo lançamento”.'}</li>`;
}

const f=$('#form').elements;
const opcoes=a=>a.map(c=>`<option>${c}</option>`).join('');
function abrir(x){
  editando=x?x.id:null;$('#form').reset();$('#erro').textContent='';
  $('#titulo').textContent=x?'Editar lançamento':'Novo lançamento';
  f.tipo.value=x?x.tipo:'despesa';f.cat.innerHTML=opcoes(CATS[f.tipo.value]);
  const h=new Date(),base=chaveMes(ref)===chaveMes(h)?h:ref;
  f.data.value=x?dataBR(x.data):dataBR(`${chaveMes(base)}-${String(base.getDate()).padStart(2,'0')}`);
  if(x){f.desc.value=x.desc;f.valor.value=(x.valor/100).toFixed(2).replace('.',',');f.cat.value=x.cat;f.forma.value=x.forma;f.status.value=x.status;}
  $('.fixo').hidden=!!x;$('#dlg').showModal();
}
f.tipo.onchange=()=>f.cat.innerHTML=opcoes(CATS[f.tipo.value]);
f.data.oninput=e=>{if(e.inputType&&e.inputType.startsWith('delete'))return;const n=f.data.value.replace(/\D/g,'').slice(0,8);f.data.value=[n.slice(0,2),n.slice(2,4),n.slice(4)].filter(Boolean).join('/');};
$('#form').onsubmit=e=>{
  e.preventDefault();
  const desc=f.desc.value.trim(),valor=lerValor(f.valor.value),data=lerData(f.data.value);
  const erro=!desc?'Preencha a descrição.':!valor?'Informe um valor maior que zero, como 1.234,56.':!data?'Informe uma data válida (DD/MM/AAAA).':'';
  if(erro){$('#erro').textContent=erro;return;}
  const x={desc,valor,data,tipo:f.tipo.value,cat:f.cat.value,forma:f.forma.value,status:f.status.value};
  if(editando)Object.assign(db.itens.find(i=>i.id===editando),x);
  else if(f.fixo.checked){
    const serie=novoId(),[a,m,d]=data.split('-').map(Number);
    for(let n=0;n<12;n++){
      const ini=new Date(a,m-1+n,1),dia=Math.min(d,new Date(a,m+n,0).getDate());
      db.itens.push({...x,id:novoId(),serie,data:`${chaveMes(ini)}-${String(dia).padStart(2,'0')}`,status:n?'Pendente':x.status});
    }
  }else db.itens.push({...x,id:novoId()});
  ref=new Date(+data.slice(0,4),+data.slice(5,7)-1,1);
  $('#dlg').close();salvar('Lançamento salvo.');
};
$('#lista').onclick=e=>{
  const a=e.target.dataset.a;if(!a)return;
  const x=db.itens.find(i=>i.id===e.target.parentElement.dataset.id);
  if(a==='editar')abrir(x);
  else if(a==='duplicar'){const {serie,...copia}=x;db.itens.push({...copia,id:novoId(),status:'Pendente'});salvar('Lançamento duplicado como pendente.');}
  else if(confirm(`Excluir “${x.desc}”?`)){
    const todos=x.serie&&confirm('É um lançamento fixo. Excluir também os dos próximos meses?\nOK: este e os próximos. Cancelar: só este.');
    db.itens=db.itens.filter(i=>i.id!==x.id&&!(todos&&i.serie===x.serie&&i.data>x.data));
    salvar('Lançamento excluído.');
  }
};

$('#abrirMetas').onclick=()=>{
  $('#erroMetas').textContent='';
  $('#camposMetas').innerHTML=CATS.despesa.map(c=>`<label>${c}<input name="${c}" inputmode="decimal" placeholder="sem limite" value="${db.metas[c]?(db.metas[c]/100).toFixed(2).replace('.',','):''}"></label>`).join('');
  $('#dlgMetas').showModal();
};
$('#formMetas').onsubmit=e=>{
  e.preventDefault();const metas={};
  for(const c of CATS.despesa){
    const t=e.target.elements[c].value.trim();if(!t)continue;
    const v=lerValor(t);if(!v){$('#erroMetas').textContent=`Valor inválido em ${c}.`;return;}
    metas[c]=v;
  }
  db.metas=metas;$('#dlgMetas').close();salvar('Metas salvas.');
};

function baixar(nome,texto,tipo){
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([texto],{type:tipo}));a.download=nome;
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
$('#csv').onclick=()=>{
  const cel=v=>`"${String(v).replace(/^[=+\-@\t\r]/,"'$&").replace(/"/g,'""')}"`;
  const linhas=[['Data','Descrição','Tipo','Categoria','Forma de pagamento','Status','Valor (R$)'],...[...db.itens].sort((a,b)=>a.data.localeCompare(b.data)).map(x=>[dataBR(x.data),x.desc,x.tipo==='receita'?'Receita':'Despesa',x.cat,x.forma,x.status,(x.valor/100).toFixed(2).replace('.',',')])];
  baixar('marcilio-001.csv','\ufeff'+linhas.map(l=>l.map(cel).join(';')).join('\r\n'),'text/csv;charset=utf-8');
};
$('#exportar').onclick=()=>baixar(`marcilio-001-backup-${new Date().toLocaleDateString('pt-BR').replace(/\//g,'-')}.json`,JSON.stringify(db),'application/json');
$('#importar').onclick=()=>$('#arquivo').click();
$('#arquivo').onchange=async e=>{
  const arq=e.target.files[0];e.target.value='';if(!arq)return;
  try{
    const d=JSON.parse(await arq.text());if(!valido(d))throw 0;
    if(!confirm('Importar o backup substitui todos os dados atuais. Continuar?'))return;
    db=d;bloqueado=false;salvar('Backup importado.');
  }catch(err){toast('Arquivo de backup inválido.');}
};

$('#novo').onclick=()=>abrir();
$('#tema').onclick=()=>{db.tema=db.tema==='claro'?'escuro':'claro';salvar('Tema alterado.');};
const mudarMes=n=>{ref=new Date(ref.getFullYear(),ref.getMonth()+n,1);render();};
$('#ant').onclick=()=>mudarMes(-1);$('#prox').onclick=()=>mudarMes(1);
document.querySelectorAll('[data-fechar]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
$('#fCat').innerHTML='<option value="">Todas as categorias</option>'+opcoes([...new Set([...CATS.despesa,...CATS.receita])]);
['busca','fTipo','fCat','fStatus'].forEach(id=>$('#'+id).oninput=render);
render();
if(bloqueado)toast('Dados salvos ilegíveis ou bloqueados. Nada será sobrescrito.');
