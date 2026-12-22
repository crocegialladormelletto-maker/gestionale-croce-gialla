/* NEXUS – Controlli informativi equipaggi. Nessuna scrittura o modifica dei permessi. */
(() => {
 'use strict';
 const $=id=>document.getElementById(id);
 const style=document.createElement('style');style.textContent=
 '.nx-check-panel{margin-top:14px;padding:12px;background:#f1f6fc;border:1px solid #c9dbe9;border-radius:10px;color:#183852}.nx-check-panel[hidden]{display:none!important}.nx-check-head,.nx-check-row-head{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}.nx-check-head{margin-bottom:8px;color:#183852}.nx-check-list{display:grid;gap:8px;margin-top:8px}.nx-check-row{padding:9px 10px;background:white;border:1px solid #d5e0e9;border-left:5px solid #64748b;border-radius:7px;min-width:0}.nx-check-row[data-tone=green]{border-left-color:#168649}.nx-check-row[data-tone=yellow]{border-left-color:#d6a100}.nx-check-row[data-tone=red]{border-left-color:#b52d36}.nx-check-tag{font-size:11px;font-weight:800;border-radius:6px;padding:4px 7px;background:#edf0f4;color:#526477}.nx-check-row[data-tone=green] .nx-check-tag{background:#e2f5e9;color:#146039}.nx-check-row[data-tone=yellow] .nx-check-tag{background:#fff5cb;color:#765500}.nx-check-row[data-tone=red] .nx-check-tag{background:#fde8e8;color:#9b1c25}.nx-check-issues{margin:6px 0 0;padding-left:17px;font-size:12px;line-height:1.45}.nx-check-issues [data-tone=red]{color:#a51d27}.nx-check-issues [data-tone=yellow]{color:#765500}.nx-check-note{font-size:11px;color:#526477;margin:8px 0 0;line-height:1.45}';
 document.head.append(style);
 const norm=x=>String(x??'').trim().toUpperCase();
 const roles={AUTISTA:'Autista',CAPO_SERVIZIO:'Capo servizio',SOCCORRITORE:'Soccorritore',SECONDO_SOCCORRITORE:'Secondo soccorritore',ACCOMPAGNATORE:'Accompagnatore',AFFIANCATO:'Affiancato'};
 const dateRE=/^\d{4}-\d{2}-\d{2}$/;
 const dayMs=86400000, minuteMs=60000;
 const dayNum=x=>dateRE.test(String(x||''))?Date.parse(x+'T00:00:00Z'):NaN;
 const dateOf=n=>new Date(n).toISOString().slice(0,10);
 const shiftDay=(d,n)=>dateOf(dayNum(d)+n*dayMs);
 const fmtDate=d=>dateRE.test(String(d||''))?d.split('-').reverse().join('/'):'—';
 const clock=x=>{const m=String(x||'').match(/^(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/);if(!m)return null;const h=+m[1],v=+m[2];return h<=24&&v<=59&&(h!==24||v===0)?h*60+v:null;};
 function interval(date,start,end){
  const day=dayNum(date),a=clock(start),b=clock(end);
  if(!Number.isFinite(day)||a===null)return null;
  return {start:day+a*minuteMs,end:b===null||a===b?null:day+(b<a?b+1440:b)*minuteMs};
 }
 const overlap=(a,b)=>a&&b&&a.end!==null&&b.end!==null&&a.start<b.end&&b.start<a.end;
 const romeFormatter=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Rome',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 function localMoment(s){
  const t=new Date(s);if(!s||!Number.isFinite(+t))return null;
  const p=Object.fromEntries(romeFormatter.formatToParts(t).map(x=>[x.type,x.value]));
  return Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute);
 }
 const bands={MATTINO:['07:00','14:00'],POMERIGGIO:['14:00','19:00'],SERA:['19:00','24:00'],NOTTE:['00:00','07:00']};
 function specialInterval(row,times){
  const band=bands[norm(row.fascia)];if(!band||!dateRE.test(String(row.giorno||'')))return null;
  const night=norm(row.fascia)==='NOTTE';const date=night?shiftDay(row.giorno,1):row.giorno;
  // La fascia NOTTE del calendario inizia alle 00:00 del giorno successivo.
  const a=times?.ora_inizio||band[0], b=times?.ora_fine||band[1];
  if(night&&clock(a)>=720)return interval(row.giorno,a,b);
  if(night&&clock(a)===1440)return interval(row.giorno,a,b);
  return interval(date,a,b);
 }
 const statuses={red:'Criticità',yellow:'Attenzione',unknown:'Da verificare',green:'Nessuna criticità rilevata'};
 const rank={green:0,unknown:1,yellow:2,red:3};
 const add=(arr,tone,text)=>{if(!arr.some(x=>x.tone===tone&&x.text===text))arr.push({tone,text});};
 const roleCode=role=>role==='ACCOMPAGNATORE'?'ALLEGATO_A':role;
 const terminal=s=>['ANNULLATO','CANCELLATO','COMPLETATO','TERMINATO','CHIUSO','CONTABILIZZATO','DA CONTABILIZZARE'].includes(norm(s));
 function qualificationIssues(out,rows,definitions,code,date,last,required){
  if(!required&&!rows.length)return;
  const label=code==='DAE'?'Certificazione DAE':roles[code]||(code==='ALLEGATO_A'?'Accompagnatore':code);
  const def=definitions.find(x=>x.codice===code);
  const active=rows.filter(x=>x.attiva===true);
  if(!active.length){if(required)add(out,'red',label+': qualifica attiva non trovata');return;}
  if(!def){add(out,'unknown',label+': requisiti di scadenza non verificati');}
  const usable=active.filter(x=>(!x.valida_dal||x.valida_dal<=date)&&(!x.valida_al||x.valida_al>=last));
  if(!usable.length){
   const expired=active.every(x=>x.valida_al&&x.valida_al<last);
   add(out,'red',label+(expired?': validità scaduta alla data del servizio':': validità non copre la data del servizio'));
   return;
  }
  const dated=usable.filter(x=>x.valida_al).sort((a,b)=>b.valida_al.localeCompare(a.valida_al));
  if(def?.richiede_scadenza===true&&!dated.length){add(out,'unknown',label+': scadenza non registrata');return;}
  if(usable.some(x=>!x.valida_al)&&def?.richiede_scadenza===false)return;
  if(dated.length){const days=(dayNum(dated[0].valida_al)-dayNum(last))/dayMs;if(days<=30)add(out,'yellow',label+': scade il '+fmtDate(dated[0].valida_al));}
 }
 const validRole=(p)=>Boolean(roles[p.ruolo]&&p.badge_personale);
 const jobTypes=['Patente di guida','Abilitazione sanitaria','Formazione / aggiornamento','Corso sicurezza'];
 function evaluatePick(p,ctx,data){
  const issues=[],badge=String(p.badge_personale),day=ctx.date,own=interval(day,ctx.start,ctx.end);
  const last=own?.end?dateOf(own.end-1):day;
  const quals=data.quals.filter(x=>String(x.badge_personale)===badge);
  if(!day)add(issues,'unknown','Indica la data del servizio.');
  if(day&&!data.missing.some(x=>['Dati equipaggio','Qualifiche','Catalogo qualifiche'].includes(x))){
   const code=roleCode(p.ruolo);
   qualificationIssues(issues,quals.filter(x=>x.codice_qualifica===code),data.defs,code,day,last,true);
   if(code!=='DAE')qualificationIssues(issues,quals.filter(x=>x.codice_qualifica==='DAE'),data.defs,'DAE',day,last,false);
  }
  if(day)for(const e of data.expiry.filter(x=>String(x.badge_personale)===badge)){
   if(e.tipo_scadenza==='Patente di guida'&&p.ruolo!=='AUTISTA')continue;
   if(!dateRE.test(String(e.data_scadenza||''))){add(issues,'unknown',e.tipo_scadenza+': data da verificare');continue;}
   const days=(dayNum(e.data_scadenza)-dayNum(last))/dayMs;
   if(days<0)add(issues,'red',e.tipo_scadenza+': scaduta il '+fmtDate(e.data_scadenza)+' (verifica documento)');
   else if(days<=Number(e.giorni_preavviso??30))add(issues,'yellow',e.tipo_scadenza+': scadenza '+fmtDate(e.data_scadenza));
  }
  if(!ctx.vehicle)add(issues,'unknown','Indica il mezzo per verificare la compatibilità.');
  if(!own||own.end===null)add(issues,'unknown','Indica partenza e rientro per verificare le sovrapposizioni.');
  if(own&&own.end!==null){
   for(const a of data.commitments.filter(x=>String(x.badge_personale)===badge)){
    if(a.source==='Servizio'&&String(a.id)===String(ctx.id||''))continue;
    const it=a.interval;
    if(!it||it.end===null){
     if(a.date===day||a.date===shiftDay(day,-1)||a.date===last)add(issues,'unknown',a.source+' con orario incompleto · '+fmtDate(a.date));
     continue;
    }
    if(!overlap(own,it))continue;
    const same=ctx.vehicle&&a.vehicle&&String(ctx.vehicle).padStart(2,'0')===String(a.vehicle).padStart(2,'0');
    const different=ctx.vehicle&&a.vehicle&&!same;
    const when=fmtDate(a.date)+' · '+a.label+(a.vehicle?' · mezzo '+a.vehicle:'');
    add(issues,different?'red':'yellow',a.source+' sovrapposto · '+when+(same?' (stesso mezzo: verifica se attività collegate)':!a.vehicle?' (mezzo non indicato)':''));
   }
   for(const a of data.unavailable.filter(x=>String(x.badge_personale)===badge&&norm(x.tipo)==='INDISPONIBILE')){
    const it={start:localMoment(a.inizio),end:localMoment(a.fine)};
    if(it.start===null||it.end===null){add(issues,'unknown','Indisponibilità registrata con orari da verificare');continue;}
    if(overlap(own,it))add(issues,'red','Indisponibilità dichiarata nell’orario del servizio');
   }
  }
  if(data.missing.length)add(issues,'unknown','Controllo parziale: '+data.missing.join(', ')+' non verificati.');
  issues.sort((a,b)=>rank[b.tone]-rank[a.tone]);
  return {tone:issues[0]?.tone||'green',issues};
 }
 const noData=()=>({quals:[],defs:[],expiry:[],commitments:[],unavailable:[],missing:[]});
 const allowed=()=>typeof prof!=='undefined'&&['AMMINISTRATORE','CENTRALINO'].includes(prof?.ruolo);
 async function read(label,query){
  try{const r=await query;const rows=r?.data;return {rows:Array.isArray(rows)?rows:[],bad:!!r?.error||!Array.isArray(rows)||(r?.count!=null&&r.count>rows.length)||(r?.count==null&&rows?.length>=1000),label};}
  catch(_){return {rows:[],bad:true,label};}
 }
 async function fetchChecks(ctx,picks){
  const data=noData(),badges=[...new Set(picks.filter(validRole).map(p=>String(p.badge_personale)))];
  if(!badges.length||!ctx.date||!allowed())return data;
  const codes=[...new Set(picks.map(p=>roleCode(p.ruolo)).concat('DAE'))];
  const from=shiftDay(ctx.date,-1),to=shiftDay(ctx.date,1),args={p_dal:from,p_al:to};
  const query=(label,q)=>read(label,q);
  const results=await Promise.all([
   query('Qualifiche',sb.from('personale_qualifiche').select('badge_personale,codice_qualifica,valida_dal,valida_al,attiva',{count:'exact'}).in('badge_personale',badges).in('codice_qualifica',codes)),
   query('Catalogo qualifiche',sb.from('qualifiche').select('codice,richiede_scadenza,attiva',{count:'exact'}).in('codice',codes).eq('attiva',true)),
   query('Scadenze professionali',sb.from('scadenze_personale').select('badge_personale,tipo_scadenza,data_scadenza,giorni_preavviso',{count:'exact'}).in('badge_personale',badges).in('tipo_scadenza',jobTypes).eq('stato','ATTIVA')),
   query('Servizi',sb.from('servizi_giornalieri').select('id,data_servizio,mezzo,ora_partenza_prevista,ora_rientro_previsto,ora_partenza_effettiva,ora_rientro_effettivo,stato,stato_gestionale',{count:'exact'}).gte('data_servizio',from).lte('data_servizio',to)),
   query('Turni generali',sb.from('turni').select('id,data_turno,ora_inizio,ora_fine,mezzo,stato,tipo_turno',{count:'exact'}).gte('data_turno',from).lte('data_turno',to)),
   query('Turni 118',sb.rpc('cge_emergenza_turni_v2',args)),
   query('Orari personali 118',sb.rpc('cge_emergenza_orari_personali',args)),
   query('Turni Dimissioni',sb.rpc('cge_dimissioni_turni_con_mezzo',args)),
   query('Turni Assistenze',sb.rpc('cge_assistenza_fasce_turni',args)),
   query('Disponibilità',sb.from('disponibilita_personale').select('badge_personale,inizio,fine,tipo',{count:'exact'}).in('badge_personale',badges).eq('tipo','INDISPONIBILE').lt('inizio',shiftDay(to,1)+'T00:00:00Z').gt('fine',from+'T00:00:00Z'))
  ]);
  const [quals,defs,expiry,services,turns,emg,times,dim,ass,unav]=results;
  const missing=new Set(results.filter(r=>r.bad).map(r=>r.label));
  data.quals=quals.rows;data.defs=defs.rows;data.expiry=expiry.rows;data.unavailable=unav.rows;
  const S=services.rows.filter(x=>!terminal(x.stato_gestionale)&&!terminal(x.stato));
  const T=turns.rows.filter(x=>!['ANNULLATO','CANCELLATO'].includes(norm(x.stato)));
  const sr=new Map(S.map(x=>[String(x.id),x])),tr=new Map(T.map(x=>[String(x.id),x]));
  // Una richiesta per gruppi limitati, per non superare la lunghezza dei filtri REST.
  async function assignments(table,idField,ids,label,fields){
   const out=[];for(let i=0;i<ids.length;i+=100){
    const c=await query(label,sb.from(table).select(fields,{count:'exact'}).in(idField,ids.slice(i,i+100)).in('badge_personale',badges));
    if(c.bad)missing.add(label);out.push(...c.rows);
   }return out;
  }
  const [screw,tcrew]=await Promise.all([
   assignments('servizi_equipaggio','servizio_id',[...sr.keys()],'Equipaggi servizi','servizio_id,badge_personale,confermato'),
   assignments('turni_personale','turno_id',[...tr.keys()],'Equipaggi turni','turno_id,badge_personale,risposta,confermato')
  ]);
  for(const a of screw){const s=sr.get(String(a.servizio_id));if(!s)continue;const start=s.ora_partenza_effettiva||s.ora_partenza_prevista,end=s.ora_rientro_effettivo||s.ora_rientro_previsto;data.commitments.push({badge_personale:a.badge_personale,id:s.id,date:s.data_servizio,vehicle:s.mezzo,source:'Servizio',label:[start,end].map(x=>String(x||'—').slice(0,5)).join('–')+(a.confermato===false?' (da confermare)':''),interval:interval(s.data_servizio,start,end)});}
  for(const a of tcrew){const t=tr.get(String(a.turno_id));if(!t||norm(a.risposta)==='NON DISPONIBILE')continue;data.commitments.push({badge_personale:a.badge_personale,id:t.id,date:t.data_turno,vehicle:t.mezzo,source:'Turno generale',label:[t.ora_inizio,t.ora_fine].map(x=>String(x||'—').slice(0,5)).join('–')+(a.confermato===false?' (da confermare)':''),interval:interval(t.data_turno,t.ora_inizio,t.ora_fine)});}
  const personalTimes=new Map(times.rows.map(x=>[String(x.id),x]));
  for(const [result,source] of [[emg,'Turno 118'],[dim,'Turno dimissioni'],[ass,'Turno assistenze']]){
   for(const row of result.rows){
    if(!badges.includes(String(row.badge_personale)))continue;
    const custom=source==='Turno 118'?personalTimes.get(String(row.id)):null;
    const it=specialInterval(row,custom);
    data.commitments.push({badge_personale:row.badge_personale,id:row.id,date:it?dateOf(it.start):row.giorno,vehicle:row.mezzo,source,label:row.fascia+(custom?.ora_inizio||custom?.ora_fine?' (orario personale)':''),interval:it});
   }
  }
  data.missing=[...missing];return data;
 }
 function make(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;}
 function ctxFrom(fresh,service){return {date:$(fresh?'d':'ddate')?.value||'',start:$(fresh?'op':'dOp')?.value||'',end:$(fresh?'or':'dOr')?.value||'',vehicle:$(fresh?'m':'dvehicle')?.value||'',id:service?.id||null};}
 function pickName(p){
  const record=typeof people!=='undefined'?people.find(x=>String(x.badge)===String(p.badge_personale)):null;
  return record?.nome_completo||p.nome||p.badge_personale;
 }
 function mount(parent,getInput){
  const panel=make('div','nx-check-panel'),head=make('div','nx-check-head'),heading=make('strong','','Controllo equipaggio'),btn=make('button','btn secondary','↻ Verifica');
  btn.type='button';head.append(heading,btn);
  const summary=make('div','muted'),list=make('div','nx-check-list');
  summary.setAttribute('role','status');summary.setAttribute('aria-live','polite');
  panel.append(head,summary,list,make('p','nx-check-note','Avvisi informativi: non modificano le abilitazioni e non sostituiscono la verifica del responsabile. Fonti: servizi, turni generali, 118, Dimissioni, assistenze e indisponibilità registrate. Turni Pedemontana e calendari esterni non inclusi.'));parent.append(panel);
  let timer=0,request=0,key='';
  function reset(){clearTimeout(timer);request++;key='';list.replaceChildren();summary.textContent='Seleziona un operatore per avviare i controlli.';btn.disabled=true;}
  function refresh(force=false){
   const {ctx,picks,skip}=getInput();
   const selected=picks.filter(validRole);
   if(!allowed()||skip){reset();panel.hidden=true;return;}
   panel.hidden=false;
   if(!selected.length){reset();return;}
   if(!ctx.date){reset();summary.textContent='Indica la data nella scheda Generale per controllare qualifiche e impegni.';return;}
   const newKey=JSON.stringify([ctx,selected.map(p=>[p.badge_personale,p.ruolo,p.pending===true])]);
   if(!force&&key===newKey)return;
   key=newKey;const req=++request;clearTimeout(timer);
   list.replaceChildren();summary.textContent='Verifica qualifiche, scadenze e impegni…';btn.disabled=true;
   timer=setTimeout(async()=>{
    let data;
    try{data=await fetchChecks(ctx,selected)}catch(_){data=noData();data.missing=['Dati equipaggio'];}
    if(req!==request||key!==newKey||!allowed())return;
    const current=getInput();if(current.skip)return;
    const result=selected.map(p=>({p,...evaluatePick(p,ctx,data)}));
    list.replaceChildren(...result.map(({p,tone,issues})=>{
     const row=make('div','nx-check-row'),title=make('div','nx-check-row-head'),who=make('strong','',pickName(p)+' · '+(roles[p.ruolo]||p.ruolo)+(p.pending?' (selezionato)':'')),tag=make('span','nx-check-tag',statuses[tone]);
     row.dataset.tone=tone;title.append(who,tag);row.append(title);
     if(issues.length){const ul=make('ul','nx-check-issues');issues.forEach(i=>{const li=make('li','',i.text);li.dataset.tone=i.tone;ul.append(li)});row.append(ul);}
     else row.append(make('div','nx-check-note','Qualifica di ruolo registrata; nessuna sovrapposizione rilevata nelle fonti controllate.'));
     return row;
    }));
    summary.textContent=data.missing.length?'Controllo parziale: verifica le fonti non disponibili.':result.some(x=>x.tone==='red')?'Sono presenti criticità da verificare.':result.some(x=>x.tone!=='green')?'Sono presenti elementi da verificare.':'Nessuna criticità rilevata nei dati controllati.';
    btn.disabled=false;
   },force?0:220);
  }
  btn.onclick=()=>refresh(true);reset();
  return {refresh,reset,panel};
 }
 let detail=null,detailRows=[],detailService=null,detailSkip=true;
 function detailInput(){
  const pending=$('dCrewPerson')?.value,role=$('dCrewRole')?.value;
  const picks=detailRows.slice();
  if(pending&&role&&!picks.some(x=>String(x.badge_personale)===String(pending)&&x.ruolo===role))picks.push({badge_personale:pending,ruolo:role,pending:true});
  return {ctx:ctxFrom(false,detailService),picks,skip:detailSkip||!detailService||$('serviceDetail')?.classList.contains('hidden')};
 }
 function setDetail(service,crew,skip){
  detailService=service;detailSkip=!!skip;
  detailRows=(crew||[]).map(x=>({badge_personale:String(x.badge_personale),ruolo:x.ruolo,nome:x.personale?.nome_completo}));
  if(!detail){const parent=$('dCrewList')?.parentElement;if(!parent)return;detail=mount(parent,detailInput);}
  detail.refresh(true);
 }
 document.addEventListener('change',e=>{if(['ddate','dOp','dOr','dvehicle','dCrewPerson','dCrewRole'].includes(e.target?.id))detail?.refresh();});
 window.NexusCrewChecks=Object.freeze({
  mountDraft:(parent,chosen,mode,multi)=>mount(parent,()=>({ctx:ctxFrom(true),picks:chosen(),skip:!mode()||multi()||$('new')?.classList.contains('hidden')})),
  setDetail,
  clearDetail:()=>{detailService=null;detailRows=[];detailSkip=true;detail?.refresh();}
 });
})();
