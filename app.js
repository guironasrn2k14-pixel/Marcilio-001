'use strict';
const $=s=>document.querySelector(s),CHAVE='cofre-pessoal';
const brl=c=>(c/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const dataBR=d=>d.split('-').reverse().join('/');
const hoje=()=>{const d=new Date();return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)};
const inteiro=v=>Number.isSafeInteger(v)&&v>0;
let db={meta:200000,som:true,itens:[]},podeSalvar=true,ocupado=false,audio,acao;
try{const t=localStorage.getItem(CHAVE);if(t){const d=JSON.parse(t);
  if(!inteiro(d.meta)||!Array.isArray(d.itens)||!d.itens.every(x=>inteiro(x.valor)&&/^\d{4}-\d{2}-\d{2}$/.test(x.data)))throw 0;db=d;}}
catch(e){podeSalvar=false}
function mostrarData(){$('#diaBR').textContent=dataBR($('#dia').value||hoje())}
function render(){
  const total=db.itens.reduce((s,x)=>s+x.valor,0);
  $('#total').textContent=brl(total);
  $('#som').textContent=db.som?'Som ligado':'Som desligado';
  $('#hist').innerHTML=db.itens.map((x,i)=>({x,i})).sort((a,b)=>b.x.data.localeCompare(a.x.data)||b.i-a.i).map(({x,i})=>`<li><span>${dataBR(x.data)}</span><b>+ ${brl(x.valor)}</b><button data-i="${i}" data-a="editar">Editar</button><button data-i="${i}" data-a="excluir">Excluir</button></li>`).join('')||'<li>Nenhum depósito ainda. Acione a chave.</li>';
}
function salvar(){render();try{if(!podeSalvar)throw 0;localStorage.setItem(CHAVE,JSON.stringify(db))}catch(e){$('#led').textContent='ERRO AO SALVAR'}}
function clique(freq,dur,vol){
  if(!db.som)return;
  try{audio=audio||new (window.AudioContext||window.webkitAudioContext)();audio.resume();
    const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime;
    o.type='square';o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(freq/4,t+dur);
    g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);
    o.connect(g).connect(audio.destination);o.start(t);o.stop(t+dur);}catch(e){}
}
$('#chave').onclick=()=>{
  if(ocupado)return;if($('#dia').value>hoje())$('#dia').value=hoje();ocupado=true;
  $('#chave').classList.add('on');$('#led').textContent='ATIVO';$('#led').className='on';
  clique(900,.06,.35);if(navigator.vibrate)navigator.vibrate(30);
  db.itens.push({valor:10000,data:$('#dia').value||hoje()});salvar();$('#dia').value=hoje();mostrarData();
  setTimeout(()=>{$('#chave').classList.remove('on');$('#led').className='';if($('#led').textContent==='ATIVO')$('#led').textContent='PRONTO';clique(300,.12,.12);ocupado=false},750);
};
function abrir(titulo,botao,{texto='',valor,data},fn){
  acao=fn;$('#titulo').textContent=titulo;$('#ok').textContent=botao;$('#texto').textContent=texto;$('#erro').textContent='';
  $('#lv').hidden=valor===undefined;$('#ld').hidden=data===undefined;
  $('#valor').value=valor?(valor/100).toFixed(2).replace('.',','):'';$('#data').value=data||'';$('#dlg').showModal();
}
$('#form').onsubmit=e=>{
  e.preventDefault();const t=$('#valor').value.trim();let v=0,d=$('#data').value;
  if(!$('#lv').hidden){
    if(/^(\d{1,3}(\.\d{3})+|\d+)(,\d{1,2})?$/.test(t))v=Math.round(Number(t.replace(/\./g,'').replace(',','.'))*100);
    if(!inteiro(v)){$('#erro').textContent='Informe um valor como 1.500,00.';return}
  }
  if(!$('#ld').hidden&&!d){$('#erro').textContent='Escolha a data.';return}
  acao(v,d);$('#dlg').close();salvar();
};
$('#cancelar').onclick=()=>$('#dlg').close();
$('#hist').onclick=e=>{
  const {a,i}=e.target.dataset;if(!a)return;const x=db.itens[i];
  if(a==='editar')abrir('Editar depósito','Salvar',x,(v,d)=>Object.assign(x,{valor:v,data:d}));
  else abrir('Excluir depósito?','Excluir',{texto:`${brl(x.valor)} em ${dataBR(x.data)}`},()=>db.itens.splice(i,1));
};
$('#som').onclick=()=>{db.som=!db.som;salvar()};
$('#dia').value=$('#dia').max=hoje();render();mostrarData();
$('#dia').onchange=mostrarData;$('#dia').onclick=e=>{try{e.target.showPicker()}catch(err){}};
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('./sw.js');
if(!podeSalvar)$('#led').textContent='DADOS ILEGÍVEIS';
