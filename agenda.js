/* Agenda Croce Gialla — accesso regolato dalle policy RLS Supabase. */
(function(){
const $=id=>document.getElementById(id);
const safe=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const romeDay=(offset=0)=>{
 const p=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Rome',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const x=new Date(p+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+offset);return x.toISOString().slice(0,10);
};
const priorityLabel=r=>({URGENTE:'Urgente',IMPORTANTE:'Importante',ORDINARIO:'Ordinario'}[r.priorita]||'Ordinario');
const priorityColor=r=>({URGENTE:'#b42318',IMPORTANTE:'#945b00',ORDINARIO:'#146a58'}[r.priorita]||'#146a58');
const activePres=r=>!['COMPLETATO','ANNULLATO'].includes(r.stato);
const presBadge=r=>'<span style="display:inline-block;padding:3px 8px;border-radius:6px;border:1px solid currentColor;color:'+priorityColor(r)+';font-size:12px;font-weight:800">'+priorityLabel(r)+'</span>'+(!activePres(r)?' <b style="color:#627287;font-size:12px">'+safe(r.stato)+'</b>':'');
const options=(values,current)=>values.map(v=>'<option value="'+v+'" '+(v===current?'selected':'')+'>'+v.charAt(0)+v.slice(1).toLowerCase()+'</option>').join('');
function presSummary(rows){
 const list=rows.filter(r=>activePres(r)&&r.data_evento>=romeDay()&&r.data_evento<=romeDay(7)).sort((a,b)=>(a.data_evento+(a.ora_inizio||'23:59')).localeCompare(b.data_evento+(b.ora_inizio||'23:59')));
 const groups=[['Oggi',list.filter(r=>r.data_evento===romeDay())],['Domani',list.filter(r=>r.data_evento===romeDay(1))],['Prossimi 7 giorni',list.filter(r=>r.data_evento>romeDay(1))]];
 return '<div class="agenda-pres-summary">'+groups.map(([label,entries])=>'<div class="agenda-pres-group"><h4>'+label+' <span>'+entries.length+'</span></h4>'+ (entries.length?entries.map(r=>'<div class="agenda-pres-entry" style="border-left-color:'+priorityColor(r)+'"><b>'+safe((r.data_evento===romeDay()||r.data_evento===romeDay(1)?'':r.data_evento.slice(8,10)+'/'+r.data_evento.slice(5,7)+' · ')+((r.ora_inizio||'').slice(0,5)||'Orario da definire'))+'</b> '+presBadge(r)+'<div>'+safe(r.titolo)+'</div><small>'+safe(r.luogo||'')+'</small></div>').join(''):'<p class="muted">Nessun impegno programmato</p>')+'</div>').join('')+'</div>';
}
async function pushAPI(action,extra={}){
 const {data,error}=await sb.functions.invoke('agenda-presidente-push',{body:{action,...extra}});
 if(error){let detail;try{detail=await error.context?.json()}catch(_){}throw Error(detail?.error||error.message||'Servizio promemoria non disponibile');}
 if(data?.error)throw Error(data.error);
 return data;
}
function pushMarkup(){return '<div class="agenda-push-card" style="padding:16px;border:1px solid #d7e2ee;border-radius:12px;margin:12px 0;background:#f4f8fc;color:#12375d"><h3>🔔 Promemoria sul cellulare</h3><p>24 ore, 2 ore e 30 minuti prima; riepilogo degli impegni alle 07:30. Sullo schermo bloccato non vengono mostrati i dettagli riservati.</p><div class="agenda-push-state" role="status">Verifica dispositivo…</div><div class="agenda-push-controls" hidden><label>Codice di abbinamento<input class="agenda-push-code" type="password" maxlength="24" autocomplete="off" placeholder="Codice privato"></label><button class="btn yellow agenda-push-enable" type="button">Attiva notifiche</button></div><div class="agenda-push-active" hidden><button class="btn secondary agenda-push-test" type="button">Invia notifica di prova</button> <button class="btn secondary agenda-push-disable" type="button">Disattiva su questo dispositivo</button></div><p class="muted">Su iPhone: aggiungi il gestionale alla schermata Home, poi aprilo da lì. Attiva solo sul tuo dispositivo personale.</p></div>'}
async function initPush(root){
 const card=root.querySelector('.agenda-push-card');if(!card||!isAdmin())return;
 const state=card.querySelector('.agenda-push-state'),controls=card.querySelector('.agenda-push-controls'),active=card.querySelector('.agenda-push-active'),code=card.querySelector('.agenda-push-code'),enable=card.querySelector('.agenda-push-enable');
 const show=(t)=>{state.textContent=t;};let reg,sub,key;
 if(!('serviceWorker' in navigator)||!('PushManager' in window)||!('Notification' in window)){show('Notifiche non disponibili in questo browser. Su iPhone apri il gestionale dalla schermata Home; su Android usa un browser compatibile.');return;}
 try{
  reg=await navigator.serviceWorker.getRegistration('/gestionale-croce-gialla/');
  if(!reg)reg=await navigator.serviceWorker.register('/gestionale-croce-gialla/sw.js',{scope:'/gestionale-croce-gialla/'});
  if(!reg.active)reg=await navigator.serviceWorker.ready;
  try{await reg.update()}catch(_){}
  sub=await reg.pushManager.getSubscription();
  key=(await pushAPI('key')).publicKey;
  const remote=sub?await pushAPI('status',{endpoint:sub.endpoint}):{active:false};
  const isActive=remote.active&&Notification.permission==='granted';
  controls.hidden=isActive;active.hidden=!isActive;
  show(isActive?'Notifiche attive su questo dispositivo.':Notification.permission==='denied'?'Notifiche bloccate: abilita il permesso nelle impostazioni del browser.':'Notifiche non attive. Inserisci il codice privato per abbinarle.');
 }catch(e){show('Impossibile verificare le notifiche: '+e.message);return;}
 enable.onclick=async()=>{
  if(!code.value.trim()){show('Inserisci il codice di abbinamento.');return;}
  enable.disabled=true;
  try{
   if(Notification.permission!=='granted'&&await Notification.requestPermission()!=='granted')throw Error('Permesso notifiche non concesso');
   const bytes=Uint8Array.from(atob(key.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-key.length%4)%4)),c=>c.charCodeAt(0));
   sub=await reg.pushManager.getSubscription();
   if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes});
   await pushAPI('subscribe',{subscription:sub.toJSON(),code:code.value.trim()});
   code.value='';show('Notifiche attive su questo dispositivo. Premi “Invia notifica di prova”.');controls.hidden=true;active.hidden=false;
  }catch(e){show('Attivazione non riuscita: '+e.message);}finally{enable.disabled=false;}
 };
 card.querySelector('.agenda-push-test').onclick=async e=>{const b=e.currentTarget;b.disabled=true;try{await pushAPI('test',{endpoint:sub.endpoint});show('Notifica di prova inviata. Verifica che arrivi sul dispositivo.');}catch(e){show(e.message)}finally{b.disabled=false}};
 card.querySelector('.agenda-push-disable').onclick=async e=>{const b=e.currentTarget;b.disabled=true;try{await pushAPI('unsubscribe',{endpoint:sub.endpoint});await sub.unsubscribe();sub=null;controls.hidden=false;active.hidden=true;show('Notifiche disattivate su questo dispositivo.');}catch(e){show(e.message)}finally{b.disabled=false}};
}

const types={pres:{table:'agenda_presidenza',title:'Appuntamenti Presidente'},events:{table:'agenda_eventi',title:'Calendario Eventi'}};
function isAdmin(){return typeof prof!=='undefined'&&prof?.ruolo==='AMMINISTRATORE'}
function kind(id){return id==='agendaPres'?'pres':'events'}
function panel(id){return $(id==='volAgenda'?'volAgenda':id)}
function status(id,t,err=false){const node=$(id+'Msg');if(node){node.textContent=t;node.style.color=err?'#af2323':'#146a58'}}
function recordForm(type,r={}){
 const hasEvent=type==='events';
 return '<form class="agenda-form" style="display:grid;gap:9px;max-width:680px;margin:14px 0">'+
 '<input name="id" type="hidden" value="'+safe(r.id||'')+'">'+
 '<label>Titolo / motivo<input name="titolo" required maxlength="200" value="'+safe(r.titolo||'')+'"></label>'+
 '<label>Data<input type="date" name="data_evento" required value="'+safe(r.data_evento||'')+'"></label>'+
 '<div class="grid3"><label>Ora inizio<input type="time" name="ora_inizio" value="'+safe((r.ora_inizio||'').slice(0,5))+'"></label><label>Ora fine<input type="time" name="ora_fine" value="'+safe((r.ora_fine||'').slice(0,5))+'"></label></div>'+
 '<label>Luogo<input name="luogo" maxlength="250" value="'+safe(r.luogo||'')+'"></label>'+
 (hasEvent?'<label>Descrizione<textarea name="descrizione">'+safe(r.descrizione||'')+'</textarea></label><label>Volontari necessari<input type="number" min="0" max="999" name="volontari_richiesti" value="'+Number(r.volontari_richiesti||0)+'"></label><label>Stato<select name="stato">'+['PROGRAMMATO','CONFERMATO','CONCLUSO','ANNULLATO'].map(s=>'<option '+(r.stato===s?'selected':'')+'>'+s+'</option>').join('')+'</select></label>':'<label>Referente<input name="referente" value="'+safe(r.referente||'')+'"></label><div class="grid3"><label>Priorità<select name="priorita">'+options(['ORDINARIO','IMPORTANTE','URGENTE'],r.priorita||'ORDINARIO')+'</select></label><label>Stato<select name="stato">'+options(['PROGRAMMATO','COMPLETATO','ANNULLATO'],r.stato||'PROGRAMMATO')+'</select></label></div>')+
 '<label>Note '+(hasEvent?'organizzative':'riservate')+'<textarea name="note">'+safe(r.note||'')+'</textarea></label>'+
 '<div class="actions"><button class="btn yellow" type="submit">💾 Salva</button><button type="button" class="btn secondary agenda-cancel">Annulla</button></div></form>';
}
let records={pres:[],events:[]},adhesions=[];const calendarCursor={pres:new Date(),events:new Date()};
async function load(type,forVolunteer=false){
 const id=forVolunteer?'volAgenda':type==='pres'?'agendaPres':'agendaEvents';
 if(!$(id)||(type==='pres'&&!isAdmin()))return;
 const {data,error}=await sb.from(types[type].table).select('*').order('data_evento',{ascending:true}).order('ora_inizio',{ascending:true});
 if(error){const el=$(id);if(el)el.innerHTML='<h2>Calendario</h2><div class="notice warn">Impossibile caricare: '+safe(error.message)+'</div>';return;}
 if(type==='pres'&&!isAdmin())return;
 records[type]=data||[];
 if(type==='events'){
   const ids=records.events.map(x=>x.id);
   if(ids.length){const x=await sb.from('agenda_adesioni').select('id,evento_id,utente_id,badge_personale').in('evento_id',ids);adhesions=x.error?[]:x.data||[]}
   else adhesions=[];
 }
 render(type,forVolunteer);
}
function render(type,forVolunteer=false){
 const id=forVolunteer?'volAgenda':type==='pres'?'agendaPres':'agendaEvents',root=$(id);
 if(!root)return;
 const edit=isAdmin()&&!forVolunteer;
 let html='<h2>'+safe(types[type].title)+'</h2><div id="'+id+'Msg" role="status"></div><p class="muted">'+(type==='pres'?'Agenda amministrativa · appuntamenti e scadenze':'Calendario condiviso · appuntamenti ordinati per data')+'</p>';
 if(type==='pres'&&edit)html+=presSummary(records.pres)+pushMarkup();
 if(edit)html+='<button type="button" class="btn yellow agenda-new">✚ Nuovo '+(type==='pres'?'appuntamento':'evento')+'</button><div class="agenda-editor"></div>';
 const now=new Date();
 const cursor=calendarCursor[type]||new Date(now.getFullYear(),now.getMonth(),1);
 const year=cursor.getFullYear(),month=cursor.getMonth();
 const prefix=year+'-'+String(month+1).padStart(2,'0')+'-';
 const byDay=new Map();
 for(const r of records[type]){if(!r.data_evento.startsWith(prefix))continue;const day=Number(r.data_evento.slice(8));if(!byDay.has(day))byDay.set(day,[]);byDay.get(day).push(r)}
 const first=(new Date(year,month,1).getDay()+6)%7;
 const length=new Date(year,month+1,0).getDate();
 const title=new Intl.DateTimeFormat('it-IT',{month:'long',year:'numeric'}).format(cursor);
 html+='<div class="agenda-month"><div class="agenda-month-head"><button type="button" class="agenda-move" data-move="-1" aria-label="Mese precedente">◀</button><strong>'+safe(title.charAt(0).toUpperCase()+title.slice(1))+'</strong><button type="button" class="agenda-move" data-move="1" aria-label="Mese successivo">▶</button></div><div class="agenda-days">';
 for(const label of ['Lun','Mar','Mer','Gio','Ven','Sab','Dom'])html+='<div class="agenda-weekday">'+label+'</div>';
 for(let i=0;i<first;i++)html+='<div class="agenda-empty"></div>';
 for(let day=1;day<=length;day++){const entries=byDay.get(day)||[];const iso=prefix+String(day).padStart(2,'0'); const current=iso===(type==='pres'?romeDay():new Date().toLocaleDateString('sv-SE'));html+='<button type="button" class="agenda-day'+(entries.length?' has-items':'')+(current?' today':'')+'" data-day="'+day+'"><b>'+day+'</b>'+entries.slice(0,2).map(x=>'<small>'+safe((x.ora_inizio||'').slice(0,5))+' '+safe(x.titolo)+'</small>').join('')+(entries.length>2?'<small>+'+(entries.length-2)+' altri</small>':'')+'</button>';}
 html+='</div></div><div class="agenda-day-info" aria-live="polite"></div>';
 html+='<div class="agenda-list" style="margin-top:14px">';
 html+=records[type].length?records[type].map(r=>{
 const date=new Date(r.data_evento+'T12:00:00').toLocaleDateString('it-IT',{weekday:'long',day:'2-digit',month:'long',year:'numeric'});
 const mine=adhesions.some(x=>x.evento_id===r.id&&(x.utente_id===prof?.user_id));
 const count=adhesions.filter(x=>x.evento_id===r.id).length;
 return '<article class="card" style="padding:14px;margin:10px 0;border-left:5px solid '+(type==='pres'?priorityColor(r):'#ffdb17')+'"><b>'+safe(date)+' · '+safe((r.ora_inizio||'').slice(0,5))+'</b><h3>'+safe(r.titolo)+'</h3><p>'+safe(r.luogo||'Luogo da definire')+'</p>'+
 (type==='pres'?presBadge(r)+'<p>'+safe(r.referente||'')+'</p><p>'+safe(r.note||'')+'</p>':'<p>'+safe(r.descrizione||'')+'</p><p><b>'+safe(r.stato)+'</b> · Volontari necessari: '+Number(r.volontari_richiesti||0)+(edit?' · Adesioni: '+count:'')+'</p>')+
 (edit?'<button class="btn secondary agenda-edit" data-id="'+safe(r.id)+'">Modifica</button> <button class="btn danger agenda-delete" data-id="'+safe(r.id)+'">Elimina</button>':'')+
 (forVolunteer&&r.stato!=='ANNULLATO'&&r.stato!=='CONCLUSO'?'<button class="btn '+(mine?'secondary':'yellow')+' agenda-rsvp" data-id="'+safe(r.id)+'">'+(mine?'Ritira disponibilità':'✅ Do la mia disponibilità')+'</button>':'')+
 '</article>';
 }).join(''):'<div class="notice">Nessun appuntamento registrato.</div>';
 html+='</div>';
 root.innerHTML=html;
 if(type==='pres'&&edit)initPush(root);
 root.querySelectorAll('.agenda-move').forEach(b=>b.onclick=()=>{const d=calendarCursor[type];calendarCursor[type]=new Date(d.getFullYear(),d.getMonth()+Number(b.dataset.move),1);render(type,forVolunteer)});
 root.querySelectorAll('.agenda-day').forEach(b=>b.onclick=()=>{const d=calendarCursor[type],iso=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(b.dataset.day).padStart(2,'0');const entries=records[type].filter(r=>r.data_evento===iso);const target=root.querySelector('.agenda-day-info');target.innerHTML='<b>'+safe(new Date(iso+'T12:00:00').toLocaleDateString('it-IT',{dateStyle:'full'}))+'</b><div>'+ (entries.length?entries.map(r=>'<p>'+safe((r.ora_inizio||'').slice(0,5))+' — '+safe(r.titolo)+'</p>').join(''):'Nessun impegno previsto')+'</div>';});
 root.querySelector('.agenda-new')?.addEventListener('click',()=>showForm(type,id));
 root.querySelectorAll('.agenda-edit').forEach(b=>b.onclick=()=>showForm(type,id,records[type].find(x=>x.id===b.dataset.id)));
 root.querySelectorAll('.agenda-delete').forEach(b=>b.onclick=()=>remove(type,b.dataset.id));
 root.querySelectorAll('.agenda-rsvp').forEach(b=>b.onclick=()=>rsvp(b.dataset.id));
}
function showForm(type,id,row){const target=$(id)?.querySelector('.agenda-editor');if(!target)return;target.innerHTML=recordForm(type,row);target.querySelector('.agenda-cancel').onclick=()=>target.replaceChildren();target.querySelector('form').onsubmit=async e=>{e.preventDefault();const data=Object.fromEntries(new FormData(e.target).entries());const key=data.id;delete data.id;data.ora_inizio||=null;data.ora_fine||=null; if(type==='events')data.volontari_richiesti=Number(data.volontari_richiesti)||0;
 const q=key?sb.from(types[type].table).update(data).eq('id',key):sb.from(types[type].table).insert(data);
 const res=await q;if(res.error)return status(id,res.error.message,true);await load(type);if(window.cgeDashboardAgendas)await window.cgeDashboardAgendas();status(id,'Salvato correttamente.');
};}
async function remove(type,id){if(!isAdmin()||!confirm('Eliminare definitivamente?'))return;const x=await sb.from(types[type].table).delete().eq('id',id);if(x.error)return alert(x.error.message);await load(type);if(window.cgeDashboardAgendas)await window.cgeDashboardAgendas()}
async function rsvp(evento_id){if(prof?.ruolo!=='VOLONTARIO')return;const old=adhesions.find(x=>x.evento_id===evento_id&&x.utente_id===prof.user_id);
 const x=old?await sb.from('agenda_adesioni').delete().eq('id',old.id):await sb.from('agenda_adesioni').insert({evento_id,utente_id:prof.user_id,badge_personale:prof.badge_personale});
 if(x.error)return status('volAgenda',x.error.message,true);await load('events',true);
}

function dashList(rows,id,type){
 const el=$(id);if(!el)return;
 if(type==='pres'){el.innerHTML=isAdmin()?presSummary(rows||[]):'';return;}
 const today=new Date();today.setHours(0,0,0,0);
 const upcoming=(rows||[]).filter(r=>new Date(r.data_evento+'T12:00:00')>=today && (type==='pres'||r.stato!=='ANNULLATO')).slice(0,6);
 el.innerHTML=upcoming.length?'<div style="display:grid;gap:8px;margin:10px 0">'+upcoming.map(r=>'<div style="padding:8px 0;border-bottom:1px solid #d9e2ea"><b>'+safe(new Date(r.data_evento+'T12:00:00').toLocaleDateString('it-IT'))+' · '+safe((r.ora_inizio||'').slice(0,5)||'Orario da definire')+'</b><div>'+safe(r.titolo)+'</div><small>'+safe(r.luogo||'')+'</small></div>').join('')+'</div>':'<p class="muted">Nessun appuntamento futuro programmato.</p>';
}
window.cgeDashboardAgendas=async function(){
 const auth=typeof prof!=='undefined'&&['AMMINISTRATORE','CENTRALINO'].includes(prof?.ruolo);
 if(!auth)return;
 const pBox=$('cgeDashPresidentBox');
 if(pBox)pBox.classList.toggle('hidden',!isAdmin());
 if(!isAdmin()&&$('cgeDashPresidentList'))$('cgeDashPresidentList').replaceChildren();
 const eBox=$('cgeDashEventsBox');
 if(eBox)eBox.classList.remove('hidden');
 const tasks=[sb.from('agenda_eventi').select('titolo,data_evento,ora_inizio,luogo,stato').gte('data_evento',new Date().toLocaleDateString('en-CA')).order('data_evento',{ascending:true}).limit(6)];
 if(isAdmin())tasks.push(sb.from('agenda_presidenza').select('id,titolo,data_evento,ora_inizio,luogo,priorita,stato').gte('data_evento',romeDay()).lte('data_evento',romeDay(7)).order('data_evento',{ascending:true}).order('ora_inizio',{ascending:true}));
 const responses=await Promise.all(tasks);
 const e=responses[0];if(e.error){$('cgeDashEventsList').textContent='Errore caricamento eventi';}else dashList(e.data,'cgeDashEventsList','events');
 if(isAdmin()){const p=responses[1];if(p.error){$('cgeDashPresidentList').textContent='Errore caricamento appuntamenti';}else dashList(p.data,'cgeDashPresidentList','pres');
 if(new URLSearchParams(location.search).get('agenda')==='pres'){const u=new URL(location.href);u.searchParams.delete('agenda');history.replaceState(null,'',u.href);setTimeout(()=>{if(isAdmin())view('agendaPres')},0);}}
};
document.addEventListener('click',e=>{
 if(e.target.closest('#cgeDashPresidentOpen')&&isAdmin())view('agendaPres');
 if(e.target.closest('#cgeDashEventsOpen')&&['AMMINISTRATORE','CENTRALINO'].includes(prof?.ruolo))view('agendaEvents');
});

window.cgeAgendaOpen=async function(type){if(type==='pres'&&!isAdmin())return;if(type==='events'&&!['AMMINISTRATORE','CENTRALINO'].includes(prof?.ruolo))return;await load(type);};
window.cgeVolunteerAgendaOpen=async function(){if(prof?.ruolo==='VOLONTARIO')await load('events',true);};
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.v==='agendaPres'&&isAdmin())setTimeout(()=>load('pres'),0);
 if(b.dataset.v==='agendaEvents'&&['AMMINISTRATORE','CENTRALINO'].includes(prof?.ruolo))setTimeout(()=>load('events'),0);
 if(b.dataset.volTarget==='volAgenda'||b.dataset.volHomeTarget==='volAgenda')setTimeout(()=>load('events',true),0);
});
})();
