/* NEXUS Radar operativo v1 – consultazione; nessuna scrittura o propria connessione. */
(function(global){
'use strict';
const DAY=1440,FASCE=[{key:'NOTTE',start:0,end:420,label:'00–07'},{key:'MATTINO',start:420,end:840,label:'07–14'},{key:'POMERIGGIO',start:840,end:1140,label:'14–19'},{key:'SERA',start:1140,end:1440,label:'19–24'}];
const kinds={EMERGENZA:{label:'118',view:'emergency',cls:'emg',second:'CAPO_SERVIZIO'},DIMISSIONI:{label:'Dimissioni',view:'dimissioni',cls:'dim',second:'CAPO_SERVIZIO'},ASSISTENZA:{label:'Assistenza',view:'assistance',cls:'ass',second:'SOCCORRITORE'}};
const txt=v=>String(v??'').trim(),up=v=>txt(v).toUpperCase(),code=v=>{const s=txt(v);return /^\d{1,2}$/.test(s)?s.padStart(2,'0'):s};
const esc=v=>txt(v).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const arr=v=>Array.isArray(v)?v:[],data=r=>arr(r?.data),err=r=>!r||!!r.error;
const min=v=>{const m=txt(v).match(/^(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/);if(!m)return null;const h=+m[1],n=+m[2];return h<=24&&n<60&&(h<24||n===0)?h*60+n:null};
const fmt=v=>v==null?'—':String(Math.floor(v/60)).padStart(2,'0')+':'+String(v%60).padStart(2,'0');
const romeMinutes=v=>{const p=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Rome',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(v);return (+p.find(x=>x.type==='hour')?.value%24)*60+(+p.find(x=>x.type==='minute')?.value)};
const roleLabel=r=>({AUTISTA:'Autista',CAPO_SERVIZIO:'Capo servizio',SOCCORRITORE:'Soccorritore',SECONDO_SOCCORRITORE:'2° soccorritore',AFFIANCATO:'Tirocinante'})[r]||txt(r);
const terminal=s=>['CHIUSO','TERMINATO','COMPLETATO','CONTABILIZZATO','DA CONTABILIZZARE','ANNULLATO'].includes(up(s));
const activeService=s=>!terminal(s.stato_gestionale)&&!['CHIUSO','TERMINATO','COMPLETATO','ANNULLATO'].includes(up(s.stato_operativo));
const typeName=s=>txt(s?.tipo_servizio_altro)||txt(s?.tipo_servizio)||'Servizio';
function travelKind(s){const t=up([s?.tipo_servizio,s?.tipo_servizio_altro].join(' '));return t.includes('118')?'emg':t.includes('DIMISSION')?'dim':/ASSISTENZ|MANIFESTAZION/.test(t)?'ass':'transport'}
function datesafe(day){return /^\d{4}-\d{2}-\d{2}$/.test(txt(day))}
function shiftFor(r,key){return arr(r).filter(x=>up(x.fascia)===key)}
function model(input){
 const current=input.current||{},prev=input.previous||{},now=Number.isFinite(input.minute)?input.minute:romeMinutes(input.now||new Date());
 const slots=[],events=[],unplaced=[],uncertainCodes=new Set(),vehicles=new Set(['06','07','08','09']);
 const actualVehicles=data(current.mz);actualVehicles.forEach(v=>{if(code(v.codice))vehicles.add(code(v.codice))});
 const pushUnplaced=(title,reason,target)=>unplaced.push({title,reason,target});
 for(const [kind,cfg] of Object.entries(kinds)){
  for(const slot of FASCE){
   const source=slot.key==='NOTTE'?prev:current;
   const res=kind==='EMERGENZA'?source.emg:kind==='DIMISSIONI'?source.dim:source.ass;
   const rows=shiftFor(data(res),slot.key);
   const assigns=kind==='ASSISTENZA'?[]:shiftFor(data(source.shifts),slot.key).filter(x=>up(x.tipo)===kind);
   const codes=[...new Set([...assigns.map(x=>code(x.mezzo)),...(kind==='EMERGENZA'?rows.map(x=>code(x.mezzo)):[])].filter(Boolean))];
   const incomplete=err(res)||(kind!=='ASSISTENZA'&&err(source.shifts));
   const roles=rows.some(x=>up(x.ruolo)==='AUTISTA')&&rows.some(x=>up(x.ruolo)===cfg.second);
   const coverage=incomplete?'unknown':!rows.length&&!codes.length?'empty':roles&&(kind==='ASSISTENZA'||codes.length===1)?'covered':'warning';
   const currentSlot=slot.start<=now&&now<slot.end;
   const members=rows.map(x=>roleLabel(up(x.ruolo))+': '+(txt(x.nome_completo)||txt(x.badge_personale)||'—')).join(' · ');
   const status=coverage==='covered'?'Coperto':coverage==='warning'?'Da completare':coverage==='unknown'?'Dati non disponibili':'Nessuna iscrizione rilevata';
   const record={kind,...slot,codes,coverage,status,members,view:cfg.view,current:currentSlot,night:slot.key==='NOTTE',day:slot.key==='NOTTE'?input.previousDay:input.day};
   slots.push(record);
   if(kind==='ASSISTENZA')continue; // fasce assistenza non hanno assegnazione mezzo; i servizi calendarizzati sì.
   if(!codes.length&&rows.length)pushUnplaced(cfg.label+' · '+slot.label,'Mezzo non assegnato',{view:cfg.view});
   for(const v of codes){vehicles.add(v);events.push({key:'turn-'+kind+'-'+slot.key+'-'+v,vehicle:v,start:slot.start,end:slot.end,kind:coverage==='warning'||coverage==='unknown'?'warn':cfg.cls,group:0,planned:true,title:cfg.label+' · turno',status,detail:(slot.key==='NOTTE'?'Notte dal giorno precedente. ':'')+(members||'Nessun nominativo rilevato.')+(codes.length>1?' · Più mezzi associati alla fascia: verifica.':''),target:{view:cfg.view},busy:currentSlot,closed:slot.end<=now,when:fmt(slot.start)+'–'+fmt(slot.end)})}
  }
 }
 function eventsFor(source,previous){
  const sheets=data(source.fg),services=data(source.sv),serviceMap=new Map(services.map(s=>[txt(s.id),s])),linked=new Map();
  for(const f of sheets){const id=txt(f.servizio_giornaliero_id)||txt(services.find(s=>txt(s.foglio_viaggio_id)===txt(f.id))?.id);if(id){if(!linked.has(id))linked.set(id,[]);linked.get(id).push(f)}}
  const used=new Set();
  function add(s,f){
   if(up(s?.stato_gestionale)==='ANNULLATO'||up(f?.stato)==='ANNULLATO')return;
   if(f)used.add(txt(f.id));
   const v=code(f?.mezzo||s?.mezzo),title=typeName(s||f),key=(f?'foglio-'+txt(f.id):'servizio-'+txt(s?.id))+(previous?'-prec':'');
   const actualStart=min(f?.ora_partenza_servizio),actualEnd=min(f?.ora_arrivo_sede);
   let start=actualStart??min(s?.ora_partenza_prevista??f?.ora_partenza_prevista),end=actualEnd??min(s?.ora_rientro_previsto??f?.ora_rientro_previsto);
   const actual=actualStart!==null&&actualEnd!==null,planned=!actual;
   let state=f?up(f.stato):up(s?.stato_gestionale||s?.stato_operativo),closed=f?state==='CHIUSO':terminal(state),open=f?state==='APERTO':activeService(s||{});
   const target=f?{sheetId:txt(f.id)}:{serviceId:txt(s?.id)};
   if(!v){if(!previous&&!closed)pushUnplaced(title,'Mezzo non indicato',target);return}
   vehicles.add(v);
   if(start===null||start>=DAY){
    if(!previous&&!closed){
     pushUnplaced('Mezzo '+v+' · '+title,'Orario di partenza non indicato',target);
     // Un servizio attivo senza partenza verificabile non permette di dichiarare libero il mezzo.
     if(s&&activeService(s))uncertainCodes.add(v);
    }
    if(previous&&f&&open)pushUnplaced('Mezzo '+v+' · '+title,'Foglio del giorno precedente ancora aperto; orari da verificare',target);
    return;
   }
   const missingEnd=end===null||end===start;
   const crossed=!missingEnd&&end<start;
   const originalStart=start,originalEnd=end;
   if(previous){
    if(crossed){start=0;end=Math.min(DAY,end);if(!end)return}
    else if(f&&open&&missingEnd){pushUnplaced('Mezzo '+v+' · '+title,'Foglio precedente ancora aperto; rientro non verificabile',target);return}
    else {if(f&&open)pushUnplaced('Mezzo '+v+' · '+title,'Foglio del giorno precedente ancora aperto; verifica lo stato',target);return}
   }else if(crossed)end=DAY;
   else if(missingEnd)end=null;
   if(end!==null&&end<=start)return;
   const when=(previous?'Prosecuzione dal giorno precedente · ':'')+fmt(originalStart)+'–'+(missingEnd?'rientro non indicato':fmt(originalEnd))+(crossed?' (+1 giorno)':'')+' · '+(actual?'orari effettivi':actualStart!==null||actualEnd!==null?'orari effettivi / previsti':'orari previsti');
   const busy=!closed&&open&&(start<=now&&(end===null||now<end)||state==='APERTO'||state==='IN CORSO'||state==='PRESO IN CARICO');
   const note=[f?.numero_foglio?'Foglio '+txt(f.numero_foglio):s?.numero_foglio?'Foglio '+txt(s.numero_foglio):'',state||'Stato non registrato',when].filter(Boolean).join(' · ');
   events.push({key,vehicle:v,start,end,kind:travelKind(s||f),group:1,title,status:state||'Da verificare',detail:note,target,planned,closed,busy,when,previous});
  }
  for(const s of services){const fs=linked.get(txt(s.id))||[];if(fs.length){for(const f of fs)add(s,f)}else add(s,null)}
  for(const f of sheets)if(!used.has(txt(f.id)))add(serviceMap.get(txt(f.servizio_giornaliero_id))||null,f);
 }
 eventsFor(current,false);eventsFor(prev,true);
 // Disponibilità prudente: un foglio aperto, anche senza orario, occupa il mezzo.
 const openCodes=new Set([...data(current.fg),...data(prev.fg)].filter(f=>up(f.stato)==='APERTO').map(f=>code(f.mezzo)).filter(Boolean));
 const allErrors=['emg','dim','ass','sv','fg','shifts','mz'].some(k=>err(current[k]))||['emg','dim','ass','sv','fg','shifts'].some(k=>err(prev[k]));
 const states=[...vehicles].sort((a,b)=>a.localeCompare(b,'it',{numeric:true})).map(v=>{
  const record=actualVehicles.find(x=>code(x.codice)===v),status=up(record?.stato_operativo);
  const knownOff=record&&(!record.attivo||!['DISPONIBILE','OPERATIVO'].includes(status||'DISPONIBILE'));
  if(knownOff)return {vehicle:v,status:record.attivo?status||'NON DISPONIBILE':'NON ATTIVO',kind:'off',detail:txt(record.tipologia)||'Mezzo'};
  const busyEvents=events.filter(e=>e.vehicle===v&&e.busy);
  const busy=busyEvents.length>0||openCodes.has(v);
  if(busy)return {vehicle:v,status:busyEvents.some(e=>e.group===0&&e.title.startsWith('118'))?'118 IN TURNO':openCodes.has(v)?'FOGLIO APERTO':'IMPEGNATO',kind:'busy',detail:txt(record?.tipologia)||'Mezzo'};
  if(!record||allErrors||!status||uncertainCodes.has(v))return {vehicle:v,status:'DA VERIFICARE',kind:'unknown',detail:txt(record?.tipologia)||'Mezzo'};
  return {vehicle:v,status:'NESSUN IMPEGNO',kind:'free',detail:txt(record.tipologia)||'Mezzo'};
 });
 const emergency=slots.find(s=>s.kind==='EMERGENZA'&&s.current);
 return {day:input.day,now,slots,events,unplaced,states,allErrors,emergency,activeCount:err(current.sv)?null:data(current.sv).filter(activeService).length,openCount:err(current.fg)?null:data(current.fg).filter(f=>up(f.stato)==='APERTO').length,closedCount:err(current.fg)?null:data(current.fg).filter(f=>up(f.stato)==='CHIUSO').length,anomalyCount:err(input.checklist)||!Number.isFinite(input.checklist.count)?null:input.checklist.count,problemCount:input.problemCount,problemIncomplete:input.problemIncomplete,dayLabel:datesafe(input.day)?new Intl.DateTimeFormat('it-IT',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'Europe/Rome'}).format(new Date(input.day+'T12:00:00Z')):'Oggi'};
}
function tracks(events,begin,end){
 const visible=events.filter(e=>e.start<end&&(e.end===null?e.start>=begin:e.end>begin)).sort((a,b)=>a.group-b.group||a.start-b.start||String(a.key).localeCompare(String(b.key)));
 const ends=[],out=[];
 for(const e of visible){let st=Math.max(begin,e.start),en=e.end===null?Math.min(end,st+12):Math.min(end,e.end);let i=0;while(ends[i]>st)i++;ends[i]=en;out.push({...e,clipStart:st,clipEnd:en,track:i})}
 return {events:out,count:Math.max(1,ends.length)}
}
let currentModel=null,callback=null,selected=null,rangeStart=null;
const el=id=>document.getElementById(id);
function openTarget(t){if(!t||!callback)return;try{if(t.sheetId)return callback.openSheet(t.sheetId);if(t.serviceId)return callback.openService(t.serviceId);if(t.view)return callback.openView(t.view);if(t.checklist)return callback.openChecklist()}catch(e){console.warn('Radar: apertura non riuscita',e)}}
const display=v=>v===null||v===undefined?'—':String(v);
function setMetric(id,value,note,kind){const n=el(id);if(!n)return;n.querySelector('b').textContent=value;n.querySelector('span').textContent=note;n.dataset.tone=kind||''}
function safeDetail(e){const title=el('radarDetailTitle'),desc=el('radarDetailText'),badge=el('radarDetailBadge'),btn=el('radarDetailOpen');if(!e){title.textContent='Seleziona un blocco del radar';desc.textContent='Il dettaglio rimanda al documento o turnario originale.';badge.textContent='';badge.className='radar-badge';btn.hidden=true;return}
 selected=e.key;title.textContent='Mezzo '+e.vehicle+' · '+e.title+' · '+e.when;desc.textContent=e.detail;badge.textContent=e.status;badge.className='radar-badge '+(e.kind==='warn'?'warning':e.closed?'quiet':e.busy?'active':'neutral');btn.hidden=false;btn.onclick=()=>openTarget(e.target);
 el('radarTimeline').querySelectorAll('[data-radar-event]').forEach(x=>{x.classList.toggle('selected',x.dataset.radarEvent===e.key);x.setAttribute('aria-pressed',String(x.dataset.radarEvent===e.key))});
}
function redraw(){
 const m=currentModel;if(!m)return;const start=rangeStart??0,end=1440,len=end-start,step=start===0?240:120,axis=[];
 for(let t=start;t<=end;t+=step){const p=(t-start)/len*100;axis.push('<span style="left:'+p+'%">'+fmt(t)+'</span>')}
 const nowMarker=(axis=false)=>m.now>=start&&m.now<end?'<span class="radar-now-line" style="left:'+((m.now-start)/len*100)+'%">'+(axis?'<b>'+fmt(m.now)+' · ORA</b>':'')+'</span>':'';
 let html='<div class="radar-time-title">MEZZO / ORA</div><div class="radar-axis">'+axis.join('')+nowMarker(true)+'</div>';
 for(const state of m.states){
  const lane=tracks(m.events.filter(e=>e.vehicle===state.vehicle),start,end);
  html+='<div class="radar-car"><strong>'+esc(state.vehicle)+'</strong><small>'+esc(state.detail)+'</small><span class="radar-car-state '+state.kind+'">'+esc(state.status)+'</span></div><div class="radar-lane" style="--radar-cols:'+Math.max(1,len/step)+';min-height:'+Math.max(61,lane.count*35+15)+'px">';
  for(const e of lane.events){
   const left=(e.clipStart-start)/len*100,width=(e.clipEnd-e.clipStart)/len*100,top=7+e.track*35;
   const marker=e.end===null?' radar-point':'';
   html+='<button type="button" class="radar-event '+e.kind+(e.closed?' done':'')+marker+'" data-radar-event="'+esc(e.key)+'" style="left:calc('+left+'% + 2px);top:'+top+'px;'+(e.end===null?'width:26px':'width:calc('+width+'% - 4px)')+'" aria-label="'+esc('Mezzo '+e.vehicle+' · '+e.title+' · '+e.when+' · '+e.status)+'" title="'+esc(e.title+' · '+e.when+' · '+e.status)+'"><b>'+esc(e.end===null?'?':e.title)+'</b><small>'+esc(e.end===null?'Orario da verificare':e.when.split(' · ')[0])+'</small></button>';
  }
  html+=nowMarker()+'</div>';
 }
 el('radarTimeline').innerHTML=html;el('radarTimeline').querySelectorAll('[data-radar-event]').forEach(b=>b.onclick=()=>safeDetail(m.events.find(e=>e.key===b.dataset.radarEvent)));
 const shown=new Set(tracks(m.events,start,end).events.map(x=>x.key));let e=m.events.find(x=>x.key===selected&&shown.has(x.key))||m.events.find(x=>x.busy&&shown.has(x.key))||m.events.find(x=>shown.has(x.key));safeDetail(e||null);
 el('radarAll').setAttribute('aria-pressed',String(start===0));el('radarHalf').setAttribute('aria-pressed',String(start!==0));
}
function markLoading(){const note=el('radarDataNote');if(currentModel&&note)note.textContent='Aggiornamento in corso: sono mostrati gli ultimi dati ricevuti.'}
function render(input,actions){
 if(!['AMMINISTRATORE','CENTRALINO'].includes(input.role))return;
 const root=el('dash');if(!root||!el('radarPanel'))return;
 const m=model(input);if(currentModel?.day!==m.day){rangeStart=null;selected=null}currentModel=m;callback=actions;
 el('radarDate').textContent=m.dayLabel;
 const e=m.emergency,coverage=e?.coverage;
 setMetric('radarEmergency',coverage==='covered'?'COPERTA':coverage==='unknown'?'DA VERIFICARE':'DA COMPLETARE',e?(e.label+' · '+(e.codes.length?e.codes.map(x=>'Mezzo '+x).join(', '):'Mezzo non indicato')):'Fascia non verificata',coverage==='covered'?'good':coverage==='unknown'?'neutral':'bad');
 const noCommit=m.states.filter(x=>x.kind==='free').length,unknown=m.states.some(x=>x.kind==='unknown');
 setMetric('radarVehicles',unknown?'—':noCommit+' / '+m.states.length,unknown?'Dati incompleti / da verificare':'Mezzi senza impegni rilevati ora',unknown?'neutral':noCommit?'good':'neutral');
 setMetric('radarServices',display(m.activeCount)+' / '+display(m.openCount),'Servizi da svolgere o in corso / fogli aperti oggi','neutral');
 setMetric('radarProblemShortcut',m.problemCount==null?'—':String(m.problemCount)+(m.problemIncomplete?' + ?':''), 'Problemi operativi · checklist: '+display(m.anomalyCount),m.problemCount||m.anomalyCount?'bad':'neutral');
 el('radarDataNote').textContent=m.allErrors?'Dati parziali: non usare gli spazi vuoti come disponibilità. Alcune fonti non sono disponibili.':'Orari dei servizi effettivi se registrati, altrimenti previsti. Spazio vuoto ≠ disponibilità garantita.';
 let cov='<div class="radar-shift-name">Attività</div>'+FASCE.map(s=>'<div class="radar-shift-head">'+s.label+'</div>').join('');
 for(const [kind,config] of Object.entries(kinds)){
  cov+='<div class="radar-shift-name">'+esc(config.label)+'</div>';
  for(const slot of m.slots.filter(s=>s.kind===kind)){
   const content=slot.coverage==='covered'?'Coperto':slot.coverage==='warning'?'Da completare':slot.coverage==='unknown'?'Non verificabile':'Nessuna iscrizione';
   cov+='<button type="button" class="radar-shift-cell '+slot.coverage+(slot.current?' current':'')+'" data-radar-shift="'+esc(kind+'|'+slot.key)+'" title="'+esc((slot.night?'Dal giorno precedente. ':'')+slot.members)+'"><b>'+esc(content)+'</b><small>'+esc(slot.codes.join(' · ')||'—')+'</small></button>';
  }
 }
 el('radarCoverage').innerHTML=cov;el('radarCoverage').querySelectorAll('[data-radar-shift]').forEach(b=>b.onclick=()=>{const [k,s]=b.dataset.radarShift.split('|');const slot=m.slots.find(x=>x.kind===k&&x.key===s);if(slot){const detail=el('radarShiftDetail');detail.hidden=false;detail.textContent=(kinds[k]?.label||k)+' · '+slot.label+' · '+(slot.night?'Notte del giorno precedente. ':'')+(slot.members||slot.status)+(slot.codes.length?' · Mezzo '+slot.codes.join(', '):'');el('radarShiftOpen').hidden=false;el('radarShiftOpen').onclick=()=>openTarget({view:slot.view})}});
 el('radarUnplaced').innerHTML=m.unplaced.length?'<strong>'+m.unplaced.length+' impegni da verificare fuori dalla mappa</strong>'+m.unplaced.map((x,i)=>'<div>'+esc(x.title)+' · '+esc(x.reason)+' <button type="button" class="btn secondary" data-radar-unplaced="'+i+'">Apri</button></div>').join(''):'';
 el('radarUnplaced').hidden=!m.unplaced.length;el('radarUnplaced').querySelectorAll('[data-radar-unplaced]').forEach(b=>b.onclick=()=>openTarget(m.unplaced[+b.dataset.radarUnplaced]?.target));
 const info=el('radarChecklistStatus');info.textContent=m.anomalyCount===null?'Segnalazioni checklist non verificabili':m.anomalyCount===0?'Nessuna segnalazione checklist aperta':m.anomalyCount+' segnalazione/i checklist da risolvere';info.className='radar-check-status '+(m.anomalyCount===null?'unknown':m.anomalyCount?'attention':'good');el('radarChecklistOpen').onclick=()=>openTarget({checklist:true});
 el('radarProblemShortcut').onclick=()=>el('radarPriorityPanel').scrollIntoView({behavior:'smooth',block:'start'});
 el('radarAll').onclick=()=>{rangeStart=0;redraw()};el('radarHalf').onclick=()=>{rangeStart=720;redraw()};redraw();
 // Riutilizza gli elementi originali (compresi pulsanti e gestori nativi), senza duplicare i dati.
 const moves=[['dashVehicleStatus','radarVehicleSlot'],['dashTodayCrews','radarCrewSlot'],['dashTodayServices','radarServicesSlot'],['dashOpsProblemBadge','radarPriorityBadge'],['dashTodayProblems','radarProblemsSlot'],['dashPersonnelExpiriesCard','radarExpiriesGrid'],['dashVehicleExpiriesCard','radarExpiriesGrid'],['dashSmartHours','radarExpiriesGrid']];
 if(!root.classList.contains('radar-ready')){
  if(moves.some(([a,b])=>!el(a)||!el(b)))throw new Error('Elementi dashboard mancanti');
  for(const [a,b] of moves)el(b).append(el(a));
  el('dashTodayServices').hidden=false;
 }
 root.classList.add('radar-ready');el('radarPanel').classList.remove('hidden');el('radarLower').classList.remove('hidden');el('radarCoveragePanel').classList.remove('hidden');el('radarServicesPanel').classList.remove('hidden');el('radarPriorityPanel').classList.remove('hidden');el('radarChecklistPanel').classList.remove('hidden');
}
global.NexusRadar={model,tracks,render,markLoading,romeMinutes};
})(typeof window!=='undefined'?window:globalThis);
