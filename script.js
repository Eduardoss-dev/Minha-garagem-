
(function(){
"use strict";
const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const S={estado:null,abast:[],serv:[],pronto:{},modo:"",aba:"manut",calc:{g:"",e:""},visto:[0,0]};
let store=null,downloads=null; let baseMotos=[]; const ficha=(modelo,ano)=>baseMotos.find(x=>x.modelo===modelo)?.fichas.find(x=>x.ano===Number(ano)); const manual=modelo=>baseMotos.find(x=>x.modelo===modelo)?.manual;

/* datas e números no formato brasileiro */
const hoje=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};
const utc=s=>{const [a,m,d]=String(s).split("-").map(Number);return Date.UTC(a,m-1,d)};
const dias=(a,b)=>Math.round((utc(b)-utc(a))/864e5);
const dataBR=s=>String(s).split("-").reverse().join("/");
const num=n=>Math.round(n).toLocaleString("pt-BR");
const dec=(n,c=1)=>n.toLocaleString("pt-BR",{minimumFractionDigits:c,maximumFractionDigits:c});
const reais=n=>(Number(n)||0).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const lerKm=s=>Number(String(s).replace(/\D/g,""))||0;
const lerDec=s=>{s=String(s).trim().replace(/[^\d.,]/g,"");if(s.includes(","))s=s.replace(/\./g,"").replace(",",".");return Number(s)||0};
const NOMES={gasolina:"Gasolina",etanol:"Etanol",mistura:"Mistura"};

/* plano de manutenção: manual Honda NXR150 Bros Mix */
function plano(){
 if(!original()) return ["Óleo do motor","Corrente","Pneus","Revisão geral","Filtro de ar","Freios","Vela","Fluido de freio"].map((nome,i)=>({id:"custom"+i,nome,dica:"Configure conforme o manual do seu modelo.",...(ficha(moto().modelo,moto().ano)?.manut||[]).find(x=>x.id==="custom"+i)}));
  const v=S.estado.versao;
  const base=[
    {id:"oleo",nome:"Trocar óleo do motor",dica:"1,0 litro de 20W-50 4T",km:4000,dias:365},
    {id:"corrente",nome:"Ajustar e lubrificar a corrente",dica:"Folga de 20 a 30 mm",km:1000},
    {id:"pneus",nome:"Calibrar e olhar os pneus",dica:"Frente 22 psi. Atrás 22 psi, ou 29 com garupa",km:1000,dias:7},
    {id:"revisao",nome:"Revisão geral",dica:"Válvulas, acelerador, embreagem, suspensão, rodas, farol, escapamento, respiro do motor",km:4000},
    {id:"ar_limpar",nome:"Limpar filtro de ar",dica:"Antes disso se rodar muito em terra ou poeira",km:4000},
    {id:"freio",nome:v==="ESD"?"Olhar pastilhas, sapatas e nível do fluido":"Olhar sapatas de freio",dica:"Antes disso se rodar na terra ou na chuva",km:4000},
    {id:"vela",nome:"Trocar vela",dica:"NGK CPR8EA-9",km:8000},
    {id:"parafusos",nome:"Reapertar porcas e parafusos",dica:"Fixações em geral",km:8000},
    {id:"ar_trocar",nome:"Trocar filtro de ar",dica:"",km:12000},
    {id:"filtro_comb",nome:"Trocar filtro de combustível",dica:"",km:12000},
    {id:"filtro_oleo",nome:"Limpar tela e filtro centrífugo de óleo",dica:"",km:12000},
    {id:"direcao",nome:"Lubrificar coluna de direção",dica:"",km:12000}
  ];
  if(v==="ESD")base.splice(6,0,{id:"fluido",nome:"Trocar fluido de freio",dica:"DOT 4, embalagem lacrada",dias:730});
  return base;
}
function intervalo(it){
  const a=(S.estado.ajustes||{})[it.id];
  return a?{km:Number(a.km)||0,dias:Number(a.dias)||0}:{km:it.km||0,dias:it.dias||0};
}
function kmPorDia(){
  const h=hoje();
  const p=[...(S.estado.leituras||[]),...S.abast,...S.serv]
    .filter(r=>r.data&&r.km>0&&r.km<=S.estado.km&&dias(r.data,h)>=0&&dias(r.data,h)<=120)
    .sort((a,b)=>a.data<b.data?-1:a.data>b.data?1:a.km-b.km);
  if(p.length<2)return null;
  const a=p[0],b=p[p.length-1],n=dias(a.data,b.data);
  return n>=7&&b.km>a.km?(b.km-a.km)/n:null;
}
function situacao(it,ritmo){
  const regs=S.serv.filter(s=>s.item===it.id);
  const i=intervalo(it);
  if(!i.km&&!i.dias)return{nivel:"sem",ordem:2,uso:0,texto:"Sem intervalo",detalhe:"Configure conforme o manual"};
  if(!regs.length)return{nivel:"sem",ordem:2,uso:0,texto:"Sem registro",detalhe:"Informe a última vez que foi feito"};
  const u=regs.reduce((a,b)=>b.data>a.data||(b.data===a.data&&b.km>a.km)?b:a);
  const kr=i.km?u.km+i.km-S.estado.km:null;
  const dr=i.dias?i.dias-dias(u.data,hoje()):null;
  const uso=Math.max(i.km?1-kr/i.km:0,i.dias?1-dr/i.dias:0);
  const vencido=(kr!==null&&kr<=0)||(dr!==null&&dr<=0);
  const perto=(kr!==null&&kr<=i.km*0.15)||(dr!==null&&dr<=Math.min(30,Math.ceil(i.dias*0.2)));
  const partes=[];
  if(kr!==null&&(!vencido||kr<=0))partes.push(kr>0?"faltam "+num(kr)+" km":"passou "+num(-kr)+" km");
  if(dr!==null&&(!vencido||dr<=0))partes.push(dr>0?"vence em "+num(dr)+(dr===1?" dia":" dias"):"prazo venceu há "+num(-dr)+(dr===-1?" dia":" dias"));
  let detalhe=partes.join(", ");
  if(!vencido&&ritmo&&kr!==null){
    let n=Math.ceil(kr/ritmo);if(dr!==null)n=Math.min(n,dr);
    if(n<=730)detalhe+=". Previsão: "+new Date(Date.now()+n*864e5).toLocaleDateString("pt-BR");
  }
  return{nivel:vencido?"vencido":perto?"atencao":"ok",ordem:vencido?0:perto?1:3,uso,
    texto:vencido?"Vencido":perto?"Chegando":"Em dia",detalhe:detalhe.charAt(0).toUpperCase()+detalhe.slice(1)};
}
/* consumo medido de tanque cheio a tanque cheio */
function trechos(){
  const l=emOrdem();
  const out=[];let ini=null,parc=[];
  for(const x of l){
    if(!ini){if(x.cheio)ini=x;continue}
    parc.push(x);
    if(!x.cheio)continue;
    const km=x.km-ini.km,litros=parc.reduce((s,p)=>s+p.litros,0);
    const queimado=[ini,...parc.slice(0,-1)].map(p=>p.comb);
    if(km>0&&litros>0)out.push({fim:x.id,km,litros,kml:km/litros,comb:queimado.every(c=>c===queimado[0])?queimado[0]:"mistura"});
    ini=x;parc=[];
  }
  return out;
}
function media(t,comb){
  const f=t.filter(x=>x.comb===comb),l=f.reduce((s,x)=>s+x.litros,0);
  return l?f.reduce((s,x)=>s+x.km,0)/l:null;
}

/* nível do tanque: estimado pelos abastecimentos e pelo km rodado */
let TANQUE=12,RESERVA=3; const PADRAO={gasolina:35,etanol:25,mistura:30};
function emOrdem(){return[...S.abast].sort((a,b)=>a.km-b.km||(a.data<b.data?-1:a.data>b.data?1:(a.ts||0)-(b.ts||0)))}
function tanque(){
 if(!TANQUE)return null;
 if(!original() && !media(trechos(),"gasolina") && !moto().consumo)return null;
  const l=emOrdem();if(!l.length)return null;
  const t=trechos(),kml=c=>media(t,c)||moto().consumo||PADRAO[c]||30;
  let nivel=0,antes=0,u=null,calibrado=false;
  for(const x of l){
    if(u)nivel=Math.max(0,nivel-(x.km-u.km)/kml(u.comb));
    if(x.cheio){antes=Math.max(0,TANQUE-x.litros);nivel=TANQUE;calibrado=true}
    else{antes=nivel;nivel=Math.min(TANQUE,nivel+x.litros)}
    u=x;
  }
  const c=NOMES[u.comb]?u.comb:"gasolina",rodado=Math.max(0,S.estado.km-u.km);
  const atual=Math.max(0,nivel-rodado/kml(c));
  return{atual,antes:Math.min(antes,atual),u,comb:c,kml:kml(c),medido:!!media(t,c),calibrado,autonomia:atual*kml(c)};
}

/* telas */
function render(){
  const app=$("#app"),p=S.pronto,tabs=$("#tabs");
  if(!(p.estado&&p.abast&&p.serv)){app.innerHTML='<div class="card"><h2>Carregando seus dados</h2><p class="muted">Aqui vão aparecer o km, o tanque e as manutenções.</p></div>';return}
  tabs.hidden=!S.estado;
  if(!S.estado){telaInicio(app);return}
  $("#sub").textContent=moto().modelo+" · "+moto().ano;
  tabs.querySelectorAll("button").forEach(b=>b.dataset.aba===S.aba?b.setAttribute("aria-current","page"):b.removeAttribute("aria-current"));
  app.innerHTML='<div class="col">'+({manut:telaManut,abast:telaAbast,hist:telaHist,ficha:telaFicha})[S.aba]()+"</div>";
  if(S.aba==="abast"){calcular();encher()}
}
function encher(){
  const g=[...document.querySelectorAll(".tank .liq")];if(!g.length)return;
  requestAnimationFrame(()=>requestAnimationFrame(()=>g.forEach((x,i)=>{
    const f=Number(x.dataset.f);x.style.transform="translateY("+(1-f)*128+"px)";S.visto[i]=f;
  })));
}
function telaInicio(app){
 app.innerHTML=`<section class="welcome card"><div class="welcome-art">${silhueta}</div><p class="garage-kicker">BEM-VINDO À SUA GARAGEM</p><h2>Pronto para rodar?</h2><p class="muted">Cadastre sua motocicleta e acompanhe cada quilômetro, abastecimento e manutenção.</p><button class="primary big" id="startGarage">＋ Cadastrar minha moto</button><button data-ac="importar">Restaurar backup</button></section>`;
 $('#startGarage').onclick=()=>{ $('#garage').hidden=false; painelGaragem(); formMoto(); };
}
function telaManut(){
  const ritmo=kmPorDia(),t=tanque();
  const l=plano().map(it=>({it,s:situacao(it,ritmo)})).sort((a,b)=>a.s.ordem-b.s.ordem||b.s.uso-a.s.uso);
  const q=n=>l.filter(x=>x.s.nivel===n).length;
  return '<section class="hero"><div class="row"><p class="muted">Hodômetro</p><p class="muted">'+esc(dataBR(S.estado.kmData))+(ritmo?" · "+num(ritmo)+" km por dia":"")+'</p></div>'+
    '<div class="row"><p class="km">'+num(S.estado.km)+'<small>km</small></p><button data-ac="km">Atualizar km</button></div>'+
    '<button class="strip" data-aba="abast">'+(t?'<span class="row"><span>Tanque: '+dec(t.atual)+' l</span><span>cerca de '+num(t.autonomia)+' km</span></span><span class="meter"><i class="f-'+t.comb+'" style="width:'+t.atual/TANQUE*100+'%"></i></span>':"<span>Registre um abastecimento para ver o tanque</span>")+"</button></section>"+
    '<div class="stats"><div class="stat"><b class="vencido">'+q("vencido")+'</b><span>vencidas</span></div><div class="stat"><b class="atencao">'+q("atencao")+'</b><span>chegando</span></div><div class="stat"><b class="ok">'+q("ok")+'</b><span>em dia</span></div></div>'+
    '<div class="row"><h2>Manutenções</h2><button class="small" data-ac="outro">Outro serviço</button></div>'+
    l.map(({it,s})=>'<article class="card item"><span class="dot '+s.nivel+'"></span><div><strong>'+esc(it.nome)+"</strong>"+(it.dica?'<p class="muted">'+esc(it.dica)+"</p>":"")+'</div><span class="chip '+s.nivel+'">'+s.texto+"</span>"+
      (s.nivel==="sem"?"":'<div class="full bar '+s.nivel+'"><i style="width:'+Math.min(100,Math.max(3,s.uso*100))+'%"></i></div>')+
      '<p class="full muted">'+esc(s.detalhe)+'</p><div class="full row"><button class="small" data-ac="feito" data-id="'+it.id+'">Registrar serviço</button><button class="link" data-ac="intervalo" data-id="'+it.id+'">Mudar intervalo</button></div></article>').join("");
}
function desenhoTanque(t){
  const forma="M28 128C30 82 70 42 138 34C196 27 250 40 278 72C296 93 300 118 286 134C276 146 252 150 222 150H170C150 150 140 162 112 162C70 162 27 156 28 128Z";
  const onda="M-10 34q20-7 40 0t40 0t40 0t40 0t40 0t40 0t40 0t40 0V175H-10Z";
  const camada=(classe,f,de)=>'<g class="liq" data-f="'+f+'" style="transform:translateY('+(1-de)*128+'px)"'+(f?"":' visibility="hidden"')+'><path class="'+classe+'" d="'+onda+'"/></g>';
  const total=t?t.atual/TANQUE:0,antes=t?t.antes/TANQUE:0,c=t?t.comb:"gasolina";
  return '<svg class="tank" viewBox="0 0 320 180" role="img" aria-label="Tanque com '+dec(total*TANQUE)+' de '+TANQUE+' litros"><defs><clipPath id="tq"><path d="'+forma+'"/></clipPath></defs>'+
    '<rect class="cap" x="130" y="18" width="38" height="20" rx="6"/><path class="shell" d="'+forma+'"/>'+
    '<g clip-path="url(#tq)">'+camada(c+" novo",total,S.visto[0])+camada(c,antes,S.visto[1])+'<line class="res" x1="0" x2="320" y1="130" y2="130"/></g>'+
    '<path class="edge" d="'+forma+'"/><text x="292" y="164" text-anchor="end">reserva</text></svg>';
}
function telaAbast(){
  const t=tanque(),tr=trechos(),mes=hoje().slice(0,7);
  const l=emOrdem().reverse();
  const gastoMes=S.abast.filter(x=>String(x.data).startsWith(mes)).reduce((s,x)=>s+x.valor,0);
  const kmlGeral=tr.length?tr.reduce((s,x)=>s+x.km,0)/tr.reduce((s,x)=>s+x.litros,0):null;
  let info='<p class="muted">Registre o primeiro abastecimento para encher o tanque aqui.</p>';
  if(t){
    const somado=t.atual-t.antes;
    info='<div class="row"><p class="litros">'+dec(t.atual)+'<small>de '+TANQUE+' l</small></p><span class="chip '+(t.atual<=RESERVA?"vencido":"ok")+'">'+(t.atual<=RESERVA?"Na reserva":t.atual>=TANQUE-.5?"Cheio":num(t.atual/TANQUE*100)+"%")+"</span></div>"+
      "<p>Dá para rodar cerca de <strong>"+num(t.autonomia)+" km</strong>.</p>"+
      '<div class="legend">'+(t.antes>0.05?'<span><i class="f-'+t.comb+'"></i>Já tinha: '+dec(t.antes)+" l</span>":"")+(somado>0.05?'<span><i class="f-'+t.comb+'" style="opacity:.5"></i>Do último abastecimento: '+dec(somado)+" l</span>":"")+"</div>"+
      '<p class="muted">Estimativa pelo km do painel, com '+dec(t.kml)+" km/l"+(t.medido?" (seu consumo medido)":" (média provisória)")+". Atualize o km para o nível baixar."+(t.calibrado?"":" Complete o tanque uma vez para o nível ficar certo.")+"</p>";
  }
  return '<section class="card">'+desenhoTanque(t)+info+(t?'<button class="small" data-ac="km">Atualizar km</button>':"")+"</section>"+
    '<button class="primary big" data-ac="abastecer">+ Abastecer</button>'+
    '<div class="stats"><div class="stat"><b>'+(kmlGeral?dec(kmlGeral):"—")+'</b><span>km/l médio</span></div><div class="stat"><b>'+num(gastoMes)+'</b><span>R$ neste mês</span></div><div class="stat"><b>'+(l.length?dec(l[0].valor/l[0].litros,2):"—")+'</b><span>R$/l no último</span></div></div>'+
    '<div class="row"><h2>Todos os abastecimentos</h2><span class="chip">'+l.length+"</span></div>"+
    (l.length?l.map(x=>{
      const m=tr.find(y=>y.fim===x.id),c=NOMES[x.comb]?x.comb:"gasolina";
      return '<article class="card item"><span class="badge f-'+c+'">'+dec(x.litros)+'<small>litros</small></span><div><strong>'+NOMES[c]+(x.posto?" · "+esc(x.posto):"")+'</strong><p class="muted">'+esc(dataBR(x.data))+" · "+num(x.km)+" km</p>"+
        '<p class="muted">'+reais(x.valor/x.litros)+" por litro"+(x.cheio?" · tanque cheio":"")+(m?" · "+dec(m.kml)+" km/l":"")+'</p></div><div style="text-align:right"><strong>'+reais(x.valor)+'</strong><br><button class="link" data-ac="apagar" data-col="abast" data-id="'+esc(x.id)+'">Apagar</button></div></article>';
    }).join(""):'<div class="card"><p class="muted">Nenhum abastecimento ainda.</p></div>')+
    '<section class="card"><h3>Gasolina ou etanol hoje?</h3><div class="two"><label>Gasolina (R$/l)<input type="text" inputmode="decimal" id="c-g" value="'+esc(S.calc.g)+'"></label><label>Etanol (R$/l)<input type="text" inputmode="decimal" id="c-e" value="'+esc(S.calc.e)+'"></label></div><p id="c-r" class="muted" role="status"></p></section>';
}
function calcular(){
  const g=lerDec(S.calc.g),e=lerDec(S.calc.e),r=$("#c-r");
  if(!r)return;
  if(!g||!e){r.textContent="Digite os dois preços do posto.";return}
  const t=trechos(),mg=media(t,"gasolina"),me=media(t,"etanol");
  if(mg&&me){const cg=g/mg,ce=e/me;r.textContent="Abasteça com "+(ce<cg?"etanol":"gasolina")+". Por km, a gasolina sai "+reais(cg)+" e o etanol "+reais(ce)+", pelo consumo da sua moto."}
  else r.textContent="Abasteça com "+(e/g<=0.7?"etanol":"gasolina")+". O etanol está a "+num(e/g*100)+"% do preço da gasolina (regra geral dos 70%).";
}
function telaHist(){
  const mes=hoje().slice(0,7);
  const l=[...S.abast.map(a=>({...a,col:"abast"})),...S.serv.map(a=>({...a,col:"serv"}))].sort((a,b)=>a.data<b.data?1:a.data>b.data?-1:b.km-a.km);
  const soma=f=>f.reduce((s,x)=>s+(Number(x.valor)||0),0);
  const resumo='<section class="card"><h2>Gastos</h2><dl><dt>Neste mês</dt><dd>'+reais(soma(l.filter(x=>String(x.data).startsWith(mes))))+"</dd><dt>Combustível no total</dt><dd>"+reais(soma(S.abast))+"</dd><dt>Serviços no total</dt><dd>"+reais(soma(S.serv))+"</dd></dl></section>";
  if(!l.length)return resumo+'<div class="card"><p class="muted">Nada registrado ainda.</p></div>';
  return resumo+l.map(x=>{
    const titulo=x.col==="abast"?(NOMES[x.comb]||"Combustível")+", "+dec(Number(x.litros),2)+" l":x.nome;
    const det=[dataBR(x.data),num(x.km)+" km",x.posto,x.obs].filter(Boolean).join(" · ");
    return '<article class="card item"><span class="dot '+(x.col==="abast"?"atencao":"ok")+'"></span><div><strong>'+esc(titulo)+'</strong><p class="muted">'+esc(det)+'</p></div><div style="text-align:right"><strong>'+(x.valor?reais(x.valor):"")+'</strong><br><button class="link" data-ac="apagar" data-col="'+x.col+'" data-id="'+esc(x.id)+'">Apagar</button></div></article>';
  }).join("");
}
function telaFicha(){
 if(!original()){const m=moto(),d=ficha(m.modelo,m.ano),url=manual(m.modelo);return `<section class="card"><h2>${esc(m.modelo)} ${esc(m.ano)}</h2><p>Tanque: ${TANQUE||'Não informado'} L</p><p>Reserva: ${m.reserva||'Não informada'}</p>${Object.entries(d?.detalhes||{}).map(([k,v])=>`<p>${esc(k)}: ${esc(v)}</p>`).join('')}<p class="muted">${d?'Ficha parcial: confirme a versão e os dados restantes no manual.':'Ficha ainda não verificada para este ano.'}</p>${d?`<p><a href="${esc(d.fonte)}" target="_blank" rel="noopener">Fonte consultada</a></p>`:''}${url?`<p><a href="${esc(url)}" target="_blank" rel="noopener">Biblioteca de manuais</a></p>`:''}<button data-ac="exportar">Salvar cópia desta moto</button><button data-ac="importar">Restaurar cópia</button><p id="copia-msg"></p></section>`;}
  const v=S.estado.versao,local=S.modo==="aparelho";
  return '<section class="card"><h2>Peças e fluidos</h2><dl><dt>Óleo do motor</dt><dd>SAE 20W-50 4T</dd><dt>Quantidade na troca</dt><dd>1,0 litro</dd><dt>Vela</dt><dd>NGK CPR8EA-9</dd><dt>Pneu dianteiro</dt><dd>22 psi</dd><dt>Pneu traseiro</dt><dd>22 psi (29 com garupa)</dd><dt>Folga da corrente</dt><dd>20 a 30 mm</dd><dt>Tanque</dt><dd>12 litros</dd>'+(v==="ESD"?"<dt>Fluido de freio</dt><dd>DOT 4</dd>":"")+
  '</dl><p class="muted">Dados do <a href="https://www.honda.com.br/pos-venda/motos/sites/customer_service_motos/files/manuais/NXR%20150%20Bros%202010%20MIX.pdf" target="_blank" rel="noopener">manual da NXR150 Bros Mix 2010</a>, da mesma linha flex da 2011.</p><button data-ac="versao">Mudar versão</button></section>'+
  '<section class="card"><h3>Cópia dos dados</h3><p class="muted">'+(local?"Os dados ficam só neste aparelho. Salve uma cópia de vez em quando.":"Salve uma cópia para levar seus dados para o app instalado.")+"</p>"+
  (local||downloads?'<button data-ac="exportar">Salvar cópia</button>':"")+(local?'<button data-ac="importar">Restaurar cópia</button>':"")+'<p class="muted" id="copia-msg" role="status"></p></section>';
}

/* cópia de segurança */
function gerarCopia(){
  const mapa=l=>Object.fromEntries(l.map(({id,...v})=>[id,v]));
  return JSON.stringify({app:"minha-bros",estado:S.estado,abast:mapa(S.abast),serv:mapa(S.serv)});
}
function limparCopia(o){
  if(!o||o.app!=="minha-bros"||!o.estado||!(Number(o.estado.km)>0))return null;
  const data=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)?s:hoje(),txt=s=>String(s??"").slice(0,80),n=x=>Math.max(0,Number(x)||0);
  const e=o.estado,ajustes={};
  Object.entries(e.ajustes||{}).forEach(([k,a])=>{ajustes[txt(k)]={km:n(a.km),dias:n(a.dias)}});
  const col=(c,f)=>Object.fromEntries(Object.values(c||{}).map((x,i)=>["r"+Date.now().toString(36)+i,f(x)]));
  return{
    estado:{versao:["KS","ES","ESD"].includes(e.versao)?e.versao:String(e.versao||"Não informada"),km:n(e.km),kmData:data(e.kmData),leituras:(e.leituras||[]).slice(-60).map(x=>({data:data(x.data),km:n(x.km)})),ajustes},
    abast:col(o.abast,x=>({data:data(x.data),km:n(x.km),comb:["gasolina","etanol","mistura"].includes(x.comb)?x.comb:"gasolina",litros:n(x.litros),valor:n(x.valor),posto:txt(x.posto),cheio:!!x.cheio,ts:n(x.ts)})),
    serv:col(o.serv,x=>({data:data(x.data),km:n(x.km),item:txt(x.item),nome:txt(x.nome),valor:n(x.valor),obs:txt(x.obs)}))
  };
}
$("#arquivo").addEventListener("change",async e=>{
  const f=e.target.files[0];e.target.value="";if(!f)return;
  let d=null;try{d=limparCopia(JSON.parse(await f.text()))}catch(x){}
  if(!d){const m=$("#copia-msg");if(m)m.textContent="Esse arquivo não é uma cópia do Minha Bros.";return}
  abrir("Trocar os dados deste aparelho pela cópia?",[],()=>{gravar(store.restaurar(d))},"Restaurar");
});

/* formulário em painel */
function abrir(titulo,campos,salvar,botao){
  const sh=$("#sheet");
  sh.innerHTML="<form novalidate><h2>"+esc(titulo)+"</h2>"+campos.map(c=>{
    if(c.tipo==="check")return '<label class="check"><input type="checkbox" id="f-'+c.id+'"'+(c.valor?" checked":"")+"> "+esc(c.nome)+"</label>";
    if(c.tipo==="select")return "<label>"+esc(c.nome)+'<select id="f-'+c.id+'">'+c.opcoes.map(([v,n])=>'<option value="'+v+'"'+(v===c.valor?" selected":"")+">"+esc(n)+"</option>").join("")+"</select></label>";
    return "<label>"+esc(c.nome)+'<input type="'+(c.tipo==="date"?"date":"text")+'" id="f-'+c.id+'" value="'+esc(c.valor??"")+'" inputmode="'+(c.modo||"text")+'" maxlength="80" autocomplete="off"></label>';
  }).join("")+'<p class="erro" id="f-erro" hidden></p><div class="two"><button type="button" id="f-cancelar">Cancelar</button><button class="primary">'+(botao||"Salvar")+"</button></div></form>";
  sh.hidden=false;
  $("#f-cancelar").onclick=fechar;
  sh.querySelector("form").onsubmit=e=>{
    e.preventDefault();
    const v={};campos.forEach(c=>{const el=$("#f-"+c.id);v[c.id]=c.tipo==="check"?el.checked:el.value.trim()});
    const erro=salvar(v);
    if(erro){const x=$("#f-erro");x.textContent=erro;x.hidden=false}else fechar();
  };
}
function fechar(){$("#sheet").hidden=true;$("#sheet").innerHTML=""}
function gravar(p){
  const a=$("#aviso");a.hidden=true;
  p.catch(()=>{a.textContent="Não consegui salvar. Verifique a internet e tente de novo.";a.hidden=false});
}
const copia=()=>JSON.parse(JSON.stringify(S.estado));
function avancarKm(data,km){
  if(km>S.estado.km&&data>=S.estado.kmData){
    const e=copia();e.km=km;e.kmData=data;gravar(store.saveEstado(e));
  }
}
const campoData=()=>({id:"data",nome:"Data",tipo:"date",valor:hoje()});
const campoKm=()=>({id:"km",nome:"Km no painel",modo:"numeric",valor:S.estado.km});
function validar(v){
  if(!v.data||v.data>hoje())return"Informe uma data até hoje.";
  if(!lerKm(v.km))return"Informe o km.";
}
function formServico(item){
  abrir(item?item.nome:"Outro serviço",[
    ...(item?[]:[{id:"nome",nome:"O que foi feito",valor:""}]),
    campoData(),campoKm(),{id:"valor",nome:"Quanto custou (opcional)",modo:"decimal"},{id:"obs",nome:"Observação (opcional)"}
  ],v=>{
    if(!item&&!v.nome)return"Escreva o que foi feito.";
    const erro=validar(v);if(erro)return erro;
    const km=lerKm(v.km);
    gravar(store.add("serv",{data:v.data,km,item:item?item.id:"",nome:item?item.nome:v.nome,valor:lerDec(v.valor),obs:v.obs}));
    avancarKm(v.data,km);
  });
}
const acoes={
  km(){abrir("Atualizar km",[campoKm()],v=>{
    const km=lerKm(v.km);if(!km)return"Informe o km.";
    const e=copia();e.km=km;e.kmData=hoje();
    e.leituras=(e.leituras||[]).filter(x=>x.data!==hoje()&&x.km<=km).concat({data:hoje(),km}).slice(-60);
    gravar(store.saveEstado(e));
  })},
  outro(){formServico(null)},
  feito(b){formServico(plano().find(i=>i.id===b.dataset.id))},
  intervalo(b){
    const it=plano().find(i=>i.id===b.dataset.id),i=intervalo(it);
    abrir(it.nome,[{id:"km",nome:"Repetir a cada quantos km (0 para ignorar)",modo:"numeric",valor:i.km},{id:"dias",nome:"Ou a cada quantos dias (0 para ignorar)",modo:"numeric",valor:i.dias}],v=>{
      const km=lerKm(v.km),d=lerKm(v.dias);if(!km&&!d)return"Informe km ou dias.";
      const e=copia();e.ajustes=e.ajustes||{};e.ajustes[it.id]={km,dias:d};gravar(store.saveEstado(e));
    });
  },
  abastecer(){abrir("Novo abastecimento",[
    campoData(),campoKm(),
    {id:"comb",nome:"Combustível",tipo:"select",valor:"gasolina",opcoes:[["gasolina","Gasolina"],["etanol","Etanol"],["mistura","Mistura"]]},
    {id:"litros",nome:"Litros",modo:"decimal"},{id:"valor",nome:"Total pago (R$)",modo:"decimal"},
    {id:"posto",nome:"Posto (opcional)"},{id:"cheio",nome:"Completei o tanque",tipo:"check",valor:true}
  ],v=>{
    const erro=validar(v);if(erro)return erro;
    const km=lerKm(v.km),litros=lerDec(v.litros),valor=lerDec(v.valor);
    if(!litros||(TANQUE>0&&litros>TANQUE+1))return"Confira os litros. Capacidade: "+TANQUE+" L.";
    if(!valor)return"Informe o total pago.";
    gravar(store.add("abast",{data:v.data,km,comb:v.comb,litros,valor,posto:v.posto,cheio:v.cheio,ts:Date.now()}));
    avancarKm(v.data,km);
  })},
  versao(){abrir("Versão da moto",[{id:"v",nome:"Versão",tipo:"select",valor:S.estado.versao,opcoes:[["ES","ES (tambor)"],["ESD","ESD (disco)"],["KS","KS (pedal)"]]}],v=>{
    const e=copia();e.versao=v.v;gravar(store.saveEstado(e));
  })},
  exportar(){
    const nome="minha-bros-"+hoje()+".json",txt=gerarCopia(),m=$("#copia-msg");
    if(downloads){downloads.save({filename:nome,data:txt}).then(()=>{m.textContent="Cópia salva."}).catch(()=>{m.textContent="A cópia não foi salva."});return}
    const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([txt],{type:"application/json"}));a.download=nome;a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),1000);m.textContent="Cópia enviada para os downloads.";
  },
  importar(){$("#arquivo").click()},
  apagar(b){
    if(b.dataset.ok){gravar(store.del(b.dataset.col,b.dataset.id));return}
    b.dataset.ok="1";b.textContent="Toque de novo para apagar";
  }
};
function clique(e){
  const b=e.target.closest("button");if(!b)return;
  if(b.dataset.aba){S.aba=b.dataset.aba;S.visto=[0,0];render();window.scrollTo(0,0)}
  else if(acoes[b.dataset.ac])acoes[b.dataset.ac](b);
}
$("#app").addEventListener("click",clique);
$("#tabs").addEventListener("click",clique);
$("#app").addEventListener("input",e=>{
  if(e.target.id==="c-g"||e.target.id==="c-e"){S.calc[e.target.id.slice(2)]=e.target.value;calcular()}
});

/* armazenamento: conta do Claude quando disponível, senão o próprio aparelho */
function localStore(){
  let d={estado:null,abast:{},serv:{}};
  try{const r=JSON.parse(localStorage.getItem(storageKey()));if(r)d=r}catch(e){}
  const lista=o=>Object.entries(o).map(([id,v])=>({id,...v}));
  const sync=()=>{S.estado=d.estado;S.abast=lista(d.abast);S.serv=lista(d.serv);S.pronto={estado:true,abast:true,serv:true};render()};
  const persistir=()=>{sync();try{localStorage.setItem(storageKey(),JSON.stringify(d));return Promise.resolve()}catch(e){return Promise.reject(e)}};
  return{
    start:sync,
    saveEstado(e){d.estado=e;return persistir()},
    add(c,v){d[c][Date.now().toString(36)+Math.random().toString(36).slice(2,6)]=v;return persistir()},
    del(c,id){delete d[c][id];return persistir()},
    restaurar(n){d=n;return persistir()}
  };
}
function dbStore(db){
  let fila=Promise.resolve();
  const aviso=t=>{const a=$("#aviso");a.textContent=t;a.hidden=!t};
  return{
    start(){
      const timer=setTimeout(()=>aviso("Ainda não consegui acessar seus dados. Verifique a internet."),10000);
      const chegou=()=>{if(S.pronto.estado&&S.pronto.abast&&S.pronto.serv){clearTimeout(timer);if($("#aviso").textContent.startsWith("Ainda"))aviso("")}render()};
      const falha=()=>{clearTimeout(timer);aviso("Não consegui carregar seus dados. Feche e abra a página de novo.")};
      db.doc("moto/estado").onSnapshot(s=>{
        if(!s.exists&&s.metadata.fromCache)return;
        S.estado=s.exists?s.data():null;S.pronto.estado=true;chegou();
      },falha);
      ["abast","serv"].forEach(c=>db.collection(c).onSnapshot(q=>{
        S[c]=q.docs.map(x=>({id:x.id,...x.data()}));
        if(!q.metadata.fromCache||q.size)S.pronto[c]=true;
        chegou();
      },falha));
    },
    saveEstado(e){S.estado=e;render();fila=fila.catch(()=>{}).then(()=>db.doc("moto/estado").set(e));return fila},
    add(c,v){return db.collection(c).add(v)},
    del(c,id){return db.collection(c).doc(id).delete()}
  };
}

const marcas={Honda:['NXR Bros 150','NXR Bros 160','CG 125','CG 150','CG 160','Sahara 300','XRE 190','XRE 300','CB 300F','CB 500X','NX 500','CB 650R','PCX','Biz 125','Tornado 300'],Yamaha:['Lander 250','Ténéré 250','Ténéré 660','Ténéré 700','YZF-R3','R15','R6','R1','MT-03','MT-07','MT-09','Fazer 250','FZ25','FZ15','Factor 150','Crosser 150','NMax','XMax'],Kawasaki:['Ninja 300','Ninja 400','Ninja 500','Ninja 650','Z400','Z650','Z900','Versys 300','Versys 650'],BMW:['G 310 GS','F 800 GS','F 900 GS','R 1250 GS','R 1300 GS'], 'Royal Enfield':['Himalayan 411','Himalayan 450','Meteor 350','Hunter 350','Interceptor 650'],Suzuki:['V-Strom 650','V-Strom 800','V-Strom 1050'],Triumph:['Tiger 660','Tiger 900','Tiger 1200','Speed 400'],Bajaj:['Dominar 160','Dominar 200','Dominar 400'],Dafra:['NH 190','NH 300'],KTM:['Duke 390','390 Adventure']};
const catalogo=Object.entries(marcas).flatMap(([b,ms])=>ms.map(m=>b+' '+m));
let garagem=JSON.parse(localStorage.getItem('garagem2')||'null')||(localStorage.getItem('bros150')?[{id:'original',modelo:catalogo[0],ano:2011,tanque:12,reserva:3}]:[]);
let ativo=localStorage.getItem('garagemAtiva')||'original';

if(!garagem.some(m=>m.id===ativo))ativo=garagem[0]?.id||'';
const moto=()=>garagem.find(x=>x.id===ativo)||{id:'original',modelo:'Nenhuma moto',tanque:0,reserva:0},original=()=>moto().id==='original',storageKey=()=>original()?'bros150':'garagem-moto-'+moto().id;
function trocar(id){localStorage.setItem('garagemAtiva',id);location.reload()}
function salvarGaragem(){localStorage.setItem('garagem2',JSON.stringify(garagem))}
const silhueta='<svg viewBox="0 0 160 85" fill="none" stroke="currentColor" stroke-width="3"><circle cx="32" cy="60" r="20"/><circle cx="128" cy="60" r="20"/><path d="M32 60L59 30 88 60H32M88 60L113 19 128 60M105 15h18M50 25h33l20 15M42 20h25"/></svg>';
function fotoCatalogo(modelo){return baseMotos.find(x=>x.modelo===modelo)?.fotoCatalogo;}
function fotoVisual(modelo,foto){if(foto)return `<img src="${esc(foto)}" alt="Foto da moto">`;const c=fotoCatalogo(modelo);return c?`<img src="${esc(c.url)}" alt="Foto ilustrativa do modelo" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.hidden=false"><span hidden>Foto indisponível</span><small class="photo-credit"><a href="${esc(c.fonte)}" target="_blank" rel="noopener">Foto ilustrativa: ${esc(c.autor)}</a> · <a href="${esc(c.licencaUrl)}" target="_blank" rel="noopener">${esc(c.licenca)}</a></small>`:silhueta;}
function painelGaragem(){const g=$('#garage');g.innerHTML=`<section class="garage-shell"><div class="row"><div><p class="garage-kicker">SEUS VEÍCULOS</p><h2>Minha garagem</h2><p class="muted">${garagem.length} motocicleta(s)</p></div><button id="closeGarage" aria-label="Fechar garagem">✕</button></div><button class="primary big" id="addMoto">＋ Adicionar motocicleta</button><div class="garage-list">${garagem.map(m=>{let d={};try{d=JSON.parse(localStorage.getItem(m.id==='original'?'bros150':'garagem-moto-'+m.id)||'{}')}catch{}return `<article class="garage-card"><div class="garage-photo">${fotoVisual(m.modelo,m.foto)}</div><div class="garage-info"><div class="row"><span class="garage-kicker">${m.id===ativo?'MOTO ATIVA':'NA GARAGEM'}</span><span class="muted">${esc(m.ano)}</span></div><h3>${esc(m.modelo)}</h3><p class="muted">${esc(m.versao||'')} ${d.estado?' · '+num(d.estado.km)+' km':''}</p><div class="garage-actions"><button data-moto="${esc(m.id)}" class="primary">${m.id===ativo?'Abrir':'Selecionar'}</button><button data-edit="${esc(m.id)}">Editar</button><button class="remove" data-remove="${esc(m.id)}" aria-label="Excluir moto">Excluir</button></div></div></article>`}).join('')}</div><div id="garageForm"></div></section>`;
$('#closeGarage').onclick=()=>g.hidden=true;$('#addMoto').onclick=()=>formMoto();g.querySelectorAll('[data-moto]').forEach(b=>b.onclick=()=>b.dataset.moto===ativo?g.hidden=true:trocar(b.dataset.moto));g.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>formMoto(garagem.find(m=>m.id===b.dataset.edit)));g.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{const m=garagem.find(x=>x.id===b.dataset.remove);if(!confirm('Excluir '+m.modelo+' e todos os seus registros? Esta ação não pode ser desfeita.'))return;garagem=garagem.filter(x=>x.id!==m.id);salvarGaragem();const k=m.id==='original'?'bros150':'garagem-moto-'+m.id;localStorage.removeItem(k);localStorage.removeItem(k+'-extras');if(m.id===ativo)trocar(garagem[0]?.id||'');else painelGaragem()});}
function formMoto(m){const f=$('#garageForm');let foto=m?.foto||'',selected=m?.modelo||'';f.innerHTML=`<form id="nova" class="card garage-form"><div class="row"><h2>${m?'Editar motocicleta':'Nova motocicleta'}</h2><button type="button" id="cancelMoto">Cancelar</button></div><p class="garage-kicker">01 · IDENTIFICAÇÃO</p><label>Fabricante<select id="marca"><option value="">Todas as marcas</option>${Object.keys(marcas).map(b=>`<option>${b}</option>`).join('')}<option value="custom">Outra marca</option></select></label><label>Buscar modelo<input id="buscaMoto" type="search" placeholder="Ex.: R3, Ténéré, Bros"></label><div id="modelResults" class="model-results"></div><label>Modelo escolhido<input id="personal" required value="${esc(selected)}" placeholder="Escolha acima ou digite o modelo"></label><label>Ano<input id="ano" type="number" min="1900" max="2100" required value="${esc(m?.ano||new Date().getFullYear())}"></label><label>Versão (opcional)<input id="variant" value="${esc(m?.versao||'')}" placeholder="Ex.: ABS, Connected, Standard"></label><label>Quilometragem atual<input id="initialKm" type="number" min="0" step="1" required value="${m?0:''}" placeholder="Ex.: 2500" ${m?'hidden':''}></label><p class="garage-kicker">02 · DADOS TÉCNICOS</p><p class="muted" id="dbStatus">Selecione modelo e ano para consultar a base local.</p><button type="button" id="buscarDados">Consultar dados técnicos</button><div class="garage-fields"><label>Tanque (L)<input id="cap" type="number" min="0" max="100" step="0.1" value="${m?.tanque||''}"></label><label>Reserva (L)<input id="res" type="number" min="0" step="0.1" value="${m?.reserva||''}"></label></div><label>Consumo (km/L)<input id="cons" type="number" min="0" step="0.1" value="${m?.consumo||''}"></label><p class="garage-kicker">03 · FOTO</p><div class="garage-photo" id="photoPreview">${fotoVisual(selected,foto)}</div><label>Escolher foto<input id="foto" type="file" accept="image/*"></label><button type="button" id="removePhoto">Remover foto</button><button class="primary big">${m?'Salvar alterações':'Cadastrar motocicleta'}</button></form>`;
function consultar(preencher=false){if(!foto)$('#photoPreview').innerHTML=fotoVisual($('#personal').value.trim(),foto);const d=ficha($('#personal').value.trim(),$('#ano').value);$('#dbStatus').textContent=d?'Ficha parcial encontrada. Confira a versão e os dados no manual.':'Sem ficha verificada para este modelo e ano. Preencha manualmente.';if(d&&preencher){if(d.tanque!=null&&!$('#cap').value)$('#cap').value=d.tanque;if(d.reserva!=null&&!$('#res').value)$('#res').value=d.reserva;}}$('#buscarDados').onclick=()=>consultar(true);$('#ano').onchange=()=>consultar(!m);$('#personal').onchange=()=>consultar(!m);const norm=x=>x.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();function results(){let brand=$('#marca').value,q=norm($('#buscaMoto').value),list=catalogo.filter(x=>(!brand||x.startsWith(brand+' '))&&norm(x).includes(q));$('#modelResults').innerHTML=list.slice(0,30).map(x=>`<button type="button" class="model-option" data-model="${esc(x)}">${esc(x)} <span>›</span></button>`).join('')||'<p class="muted">Não encontrou? Digite o modelo manualmente abaixo.</p>';f.querySelectorAll('[data-model]').forEach(b=>b.onclick=()=>{$('#personal').value=b.dataset.model;consultar(!m);$('#modelResults').innerHTML='<p class="muted">Modelo selecionado ✓</p>'})}$('#marca').onchange=results;$('#buscaMoto').oninput=results;results();$('#cancelMoto').onclick=()=>f.innerHTML='';$('#removePhoto').onclick=()=>{foto='';$('#photoPreview').innerHTML=fotoVisual($('#personal').value.trim(),foto)};$('#foto').onchange=e=>{const file=e.target.files[0];if(!file)return;const r=new FileReader();r.onload=()=>{const im=new Image();im.onload=()=>{const c=document.createElement('canvas'),scale=Math.min(1,800/Math.max(im.width,im.height));c.width=Math.max(1,im.width*scale);c.height=Math.max(1,im.height*scale);c.getContext('2d').drawImage(im,0,0,c.width,c.height);foto=c.toDataURL('image/jpeg',.75);$('#photoPreview').innerHTML=`<img src="${foto}">`};im.src=r.result};r.readAsDataURL(file)};$('#nova').onsubmit=e=>{e.preventDefault();const cap=+$('#cap').value,res=+$('#res').value,modelo=$('#personal').value.trim();if(!modelo||res>0&&res>=cap)return alert('Confira o modelo e a reserva.');if(m?.id==='original'&&(modelo!==m.modelo||+$('#ano').value!==+m.ano))return alert('Para preservar o plano original da Bros, cadastre outro modelo como nova moto.');const x={id:m?.id||Date.now().toString(),modelo,ano:+$('#ano').value,versao:$('#variant').value.trim(),tanque:cap,reserva:res,consumo:+$('#cons').value,foto};if(m)garagem=garagem.map(y=>y.id===m.id?x:y);else garagem.push(x);try{salvarGaragem()}catch{return alert('Não foi possível salvar. Tente uma foto menor.')}if(!m){const km=+$('#initialKm').value;localStorage.setItem('garagem-moto-'+x.id,JSON.stringify({estado:{versao:x.versao||'Não informada',km,kmData:hoje(),leituras:[{data:hoje(),km}],ajustes:{}},abast:{},serv:{}}))}trocar(x.id)};f.scrollIntoView({behavior:'smooth',block:'start'});}
$('#garageBtn').onclick=()=>{const g=$('#garage');g.hidden=!g.hidden;if(!g.hidden){$('#extras').hidden=true;painelGaragem()}};
$('#extraBtn').onclick=()=>{const g=$('#extras');g.hidden=!g.hidden;if(g.hidden)return;const key=storageKey()+'-extras',d=JSON.parse(localStorage.getItem(key)||'{"entregas":[],"docs":[]}');const total=(a)=>a.reduce((s,x)=>s+Number(x.valor||0),0);g.innerHTML=`<section class="card"><h2>Viagem</h2><label>Distância km<input id="dist" type="number"></label><label>Consumo km/L<input id="eff" type="number"></label><label>Preço por litro<input id="price" type="number"></label><button id="trip">Calcular</button><p id="tripout"></p><h2>Entregas</h2><label>Receita<input id="gain" type="number"></label><label>Despesas<input id="cost" type="number"></label><button id="delivery">Registrar hoje</button><p>Lucro registrado: ${reais(total(d.entregas))}</p><h2>Documentos</h2><label>Nome<input id="docname" type="text"></label><label>Vencimento<input id="docdate" type="date"></label><button id="docsave">Salvar</button>${d.docs.map(x=>`<p>${esc(x.nome)} · ${esc(x.data)} ${x.data<hoje()?'(vencido)':''}</p>`).join('')}<h2>Gastos por mês</h2>${Array.from({length:12},(_,i)=>{const m=hoje().slice(0,4)+'-'+String(i+1).padStart(2,'0'),v=total([...S.abast,...S.serv].filter(x=>x.data.startsWith(m)));return `<p>${m}: ${reais(v)}</p><meter min="0" max="${Math.max(1,total([...S.abast,...S.serv]))}" value="${v}"></meter>`}).join('')}<button id="theme">Alternar tema</button></section>`;$('#trip').onclick=()=>{const k=+$('#eff').value,l=+$('#dist').value/k;$('#tripout').textContent=k>0&&l>=0?`${dec(l)} L · ${reais(l*+$('#price').value)} · autonomia por tanque ${num(k*TANQUE)} km`:'Informe consumo e distância válidos'};const save=()=>{localStorage.setItem(key,JSON.stringify(d));g.hidden=true;$('#extraBtn').click()};$('#delivery').onclick=()=>{d.entregas.push({data:hoje(),valor:+$('#gain').value-+$('#cost').value});save()};$('#docsave').onclick=()=>{if(!$('#docname').value||!$('#docdate').value)return;d.docs.push({nome:$('#docname').value,data:$('#docdate').value});save()};$('#theme').onclick=()=>{document.documentElement.style.colorScheme=document.documentElement.style.colorScheme==='light'?'dark':'light'}};

(async function(){
 try{const r=await fetch("motos.json");if(r.ok)baseMotos=await r.json()}catch(e){}
 TANQUE=Number(moto().tanque);RESERVA=Number(moto().reserva)||0;
  render();
  let db=null;
  try{if(window.claude)db=await window.claude.use("db")}catch(e){}
  S.modo=db?"conta":"aparelho";
  if(window.claude)window.claude.use("downloads").then(d=>{downloads=d;if(d&&S.aba==="ficha")render()}).catch(()=>{});
  store=localStore(); S.modo="aparelho";
  store.start();
})();
})();


if("serviceWorker" in navigator)navigator.serviceWorker.register("sw.js");
if(navigator.storage&&navigator.storage.persist)navigator.storage.persist();
