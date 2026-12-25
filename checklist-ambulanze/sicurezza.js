/* NEXUS · controlli funzionali e quadro giornaliero. Nessuna scrittura o connessione propria. */
(function(root){
'use strict';
const vehicles=['07','08','09'],start='2027-01-01',suffix=' · verifica funzionale';
const devices=[
 {section:'Vano sanitario · Interno ambulanza',names:['DAE','LIFEPAK 12','Aspiratore secreti','Sfigmomanometro fisso']},
 {section:'Zaino principale · Tasche grandi anteriori',names:['Saturimetro','Misuratore pressione adulto manuale','Misuratore pressione manuale pediatrico','Misuratore pressione automatico','Termometro digitale','Termometro laser']}
].flatMap(g=>g.names.map(name=>({section:g.section,name,presence:g.section+'||'+name,check:g.section+'||'+name+suffix})));
const values=new Set(['OK','KO','N.A.']),anom=new Set(['KO','SCADUTO','VUOTA','IN SCADENZA']);
const txt=v=>String(v??'').trim();
const get=(answers,key)=>answers&&typeof answers==='object'?answers[key]||{}:{};
function assess(answers){
 const checks=devices.map(d=>{
  const p=get(answers,d.presence),f=get(answers,d.check),pv=txt(p.value),fv=txt(f.value),note=txt(f.note);
  const recorded=values.has(fv);
  const ready=pv==='OK'&&fv==='OK'||pv==='N.A.'&&fv==='N.A.'&&!!note;
  const bad=pv==='KO'||fv==='KO'||(fv==='OK'&&['KO','N.A.'].includes(pv))||(fv==='N.A.'&&pv==='OK');
  const error=fv==='N.A.'&&!note?'Motiva il N.A.':fv==='OK'&&['KO','N.A.'].includes(pv)?'Presenza e prova funzionale incoerenti':fv==='N.A.'&&pv==='OK'?'Presidio presente: esegui la verifica o lascia la prova non compilata':null;
  return {...d,pv,fv,note,recorded,ready,bad,error};
 });
 return {checks,total:checks.length,recorded:checks.filter(c=>c.recorded).length,ready:checks.filter(c=>c.ready).length,na:checks.filter(c=>c.ready&&c.fv==='N.A.').length,ko:checks.filter(c=>c.bad).length,missing:checks.filter(c=>!c.recorded).length,errors:checks.filter(c=>c.error),review:checks.filter(c=>!c.ready)};
}
function validateFunctional(answers,day,outcome){
 const a=assess(answers);
 if(a.errors.length)return {ok:false,reason:a.errors[0].name+': '+a.errors[0].error,key:a.errors[0].check};
 if(txt(day)>=start&&outcome==='OPERATIVO'&&a.review.length){
  return {ok:false,reason:'Per dichiarare OPERATIVO dal 1° gennaio devono risultare verificati i presidi applicabili, senza anomalie funzionali. Completa o correggi i controlli indicati; se il mezzo ha riserve o non è operativo, registra l’esito reale secondo le procedure.',key:a.review[0].check};
 }
 return {ok:true};
}
function romeDay(now=new Date()){return new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Rome',year:'numeric',month:'2-digit',day:'2-digit'}).format(now)}
async function loadToday(client,day){
 try{return await client.from('checklist_ambulanze').select('id,mezzo,data,ora,created_at,esito,risposte',{count:'exact'}).eq('data',day).in('mezzo',vehicles).order('ora',{ascending:false}).order('created_at',{ascending:false})}
 catch(error){return {data:null,count:null,error}}
}
function dailyModel(response,day){
 const rows=Array.isArray(response?.data)?response.data:null;
 const precise=!!(rows&&!response.error&&Number.isInteger(response.count)&&response.count===rows.length&&rows.every(r=>r.data===day&&vehicles.includes(txt(r.mezzo))));
 return vehicles.map(vehicle=>{
  if(!precise)return {vehicle,kind:'unknown',title:'Non verificabile',detail:'Dati non disponibili o incompleti'};
  const records=rows.filter(r=>txt(r.mezzo)===vehicle).sort((a,b)=>txt(b.ora).localeCompare(txt(a.ora))||txt(b.created_at).localeCompare(txt(a.created_at)));
  if(!records.length)return {vehicle,kind:'missing',title:'Nessuna registrata oggi',detail:'Nessuna checklist visibile in archivio'};
  const latest=records[0],a=assess(latest.risposte),n=Object.values(latest.risposte||{}).filter(x=>anom.has(x?.value)).length;
  const outcome=txt(latest.esito)||'Esito non registrato',when=txt(latest.ora).slice(0,5)||'ora non indicata';
  const review=outcome!=='OPERATIVO'||a.ready!==a.total||n>0;
  let kind=outcome==='NON OPERATIVO'?'bad':review?'review':'recorded';
  const detail='Ultima '+when+' · '+outcome+' · '+records.length+' controllo/i oggi';
  const functional=a.recorded===0?'Verifiche funzionali non registrate':('Esiti funzionali '+a.recorded+'/'+a.total+' · conformi/applicabilità verificata '+a.ready+'/'+a.total+(a.ko?' · '+a.ko+' criticità':''));
  return {vehicle,kind,title:'Checklist registrata',detail,functional,anomalies:n};
 });
}
const css=`
.cge-check-daily{margin:10px 0;display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:7px;min-width:0}
.cge-check-day{padding:9px 10px;border:1px solid #d6e1eb;border-left:4px solid #91a7bb;border-radius:8px;background:#f8fbfd;color:#19354b;min-width:0}
.cge-check-day[data-kind=missing],.cge-check-day[data-kind=review]{border-left-color:#e4a300;background:#fff9e9}
.cge-check-day[data-kind=bad]{border-left-color:#b6282e;background:#fff1f1}
.cge-check-day[data-kind=recorded]{border-left-color:#27806c}
.cge-check-day b,.cge-check-day span,.cge-check-day small{display:block;overflow-wrap:anywhere}
.cge-check-day b{font-size:13px;font-weight:800}.cge-check-day span{font-size:12px;font-weight:700;margin:3px 0}.cge-check-day small{font-size:11px;line-height:1.35;color:#476174;margin-top:3px}
.cge-check-daily-note{font-size:11px;color:#516b7e;grid-column:1/-1;margin:0}
`;
function renderDaily(container,response,day){
 if(!container)return;
 if(!document.getElementById('cge-check-daily-css')){const e=document.createElement('style');e.id='cge-check-daily-css';e.textContent=css;document.head.append(e)}
 container.className='cge-check-daily';container.replaceChildren();
 const add=(parent,tag,value,clazz)=>{const el=document.createElement(tag);if(clazz)el.className=clazz;el.textContent=value;parent.append(el);return el};
 dailyModel(response,day).forEach(x=>{const el=document.createElement('div');el.className='cge-check-day';el.dataset.kind=x.kind;add(el,'b','Ambulanza '+x.vehicle);add(el,'span',x.title);add(el,'small',x.detail);if(x.functional)add(el,'small',x.functional);if(x.anomalies)add(el,'small',x.anomalies+' anomalie nella checklist');container.append(el)});
 add(container,'p','Registra un nuovo controllo prima del servizio secondo le procedure. Il riepilogo di oggi non certifica la disponibilità del mezzo o la copertura di ogni turno.','cge-check-daily-note');
}
root.NexusChecklistSafety={vehicles,start,suffix,devices,assess,validateFunctional,romeDay,loadToday,dailyModel,renderDaily};
})(typeof window!=='undefined'?window:globalThis);
