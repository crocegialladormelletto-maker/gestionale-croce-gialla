/* Agenda manutenzioni — pianificazione separata da Mezzi e scadenze. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const admin=()=>typeof prof!=='undefined'&&prof?.ruolo==='AMMINISTRATORE'&&prof?.attivo!==false;
const statusLabels={DA_PROGRAMMARE:'Da programmare',PROGRAMMATO:'Programmato',IN_LAVORAZIONE:'In lavorazione',COMPLETATO:'Completato',ANNULLATO:'Annullato'};
const typeLabels={ORDINARIA:'Ordinaria',STRAORDINARIA:'Straordinaria'};
const colors={'06':'#0f766e','07':'#1d4ed8','08':'#9a3412','09':'#7e22ce'};
const color=code=>colors[code]||'#475569';
function day(offset=0){
 const iso=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Rome',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const d=new Date(iso+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+offset);return d.toISOString().slice(0,10);
}
function formatDate(s){return s?new Intl.DateTimeFormat('it-IT',{dateStyle:'medium',timeZone:'Europe/Rome'}).format(new Date(s+'T12:00:00Z')):'Data da definire'}
function time(s){return (s||'').slice(0,5)||'Orario da definire'}
function isOpen(r){return !['COMPLETATO','ANNULLATO'].includes(r.stato)}
function sortRows(rows){return [...rows].sort((a,b)=>(a.data_intervento||'9999-12-31').localeCompare(b.data_intervento||'9999-12-31')||(a.ora_intervento||'23:59').localeCompare(b.ora_intervento||'23:59')||a.titolo.localeCompare(b.titolo,'it'))}
function statusPill(r){return '<span class="maint-state maint-state-'+esc(r.stato)+'">'+esc(statusLabels[r.stato]||r.stato)+'</span>'}
function vehiclePill(r){return '<span class="maint-vehicle" style="background:'+color(r.mezzo)+'">Mezzo '+esc(r.mezzo)+'</span>'}
function option(v,label,sel){return '<option value="'+esc(v)+'"'+(v===sel?' selected':'')+'>'+esc(label)+'</option>'}
let rows=[],fleet=[],month=day().slice(0,7),selectedDay=null,vehicleFilter='',statusFilter='open',loadSeq=0;
function match(r){return (!vehicleFilter||r.mezzo===vehicleFilter)&&(statusFilter==='all'||(statusFilter==='open'?isOpen(r):r.stato===statusFilter))}
function vehicleOptions(selected,all=false,includeInactive=false){
 const list=fleet.filter(v=>all||v.attivo||includeInactive||v.codice===selected);
 return option('',all?'Tutti i mezzi':'Seleziona mezzo',selected)+list.map(v=>option(v.codice,v.codice+' — '+(v.targa||v.tipologia||'')+(!v.attivo?' (non attivo)':''),selected)).join('');
}
function summaryGroups(data){
 const open=sortRows(data.filter(isOpen));
 return {late:open.filter(r=>r.data_intervento&&r.data_intervento<day()&&r.stato!=='DA_PROGRAMMARE'),upcoming:open.filter(r=>r.data_intervento&&r.data_intervento>=day()&&r.data_intervento<=day(7)&&r.stato!=='DA_PROGRAMMARE'),waiting:open.filter(r=>r.stato==='DA_PROGRAMMARE'||!r.data_intervento)};
}
function overview(r){
 return '<button type="button" class="maint-overview" data-maint-id="'+esc(r.id)+'" style="border-left-color:'+color(r.mezzo)+'">'+vehiclePill(r)+' '+statusPill(r)+'<strong>'+esc(r.titolo)+'</strong><span>'+esc(formatDate(r.data_intervento))+' · '+esc(time(r.ora_intervento))+(r.officina?' · '+esc(r.officina):'')+'</span></button>';
}
function summary(data,compact=false){
 const g=summaryGroups(data);
 const section=(name,list,style)=>'<div class="maint-summary-part '+style+'"><h4>'+name+' <b>'+list.length+'</b></h4>'+((list.length?list.slice(0,compact?3:6).map(overview).join(''):'<p class="muted">Nessun intervento</p>')+(list.length>(compact?3:6)?'<small>Altri '+(list.length-(compact?3:6))+' interventi nell’agenda</small>':''))+'</div>';
 return '<div class="maint-summary">'+section('Da verificare',g.late,'maint-late')+section('Prossimi 7 giorni',g.upcoming,'')+section('Da programmare',g.waiting,'maint-waiting')+'</div>';
}
function controls(){
 return '<div class="maint-toolbar"><div><h2>Agenda manutenzioni</h2><p class="muted">Programmazione degli interventi ordinari e straordinari.</p></div><div class="actions"><button type="button" class="btn yellow" id="maintNew">＋ Nuovo intervento</button><button type="button" class="btn secondary" id="maintRefresh">Aggiorna</button></div></div><div id="maintMsg" role="status" aria-live="polite"></div><div id="maintEditor"></div><div id="maintSummary"></div><div class="maint-filter"><label>Mezzo<select id="maintVehicle">'+vehicleOptions(vehicleFilter,true)+'</select></label><label>Stato<select id="maintStatus">'+option('open','Interventi aperti',statusFilter)+option('all','Tutti (anche conclusi)',statusFilter)+Object.entries(statusLabels).map(([v,l])=>option(v,l,statusFilter)).join('')+'</select></label></div><div id="maintCalendar"></div><div id="maintDetails"></div>';
}
function render(){
 const root=$('agendaMaintenance');if(!root||!admin())return;
 root.innerHTML=controls();
 $('maintSummary').innerHTML=summary(rows);
 $('maintSummary').querySelectorAll('[data-maint-id]').forEach(b=>b.onclick=()=>{const r=rows.find(x=>x.id===b.dataset.maintId);if(r)openForm(r)});
 $('maintNew').onclick=()=>openForm({},selectedDay||day());
 $('maintRefresh').onclick=()=>load(true);
 $('maintVehicle').onchange=e=>{vehicleFilter=e.target.value;renderCalendar()};
 $('maintStatus').onchange=e=>{statusFilter=e.target.value;renderCalendar()};
 renderCalendar();
}
function renderCalendar(){
 if(!admin()||!$('maintCalendar'))return;
 const [y,m]=month.split('-').map(Number);
 const d=new Date(Date.UTC(y,m-1,1,12));
 const days=new Date(Date.UTC(y,m,0,12)).getUTCDate();
 const first=(d.getUTCDay()+6)%7;
 const title=new Intl.DateTimeFormat('it-IT',{month:'long',year:'numeric',timeZone:'Europe/Rome'}).format(d);
 const filtered=sortRows(rows.filter(match));
 const thisMonth=filtered.filter(r=>r.data_intervento?.startsWith(month+'-'));
 let html='<div class="maint-calendar"><div class="maint-cal-head"><button type="button" class="btn secondary" id="maintPrev" aria-label="Mese precedente">‹</button><strong>'+esc(title)+'</strong><button type="button" class="btn secondary" id="maintNext" aria-label="Mese successivo">›</button><button type="button" class="btn secondary" id="maintToday">Oggi</button></div><div class="maint-legend">'+fleet.filter(v=>v.attivo).map(v=>vehiclePill({mezzo:v.codice})).join(' ')+'</div><div class="maint-scroll"><div class="maint-grid">';
 for(const label of ['Lun','Mar','Mer','Gio','Ven','Sab','Dom'])html+='<div class="maint-weekday">'+label+'</div>';
 for(let n=0;n<first;n++)html+='<div class="maint-empty"></div>';
 for(let n=1;n<=days;n++){
  const iso=month+'-'+String(n).padStart(2,'0'),items=thisMonth.filter(r=>r.data_intervento===iso);
  html+='<button type="button" class="maint-day'+(iso===day()?' maint-today':'')+(iso===selectedDay?' maint-selected':'')+'" data-date="'+iso+'" aria-label="'+esc(formatDate(iso))+' - '+items.length+' interventi" aria-pressed="'+(iso===selectedDay)+'"><b>'+n+'</b>'+items.slice(0,3).map(r=>'<span class="maint-cal-chip'+(!isOpen(r)?' maint-chip-closed':'')+'" style="background:'+color(r.mezzo)+'" title="'+esc(r.titolo)+'">'+esc(r.mezzo+' · '+((r.ora_intervento||'').slice(0,5)+' ').trim()+' '+r.titolo)+'</span>').join('')+(items.length>3?'<small>+'+(items.length-3)+' altri</small>':'')+'</button>';
 }
 for(let n=(first+days)%7;n>0&&n<7;n++)html+='<div class="maint-empty"></div>';
 html+='</div></div></div>';
 $('maintCalendar').innerHTML=html;
 function move(delta){const x=new Date(Date.UTC(y,m-1+delta,1,12));month=x.toISOString().slice(0,7);selectedDay=null;renderCalendar()}
 $('maintPrev').onclick=()=>move(-1);$('maintNext').onclick=()=>move(1);$('maintToday').onclick=()=>{month=day().slice(0,7);selectedDay=day();renderCalendar()};
 $('maintCalendar').querySelectorAll('[data-date]').forEach(b=>b.onclick=()=>{selectedDay=b.dataset.date;renderCalendar()});
 renderDetails(filtered,thisMonth);
}
function card(r){
 const late=isOpen(r)&&r.stato!=='DA_PROGRAMMARE'&&r.data_intervento&&r.data_intervento<day();
 return '<article class="maint-item" style="border-left-color:'+color(r.mezzo)+'"><div class="maint-item-head">'+vehiclePill(r)+' <span class="maint-type">'+esc(typeLabels[r.tipo]||r.tipo)+'</span> '+statusPill(r)+(late?' <span class="maint-state maint-state-ANNULLATO">Data trascorsa</span>':'')+'</div><h3>'+esc(r.titolo)+'</h3><div><b>'+esc(formatDate(r.data_intervento))+'</b> · '+esc(time(r.ora_intervento))+'</div>'+(r.officina?'<div>Officina: '+esc(r.officina)+'</div>':'')+(r.referente?'<div>Referente: '+esc(r.referente)+'</div>':'')+(r.note?'<p class="maint-notes">'+esc(r.note)+'</p>':'')+'<div class="actions"><button type="button" class="btn secondary maint-edit" data-id="'+esc(r.id)+'">Modifica</button>'+(isOpen(r)&&r.data_intervento?'<button type="button" class="btn secondary maint-done" data-id="'+esc(r.id)+'">Segna completato</button>':'')+'</div></article>';
}
function renderDetails(filtered,monthRows){
 const list=selectedDay?monthRows.filter(r=>r.data_intervento===selectedDay):monthRows;
 const waiting=filtered.filter(r=>!r.data_intervento);
 $('maintDetails').innerHTML='<div class="maint-toolbar"><h3>'+esc(selectedDay?formatDate(selectedDay):'Interventi del mese')+' ('+list.length+')</h3>'+(selectedDay?'<div class="actions"><button type="button" class="btn yellow" id="maintDayAdd">＋ Aggiungi in questa data</button><button type="button" class="btn secondary" id="maintAllDays">Vedi tutto il mese</button></div>':'')+'</div>'+(list.length?list.map(card).join(''):'<p class="muted">Nessun intervento in questa selezione.</p>')+(waiting.length?'<h3>Interventi senza data ('+waiting.length+')</h3>'+waiting.map(card).join(''):'');
 $('maintDayAdd')?.addEventListener('click',()=>openForm({},selectedDay));$('maintAllDays')?.addEventListener('click',()=>{selectedDay=null;renderCalendar()});
 $('maintDetails').querySelectorAll('.maint-edit').forEach(b=>b.onclick=()=>{const r=rows.find(x=>x.id===b.dataset.id);if(r)openForm(r)});
 $('maintDetails').querySelectorAll('.maint-done').forEach(b=>b.onclick=async()=>{if(!admin())return;const r=rows.find(x=>x.id===b.dataset.id);if(!r||!confirm('Contrassegnare come completato l’intervento «'+r.titolo+'»?'))return;b.disabled=true;const res=await sb.from('agenda_manutenzioni').update({stato:'COMPLETATO'}).eq('id',r.id).select('id').maybeSingle();if(res.error||!res.data){message(res.error?.message||'Intervento non trovato.',true);b.disabled=false;return}await load(true);message('Intervento completato. I relativi promemoria sono disattivati.');await dashboard();});
}
function message(t,err=false){const el=$('maintMsg');if(el){el.textContent=t;el.className=err?'maint-error':'maint-ok';}}
function openForm(r={},presetDate=''){
 if(!admin())return;
 const target=$('maintEditor');if(!target)return;
 target.innerHTML='<form class="maint-editor"><h3>'+ (r.id?'Modifica intervento':'Nuovo intervento')+'</h3><div class="maint-form-grid"><label>Mezzo<select name="mezzo" required>'+vehicleOptions(r.mezzo||vehicleFilter)+'</select></label><label>Tipo di manutenzione<select name="tipo" required>'+Object.entries(typeLabels).map(([v,l])=>option(v,l,r.tipo||'ORDINARIA')).join('')+'</select></label><label class="maint-wide">Intervento<input name="titolo" required maxlength="200" placeholder="Es. tagliando, riparazione freni" value="'+esc(r.titolo||'')+'"></label><label>Data appuntamento<input name="data_intervento" type="date" value="'+esc(r.data_intervento||presetDate)+'"></label><label>Ora appuntamento<input name="ora_intervento" type="time" value="'+esc((r.ora_intervento||'').slice(0,5))+'"></label><label>Officina<input name="officina" maxlength="250" value="'+esc(r.officina||'')+'"></label><label>Referente<input name="referente" maxlength="250" value="'+esc(r.referente||'')+'"></label><label>Stato<select name="stato">'+Object.entries(statusLabels).map(([v,l])=>option(v,l,r.stato||'PROGRAMMATO')).join('')+'</select></label><label class="maint-wide">Note<textarea name="note" rows="3" maxlength="5000">'+esc(r.note||'')+'</textarea></label></div><p class="muted">Per gli interventi programmati: promemoria 7 giorni, 24 ore e 2 ore prima. Senza orario, i primi due avvisi arrivano alle 08:00; nessun avviso di 2 ore.</p><div class="actions"><button type="submit" class="btn yellow">Salva intervento</button><button type="button" class="btn secondary" id="maintCancel">Chiudi</button></div><div class="maint-form-error" aria-live="polite"></div></form>';
 const form=target.querySelector('form'),err=form.querySelector('.maint-form-error');
 $('maintCancel').onclick=()=>target.replaceChildren();
 form.onsubmit=async ev=>{
  ev.preventDefault();if(!admin())return;
  const data=Object.fromEntries(new FormData(form));data.titolo=data.titolo.trim();
  if(!data.titolo){err.textContent='Inserisci la descrizione dell’intervento.';return}
  if(['PROGRAMMATO','IN_LAVORAZIONE','COMPLETATO'].includes(data.stato)&&!data.data_intervento){err.textContent='Inserisci una data oppure seleziona Da programmare.';return}
  if(!data.data_intervento&&data.ora_intervento){err.textContent='Se inserisci un orario, indica anche la data.';return}
  for(const field of ['data_intervento','ora_intervento','officina','referente','note'])data[field]=data[field]?.trim()||null;
  const btn=form.querySelector('button[type="submit"]');btn.disabled=true;err.textContent='';
  try{
   const q=r.id?sb.from('agenda_manutenzioni').update(data).eq('id',r.id):sb.from('agenda_manutenzioni').insert(data);
   const res=await q.select('id').maybeSingle();if(res.error||!res.data)throw Error(res.error?.message||'Intervento non salvato');
   if(data.data_intervento){month=data.data_intervento.slice(0,7);selectedDay=data.data_intervento;}else selectedDay=null;
   if(vehicleFilter&&vehicleFilter!==data.mezzo)vehicleFilter='';
   if(statusFilter!=='all'&&(statusFilter!=='open'||!isOpen(data)))statusFilter='all';
   await load(true);message('Intervento salvato.');await dashboard();
  }catch(e){err.textContent=e.message;btn.disabled=false}
 };
 target.scrollIntoView({behavior:'smooth',block:'start'});form.querySelector('select')?.focus({preventScroll:true});
}
async function load(preserve=false){
 const root=$('agendaMaintenance');if(!root)return;
 if(!admin()){rows=[];fleet=[];root.innerHTML='<p>Accesso non autorizzato.</p>';return;}
 const seq=++loadSeq;if(!preserve){month=day().slice(0,7);selectedDay=null;vehicleFilter='';statusFilter='open';root.innerHTML='<h2>Agenda manutenzioni</h2><p id="agendaMaintenanceMsg">Caricamento interventi...</p>';}
 try{
 const [a,b]=await Promise.all([sb.from('agenda_manutenzioni').select('*').order('data_intervento',{ascending:true,nullsFirst:false}).order('ora_intervento',{ascending:true}),sb.from('mezzi').select('codice,targa,tipologia,attivo').order('codice')]);
 if(seq!==loadSeq||!admin())return;
 if(a.error||b.error)throw Error(a.error?.message||b.error?.message);
 rows=a.data||[];fleet=b.data||[];render();
 }catch(e){if(seq===loadSeq&&admin())root.innerHTML='<h2>Agenda manutenzioni</h2><p class="maint-error">'+esc(e.message)+'</p><button class="btn secondary" id="maintRetry" type="button">Riprova</button>'; $('maintRetry')?.addEventListener('click',()=>load(false));}
}
async function dashboard(){
 const box=$('cgeDashMaintenanceBox'),list=$('cgeDashMaintenanceList');if(!box||!list)return;
 if(!admin()){box.classList.add('hidden');list.replaceChildren();return;}
 box.classList.remove('hidden');
 try{
 const r=await sb.from('agenda_manutenzioni').select('id,mezzo,titolo,data_intervento,ora_intervento,officina,stato').in('stato',['DA_PROGRAMMARE','PROGRAMMATO','IN_LAVORAZIONE']).order('data_intervento',{ascending:true});
 if(!admin()){box.classList.add('hidden');list.replaceChildren();return;}if(r.error)throw Error(r.error.message);
 list.innerHTML=summary(r.data||[],true);
 list.querySelectorAll('[data-maint-id]').forEach(b=>b.onclick=async()=>{if(!admin())return;const id=b.dataset.maintId;await view('agendaMaintenance');const item=rows.find(x=>x.id===id);if(item&&admin())openForm(item);});
 }catch(e){list.textContent='Impossibile caricare le manutenzioni. Apri l’agenda per riprovare.';}
 if(new URLSearchParams(location.search).get('agenda')==='maintenance'){const u=new URL(location.href);u.searchParams.delete('agenda');history.replaceState(null,'',u.href);setTimeout(()=>{if(admin())view('agendaMaintenance')},0);}
}
window.cgeMaintenanceOpen=()=>load(false);
window.cgeDashboardMaintenance=dashboard;
})();