/* NEXUS Sala operativa V15.16 – sola lettura, orari programmati; stato operativo separato. */
(function(global){
'use strict';
const DAY=1440,FASCE=[{key:'NOTTE',start:0,end:420,label:'00–07'},{key:'MATTINO',start:420,end:840,label:'07–14'},{key:'POMERIGGIO',start:840,end:1140,label:'14–19'},{key:'SERA',start:1140,end:1440,label:'19–24'}];
const kinds={EMERGENZA:{label:'118',view:'emergency',cls:'emg',second:'CAPO_SERVIZIO'},DIMISSIONI:{label:'Dimissioni',view:'dimissioni',cls:'dim',second:'CAPO_SERVIZIO'},ASSISTENZA:{label:'Assistenza',view:'assistance',cls:'ass',second:'SOCCORRITORE'}};
const txt=v=>String(v??'').trim(),up=v=>txt(v).toUpperCase(),code=v=>{const s=txt(v);return /^\d{1,2}$/.test(s)?s.padStart(2,'0'):s};
const esc=v=>txt(v).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const arr=v=>Array.isArray(v)?v:[],data=r=>arr(r?.data),err=r=>!r||!!r.error;
const min=v=>{const m=txt(v).match(/^(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/);if(!m)return null;const h=+m[1],n=+m[2];return h<=24&&n<60&&(h<24||n===0)?h*60+n:null};
const fmt=v=>v==null?'—':String(Math.floor(v/60)).padStart(2,'0')+':'+String(v%60).padStart(2,'0');
const shiftDay=(d,n)=>{const a=new Date(d+'T12:00:00Z');a.setUTCDate(a.getUTCDate()+n);return a.toISOString().slice(0,10)};
const shortDay=d=>d.slice(8,10)+'/'+d.slice(5,7);
const stamp=(d,m)=>shortDay(shiftDay(d,Math.floor(m/DAY)))+' · '+fmt(((m%DAY)+DAY)%DAY);
const responseError=r=>err(r)||!Array.isArray(r?.data)||(Number.isInteger(r.count)&&r.count!==r.data.length);
const completeCrew=s=>['SERVIZIO INTERNO','INTERNO'].includes(up(s.tipo_servizio))?Number(s.componenti_equipaggio||0)>=1:s.equipaggio_completo===true;
const romeMinutes=v=>{const p=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Rome',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(v);return (+p.find(x=>x.type==='hour')?.value%24)*60+(+p.find(x=>x.type==='minute')?.value)};
const roleLabel=r=>({AUTISTA:'Autista',CAPO_SERVIZIO:'Capo servizio',SOCCORRITORE:'Soccorritore',SECONDO_SOCCORRITORE:'2° soccorritore',ACCOMPAGNATORE:'Accompagnatore',AFFIANCATO:'Tirocinante'})[r]||txt(r);
const crewRoles=[['AUTISTA','autista','badge_autista'],['CAPO_SERVIZIO','capo_servizio','badge_capo_servizio'],['SOCCORRITORE','soccorritore','badge_soccorritore'],['SECONDO_SOCCORRITORE','secondo_soccorritore','badge_secondo'],['ACCOMPAGNATORE','accompagnatore','badge_accompagnatore'],['AFFIANCATO','affiancato','badge_affiancato']];
const crewLabel=(name,badge)=>txt(name)||(txt(badge)?'Badge '+txt(badge)+' · nominativo non disponibile':'');
function sheetCrew(f){return f?crewRoles.map(([role,name,badge])=>({role,name:crewLabel(f[name],f[badge])})).filter(x=>x.name):[]}
function assignmentCrew(r){
 return arr(r).map(x=>({role:up(x.ruolo),name:crewLabel(x.personale?.nome_completo??x.personale?.[0]?.nome_completo,x.badge_personale),pending:x.confermato===false})).filter(x=>x.name)
 .sort((a,b)=>{const rank=r=>{const i=crewRoles.findIndex(x=>x[0]===r);return i<0?99:i};return rank(a.role)-rank(b.role)});
}
function crewList(rows,source){
 return '<ul class="sp-crew-list">'+rows.map(x=>'<li><small>'+esc(roleLabel(x.role)||(x.role||'Componente'))+(x.pending?' · Da confermare':'')+'</small><b>'+esc(x.name)+'</b></li>').join('')+'</ul><small class="sp-crew-source">'+esc(source)+'</small>';
}
const terminal=s=>['CHIUSO','TERMINATO','COMPLETATO','CONTABILIZZATO','DA CONTABILIZZARE','ANNULLATO'].includes(up(s));
const activeService=s=>!terminal(s.stato_gestionale)&&!['CHIUSO','TERMINATO','COMPLETATO','ANNULLATO'].includes(up(s.stato_operativo));
const typeName=s=>txt(s?.tipo_servizio_altro)||txt(s?.tipo_servizio)||'Servizio';
function travelKind(s){const t=up([s?.tipo_servizio,s?.tipo_servizio_altro].join(' '));return t.includes('118')?'emg':t.includes('DIMISSION')?'dim':/ASSISTENZ|MANIFESTAZION/.test(t)?'ass':'transport'}
function datesafe(day){return /^\d{4}-\d{2}-\d{2}$/.test(txt(day))}
function shiftFor(r,key){return arr(r).filter(x=>up(x.fascia)===key)}
function model(input){
 const current=input.current||{},prev=input.previous||{},now=Number.isFinite(input.minute)?input.minute:romeMinutes(input.now||new Date());
 const slots=[],events=[],unplaced=[],uncertainCodes=new Set(),vehicles=new Set(['06','07','08','09']);
 const tomorrow=input.next||{},hasNext=!!input.nextDay;
 const actualVehicles=data(current.mz);actualVehicles.forEach(v=>{if(code(v.codice))vehicles.add(code(v.codice))});
 const pushUnplaced=(title,reason,target,day=input.day,vehicle=null)=>unplaced.push({title,reason,target,day,vehicle});
 for(const [kind,cfg] of Object.entries(kinds)){
  for(const offset of hasNext?[0,DAY]:[0]) for(const baseSlot of FASCE){
   const slot={...baseSlot,start:baseSlot.start+offset,end:baseSlot.end+offset};
   const date=offset?input.nextDay:input.day;
   const source=slot.key==='NOTTE'?(offset?current:prev):(offset?tomorrow:current);
   const res=kind==='EMERGENZA'?source.emg:kind==='DIMISSIONI'?source.dim:source.ass;
   const rows=shiftFor(data(res),slot.key);
   const assigns=kind==='ASSISTENZA'?[]:shiftFor(data(source.shifts),slot.key).filter(x=>up(x.tipo)===kind);
   const codes=[...new Set([...assigns.map(x=>code(x.mezzo)),...(kind==='EMERGENZA'?rows.map(x=>code(x.mezzo)):[])].filter(Boolean))];
   const incomplete=responseError(res)||(kind!=='ASSISTENZA'&&responseError(source.shifts));
   const roles=rows.some(x=>up(x.ruolo)==='AUTISTA')&&rows.some(x=>up(x.ruolo)===cfg.second);
   const distinctCrew=kind==='ASSISTENZA'||rows.filter(x=>up(x.ruolo)==='AUTISTA').some(a=>rows.some(b=>up(b.ruolo)===cfg.second&&(!txt(a.badge_personale)||!txt(b.badge_personale)||txt(a.badge_personale)!==txt(b.badge_personale))));
   const coverage=incomplete?'unknown':!rows.length&&!codes.length?'empty':roles&&distinctCrew&&(kind==='ASSISTENZA'||codes.length===1)?'covered':'warning';
   const currentSlot=offset===0&&slot.start<=now&&now<slot.end;
   const members=rows.map(x=>roleLabel(up(x.ruolo))+': '+(txt(x.nome_completo)||txt(x.badge_personale)||'—')).join(' · ');
   const status=coverage==='covered'?'Coperto':coverage==='warning'?'Da completare':coverage==='unknown'?'Dati non disponibili':'Nessuna iscrizione rilevata';
   const record={kind,...slot,codes,coverage,status,members,view:cfg.view,current:currentSlot,night:slot.key==='NOTTE',day:slot.key==='NOTTE'?(offset?input.day:input.previousDay):date,date};
   slots.push(record);
   if(kind==='ASSISTENZA')continue; // fasce assistenza non hanno assegnazione mezzo; i servizi calendarizzati sì.
   if(!codes.length&&rows.length)pushUnplaced(cfg.label+' · '+slot.label,'Mezzo non assegnato',{view:cfg.view},date);
   for(const v of codes){vehicles.add(v);events.push({key:'turn-'+date+'-'+kind+'-'+slot.key+'-'+v,vehicle:v,start:slot.start,end:slot.end,kind:coverage==='warning'||coverage==='unknown'?'warn':cfg.cls,group:0,planned:true,title:cfg.label+' · '+slot.key.toLowerCase(),status,critical:coverage!=='covered',detail:(slot.key==='NOTTE'?'Notte dal giorno precedente. ':'')+(members||'Nessun nominativo rilevato.')+(codes.length>1?' · Più mezzi associati alla fascia: verifica.':''),target:{view:cfg.view},busy:currentSlot,closed:slot.end<=now,when:stamp(input.day,slot.start)+'–'+stamp(input.day,slot.end),date})}
  }
 }
 function eventsFor(source,previous,offset=0){
  const date=previous?input.previousDay:offset?input.nextDay:input.day;
  const sheets=data(source.fg),services=data(source.sv),serviceMap=new Map(services.map(s=>[txt(s.id),s])),linked=new Map();
  for(const f of sheets){const id=txt(f.servizio_giornaliero_id)||txt(services.find(s=>txt(s.foglio_viaggio_id)===txt(f.id))?.id);if(id){if(!linked.has(id))linked.set(id,[]);linked.get(id).push(f)}}
  const used=new Set();
  function add(s,f){
   if(up(s?.stato_gestionale)==='ANNULLATO'||up(f?.stato)==='ANNULLATO')return;
   if(f)used.add(txt(f.id));
   const v=code(f?.mezzo||s?.mezzo),title=typeName(s||f),key=(f?'foglio-'+txt(f.id):'servizio-'+txt(s?.id));
   const actualStart=min(f?.ora_partenza_servizio),actualEnd=min(f?.ora_arrivo_sede);
   let start=actualStart??min(s?.ora_partenza_prevista??f?.ora_partenza_prevista),end=actualEnd??min(s?.ora_rientro_previsto??f?.ora_rientro_previsto);
   const actual=actualStart!==null&&actualEnd!==null,planned=!actual;
   let state=f?up(f.stato):up(s?.stato_gestionale||s?.stato_operativo),closed=f?state==='CHIUSO':terminal(state),open=f?['APERTO','SOSPESO'].includes(state):activeService(s||{});
   const target=f?{sheetId:txt(f.id)}:{serviceId:txt(s?.id)};
   if(!v){if(!previous&&!closed)pushUnplaced(title,'Mezzo non indicato',target,date);return}
   vehicles.add(v);
   if(start===null||start>=DAY){
    if(!previous&&!closed){
     pushUnplaced('Mezzo '+v+' · '+title,'Orario di partenza non indicato',target,date,v);
     // Un servizio attivo senza partenza verificabile non permette di dichiarare libero il mezzo.
     if(!offset&&s&&activeService(s))uncertainCodes.add(v);
    }
    if(previous&&f&&open)pushUnplaced('Mezzo '+v+' · '+title,'Foglio del giorno precedente ancora aperto; orari da verificare',target,date,v);
    return;
   }
   const missingEnd=end===null||end===start;
   const crossed=!missingEnd&&end<start;
   const originalStart=start,originalEnd=end;
   if(previous){
    if(crossed){start=0;end=Math.min(DAY,end);if(!end)return}
    else if(f&&open&&missingEnd){pushUnplaced('Mezzo '+v+' · '+title,'Foglio precedente ancora aperto; rientro non verificabile',target,date,v);return}
    else {if(f&&open)pushUnplaced('Mezzo '+v+' · '+title,'Foglio del giorno precedente ancora aperto; verifica lo stato',target,date,v);return}
   }else if(crossed)end+=DAY;
   else if(missingEnd)end=null;
   if(end!==null&&end<=start)return;
   const when=(previous?'Prosecuzione dal giorno precedente · ':'')+stamp(date,originalStart)+'–'+(missingEnd?'rientro non indicato':stamp(date,originalEnd+(crossed?DAY:0)))+' · '+(actual?'orari effettivi':actualStart!==null||actualEnd!==null?'orari effettivi / previsti':'orari previsti');
   const busy=offset===0&&!closed&&open&&(start<=now&&(end===null||now<end)||state==='APERTO'||state==='SOSPESO'||state==='IN CORSO'||state==='PRESO IN CARICO');
   const crewWarning=!!s&&!closed&&!completeCrew(s),pastDue=!closed&&offset===0&&(end!==null&&end<=now||end===null&&start<now);
   const critical=!closed&&(crewWarning||missingEnd||pastDue);
   const statusLabel=[state||'Stato non registrato',crewWarning?'Equipaggio da verificare':'',missingEnd?'Rientro non indicato':'',pastDue?'Orario da verificare':''].filter(Boolean).join(' · ');
   const note=[f?.numero_foglio?'Foglio '+txt(f.numero_foglio):s?.numero_foglio?'Foglio '+txt(s.numero_foglio):'',statusLabel,when].filter(Boolean).join(' · ');
   // Un impegno senza rientro o oltre l'orario previsto resta un avviso, non una durata inventata.
   if(pastDue){pushUnplaced('Mezzo '+v+' · '+title,'Impegno non chiuso oltre l’orario indicato',target,date,v);}
   events.push({key,vehicle:v,start:start+offset,end:end===null?null:end+offset,kind:critical?'warn':travelKind(s||f),group:1,title,status:statusLabel,detail:note,target,planned,closed,busy,when,previous,date,critical});
  }
  for(const s of services){const fs=linked.get(txt(s.id))||[];if(fs.length){for(const f of fs)add(s,f)}else add(s,null)}
  for(const f of sheets)if(!used.has(txt(f.id)))add(serviceMap.get(txt(f.servizio_giornaliero_id))||null,f);
 }
 eventsFor(current,false);eventsFor(prev,true);if(hasNext)eventsFor(tomorrow,false,DAY);
 // Disponibilità prudente: un foglio aperto, anche senza orario, occupa il mezzo.
 const openCodes=new Set([...data(current.fg),...data(prev.fg)].filter(f=>['APERTO','SOSPESO'].includes(up(f.stato))).map(f=>code(f.mezzo)).filter(Boolean));
 const allErrors=['emg','dim','ass','sv','fg','shifts','mz'].some(k=>responseError(current[k]))||['emg','dim','ass','sv','fg','shifts'].some(k=>responseError(prev[k]));
 const futureErrors=!hasNext||['emg','dim','ass','sv','fg','shifts'].some(k=>responseError(tomorrow[k]));
 const states=[...vehicles].sort((a,b)=>a.localeCompare(b,'it',{numeric:true})).map(v=>{
  const record=actualVehicles.find(x=>code(x.codice)===v),status=up(record?.stato_operativo);
  const knownOff=record&&(!record.attivo||!['DISPONIBILE','OPERATIVO'].includes(status||'DISPONIBILE'));
  if(knownOff)return {vehicle:v,status:record.attivo?status||'NON DISPONIBILE':'NON ATTIVO',kind:'off',detail:txt(record.tipologia)||'Mezzo'};
  const busyEvents=events.filter(e=>e.vehicle===v&&e.busy);
  const busy=busyEvents.length>0||openCodes.has(v);
  if(busy)return {vehicle:v,status:busyEvents.some(e=>e.group===0&&e.title.startsWith('118'))?'118 IN TURNO':openCodes.has(v)?'FOGLIO APERTO / SOSPESO':'IMPEGNATO',kind:'busy',detail:txt(record?.tipologia)||'Mezzo'};
  if(!record||allErrors||!status||uncertainCodes.has(v))return {vehicle:v,status:'DA VERIFICARE',kind:'unknown',detail:txt(record?.tipologia)||'Mezzo'};
  return {vehicle:v,status:'NESSUN IMPEGNO',kind:'free',detail:txt(record.tipologia)||'Mezzo'};
 });
 const emergency=slots.find(s=>s.kind==='EMERGENZA'&&s.current);
 const checks=global.NexusChecklistSafety?.dailyModel(input.checklistDaily,input.day)||['07','08','09'].map(vehicle=>({vehicle,kind:'unknown',title:'Non verificabile',detail:'Dati checklist non disponibili'}));
 for(const state of states){state.checklist=checks.find(x=>x.vehicle===state.vehicle)||null;state.critical=state.kind==='off'||state.kind==='unknown'||!!(state.checklist&&state.checklist.kind!=='recorded');}
 // Deduplicazione difensiva per identificativo univoco. Le fasce notturne sono già costruite una sola volta.
 const uniqueEvents=[...new Map(events.map(e=>[e.key,e])).values()];
 const extraAlerts=[];
 for(const c of checks.filter(c=>c.kind!=='recorded')){extraAlerts.push({title:'Mezzo '+c.vehicle+' · checklist',detail:c.detail+(c.functional?' · '+c.functional:''),level:c.kind==='bad'?'alert':'warn',target:{checklist:true}})}
 // L'assenza di iscrizioni non dimostra l'assenza di copertura reale: invito a verificare il turnario.
 for(const slot of slots.filter(x=>x.kind==='EMERGENZA'&&x.start<now+DAY&&x.end>now&&x.coverage!=='covered'&&(x.date!==input.day||x.key==='NOTTE'||x.coverage!=='warning'||x.codes.length>1))){extraAlerts.push({title:'118 · '+shortDay(slot.date)+' · '+slot.label,detail:slot.status+' · Verificare il turnario',level:slot.coverage==='warning'?'alert':'warn',target:{view:slot.view}})}
 for(const e of uniqueEvents.filter(x=>x.date===input.nextDay&&x.critical&&!x.closed&&x.start<now+DAY&&x.end!==null&&x.end>now&&x.group===1)){extraAlerts.push({title:'Mezzo '+e.vehicle+' · '+e.title,detail:e.status+' · Verificare il servizio programmato',level:'warn',target:e.target})}
 if(allErrors||futureErrors)extraAlerts.push({title:'Radar · caricamento parziale',detail:'Non è possibile escludere criticità o impegni mancanti. Consulta i calendari.',level:'warn',target:{view:'calendar'}});
 return {day:input.day,now,slots,events:uniqueEvents,unplaced,states,allErrors,futureErrors,extraAlerts,emergency,activeCount:err(current.sv)?null:data(current.sv).filter(activeService).length,openCount:err(current.fg)?null:data(current.fg).filter(f=>up(f.stato)==='APERTO').length,closedCount:err(current.fg)?null:data(current.fg).filter(f=>up(f.stato)==='CHIUSO').length,anomalyCount:err(input.checklist)||!Number.isFinite(input.checklist.count)?null:input.checklist.count,problemCount:input.problemCount,problemIncomplete:input.problemIncomplete,dayLabel:datesafe(input.day)?new Intl.DateTimeFormat('it-IT',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'Europe/Rome'}).format(new Date(input.day+'T12:00:00Z')):'Oggi'};
}
// Timeline di sola consultazione. Le durate sono ESCLUSIVAMENTE programmate;
// gli stati operativi provengono dal modello originario, mai da una durata presunta.
function planBoard(input,m){
 const planned=[],seen=new Set(),vehicleCodes=new Set(data(input.current?.mz).map(x=>code(x.codice)).filter(Boolean));
 ['06','07','08','09'].forEach(x=>vehicleCodes.add(x));
 const validVehicle=v=>vehicleCodes.has(code(v))?code(v):'';
 const add=e=>{if(!seen.has(e.key)){seen.add(e.key);planned.push(e)}};
 for(const e of m.events.filter(x=>x.group===0)){
  const s=m.slots.find(x=>x.start===e.start&&x.end===e.end&&x.codes.includes(e.vehicle)&&kinds[x.kind]?.view===e.target?.view);
  add({...e,key:'p-'+e.key,vehicle:e.vehicle,group:0,planned:true,title:(s?.kind==='EMERGENZA'?'Turno 118':s?.kind==='DIMISSIONI'?'Turno dimissioni':'Turno'),crew:s?.members||s?.status||'Non verificabile',status:s?.status||e.status,coverage:s?.coverage||'unknown',planStart:e.start%DAY,planEnd:e.end%DAY,origin:'',dest:'',badge:s?.coverage==='covered'?'ok':'warn',date:e.date,when:''});
 }
 function sourcePlans(source,offset,date){
  if(!date)return;
  const services=data(source?.sv),sheets=data(source?.fg),byService=new Map(),used=new Set();
  for(const f of sheets){
   const id=txt(f.servizio_giornaliero_id)||txt(services.find(s=>txt(s.foglio_viaggio_id)===txt(f.id))?.id);
   if(id){if(!byService.has(id))byService.set(id,[]);byService.get(id).push(f)}
  }
  function entry(s,fs){
   if(up(s?.stato_gestionale)==='ANNULLATO')return;
   fs=fs.filter(f=>up(f.stato)!=='ANNULLATO');
   fs.forEach(f=>used.add(txt(f.id)));
   if(!s&&!fs.length)return;
   const f=fs.find(x=>['APERTO','SOSPESO'].includes(up(x.stato)))||fs.find(x=>txt(x.id)===txt(s?.foglio_viaggio_id))||fs[0];
   const rawVehicle=code(f?.mezzo||s?.mezzo),vehicle=validVehicle(rawVehicle),unassigned=!rawVehicle;
   const invalidVehicle=!!rawVehicle&&!vehicle;
   const state=f?up(f.stato):up(s?.stato_gestionale||s?.stato_operativo);
   const closed=f?state==='CHIUSO':terminal(state)||!!s&&!activeService(s);
   if(closed&&unassigned)return;
   const a=min(s?.ora_partenza_prevista??f?.ora_partenza_prevista),b=min(s?.ora_rientro_previsto??f?.ora_rientro_previsto);
   const validStart=a!==null&&a<DAY,validEnd=b!==null&&b!==a;
   const start=validStart?a+offset:null,end=validStart&&validEnd?b+offset+(b<a?DAY:0):null;
   if(closed&&!validStart)return;
   if(offset<0&&!(start!==null&&end!==null&&end>0))return; // Solo piani realmente a cavallo di mezzanotte.
   if(offset===DAY&&closed)return;
   const target=s?{serviceId:txt(s.id)}:{sheetId:txt(f.id)};
   const crewN=s?(s.componenti_equipaggio!==null&&s.componenti_equipaggio!==undefined&&Number.isFinite(Number(s.componenti_equipaggio))?Number(s.componenti_equipaggio):null):new Set([f?.badge_autista,f?.badge_capo_servizio,f?.badge_soccorritore,f?.badge_secondo,f?.badge_accompagnatore,f?.badge_affiancato].map(txt).filter(Boolean)).size;
   const crew=s?(crewN===null?'Equipaggio non verificabile':(!closed&&(completeCrew(s)?'Equipaggio completo':crewN+' assegnati · da verificare')||crewN+' assegnati')):crewN?crewN+' componenti registrati':'Equipaggio non verificabile';
   const crewWarning=!!s&&!closed&&!completeCrew(s);
   const registered=sheetCrew(f);
   const mismatched=!!(s&&f&&code(s.mezzo)&&code(f.mezzo)&&code(s.mezzo)!==code(f.mezzo));
   const notes=[invalidVehicle?'Mezzo da verificare':unassigned?'Senza mezzo':'',!validStart&&!closed?'Partenza prevista non indicata':'',validStart&&!validEnd&&!closed?'Rientro previsto non indicato':'',crewWarning?'Equipaggio da verificare':'',mismatched?'Mezzo del foglio diverso dal programma':'',fs.length>1?'Più fogli collegati: verificare':''].filter(Boolean);
   const status=[state||'Stato non registrato',...notes].join(' · ');
   const key=s?'p-servizio-'+txt(s.id):'p-foglio-'+txt(f.id);
   add({key,vehicle:vehicle||'queue',rawVehicle,unassigned,invalidVehicle,group:1,start,end,title:typeName(s||f),status,crew,crewRegistered:registered,crewFromSheet:!!f&&state!=='SOSPESO',closed,badge:unassigned||invalidVehicle||(!closed&&notes.length)?'warn':closed?'quiet':'info',critical:!closed&&(unassigned||invalidVehicle||notes.length>0),target,planStart:validStart?a:null,planEnd:validStart&&validEnd?b:null,date,kind:unassigned||invalidVehicle?'pending':closed?'closed':'service',origin:txt(s?.luogo_partenza||f?.luogo_partenza),dest:txt(s?.ospedale_destinazione||s?.destinazione||f?.ospedale_destinazione||f?.destinazione),foglio:txt(f?.numero_foglio||s?.numero_foglio),isProgrammed:!!s||validStart});
  }
  for(const s of services)entry(s,byService.get(txt(s.id))||[]);
  for(const f of sheets)if(!used.has(txt(f.id)))entry(null,[f]);
 }
 sourcePlans(input.previous,-DAY,input.previousDay);sourcePlans(input.current,0,input.day);sourcePlans(input.next,DAY,input.nextDay);
 return planned;
}
function tracks(events,begin,end){
 const visible=events.filter(e=>e.start<end&&(e.end===null?e.start>=begin:e.end>begin)).sort((a,b)=>a.group-b.group||a.start-b.start||String(a.key).localeCompare(String(b.key)));
 const ends=[],out=[];
 for(const e of visible){let st=Math.max(begin,e.start),en=e.end===null?Math.min(end,st+12):Math.min(end,e.end);let i=0;while(ends[i]>st)i++;ends[i]=en;out.push({...e,clipStart:st,clipEnd:en,track:i})}
 return {events:out,count:Math.max(1,ends.length)}
}
let currentModel=null,callback=null,selected=null,rangeMode='day',onlyCritical=false,crewRequest=0;
const el=id=>document.getElementById(id);
function openTarget(t){if(!t||!callback)return;try{if(t.sheetId)return callback.openSheet(t.sheetId);if(t.serviceId)return callback.openService(t.serviceId);if(t.view)return callback.openView(t.view);if(t.checklist)return callback.openChecklist()}catch(e){console.warn('Radar: apertura non riuscita',e)}}
const display=v=>v===null||v===undefined?'—':String(v);
function setMetric(id,value,note,kind){const n=el(id);if(!n)return;n.querySelector('b').textContent=value;n.querySelector('span').textContent=note;n.dataset.tone=kind||''}
function timeOf(x){return x===DAY?'24:00':x===null?'—':fmt(((x%DAY)+DAY)%DAY)}
function badgeText(e){return e.closed?'Chiuso':e.unassigned?'Senza mezzo':e.invalidVehicle?'Mezzo da verificare':e.coverage==='covered'?'Turno coperto':e.coverage==='warning'?'Da completare':e.coverage==='unknown'?'Dati non verificabili':e.status||'Programmato'}
function safeDetail(e){
 const box=el('radarDetailBox'),title=el('radarDetailTitle'),desc=el('radarDetailText'),badge=el('radarDetailBadge'),btn=el('radarDetailOpen');if(!box)return;
 const request=++crewRequest;
 if(!e){selected=null;box.hidden=true;title.textContent='Dettaglio';desc.innerHTML='';badge.textContent='';btn.hidden=true;el('radarTimeline')?.querySelectorAll('[data-radar-event]').forEach(x=>{x.classList.remove('selected');x.setAttribute('aria-pressed','false')});return}
 selected=e.key;box.hidden=false;title.textContent=e.title;badge.textContent=badgeText(e);badge.className='sp-pill '+(e.badge||'info');btn.hidden=false;btn.textContent=e.target?.serviceId?'Apri servizio':e.target?.sheetId?'Apri foglio viaggio':'Apri turnario';btn.onclick=()=>openTarget(e.target);
 const row=currentModel.states.find(x=>x.vehicle===e.vehicle),chk=row?.checklist;
 const check=chk?(chk.kind==='recorded'?'Registrata oggi':chk.kind==='missing'?'Mancante':chk.kind==='bad'?'NON OPERATIVO':chk.kind==='review'?'Da verificare / riserva':'Non verificabile'):e.vehicle==='queue'?'Non applicabile':'Non prevista qui';
 const day=e.date?shortDay(e.date):'—';
 const eEnd=e.group===0&&e.end%DAY===0?1440:e.planEnd;
 desc.innerHTML='<div class="sp-timebox"><div><small>INIZIO PREVISTO</small><b>'+esc(timeOf(e.planStart))+'</b></div><div><small>FINE PREVISTA</small><b>'+esc(timeOf(eEnd))+'</b></div></div><dl><dt>Data</dt><dd>'+esc(day)+(e.group===0&&e.planStart===0?' · Notte':'')+'</dd><dt>Mezzo</dt><dd>'+esc(e.vehicle==='queue'?(e.invalidVehicle?e.rawVehicle+' · da verificare':'Da assegnare'):'Mezzo '+e.vehicle)+'</dd><dt>Equipaggio</dt><dd id="radarCrewDetail" aria-live="polite">'+esc(e.crew||'Da verificare')+'</dd>'+(e.group===1?'<dt>Partenza</dt><dd>'+esc(e.origin||'Non indicata')+'</dd><dt>Destinazione</dt><dd>'+esc(e.dest||'Non indicata')+'</dd>':'')+'<dt>Checklist</dt><dd class="'+esc(chk?.kind==='bad'||chk?.kind==='missing'?'sp-red':chk?.kind==='recorded'?'sp-green':'sp-muted')+'">'+esc(check)+'</dd>'+(e.foglio?'<dt>Foglio</dt><dd>'+esc(e.foglio)+'</dd>':'')+'</dl><hr><h4>Stato</h4><p>'+esc(e.status||'Non registrato')+'</p><div class="sp-note">Orari programmati. Il pulsante apre la scheda originale: nessun duplicato.</div>';
 const crewBox=el('radarCrewDetail');
 if(e.group===1&&crewBox){
  const registered=arr(e.crewRegistered);
  if(e.crewFromSheet&&registered.length)crewBox.innerHTML=crewList(registered,'Registrato nel foglio viaggio');
  else if(e.target?.serviceId&&typeof callback?.loadCrew==='function'){
   crewBox.innerHTML='<span>'+esc(e.crew||'Da verificare')+'</span><small class="sp-crew-source">Caricamento nominativi…</small>';
   Promise.resolve().then(()=>callback.loadCrew(e.target.serviceId)).then(r=>{
    if(request!==crewRequest||selected!==e.key||!crewBox.isConnected||box.hidden||el('dash')?.classList.contains('hidden'))return;
    if(err(r)||!Array.isArray(r.data)){crewBox.innerHTML='<span>'+esc(e.crew||'Da verificare')+'</span><small class="sp-crew-source">Nominativi non disponibili</small>';return;}
    const rows=assignmentCrew(r.data);
    if(rows.length)crewBox.innerHTML=crewList(rows,e.closed?'Assegnazioni del servizio · equipaggio effettivo non registrato':'Assegnazioni del servizio');
    else if(registered.length)crewBox.innerHTML=crewList(registered,'Registrato nel foglio viaggio');
    else crewBox.textContent=e.closed?'Nessun nominativo registrato':'Nessun componente assegnato';
   }).catch(()=>{if(request===crewRequest&&selected===e.key&&crewBox.isConnected&&!box.hidden)crewBox.textContent=(e.crew||'Da verificare')+' · Nominativi non disponibili'});
  }else if(registered.length)crewBox.innerHTML=crewList(registered,'Registrato nel foglio viaggio');
  else crewBox.textContent=e.closed?'Nessun nominativo registrato':(e.crew||'Da verificare');
 }
 el('radarTimeline').querySelectorAll('[data-radar-event]').forEach(x=>{const sel=x.dataset.radarEvent===e.key;x.classList.toggle('selected',sel);x.setAttribute('aria-pressed',String(sel))});
}
let escapeBound=false;
function onEscape(){if(escapeBound)return;escapeBound=true;document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!el('dash')?.classList.contains('hidden')&&!el('radarDetailBox')?.hidden)safeDetail(null)})}
function placement(list,begin,end){
 const items=list.filter(e=>e.start!==null&&e.start<end&&(e.end===null?e.start>=begin:e.end>begin)).sort((a,b)=>a.start-b.start||a.key.localeCompare(b.key));
 const ends=[],out=[];
 for(const e of items){const start=Math.max(begin,e.start),finish=e.end===null?Math.min(end,start+1):Math.min(end,e.end);let i=0;while(ends[i]>start)i++;ends[i]=finish;out.push({...e,clipStart:start,clipEnd:finish,track:i})}
 return {events:out,count:ends.length};
}
function redraw(){
 const m=currentModel;if(!m)return;
 // Per il quadro diurno; la notte e la sera sono sempre consultabili, anche a cavallo d'anno.
 let start,end,step;
 if(rangeMode==='6'){start=m.now;end=start+360;step=60}
 else if(rangeMode==='24'){start=m.now;end=start+DAY;step=180}
 else if(rangeMode==='full'){start=0;end=DAY;step=180}
 else{start=m.now<420?0:420;end=m.now>=1260?DAY:1260;step=120}
 const len=end-start,pc=x=>(x-start)/len*100;
 const nowpos=m.now>=start&&m.now<=end?pc(m.now):null,line=nowpos!==null?'<i class="sp-nowline" style="left:'+nowpos+'%"></i>':'';
 let ticks=[];for(let t=start;t<end;t+=step)ticks.push(t);ticks.push(end);
 let segments=[];for(let day=0;day<=1;day++){for(const [a,b,name,cls] of [[0,420,'NOTTE','even'],[420,720,'MATTINA',''],[720,1080,'POMERIGGIO','after'],[1080,1440,'SERA','even']]){const x=Math.max(start,a+day*DAY),y=Math.min(end,b+day*DAY);if(y>x)segments.push('<div class="sp-segment '+cls+'" style="left:'+pc(x)+'%;width:'+(pc(y)-pc(x))+'%">'+name+(day?' · DOMANI':'')+'</div>')}}
 const all=m.planned||[],crit=e=>e.critical||m.states.some(x=>x.vehicle===e.vehicle&&x.critical);
 const showDate=e=>e.date===m.day||end>DAY&&e.date===shiftDay(m.day,1);
 // Closed planned appointments retain their place in today's view, clearly labelled.
 const list=all.filter(e=>!onlyCritical||crit(e));
 const queueList=list.filter(e=>e.vehicle==='queue'&&!e.closed);
 const nextPlanned=all.filter(e=>e.group===1&&!e.closed&&e.vehicle!=='queue'&&e.start!==null&&e.start>=m.now).sort((a,b)=>a.start-b.start)[0]?.key;
 const queueTotal=all.filter(e=>e.vehicle==='queue'&&!e.closed&&showDate(e)).length;
 const rows=[{queue:true,vehicle:'queue'},...m.states];
 let shown=new Set(),html='<div class="sp-row sp-head"><div class="sp-time-head">MEZZI / STATO</div><div class="sp-axis">'+segments.join('')+ticks.map(t=>'<span class="sp-tick '+(t===end?'last':'')+'" style="left:'+pc(t)+'%">'+(t===DAY&&end<=DAY?'24:00':timeOf(t))+'</span>').join('')+line+(nowpos!==null?'<span class="sp-clock-pin" style="left:'+Math.max(3,nowpos)+'%">'+timeOf(m.now)+'</span>':'')+'</div></div>';
 for(const state of rows){
  const events=state.queue?queueList:list.filter(e=>e.vehicle===state.vehicle);
  const shifts=placement(events.filter(e=>e.group===0),start,end);
  const trips=placement(events.filter(e=>e.group===1),start,end);
  const untimed=events.filter(e=>e.group===1&&e.start===null&&!e.closed&&showDate(e));
  if(onlyCritical&&!state.queue&&!state.critical&&!shifts.events.length&&!trips.events.length&&!untimed.length)continue;
  const chk=state.checklist,checkLabel=chk?(chk.kind==='recorded'?'Checklist registrata':chk.kind==='missing'?'Checklist mancante':chk.kind==='bad'?'Checklist · NON OPERATIVO':chk.kind==='review'?'Checklist · con riserva':'Checklist non verificabile'):'Checklist non prevista qui';
  const checkTone=chk?.kind==='recorded'?'sp-green':chk?.kind==='bad'||chk?.kind==='missing'?'sp-red':chk?.kind==='review'?'sp-amber':'sp-muted';
  const stateLabel=state.kind==='free'?'Non impegnato':state.status||'Da verificare',stateTone=state.kind==='free'?'sp-blue':state.kind==='busy'?'sp-green':state.kind==='off'?'sp-red':'sp-amber';
  const label=state.queue?'<div class="sp-label"><div class="sp-rowtitle"><span class="sp-vnum">!</span>Senza mezzo</div><span class="sp-status sp-amber"><i class="sp-dot"></i>'+queueTotal+' da assegnare</span></div>':'<div class="sp-label"><div class="sp-rowtitle"><span class="sp-vnum">'+esc(state.vehicle)+'</span>'+esc(state.detail||'Mezzo')+'</div><span class="sp-status '+stateTone+'"><i class="sp-dot"></i>'+esc(stateLabel)+'</span><span class="sp-status '+checkTone+'" title="'+esc(chk?.detail||checkLabel)+'">'+esc(checkLabel)+'</span></div>';
  const yTrips=state.queue?15:Math.max(31,7+shifts.count*22+3);
  const plotHeight=Math.max(state.queue?61:73,yTrips+Math.max(1,trips.count)*42+2,shifts.count*22+16);
  let timeline=line;
  for(const e of shifts.events){
   shown.add(e.key);
   const left=pc(e.clipStart),width=pc(e.clipEnd)-left;
   timeline+='<button type="button" class="sp-shift '+(e.coverage==='covered'?'covered':'missing')+(e.key===selected?' selected':'')+'" style="left:'+left+'%;width:'+Math.max(0,width-.2)+'%;top:'+(7+e.track*22)+'px" data-radar-event="'+esc(e.key)+'" aria-pressed="'+(e.key===selected)+'" aria-label="'+esc('Mezzo '+e.vehicle+' '+e.title+' '+timeOf(e.planStart)+'–'+timeOf(e.end%DAY===0?DAY:e.planEnd)+' '+badgeText(e))+'" title="'+esc(e.title+' · '+timeOf(e.planStart)+'–'+timeOf(e.end%DAY===0?DAY:e.planEnd)+' · '+badgeText(e))+'">'+esc(e.title+' · '+timeOf(e.planStart)+'–'+timeOf(e.end%DAY===0?DAY:e.planEnd)+(e.coverage==='covered'?'':' · da verificare'))+'</button>';
  }
  for(const e of trips.events){
   shown.add(e.key);let left=pc(e.clipStart),width=pc(e.clipEnd)-left;
   const point=e.end===null;
   const title=e.title==='Dimissione'&&width<10?'Dimiss.':e.title;
   const tone=state.queue?'pending':e.closed?'done':e.critical?'warning':e.key===nextPlanned?'next':'service';
   timeline+='<button type="button" class="sp-event '+tone+(point?' point':'')+(e.key===selected?' selected':'')+'" style="left:'+left+'%;'+(point?'width:25px;':'width:'+Math.max(0,width-.2)+'%;')+'top:'+(yTrips+e.track*42)+'px" data-radar-event="'+esc(e.key)+'" aria-pressed="'+(e.key===selected)+'" title="'+esc(e.title+' · '+timeOf(e.planStart)+'–'+timeOf(e.planEnd)+' · '+e.status)+'" aria-label="'+esc((state.queue?'Senza mezzo':'Mezzo '+state.vehicle)+' '+e.title+' '+timeOf(e.planStart)+'–'+timeOf(e.planEnd)+' '+badgeText(e))+'"><b>'+esc(point?'?':title)+'</b><small>'+esc(point?'':timeOf(e.planStart)+'–'+timeOf(e.planEnd)+(e.closed?' · chiuso':''))+'</small></button>';
  }
  if(!shifts.events.length&&!trips.events.length&&!untimed.length)timeline+='<span class="sp-empty">'+esc(m.allErrors||m.futureErrors&&end>DAY?'Dati da verificare':state.queue?'Nessun servizio senza mezzo nella fascia':onlyCritical?'Nessuna criticità nella fascia':'Nessun impegno programmato nella fascia')+'</span>';
  const unt=untimed.length?'<div class="sp-untimed"><b>Senza orario previsto:</b> '+untimed.map(e=>{shown.add(e.key);return '<button type="button" class="sp-untimed-btn'+(e.key===selected?' selected':'')+'" data-radar-event="'+esc(e.key)+'" aria-pressed="'+(e.key===selected)+'">'+esc(e.title+' · '+(e.closed?'Chiuso':badgeText(e)))+'</button>'}).join('')+'</div>':'';
  html+='<div class="sp-row '+(state.queue?'sp-queue':'')+'">'+label+'<div class="sp-lane"><div class="sp-track" style="height:'+plotHeight+'px">'+timeline+'</div>'+unt+'</div></div>';
 }
 el('radarTimeline').style.setProperty('--sp-step',step/len*100+'%');el('radarTimeline').innerHTML=html;el('radarTimeline').querySelectorAll('[data-radar-event]').forEach(b=>b.onclick=()=>safeDetail(all.find(e=>e.key===b.dataset.radarEvent)));
 const e=all.find(x=>x.key===selected&&shown.has(x.key));safeDetail(e||null);
 for(const [id,r] of [['radarSix','6'],['radarHalf','day'],['radarAll','24'],['radarFullDay','full']])el(id)?.setAttribute('aria-pressed',String(rangeMode===r));
 el('radarOnlyCritical')?.setAttribute('aria-pressed',String(onlyCritical));el('radarRangeText').textContent=stamp(m.day,start)+' – '+stamp(m.day,end);
 if(el('radarFilterNote'))el('radarFilterNote').textContent=onlyCritical?'Filtro criticità attivo. Gli avvisi senza orario restano visibili.':'Gli spazi vuoti non garantiscono la disponibilità operativa.';
}

function markLoading(){const note=el('radarDataNote');if(currentModel&&note)note.textContent='Aggiornamento in corso: sono mostrati gli ultimi dati ricevuti.'}
function render(input,actions){
 if(!['AMMINISTRATORE','CENTRALINO'].includes(input.role))return;
 const root=el('dash');if(!root||!el('radarPanel'))return;
 const m=model(input);if(currentModel?.day!==m.day){selected=null}m.planned=planBoard(input,m);currentModel=m;callback=actions;
 el('radarDate').textContent=m.dayLabel;
 const today=m.planned.filter(x=>x.date===m.day&&(x.group===0||x.isProgrammed));
 const todayServices=today.filter(x=>x.group===1),todayTurns=today.filter(x=>x.group===0);
 const queue=m.planned.filter(x=>x.date===m.day&&x.group===1&&!x.closed&&x.unassigned);
 const notPlaced=m.unplaced.filter(u=>!m.planned.some(p=>p.group===1&&p.vehicle==='queue'&&p.start!==null&&!p.closed&&p.target?.serviceId&&p.target.serviceId===u.target?.serviceId&&u.reason==='Mezzo non indicato'));
 m.visibleUnplaced=notPlaced;
 const noCommit=m.states.filter(x=>x.kind==='free').length,unknown=m.states.some(x=>x.kind==='unknown');
 setMetric('radarServices',m.allErrors?'—':String(today.length),m.allErrors?'Dati odierni parziali':todayServices.length+' servizi · '+todayTurns.length+' turni','neutral');
 setMetric('radarEmergency',m.allErrors?'—':String(queue.length),m.allErrors?'Dati odierni parziali':'Da assegnare · oggi',queue.length?'warn':'neutral');
 setMetric('radarVehicles',unknown?'—':noCommit+' / '+m.states.length,unknown?'Dati da verificare':'Stato checklist separato','neutral');
 const alertCount=(m.problemCount||0)+m.extraAlerts.length+notPlaced.length;
 setMetric('radarProblemShortcut',String(alertCount)+(m.problemIncomplete||m.allErrors||m.futureErrors?' + ?':''),'Avvisi visibili · da risolvere',alertCount?'bad':'neutral');
 if(el('radarPriorityTotal'))el('radarPriorityTotal').textContent=alertCount+(m.problemIncomplete||m.allErrors||m.futureErrors?' + ?':'')+' priorità';el('radarPriorityPanel')?.classList.toggle('has-alerts',alertCount>0);
 const extra=el('radar24Alerts');if(extra){extra.innerHTML=m.extraAlerts.length?m.extraAlerts.map((x,i)=>'<div class="ops-row '+(x.level==='alert'?'ops-row-alert':'ops-row-warn')+'"><div class="radar-priority-kicker">'+(x.level==='alert'?'PRIORITÀ':'DA VERIFICARE')+'</div><strong>'+esc(x.title)+'</strong><br><span class="muted">'+esc(x.detail)+'</span><div class="actions"><button type="button" class="btn secondary" data-radar-alert="'+i+'">Apri</button></div></div>').join(''):'';extra.hidden=!m.extraAlerts.length;extra.querySelectorAll('[data-radar-alert]').forEach(b=>b.onclick=()=>openTarget(m.extraAlerts[+b.dataset.radarAlert]?.target));}
 el('radarDataNote').textContent=m.allErrors||m.futureErrors?'Dati parziali: alcune fonti non sono disponibili.':'Solo orari programmati; checklist riferite a oggi.';
 let cov='<div class="radar-shift-name">Attività</div>'+FASCE.map(s=>'<div class="radar-shift-head">'+s.label+'</div>').join('');
 for(const [kind,config] of Object.entries(kinds)){
  cov+='<div class="radar-shift-name">'+esc(config.label)+'</div>';
  for(const slot of m.slots.filter(s=>s.kind===kind&&s.date===m.day)){
   const content=slot.coverage==='covered'?'Coperto':slot.coverage==='warning'?'Da completare':slot.coverage==='unknown'?'Non verificabile':'Nessuna iscrizione';
   cov+='<button type="button" class="radar-shift-cell '+slot.coverage+(slot.current?' current':'')+'" data-radar-shift="'+esc(kind+'|'+slot.key)+'" title="'+esc((slot.night?'Dal giorno precedente. ':'')+slot.members)+'"><b>'+esc(content)+'</b><small>'+esc(slot.codes.join(' · ')||'—')+'</small></button>';
  }
 }
 el('radarCoverage').innerHTML=cov;el('radarCoverage').querySelectorAll('[data-radar-shift]').forEach(b=>b.onclick=()=>{const [k,s]=b.dataset.radarShift.split('|');const slot=m.slots.find(x=>x.kind===k&&x.key===s&&x.date===m.day);if(slot){const detail=el('radarShiftDetail');detail.hidden=false;detail.textContent=(kinds[k]?.label||k)+' · '+slot.label+' · '+(slot.night?'Notte del giorno precedente. ':'')+(slot.members||slot.status)+(slot.codes.length?' · Mezzo '+slot.codes.join(', '):'');el('radarShiftOpen').hidden=false;el('radarShiftOpen').onclick=()=>openTarget({view:slot.view})}});
 el('radarUnplaced').innerHTML=m.visibleUnplaced.map((x,i)=>'<div class="ops-row ops-row-warn"><div class="radar-priority-kicker">DA VERIFICARE · '+esc(shortDay(x.day))+'</div><strong>'+esc(x.title)+'</strong><br><span class="muted">'+esc(x.reason)+'</span><div class="actions"><button type="button" class="btn secondary" data-radar-unplaced="'+i+'">Apri</button></div></div>').join('');
 el('radarUnplaced').hidden=!m.visibleUnplaced.length;el('radarUnplaced').querySelectorAll('[data-radar-unplaced]').forEach(b=>b.onclick=()=>openTarget(m.visibleUnplaced[+b.dataset.radarUnplaced]?.target));
 const info=el('radarChecklistStatus');info.textContent=m.anomalyCount===null?'Segnalazioni checklist non verificabili':m.anomalyCount===0?'Nessuna segnalazione checklist aperta':m.anomalyCount+' segnalazione/i checklist da risolvere';info.className='radar-check-status '+(m.anomalyCount===null?'unknown':m.anomalyCount?'attention':'good');el('radarChecklistOpen').onclick=()=>openTarget({checklist:true});
 el('radarProblemShortcut').onclick=()=>el('radarPriorityPanel').scrollIntoView({behavior:'smooth',block:'start'});
 if(el('radarDetailClose'))el('radarDetailClose').onclick=()=>safeDetail(null);
 el('radarEmergency').onclick=()=>el('radarTimeline').scrollIntoView({behavior:'smooth',block:'nearest'});
 el('radarAll').onclick=()=>{rangeMode='24';redraw()};el('radarHalf').onclick=()=>{rangeMode='day';redraw()};if(el('radarSix'))el('radarSix').onclick=()=>{rangeMode='6';redraw()};if(el('radarOnlyCritical'))el('radarOnlyCritical').onclick=()=>{onlyCritical=!onlyCritical;redraw()};
 if(el('radarFullDay'))el('radarFullDay').onclick=()=>{rangeMode='full';redraw()};
 onEscape();redraw();
 // Riutilizza gli elementi originali (compresi pulsanti e gestori nativi), senza duplicare i dati.
 const moves=[['dashVehicleStatus','radarVehicleSlot'],['dashTodayCrews','radarCrewSlot'],['dashTodayServices','radarServicesSlot'],['dashOpsProblemBadge','radarPriorityBadge'],['dashTodayProblems','radarProblemsSlot'],['dashPersonnelExpiriesCard','radarExpiriesGrid'],['dashVehicleExpiriesCard','radarExpiriesGrid'],['dashSmartHours','radarExpiriesGrid']];
 if(!root.classList.contains('radar-ready')){
  if(moves.some(([a,b])=>!el(a)||!el(b)))throw new Error('Elementi dashboard mancanti');
  for(const [a,b] of moves)el(b).append(el(a));
  const top=el('radarTopControls'),actions=root.querySelector('#dashEssentialBoard .ops-board-head .actions');if(top&&actions)top.append(actions);
  el('dashTodayServices').hidden=false;
 }
 root.classList.add('radar-ready','sp-ready');el('radarPanel').classList.remove('hidden');el('radarLower').classList.remove('hidden');el('radarCoveragePanel').classList.remove('hidden');el('radarServicesPanel').classList.remove('hidden');el('radarPriorityPanel').classList.remove('hidden');el('radarChecklistPanel').classList.remove('hidden');
 root.classList.remove('sp-loading');root.setAttribute('aria-busy','false');
}
global.NexusRadar={model,planBoard,tracks,render,markLoading,romeMinutes,closeDetail:()=>safeDetail(null)};
})(typeof window!=='undefined'?window:globalThis);
