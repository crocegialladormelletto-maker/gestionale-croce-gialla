let rvSelectedVehicle='';
const SUPABASE_URL='https://ihottewckpwpwqzpxusl.supabase.co';
const SUPABASE_KEY='sb_publishable_K7aTp6hLR_Pcpn7UGvArLg_DEgBjlH4';
const sb=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY);

let currentUser=null,currentAccess=null;
let trips=[],personale=[],vehicles=[],months=[];
const comuni=['Sede','Agrate Conturbia','Arona','Baveno','Biandrate','Boca','Bogogno','Bolzano Novarese','Borgo Ticino','Borgomanero','Briga Novarese','Cameri','Carpignano Sesia','Casalbeltrame','Casaleggio Novara','Casalino','Casalvolone','Castelletto Sopra Ticino','Cavaglio d’Agogna','Cavallirio','Cerano','Colazza','Comignago','Cressa','Cureggio','Divignano','Dormelletto','Fara Novarese','Fontaneto d’Agogna','Galliate','Garbagna Novarese','Gargallo','Gattico-Veruno','Ghemme','Gozzano','Granozzo con Monticello','Invorio','Landiona','Lesa','Maggiora','Mandello Vitta','Marano Ticino','Massino Visconti','Meina','Mezzomerico','Miasino','Momo','Nebbiuno','Nibbiola','Novara','Oleggio','Oleggio Castello','Orta San Giulio','Paruzzaro','Pella','Pettenasco','Pisano','Pogno','Pombia','Prato Sesia','Recetto','Romagnano Sesia','Romentino','San Maurizio d’Opaglio','San Nazzaro Sesia','San Pietro Mosezzo','Sillavengo','Sizzano','Soriso','Sozzago','Suno','Terdobbiate','Trecate','Vaprio d’Agogna','Varallo Pombia','Vespolate','Vicolungo','Vinzaglio','Borgosesia','Gattinara','Santhià','Vercelli','Cannobio','Domodossola','Gravellona Toce','Omegna','Stresa','Verbania'];
const serviceTypes=['Emergenza / Urgenza','Dimissione','Trasferimento','Visita','Trasporto semplice','Assistenza manifestazione','Servizio sociale','Servizio interno','Altro'];
const richiedenti=['C.O NOVARA','PRIVATO','RSA','COMUNE',"SOCIETA' SPORTIVA"];
const tipiLuogoCarico=['Casa','Ospedale','RSA','Scuola','Impianto sportivo','Altro'];
const metodiPagamento=['Bonifico','Bonifico istantaneo','Contante','POS'];
const ospedali=['','Ospedale SS. Trinità - Borgomanero','Ospedale Maggiore della Carità - Novara','Ospedale Santissima Trinità - Arona','Ospedale Castelli - Verbania','Ospedale San Biagio - Domodossola','Ospedale degli Infermi - Biella','Ospedale Sant’Andrea - Vercelli','Ospedale Cardinal Massaia - Asti','Ospedale Santa Croce e Carle - Cuneo','Ospedale Mauriziano - Torino','Ospedale Molinette - Torino','Ospedale San Luigi Gonzaga - Orbassano','Ospedale Maggiore Policlinico - Milano','Ospedale Niguarda - Milano','Ospedale San Raffaele - Milano','Humanitas - Rozzano','Ospedale di Circolo - Varese','Ospedale Sant’Anna - Como','Ospedale Papa Giovanni XXIII - Bergamo','Spedali Civili - Brescia','Policlinico San Matteo - Pavia','Ospedale Santa Chiara - Trento','AOU Verona','AOU Padova','Ospedale Maggiore - Bologna','AOU Careggi - Firenze','AOU Pisana - Pisa','Ospedale di Livorno','Ospedale Misericordia - Grosseto'];

const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[m]));
const iso=d=>{const x=new Date(d);const off=x.getTimezoneOffset();return new Date(x.getTime()-off*60000).toISOString().slice(0,10)};
const ymNow=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Rome'}).slice(0,7);
let rvLastCurrentPeriod=ymNow();
const rvValidPeriod=v=>/^\d{4}-(0[1-9]|1[0-2])$/.test(String(v||''))?String(v):ymNow();
const money=n=>'€ '+Number(n||0).toLocaleString('it-IT',{minimumFractionDigits:2,maximumFractionDigits:2});
const role=()=>currentAccess?.ruolo||'';
const canEdit=()=>['AMMINISTRATORE','CENTRALINO'].includes(role());
const isAdmin=()=>role()==='AMMINISTRATORE';
const personName=badge=>personale.find(p=>p.badge===badge)?.nome_completo||badge||'';
const vehicleName=code=>{const v=vehicles.find(x=>x.codice===code);if(!v)return code||'';return v.tipologia==='AMBULANZA'?'Ambulanza '+v.codice:'Trasporto semplice '+v.codice};

function showError(e,prefix='Errore'){console.error(e);alert(prefix+': '+(e?.message||e||'operazione non riuscita'))}
function setBusy(on,msg='Caricamento...'){const el=$('busyOverlay');if(!el)return;el.style.display=on?'flex':'none';$('busyText').textContent=msg}
async function login(e){e?.preventDefault();const email=$('loginEmail').value.trim(),password=$('loginPassword').value;$('loginError').textContent='';const {error}=await sb.auth.signInWithPassword({email,password});if(error){$('loginError').textContent='Accesso non riuscito. Controlla email e password.';return}await bootstrap()}
async function logout(){await sb.auth.signOut();location.reload()}
async function bootstrap(){
  setBusy(true,'Verifica accesso...');
  const {data:{user},error}=await sb.auth.getUser();
  if(error||!user){setBusy(false);$('loginOverlay').style.display='flex';return}
  currentUser=user;
  const {data:acc,error:ae}=await sb.from('accessi_app').select('user_id,nome,ruolo,attivo').eq('user_id',user.id).eq('attivo',true).maybeSingle();
  if(ae||!acc||!['AMMINISTRATORE','CENTRALINO','CONSULTAZIONE'].includes(acc.ruolo)){await sb.auth.signOut();setBusy(false);$('loginOverlay').style.display='flex';$('loginError').textContent='Utente non abilitato al Registro Viaggi.';return}
  currentAccess=acc;$('loginOverlay').style.display='none';$('who').textContent=(acc.nome||user.email)+' · '+acc.ruolo;applyRoleUi();
  try{await loadResources();await loadData();initStaticSelects();resetForm();showView('dashboard')}catch(e){showError(e,'Caricamento iniziale')}setBusy(false)
}
function applyRoleUi(){const edit=canEdit(),admin=isAdmin();const newNav=document.querySelector('[data-view="nuovo"]');if(newNav)newNav.style.display='none';document.querySelector('[data-view="impostazioni"]').style.display=admin?'block':'none';$('tripForm').querySelectorAll('input,select,textarea,button').forEach(x=>x.disabled=!edit);$('logoutBtn').style.display='inline-block'}
async function loadResources(){
  const [p,v]=await Promise.all([
    sb.from('personale').select('badge,nome_completo,autista,capo_servizio,soccorritore,secondo_soccorritore,dipendente,attivo,stato_anagrafico').eq('attivo',true).eq('stato_anagrafico','ATTIVO').order('badge'),
    sb.from('mezzi').select('codice,tipologia,targa,attivo').eq('attivo',true).order('codice')
  ]);if(p.error)throw p.error;if(v.error)throw v.error;personale=p.data||[];vehicles=v.data||[]
}
let registryRefreshRunning=false;
document.addEventListener('visibilitychange',async()=>{
 if(document.hidden||!currentAccess||registryRefreshRunning)return;
 registryRefreshRunning=true;
 try{await loadData()}catch(e){console.warn('Aggiornamento Registro servizi non riuscito',e)}
 finally{registryRefreshRunning=false}
});

let rvDataReady=false,rvLoadSequence=0,rvCompact=false,rvLastDetailFocus=null,rvDetailRecord=null;
function rvSetReady(ok,text){
 rvDataReady=ok;const label=$('rvLoadStatus');
 if(label){label.textContent=text;label.classList.toggle('error',!ok);}
 document.querySelectorAll('[data-rv-output]').forEach(b=>b.disabled=!ok);
 if($('monthAdminBtn'))$('monthAdminBtn').disabled=!ok;
}
async function rvReadAll(build,key){
 const rows=[],seen=new Set();let offset=0,expected=null;
 for(;;){
  const r=await build(offset===0).range(offset,offset+499);
  if(r.error)throw r.error;if(!Array.isArray(r.data))throw Error('Risposta registro non valida');
  if(offset===0&&Number.isInteger(r.count))expected=r.count;
  for(const row of r.data){const k=row[key];if(k===null||k===undefined||seen.has(String(k)))throw Error('Caricamento non univoco. Aggiorna il registro prima di usarlo.');seen.add(String(k));rows.push(row)}
  if(expected!==null&&rows.length>=expected)break;
  if(!r.data.length||(expected===null&&r.data.length<500))break;
  offset+=r.data.length;
 }
 if(expected!==null&&rows.length!==expected)throw Error('Caricamento incompleto del registro. Aggiorna prima di stamparlo.');
 return rows;
}
async function loadData(){
 const seq=++rvLoadSequence,oldPeriod=$('meseArchivio')?.value,oldFrom=$('fDal')?.value,oldTo=$('fAl')?.value;
 rvSetReady(false,'Aggiornamento dati in corso…');
 try{
  const [t,m]=await Promise.all([
   rvReadAll(first=>sb.from('registro_viaggi').select('*',first?{count:'exact'}:{}).order('data',{ascending:false}).order('numero',{ascending:false}).order('id',{ascending:false}),'id'),
   rvReadAll(first=>sb.from('registro_viaggi_mesi').select('*',first?{count:'exact'}:{}).order('mese',{ascending:false}),'mese')
  ]);
  if(seq!==rvLoadSequence)return;
  const milestones=await rvLoad118Times(t);
  if(seq!==rvLoadSequence)return;
  rv118Times=milestones;
  trips=t;months=m;rvSetReady(true,'Archivio storico caricato · '+activeTrips().length.toLocaleString('it-IT')+' servizi complessivi');
  const current=ymNow(),previous=rvLastCurrentPeriod;
  if(current!==previous){
   if($('meseArchivio').value===previous)$('meseArchivio').value=current;
   if($('meseStatistiche').value===previous)$('meseStatistiche').value=current;
   if($('meseControlli')?.value===previous)$('meseControlli').value=current;
   if(String($('annoStatistiche').value)===previous.slice(0,4))$('annoStatistiche').value=current.slice(0,4);
   rvLastCurrentPeriod=current;
  }
  registryInitArchivePeriods();if(oldPeriod&&$('meseArchivio').value===oldPeriod){$('fDal').value=oldFrom||'';$('fAl').value=oldTo||''}
  renderAll();setRegistroVehicle(rvSelectedVehicle);loadOpenSheetsAlert(ymNow())
 }catch(e){if(seq===rvLoadSequence)rvSetReady(false,'Dati non aggiornati o incompleti: stampa, esportazione e chiusura mese sospese. Premi Aggiorna.');throw e}
}

function initStaticSelects(){
  $('tipoServizio').innerHTML='<option value="">Seleziona tipo servizio</option>'+serviceTypes.map(v=>'<option>'+esc(v)+'</option>').join('');
  $('richiedenteServizio').innerHTML='<option value="">Seleziona richiedente</option>'+richiedenti.map(v=>'<option>'+esc(v)+'</option>').join('');
  $('tipoLuogoCarico').innerHTML='<option value="">Seleziona tipo luogo</option>'+tipiLuogoCarico.map(v=>'<option>'+esc(v)+'</option>').join('');
  $('metodoPagamento').innerHTML='<option value="">Seleziona metodo</option>'+metodiPagamento.map(v=>'<option>'+esc(v)+'</option>').join('');
  $('ospedale').innerHTML=ospedali.map(v=>'<option value="'+esc(v)+'">'+esc(v||'Nessun ospedale/clinica')+'</option>').join('');
  const vo=vehicles.map(v=>'<option value="'+esc(v.codice)+'">'+esc(vehicleName(v.codice))+'</option>').join('');$('mezzo').innerHTML='<option value="">Seleziona mezzo</option>'+vo;$('fMezzo').innerHTML='<option value="">Tutti i mezzi</option>'+vo;
  fillRoles();renderComboList('partenza','');renderComboList('luogoCarico','');renderComboList('destinazione','');renderEquipaggi()
}
function fillRoles(){const fill=(id,filter,label)=>{$(id).innerHTML='<option value="">Seleziona '+label+'</option>'+personale.filter(filter).map(p=>'<option value="'+esc(p.badge)+'">'+esc(p.badge+' · '+p.nome_completo)+'</option>').join('')};fill('autista',p=>p.autista,'autista');fill('capo',p=>p.capo_servizio,'capo equipaggio');fill('soc1',p=>p.soccorritore,'soccorritore');fill('soc2',p=>p.secondo_soccorritore||p.soccorritore,'secondo soccorritore')}
function renderEquipaggi(){const rows=personale.map(p=>'<tr><td><b>'+esc(p.badge)+'</b></td><td>'+esc(p.nome_completo)+'</td><td>'+(p.autista?'✓':'')+'</td><td>'+(p.capo_servizio?'✓':'')+'</td><td>'+(p.soccorritore?'✓':'')+'</td><td>'+(p.secondo_soccorritore?'✓':'')+'</td></tr>').join('');$('equipaggi').querySelector('.panel').innerHTML='<h2>Volontari e qualifiche sincronizzati</h2><div class="notice">Elenco letto direttamente dal database del personale. Le tendine del viaggio si aggiornano in base alle qualifiche attive.</div><div class="tablewrap"><table style="min-width:700px"><thead><tr><th>Badge</th><th>Volontario</th><th>Autista</th><th>Capo equipaggio</th><th>Soccorritore</th><th>Secondo soccorritore</th></tr></thead><tbody>'+rows+'</tbody></table></div>'}
function renderComboList(id,filter){const list=$(id+'List');if(!list)return;const q=(filter||'').toLowerCase();const vals=comuni.filter(v=>!q||v.toLowerCase().includes(q));list.innerHTML=vals.map(v=>'<div onclick="selectCombo(\''+id+'\',\''+v.replace(/'/g,"\\'")+'\')">'+esc(v)+'</div>').join('')}
function toggleCombo(id){document.querySelectorAll('.combo-list').forEach(x=>{if(x.id!==id+'List')x.classList.remove('open')});renderComboList(id,$(id).value);$(id+'List').classList.toggle('open')}
function selectCombo(id,value){$(id).value=value;$(id+'List').classList.remove('open')}
['partenza','luogoCarico','destinazione'].forEach(id=>document.addEventListener('input',e=>{if(e.target.id===id){renderComboList(id,e.target.value);$(id+'List').classList.add('open')}}));document.addEventListener('click',e=>{if(!e.target.closest('.combo'))document.querySelectorAll('.combo-list').forEach(x=>x.classList.remove('open'))});
function showView(id){if(id==='nuovo'&&(!canEdit()||!$('editId').value))id='archivio';document.querySelectorAll('.view').forEach(x=>x.classList.remove('active'));$(id).classList.add('active');document.querySelectorAll('.navbtn').forEach(b=>b.classList.toggle('active',b.dataset.view===(id==='nuovo'?'archivio':id)));if(id==='dashboard')loadOpenSheetsAlert(ymNow());if(id==='controlli')loadOpenSheetsAlert($('meseControlli')?.value||ymNow());if(id==='impostazioni'&&isAdmin())loadAdminTools();window.scrollTo(0,0)}
document.querySelectorAll('.navbtn').forEach(b=>b.onclick=()=>showView(b.dataset.view));
function latestTripForVehicle(code,excludeId=''){return activeTrips().filter(x=>x.mezzo===code&&x.id!==excludeId).sort((a,b)=>b.data.localeCompare(a.data)||Number(b.numero)-Number(a.numero))[0]||null}
function syncVehicle(){const v=vehicles.find(x=>x.codice===$('mezzo').value);$('targa').value=v?.targa||'';const id=$('editId').value,last=latestTripForVehicle($('mezzo').value,id);if(last&&!id){$('kmIniziali').value=last.km_finali;$('kmContinuityHint').textContent='Ultimo km registrato per '+vehicleName(v.codice)+': '+Number(last.km_finali).toLocaleString('it-IT')+' km';$('kmContinuityHint').style.color='#2c9a62';calcKm()}else if(last){$('kmContinuityHint').textContent='Ultimo altro viaggio del mezzo: '+Number(last.km_finali).toLocaleString('it-IT')+' km';$('kmContinuityHint').style.color='#68758a'}else{$('kmContinuityHint').textContent='Nessun km precedente registrato per questo mezzo';$('kmContinuityHint').style.color='#68758a'}}
function calcKm(){const i=Number($('kmIniziali').value),f=Number($('kmFinali').value);$('km').value=(Number.isFinite(i)&&Number.isFinite(f)&&f>=i)?f-i:''}
function syncPaziente118(){const has=($('scheda118').value||'').trim()!=='';['nomePaziente','cognomePaziente'].forEach(id=>{const el=$(id);if(has){el.value='';el.disabled=true;el.style.background='#eef1f5';el.placeholder='Disattivato: presente scheda 118'}else{el.disabled=false;el.style.background='white';el.placeholder=id==='nomePaziente'?'Nome':'Cognome'}})}
function rvEmptyTripFree(x){
 const note=String(x.note||'').trim().split('\n')[0];
 return x.tipo_servizio==='Altro'&&/^viaggio a vuoto\b/i.test(note)&&/\bnessun importo dovuto\b/i.test(note)&&x.importo!=null&&Number(x.importo)===0;
}
function rvFreeAssistance(x){
 return x.tipo_servizio==='Assistenza manifestazione'&&x.importo!=null&&String(x.importo).trim()!==''&&Number(x.importo)===0&&/^Assistenza gratuita\. Nessun importo dovuto\.(?:\s|$)/i.test(String(x.note||'').trim());
}
function rvAmountRequired(x){return !['118','INTERNO'].includes(rvServiceGroup(x))&&!rvEmptyTripFree(x)&&!rvFreeAssistance(x)}
function rvFormService(){return {note:$('note').value,importo:$('importo').value||0,tipo_servizio:$('tipoServizio').value,scheda_118:$('scheda118').value.trim()}}
function syncImporto(){
  const is118=$('tipoServizio').value==='Emergenza / Urgenza'||($('scheda118').value||'').trim()!=='';
  const el=$('importo');
  el.min=rvAmountRequired(rvFormService())?'1':'0';
  if(is118){
    el.value='';
    el.disabled=true;
    el.required=false;
    el.style.background='#eef1f5';
    el.placeholder='Non previsto per 118';
  }else{
    el.disabled=false;
    el.required=rvAmountRequired(rvFormService());
    el.style.background='white';
    el.placeholder=el.required?'Inserisci importo':'Importo non dovuto';
  }
}
$('note').addEventListener('input',()=>{if(['Altro','Assistenza manifestazione'].includes($('tipoServizio').value))syncImporto()});
$('mezzo').addEventListener('change',syncVehicle);$('scheda118').addEventListener('input',syncImporto);$('kmIniziali').addEventListener('input',()=>{calcKm();const code=$('mezzo').value;if(!code)return;const last=latestTripForVehicle(code,$('editId').value);if(last&&Number($('kmIniziali').value)!==Number(last.km_finali)){$('kmContinuityHint').textContent='⚠ Attenzione: l’ultimo km finale registrato è '+Number(last.km_finali).toLocaleString('it-IT')+' km';$('kmContinuityHint').style.color='#b46b00'}else if(last){$('kmContinuityHint').textContent='✓ Continuità km corretta: '+Number(last.km_finali).toLocaleString('it-IT')+' km';$('kmContinuityHint').style.color='#2c9a62'}});$('kmFinali').addEventListener('input',calcKm);$('scheda118').addEventListener('input',syncPaziente118);
$('tipoLuogoCarico').addEventListener('change',()=>{const a=$('tipoLuogoCarico').value==='Altro';$('altroLuogoWrap').style.display=a?'flex':'none';if(!a)$('altroLuogoCarico').value=''});
$('tipoServizio').addEventListener('change',()=>{if($('tipoServizio').value==='Emergenza / Urgenza')$('scheda118').setAttribute('required','required');else $('scheda118').removeAttribute('required');syncImporto()});
function resetForm(){if(!canEdit())return;$('tripForm').reset();$('editId').value='';$('numero').value='Automatico';$('data').value=iso(new Date());$('formTitle').textContent='Nuovo viaggio';$('km').value='';$('targa').value='';$('kmContinuityHint').textContent='';$('altroLuogoWrap').style.display='none';syncPaziente118();syncImporto()}
function formPayload(){
  const badges=[$('autista').value,$('capo').value,$('soc1').value,$('soc2').value].filter(Boolean);if(new Set(badges).size!==badges.length)throw new Error('Lo stesso volontario non può essere inserito in più ruoli');
  const ki=Number($('kmIniziali').value),kf=Number($('kmFinali').value);if(!Number.isFinite(ki)||!Number.isFinite(kf)||kf<ki)throw new Error('I km finali devono essere uguali o superiori ai km iniziali');
  const is118=$('tipoServizio').value==='Emergenza / Urgenza';
  if(is118&&!$('scheda118').value.trim())throw new Error('Per Emergenza / Urgenza è obbligatorio il N° scheda 118');
  if(rvAmountRequired(rvFormService())){const imp=Number($('importo').value);if(!Number.isFinite(imp)||imp<=0)throw new Error('Inserisci l’importo del servizio');}
  const last=latestTripForVehicle($('mezzo').value,$('editId').value);if(last&&Number($('kmIniziali').value)!==Number(last.km_finali)){const ok=confirm('ATTENZIONE KM: l’ultimo viaggio di '+vehicleName($('mezzo').value)+' termina a '+Number(last.km_finali).toLocaleString('it-IT')+' km, mentre hai inserito '+Number($('kmIniziali').value).toLocaleString('it-IT')+' km iniziali. Vuoi salvare comunque?');if(!ok)throw new Error('Salvataggio annullato per controllo continuità km')}
  return {data:$('data').value,tipo_servizio:$('tipoServizio').value,richiedente_servizio:$('richiedenteServizio').value,numero_foglio_marcia:$('numeroFoglioMarcia').value.trim()||null,scheda_118:$('scheda118').value.trim()||null,nome_paziente:$('scheda118').value.trim()?null:($('nomePaziente').value.trim()||null),cognome_paziente:$('scheda118').value.trim()?null:($('cognomePaziente').value.trim()||null),mezzo:$('mezzo').value,targa:$('targa').value,km_iniziali:ki,km_finali:kf,ora_partenza:$('oraPartenza').value||null,luogo_partenza:$('partenza').value.trim()||null,ora_destinazione:$('oraDest').value||null,luogo_carico:$('luogoCarico').value.trim()||null,tipo_luogo_carico:$('tipoLuogoCarico').value||null,altro_luogo_carico:$('altroLuogoCarico').value.trim()||null,luogo_fine:$('destinazione').value.trim()||null,ospedale_clinica:$('ospedale').value||null,ora_fine:$('oraFine').value||null,metodo_pagamento:$('metodoPagamento').value||null,numero_ricevuta:$('numeroRicevuta').value.trim()||null,importo:is118?0:Number($('importo').value),autista_badge:$('autista').value||null,capo_badge:$('capo').value||null,soccorritore_1_badge:$('soc1').value||null,soccorritore_2_badge:$('soc2').value||null,note:$('note').value.trim()||null}
}
let rv118Times=new Map();
async function rvLoad118Times(rows){
 const times=new Map();
 const ids=[...new Set(rows.filter(x=>!x.eliminato_at&&!x.ora_fine&&rvServiceGroup(x)==='118').map(x=>x.foglio_viaggio_id).filter(Boolean))];
 for(let i=0;i<ids.length;i+=75){
  try{
   const {data,error}=await sb.from('fogli_viaggio').select('id,ora_operativita,ora_arrivo_sede').in('id',ids.slice(i,i+75));
   if(error)throw error;
   for(const f of data||[])times.set(f.id,f);
  }catch(e){console.warn('Orari supplementari 118 non disponibili',e.code)}
 }
 return times;
}
function rv118Milestone(x){
 if(x.ora_fine||rvServiceGroup(x)!=='118')return '';
 const f=rv118Times.get(x.foglio_viaggio_id);
 if(f?.ora_arrivo_sede)return 'Arrivo in sede '+f.ora_arrivo_sede;
 if(f?.ora_operativita)return 'Operatività '+f.ora_operativita;
 return x.ora_destinazione?'Arrivo a destinazione '+x.ora_destinazione:'';
}
function rvMissingTime(x){return !x.ora_partenza||(!x.ora_fine&&!rv118Milestone(x))}
function tripWarnings(p){
  const w=[];
  if(!p.numero_foglio_marcia)w.push('manca il N° foglio marcia');
  if(!p.luogo_partenza)w.push('manca il luogo di partenza');
  if(!p.luogo_fine)w.push('manca il luogo fine');
  if(rvMissingTime(p))w.push('manca l’orario di partenza o di fine');
  if(rvAmountRequired(p)&&!(Number(p.importo)>0))w.push('manca l’importo del servizio');
  const crew=crewBadges(p).length;
  const min=registryMinCrew(p);
  if(crew<min)w.push('equipaggio incompleto: '+vehicleName(p.mezzo)+' richiede almeno '+min+' componente'+(min>1?'i':''));
  return w
}
function checkDuplicateFoglio(p,id=''){
  const key=(p.numero_foglio_marcia||'').trim().toLowerCase();
  if(!key)throw new Error('Il N° foglio marcia è obbligatorio');
  if(activeTrips().some(x=>x.id!==id&&(x.numero_foglio_marcia||'').trim().toLowerCase()===key))throw new Error('Esiste già un viaggio attivo con N° foglio marcia '+p.numero_foglio_marcia)
}
$('tripForm').addEventListener('submit',async e=>{e.preventDefault();if(!canEdit())return;if(!$('editId').value)return alert('I nuovi servizi devono essere creati nel Gestionale operativo, non nel Registro Servizi.');try{const p=formPayload(),id=$('editId').value,x=id?trips.find(t=>t.id===id):null;if(x?.stato==='CHIUSO')throw new Error('Il foglio è chiuso. Deve essere riaperto da Amministrazione prima di modificarlo');checkDuplicateFoglio(p,id);const warnings=tripWarnings(p);if(warnings.length&&!confirm('ATTENZIONE: il viaggio può essere salvato aperto, ma non potrà essere chiuso finché non completi:\n\n• '+warnings.join('\n• ')+'\n\nVuoi salvarlo comunque come foglio APERTO?'))return;setBusy(true,id?'Salvataggio modifica...':'Salvataggio viaggio...');let q=id?sb.from('registro_viaggi').update(p).eq('id',id):sb.from('registro_viaggi').insert(p);const {data,error}=await q.select('id,numero,numero_registro').single();if(error)throw error;await loadData();resetForm();showView('archivio');alert('Viaggio '+(id?'aggiornato':'salvato')+' correttamente · N° '+(data.numero_registro||data.numero)+' · FOGLIO APERTO')}catch(e){showError(e,'Salvataggio')}finally{setBusy(false)}});
function activeTrips(){return trips.filter(x=>!x.eliminato_at)}
function logicalRegistryNumberMap(){
 const map=new Map();
 activeTrips().forEach(x=>map.set(x.id,Number(x.numero_registro_mezzo||0)));
 return map;
}
function logicalRegistryNumber(x){return Number(x?.numero_registro_mezzo||0)||''}

function rvServiceGroup(x){const type=String(x.tipo_servizio||'').toLowerCase();return x.tipo_servizio==='Emergenza / Urgenza'||!!x.scheda_118||type==='118'?'118':type.includes('assistenza')?'ASSISTENZA':type.includes('interno')?'INTERNO':'ORDINARIO'}
function filteredArchive(){
 const a=activeTrips(),ym=rvValidPeriod($('meseArchivio').value),q=$('fSearch').value.toLowerCase().trim(),dal=$('fDal').value,al=$('fAl').value,m=rvSelectedVehicle||$('fMezzo').value,st=$('fStato')?.value||'',tipo=$('fTipo')?.value||'';
 return a.filter(x=>x.stato==='CHIUSO'&&x.data.startsWith(ym)&&(!dal||x.data>=dal)&&(!al||x.data<=al)&&(!m||x.mezzo===m)&&(!st||x.stato===st)&&(!tipo||rvServiceGroup(x)===tipo)&&(!q||[x.numero_registro_mezzo,x.numero_foglio_marcia,displayRegistrySheetNumber(x),x.tipo_servizio,x.richiedente_servizio,x.scheda_118,x.nome_paziente,x.cognome_paziente,x.luogo_partenza,x.luogo_carico,x.luogo_fine,personName(x.autista_badge),personName(x.capo_badge),personName(x.soccorritore_1_badge),personName(x.soccorritore_2_badge)].join(' ').toLowerCase().includes(q))).sort((a,b)=>String(b.data||'').localeCompare(String(a.data||''))||String(b.created_at||'').localeCompare(String(a.created_at||''))||Number(b.numero||0)-Number(a.numero||0))
}

function registryArchiveYearChanged(){
 const year=$('annoArchivio').value;
 const current=ymNow();
 const available=[...new Set([...activeTrips().filter(x=>x.data?.startsWith(year+'-')).map(x=>x.data.slice(5,7)),...months.filter(x=>x.mese?.startsWith(year+'-')).map(x=>x.mese.slice(5,7)),...(year===current.slice(0,4)?[current.slice(5,7)]:[])])].sort().reverse();
 const options=available.length?available:['01'];
 $('meseArchivioScelta').innerHTML=options.map(x=>'<option value="'+esc(x)+'">'+new Date(Number(year),Number(x)-1,1).toLocaleDateString('it-IT',{month:'long'})+'</option>').join('');
 if(year===current.slice(0,4)&&options.includes(current.slice(5,7)))$('meseArchivioScelta').value=current.slice(5,7);
 registryArchiveMonthChanged();
}
function registryArchiveMonthChanged(){
 const year=$('annoArchivio').value,month=$('meseArchivioScelta').value;
 if(!year||!month)return;
 $('meseArchivio').value=year+'-'+month;
 $('archivePeriodInfo').textContent=year+' / '+new Date(Number(year),Number(month)-1,1).toLocaleDateString('it-IT',{month:'long'});
 $('fDal').value='';$('fAl').value='';renderArchivio();
}
function registryInitArchivePeriods(){
 const values=[...new Set([...activeTrips().map(x=>x.data?.slice(0,4)),...months.map(x=>x.mese?.slice(0,4)),ymNow().slice(0,4)].filter(Boolean))].sort().reverse();
 const selected=rvValidPeriod($('meseArchivio').value);
 $('annoArchivio').innerHTML=values.map(x=>'<option value="'+esc(x)+'">'+esc(x)+'</option>').join('');
 $('annoArchivio').value=values.includes(selected.slice(0,4))?selected.slice(0,4):values[0];
 registryArchiveYearChanged();
 const available=[...$('meseArchivioScelta').options].map(x=>x.value);
 if(available.includes(selected.slice(5,7))){$('meseArchivioScelta').value=selected.slice(5,7);registryArchiveMonthChanged();}
}
function registryTypeGroups(a){
 const is118=x=>x.tipo_servizio==='Emergenza / Urgenza'||!!x.scheda_118;
 const isAssistance=x=>String(x.tipo_servizio||'').toLowerCase().includes('assistenza');
 const isInternal=x=>String(x.tipo_servizio||'').toLowerCase().includes('interno');
 return {emergency:a.filter(is118).length,assistance:a.filter(isAssistance).length,internal:a.filter(isInternal).length,ordinary:a.filter(x=>!is118(x)&&!isAssistance(x)&&!isInternal(x)).length};
}
function registryVehicleCards(a){
 return vehicles.map(v=>{
 const x=a.filter(t=>t.mezzo===v.codice),km=x.reduce((s,t)=>s+Number(t.km_percorsi||0),0);
 return '<div class="vehicle"><strong>🚑 '+esc(vehicleName(v.codice))+'</strong><span><b>'+x.length+'</b> servizi</span><span><b>'+Math.round(km).toLocaleString('it-IT')+'</b> km</span></div>';
 }).join('');
}
function renderRegistryDashboardExtras(ym,a){
 const performed=a.filter(x=>x.stato==='CHIUSO'),g=registryTypeGroups(performed);
 $('dashboardMonthLabel').textContent=new Date(Number(ym.slice(0,4)),Number(ym.slice(5,7))-1,1).toLocaleDateString('it-IT',{month:'long',year:'numeric'})+' · tutti i mezzi';
 $('dashboard118').textContent=g.emergency;
 $('dashboardOrdinary').textContent=g.ordinary;
 $('dashboardAssistance').textContent=g.assistance;
 $('dashboardInternal').textContent=g.internal;
 $('dashboardVehicles').innerHTML=registryVehicleCards(performed);
}
function renderRegistryArchiveSummary(ym){
 if(!ym)return;
 const a=activeTrips().filter(x=>x.data?.startsWith(ym)&&x.stato==='CHIUSO'),g=registryTypeGroups(a);
 $('registryArchiveTotal').textContent=a.length.toLocaleString('it-IT');
 $('registryArchiveKm').textContent=Math.round(a.reduce((sum,x)=>sum+Number(x.km_percorsi||0),0)).toLocaleString('it-IT')+' km';
 $('registryArchive118').textContent=g.emergency;
 $('registryArchiveAssistance').textContent=g.assistance;
 $('registryArchiveVehicleSummary').innerHTML=registryVehicleCards(a);
}
async function fetchMonthOpenSheets(ym){
 const year=Number(ym?.slice(0,4)),month=Number(ym?.slice(5,7));
 if(!Number.isFinite(year)||month<1||month>12)return {rows:[],error:'Mese non valido'};
 const end=new Date(Date.UTC(year,month,1)).toISOString().slice(0,10),rows=[];
 for(let offset=0;offset<10000;offset+=1000){
  const r=await sb.from('fogli_viaggio').select('id,numero_foglio,mezzo,data_servizio,stato')
   .gte('data_servizio',ym+'-01').lt('data_servizio',end)
   .eq('stato','APERTO').order('data_servizio',{ascending:false}).range(offset,offset+999);
  if(r.error)return {rows:[],error:r.error.message};
  rows.push(...(r.data||[]));
  if((r.data||[]).length<1000)break;
 }
 return {rows,error:null};
}
const openSheetsAlertSequence=new Map();
let rvOpenAlertSeq=0;
async function loadOpenSheetsAlert(ym){
 const seq=++rvOpenAlertSeq,targets=[];
 if(ym===ymNow())targets.push('dashboardOpenSheets');
 if(ym===ymNow())loadPreviousOpenSheetsAlert(ym,seq);
 if($('meseControlli')?.value===ym)targets.push('monthlyOpenSheetsWarning');
 for(const target of targets){openSheetsAlertSequence.set(target,seq);if($(target))$(target).textContent='Verifica dei fogli viaggio operativi aperti…';}
 if(!targets.length)return;
 const result=await fetchMonthOpenSheets(ym);
 const msgText=result.error?'⚠ Impossibile verificare i fogli aperti: '+result.error:
  result.rows.length?'⚠ '+result.rows.length+' fogli viaggio ancora APERTI nel mese '+ym+' · '+result.rows.slice(0,5).map(x=>(x.numero_foglio||'Senza numero')+' ('+x.mezzo+')').join(', ')+'. Verificali prima della chiusura mensile.':
  '✓ Nessun foglio viaggio operativo ancora aperto nel mese '+ym+'.';
 for(const target of targets)if(openSheetsAlertSequence.get(target)===seq&&$(target))$(target).textContent=msgText;
}

async function loadPreviousOpenSheetsAlert(current,seq){
 const target='dashboardPreviousOpenSheets',el=$(target);
 if(!el)return;
 openSheetsAlertSequence.set(target,seq);
 const periods=[...new Set(months.filter(x=>x.chiuso===false&&x.mese?.slice(0,7)<current).map(x=>x.mese.slice(0,7)))].sort().reverse();
 if(!periods.length){el.hidden=true;el.textContent='';return;}
 el.hidden=false;el.textContent='Verifica separata dei mesi precedenti ancora aperti…';
 const results=await Promise.all(periods.map(async period=>{try{return {period,...await fetchMonthOpenSheets(period)}}catch(e){return {period,rows:[],error:'Verifica non riuscita'}}}));
 if(openSheetsAlertSequence.get(target)!==seq)return;
 const warnings=results.filter(x=>x.error||x.rows.length).map(x=>x.error?'⚠ '+x.period+': verifica non riuscita.':'⚠ '+x.period+': '+x.rows.length+(x.rows.length===1?' foglio ancora APERTO · ':' fogli ancora APERTI · ')+x.rows.slice(0,5).map(r=>(r.numero_foglio||'Senza numero')+' ('+r.mezzo+')').join(', ')+'.');
 el.textContent=warnings.length?warnings.join(' | ')+' Controlla il mese indicato in Controlli.':'✓ Nessun foglio operativo aperto nei mesi precedenti ancora aperti ('+periods.join(', ')+').';
}
function monthRecord(ym){return months.find(m=>(m.mese||'').slice(0,7)===ym)}
function isMonthClosed(ym){const m=monthRecord(ym);if(m)return !!m.chiuso;return !!ym&&ym<ymNow()}
function monthStatusText(ym){return isMonthClosed(ym)?'🔒 MESE CHIUSO':'🟢 MESE APERTO'}
function setRegistroVehicle(code){
 rvSelectedVehicle=code;
 document.querySelectorAll('.rv-vehicle').forEach(b=>b.classList.toggle('active',b.dataset.rvVehicle===code));
 if($('rvVehicleInfo'))$('rvVehicleInfo').textContent=(code?'Mezzo '+code:'Tutti i mezzi')+' · solo servizi chiusi';
 if($('fMezzo'))$('fMezzo').value=code;
 renderArchivio();
}
document.addEventListener('click',e=>{
 const b=e.target.closest?.('.rv-vehicle');
 if(b)setRegistroVehicle(b.dataset.rvVehicle);
});
// Presenta il numero ufficiale del foglio viaggio senza riscrivere i record storici.
function displayRegistrySheetNumber(trip){
 const raw=String(trip?.numero_foglio_marcia??'').trim();
 if(!raw)return '—';
 if(/^FV-\d{4}-\d{2}-\d{6}$/i.test(raw))return raw.toUpperCase();
 if(!/^\d+$/.test(raw))return raw;
 const mezzo=String(trip?.mezzo??'').padStart(2,'0');
 const year=String(trip?.data??'').slice(0,4);
 if(!/^\d{2}$/.test(mezzo)||!/^\d{4}$/.test(year))return raw;
 return 'FV-'+year+'-'+mezzo+'-'+raw.padStart(6,'0');
}
function renderArchivio(){const ym=$('meseArchivio').value;$('statoMeseArchivio').textContent=monthStatusText(ym);renderRegistryArchiveSummary(ym);const a=filteredArchive();rvRenderArchiveInfo(a,ym);$('archiveBody').innerHTML=a.length?a.map((x,rowIndex)=>{const monthClosed=isMonthClosed(x.data.slice(0,7)),sheetClosed=x.stato==='CHIUSO';let actions;if(!canEdit())actions=sheetClosed?'🔒 Foglio chiuso':'Solo lettura';else if(monthClosed)actions='<span style="font-weight:800;color:#8a5a00">🔒 Mese chiuso</span>';else if(sheetClosed)actions='<span style="font-weight:800;color:#8a5a00">🔒 Foglio chiuso</span> <button class="mini" style="background:#53657d" onclick="printTrip(\''+x.id+'\')">Stampa foglio</button> <button class="mini" style="background:#d89428" onclick="reopenTrip(\''+x.id+'\')">Riapri</button>'+(isAdmin()?' <button class="mini" style="background:#d84d4d" onclick="deleteTrip(\''+x.id+'\')">Elimina</button>':'');else actions='<button class="mini" style="background:#53657d" onclick="printTrip(\''+x.id+'\')">Stampa foglio</button> <button class="mini" style="background:#2879e8" onclick="editTrip(\''+x.id+'\')">Modifica</button> <button class="mini" style="background:#2c9a62" onclick="closeTrip(\''+x.id+'\')">Chiudi foglio</button>'+(isAdmin()?' <button class="mini" style="background:#d84d4d" onclick="deleteTrip(\''+x.id+'\')">Elimina</button>':'');return '<tr><td><b>'+logicalRegistryNumber(x)+'</b></td><td>'+(sheetClosed?'<span style="font-weight:800;color:#8a5a00">CHIUSO</span>':'<span style="font-weight:800;color:#2c9a62">APERTO</span>')+'</td><td><span class="foglio-numero">'+esc(displayRegistrySheetNumber(x))+'</span></td><td>'+esc(x.tipo_servizio)+'</td><td>'+esc(x.richiedente_servizio)+'</td><td>'+esc(x.scheda_118||'')+'</td><td>'+esc(x.nome_paziente||'')+'</td><td>'+esc(x.cognome_paziente||'')+'</td><td>'+esc(vehicleName(x.mezzo))+'</td><td>'+esc(x.targa)+'</td><td>'+x.km_iniziali+'</td><td>'+x.km_finali+'</td><td>'+x.km_percorsi+'</td><td>'+esc(x.data)+'</td><td>'+esc(x.ora_partenza||'')+'</td><td>'+esc(x.luogo_partenza||'')+'</td><td>'+esc(x.ora_destinazione||'')+'</td><td>'+esc(x.luogo_carico||'')+'</td><td>'+esc(x.tipo_luogo_carico||'')+'</td><td>'+esc(x.altro_luogo_carico||'')+'</td><td>'+esc(x.luogo_fine||'')+'</td><td>'+esc(x.ora_fine||rv118Milestone(x)||'')+'</td><td>'+esc(personName(x.autista_badge))+'</td><td>'+esc(personName(x.capo_badge))+'</td><td>'+esc(personName(x.soccorritore_1_badge))+'</td><td>'+esc(personName(x.soccorritore_2_badge))+'</td><td>'+esc(x.metodo_pagamento||'')+'</td><td>'+esc(x.numero_ricevuta||'')+'</td><td>'+money(x.importo)+'</td><td>'+esc(x.ospedale_clinica||'')+'</td><td>'+rvDetailButton(x)+' '+actions+'</td></tr>'}).join(''):'<tr><td colspan="31" class="empty">Nessun viaggio trovato</td></tr>'}

function rvRenderArchiveInfo(a,ym){
 const total=activeTrips().filter(x=>x.stato==='CHIUSO'&&(!ym||x.data.startsWith(ym))).length;
 $('rvResultCount').textContent=a.length.toLocaleString('it-IT')+' risultati su '+total.toLocaleString('it-IT')+' servizi chiusi del periodo';
 $('rvResultKm').textContent='Km nei risultati: '+Math.round(a.reduce((n,x)=>n+Number(x.km_percorsi||0),0)).toLocaleString('it-IT');
 const active=!!($('fSearch').value.trim()||$('fDal').value||$('fAl').value||rvSelectedVehicle||$('fMezzo').value||$('fTipo')?.value);
 $('rvFilterNotice').textContent=active?'Filtri attivi: stampa ed Excel si riferiscono ai risultati selezionati. Il report personale resta mensile.':'Nessun filtro aggiuntivo: stampa ed Excel seguono il mese selezionato. Il report personale resta mensile.';
}
function rvSetColumns(compact){
 rvCompact=!!compact;$('rvArchiveWrap').classList.toggle('rv-compact',rvCompact);
 $('rvFull').classList.toggle('active',!rvCompact);$('rvFull').setAttribute('aria-pressed',String(!rvCompact));
 $('rvCompact').classList.toggle('active',rvCompact);$('rvCompact').setAttribute('aria-pressed',String(rvCompact));
}
$('rvFull').onclick=()=>rvSetColumns(false);$('rvCompact').onclick=()=>rvSetColumns(true);
$('rvRefresh').onclick=async()=>{if(!currentAccess)return;setBusy(true,'Aggiornamento registro…');try{await loadData()}catch(e){showError(e,'Aggiornamento registro')}finally{setBusy(false)}};
function rvGoControls(){const ym=$('meseArchivio').value||ymNow();$('meseControlli').value=ym;showView('controlli');renderControlli()}
function rvDetailButton(x){return '<button type="button" class="mini rv-detail-btn" data-rv-detail="'+esc(x.id)+'">Apri dettaglio</button>'}
function rvOpenDetail(id){
 if(!currentAccess||!rvDataReady)return;
 const x=activeTrips().find(v=>String(v.id)===String(id));if(!x)return;
 rvDetailRecord=x;rvLastDetailFocus=document.activeElement;
 $('rvDetailTitle').textContent=displayRegistrySheetNumber(x);$('rvDetailSub').textContent='Progressivo '+(logicalRegistryNumber(x)||'—')+' · '+vehicleName(x.mezzo)+' · '+String(x.data||'')+' · '+(x.stato||'—');
 const field=(l,v)=>'<div class="rv-det-field"><small>'+esc(l)+'</small><b>'+esc(v===null||v===undefined||v===''?'—':v)+'</b></div>';
 const section=(title,rows)=>'<div class="rv-det-section"><h3>'+esc(title)+'</h3><div class="rv-det-grid">'+rows.map(([l,v])=>field(l,v)).join('')+'</div></div>';
 $('rvDetailBody').innerHTML=section('Identificazione e servizio',[['N° registro per mezzo',logicalRegistryNumber(x)],['N° foglio viaggio',displayRegistrySheetNumber(x)],['Stato',x.stato],['Data',x.data],['Tipo servizio',x.tipo_servizio],['Richiedente',x.richiedente_servizio],['N° scheda 118',x.scheda_118],['Nome paziente',x.nome_paziente],['Cognome paziente',x.cognome_paziente],['Mezzo',vehicleName(x.mezzo)],['Targa',x.targa]])+
 section('Chilometri e percorso',[['Km iniziali',x.km_iniziali],['Km finali',x.km_finali],['Km percorsi',x.km_percorsi],['Ora partenza',x.ora_partenza],['Luogo partenza',x.luogo_partenza],['Ora destinazione',x.ora_destinazione],['Luogo carico',x.luogo_carico],['Tipo luogo carico',x.tipo_luogo_carico],['Specifica altro',x.altro_luogo_carico],['Luogo fine',x.luogo_fine],['Ora fine',x.ora_fine||'—'],...(rv118Milestone(x)?[['Ultimo orario 118',rv118Milestone(x)]]:[]),['Ospedale / Clinica',x.ospedale_clinica]])+
 section('Equipaggio',[['Autista',personName(x.autista_badge)],['Capo equipaggio',personName(x.capo_badge)],['Soccorritore 1',personName(x.soccorritore_1_badge)],['Soccorritore 2',personName(x.soccorritore_2_badge)]])+
 section('Importi e note',[['Metodo pagamento',x.metodo_pagamento],['N° ricevuta',x.numero_ricevuta],['Importo da registro',money(x.importo)],['Note',x.note]]);
 const editable=canEdit()&&x.stato!=='CHIUSO'&&!isMonthClosed(String(x.data||'').slice(0,7));
 $('rvDetailEdit').classList.toggle('rv-hidden',!editable);$('rvDetailOverlay').classList.remove('rv-hidden');$('rvDetailClose').focus();
}
function rvCloseDetail(){ $('rvDetailOverlay').classList.add('rv-hidden');rvDetailRecord=null;rvLastDetailFocus?.focus?.();rvLastDetailFocus=null; }
$('rvDetailClose').onclick=rvCloseDetail;$('rvDetailOverlay').onclick=e=>{if(e.target===$('rvDetailOverlay'))rvCloseDetail()};
$('rvDetailEdit').onclick=async()=>{const x=rvDetailRecord;if(!x||!rvDataReady||!canEdit()||x.stato==='CHIUSO'||isMonthClosed(String(x.data||'').slice(0,7)))return;rvCloseDetail();await editTrip(x.id)};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('rvDetailOverlay').classList.contains('rv-hidden'))rvCloseDetail()});
document.addEventListener('click',e=>{const b=e.target.closest?.('[data-rv-detail]');if(b)rvOpenDetail(b.dataset.rvDetail)});

async function editTrip(id){if(!canEdit())return;const x=trips.find(t=>t.id===id);if(!x)return;if(isMonthClosed(x.data.slice(0,7)))return alert('Il mese di questo viaggio è chiuso.');if(x.stato==='CHIUSO')return alert('Il foglio viaggio è chiuso. Amministrazione deve prima riaprirlo.');$('editId').value=x.id;$('numero').value=logicalRegistryNumber(x);$('data').value=x.data;$('tipoServizio').value=x.tipo_servizio;$('richiedenteServizio').value=x.richiedente_servizio;$('numeroFoglioMarcia').value=x.numero_foglio_marcia||'';$('scheda118').value=x.scheda_118||'';$('nomePaziente').value=x.nome_paziente||'';$('cognomePaziente').value=x.cognome_paziente||'';$('mezzo').value=x.mezzo;$('targa').value=x.targa;$('kmIniziali').value=x.km_iniziali;$('kmFinali').value=x.km_finali;$('km').value=x.km_percorsi;$('oraPartenza').value=x.ora_partenza||'';$('partenza').value=x.luogo_partenza||'';$('oraDest').value=x.ora_destinazione||'';$('luogoCarico').value=x.luogo_carico||'';$('tipoLuogoCarico').value=x.tipo_luogo_carico||'';$('altroLuogoCarico').value=x.altro_luogo_carico||'';$('destinazione').value=x.luogo_fine||'';$('ospedale').value=x.ospedale_clinica||'';$('oraFine').value=x.ora_fine||'';$('metodoPagamento').value=x.metodo_pagamento||'';$('numeroRicevuta').value=x.numero_ricevuta||'';$('importo').value=x.tipo_servizio==='Emergenza / Urgenza'?'':(x.importo||'');$('autista').value=x.autista_badge||'';$('capo').value=x.capo_badge||'';$('soc1').value=x.soccorritore_1_badge||'';$('soc2').value=x.soccorritore_2_badge||'';$('note').value=x.note||'';$('altroLuogoWrap').style.display=x.tipo_luogo_carico==='Altro'?'flex':'none';syncPaziente118();syncImporto();syncVehicle();$('formTitle').textContent='Modifica viaggio N° '+logicalRegistryNumber(x);showView('nuovo')}
async function closeTrip(id){if(!canEdit())return;const x=trips.find(t=>t.id===id);if(!x||x.stato==='CHIUSO')return;if(isMonthClosed(x.data.slice(0,7)))return alert('Il mese di questo viaggio è chiuso.');const w=tripWarnings(x);if(w.length)return alert('Impossibile chiudere il foglio. Completa prima:\n\n• '+w.join('\n• '));if(!confirm('Chiudere il foglio viaggio N° '+logicalRegistryNumber(x)+'? Dopo la chiusura non sarà più modificabile finché Amministrazione non lo riapre.'))return;setBusy(true,'Chiusura foglio...');try{const {error}=await sb.from('registro_viaggi').update({stato:'CHIUSO'}).eq('id',id);if(error)throw error;await loadData();alert('Foglio viaggio N° '+logicalRegistryNumber(x)+' chiuso correttamente.')}catch(e){showError(e,'Chiusura foglio')}finally{setBusy(false)}}
async function reopenTrip(id){if(!canEdit())return;const x=trips.find(t=>t.id===id);if(!x||x.stato!=='CHIUSO')return;if(isMonthClosed(x.data.slice(0,7)))return alert('Il mese è chiuso. Per riaprire il foglio occorre prima riaprire il mese.');if(!confirm('Riaprire il foglio viaggio N° '+logicalRegistryNumber(x)+' per correggerlo? La riapertura resterà registrata nello storico modifiche.'))return;setBusy(true,'Riapertura foglio...');try{const {error}=await sb.from('registro_viaggi').update({stato:'APERTO'}).eq('id',id);if(error)throw error;await loadData();alert('Foglio viaggio N° '+logicalRegistryNumber(x)+' riaperto.')}catch(e){showError(e,'Riapertura foglio')}finally{setBusy(false)}}
async function deleteTrip(id){if(!isAdmin())return;const x=trips.find(t=>t.id===id);if(!x)return;if(!confirm('Spostare il viaggio N° '+logicalRegistryNumber(x)+' nel cestino?'+(x.stato==='CHIUSO'?'\n\nATTENZIONE: il foglio è CHIUSO e verrà eliminato comunque. L’operazione resterà registrata nello storico.':'')))return;let q=sb.from('registro_viaggi').update({eliminato_at:new Date().toISOString(),eliminato_da:currentUser.id});if(x.stato==='CHIUSO')q=q.eq('id',id).eq('stato','CHIUSO');else q=q.eq('id',id);const {error}=await q;if(error){if(x.stato==='CHIUSO'&&String(error.message||'').includes('riaperto'))return alert('Per eliminare un foglio chiuso serve aggiornare la regola del database. Sto mantenendo il foglio invariato per sicurezza.');return showError(error,'Eliminazione')}await loadData()}
function clearFilters(){$('fSearch').value='';$('fDal').value='';$('fAl').value='';if($('fTipo'))$('fTipo').value='';if($('fStato'))$('fStato').value='';setRegistroVehicle('')}
function tripDateTime(x,which){
  const t=which==='start'?x.ora_partenza:x.ora_fine;
  if(!x.data||!t)return null;
  const time=String(t).slice(0,8);
  const d=new Date(x.data+'T'+time);
  if(Number.isNaN(d.getTime()))return null;
  if(which==='end'&&x.ora_partenza&&x.ora_fine&&String(x.ora_fine).slice(0,8)<String(x.ora_partenza).slice(0,8))d.setDate(d.getDate()+1);
  return d
}
function registryMinCrew(x){return rvServiceGroup(x)==='INTERNO'?1:(['07','08','09'].includes(x.mezzo)?2:1)}
function crewBadges(x){return [x.autista_badge,x.capo_badge,x.soccorritore_1_badge,x.soccorritore_2_badge].filter(Boolean)}
function employeeRestAnomalies(source=activeTrips()){
  const employees=new Set(personale.filter(p=>p.dipendente).map(p=>p.badge));
  const by={};
  source.forEach(x=>crewBadges(x).filter(b=>employees.has(b)).forEach(b=>{(by[b]??=[]).push(x)}));
  const out=[];
  Object.entries(by).forEach(([badge,arr])=>{
    const rows=arr.map(x=>({x,start:tripDateTime(x,'start'),end:tripDateTime(x,'end')}))
      .filter(z=>z.start&&z.end)
      .sort((a,b)=>a.start-b.start);

    const days=new Map();
    rows.forEach(z=>{
      const day=z.x.data;
      if(!days.has(day))days.set(day,{day,first:z,last:z});
      else{
        const d=days.get(day);
        if(z.start<d.first.start)d.first=z;
        if(z.end>d.last.end)d.last=z;
      }
    });

    const workDays=[...days.values()].sort((a,b)=>a.day.localeCompare(b.day));
    for(let i=1;i<workDays.length;i++){
      const prev=workDays[i-1],cur=workDays[i];
      const prevDate=new Date(prev.day+'T12:00:00');
      const curDate=new Date(cur.day+'T12:00:00');
      const calendarDays=Math.round((curDate-prevDate)/86400000);
      if(calendarDays<1)continue;
      const hours=(cur.first.start-prev.last.end)/3600000;
      if(hours>=0&&hours<11){
        out.push({
          badge,nome:personName(badge),
          precedente:prev.last.x,
          successivo:cur.first.x,
          ore:hours,
          giorno_precedente:prev.day,
          giorno_successivo:cur.day
        });
      }
    }
  });
  return out
}
function mileageAnomalies(source=activeTrips()){
  const out=[];
  vehicles.forEach(v=>{
    // La data di servizio dei viaggi notturni può essere quella del rientro.
    // Nella stessa data seguire il progressivo ufficiale per mezzo, non l'ora sul quadrante.
    const groups=new Map();
    for(const x of source.filter(x=>x.mezzo===v.codice&&x.stato==='CHIUSO')){
      const day=String(x.data||'');if(!groups.has(day))groups.set(day,[]);groups.get(day).push(x);
    }
    const arr=[];
    for(const day of [...groups.keys()].sort()){
      const rows=groups.get(day),seq=rows.map(x=>Number(x.numero_registro_mezzo));
      const valid=seq.every(n=>Number.isSafeInteger(n)&&n>0)&&new Set(seq).size===seq.length;
      rows.sort(valid?(a,b)=>Number(a.numero_registro_mezzo)-Number(b.numero_registro_mezzo):
        (a,b)=>String(a.ora_partenza||'').localeCompare(String(b.ora_partenza||''))||Number(a.numero)-Number(b.numero));
      arr.push(...rows);
    }
    for(let i=1;i<arr.length;i++){
      const prev=arr[i-1],cur=arr[i];
      if(prev.km_finali==null||cur.km_iniziali==null)continue;
      if(Number(cur.km_iniziali)!==Number(prev.km_finali))out.push({mezzo:v.codice,prev,cur});
    }
  });
  return out
}
function duplicateSheetNumbers(source=activeTrips()){
  const map={};source.forEach(x=>{const k=(x.numero_foglio_marcia||'').trim().toLowerCase();if(k)(map[k]??=[]).push(x)});
  return Object.entries(map).filter(([,v])=>v.length>1)
}
function monthIssues(ym){
  const a=activeTrips().filter(x=>x.data.startsWith(ym));
  const aperti=a.filter(x=>x.stato!=='CHIUSO');
  const incompleti=a.filter(x=>tripWarnings(x).length);
  return {a,aperti,incompleti}
}
function renderControlli(){
  const ym=$('meseControlli')?.value||ymNow(),source=activeTrips().filter(x=>x.data.startsWith(ym));
  loadOpenSheetsAlert(ym);
  const km=mileageAnomalies(source),open=source.filter(x=>x.stato!=='CHIUSO'),crew=source.filter(x=>crewBadges(x).length<registryMinCrew(x)),times=source.filter(rvMissingTime),dups=duplicateSheetNumbers(source),incomplete=source.filter(x=>tripWarnings(x).length);
  const item=(title,rows,fmt)=>'<div class="panel"><h2>'+title+' <span style="font-size:12px;color:#68758a">('+rows.length+')</span></h2>'+(rows.length?rows.map(fmt).join(''):'<div class="empty">Nessuna anomalia rilevata</div>')+'</div>';
  $('controlliBody').innerHTML=
    item('Salti nei km',km,r=>{const delta=Number(r.cur.km_iniziali)-Number(r.prev.km_finali);return '<div class="box" style="margin:6px 0"><b>'+esc(vehicleName(r.mezzo))+'</b> · '+esc(r.prev.data)+' · '+esc(displayRegistrySheetNumber(r.prev))+' termina a '+Number(r.prev.km_finali).toLocaleString('it-IT')+' km '+rvDetailButton(r.prev)+'; '+esc(r.cur.data)+' · '+esc(displayRegistrySheetNumber(r.cur))+' parte da '+Number(r.cur.km_iniziali).toLocaleString('it-IT')+' km '+rvDetailButton(r.cur)+' · differenza: '+(delta>0?'+':'')+delta+' km</div>'})+
    item('Fogli ancora aperti',open,x=>'<div class="box" style="margin:6px 0">N° <b>'+logicalRegistryNumber(x)+'</b> · '+esc(displayRegistrySheetNumber(x))+' · '+esc(x.data)+' · '+esc(vehicleName(x.mezzo))+' '+rvDetailButton(x)+'</div>')+
    item('Equipaggi incompleti',crew,x=>'<div class="box" style="margin:6px 0">N° <b>'+x.numero+'</b> · '+esc(x.data)+' · '+esc(vehicleName(x.mezzo))+'</div>')+
    item('Fogli senza orari completi',times,x=>'<div class="box" style="margin:6px 0">N° <b>'+x.numero+'</b> · '+esc(x.data)+' · partenza '+esc(x.ora_partenza||'manca')+' · fine '+esc(x.ora_fine||rv118Milestone(x)||'manca')+'</div>')+
    ((rows)=>rows.length?'<details class="panel"><summary>118 · Orari disponibili senza ora fine ('+rows.length+') · Solo informazione</summary>'+rows.map(x=>'<div class="box">N° '+esc(String(x.numero))+' · '+esc(x.data)+' · '+esc(rv118Milestone(x))+' '+rvDetailButton(x)+'</div>').join('')+'</details>':'')(source.filter(x=>x.ora_partenza&&rv118Milestone(x)))+
    item('Doppio N° foglio marcia',dups,d=>'<div class="box" style="margin:6px 0"><b>'+esc(d[0])+'</b> · viaggi '+d[1].map(x=>x.numero).join(', ')+'</div>')+
    item('Servizi con dati incompleti',incomplete,x=>'<div class="box" style="margin:6px 0">N° <b>'+logicalRegistryNumber(x)+'</b> · '+esc(displayRegistrySheetNumber(x))+' · '+tripWarnings(x).map(esc).join(' · ')+' '+rvDetailButton(x)+'</div>');
  $('controlliSummary').textContent='Mese '+ym+' · '+source.length+' viaggi · '+open.length+' aperti · '+incomplete.length+' incompleti'
}
function printTrip(id){
  const x=trips.find(t=>t.id===id);if(!x)return;
  const logo='https://primary.jwwb.nl/public/s/b/j/temp-jdsqfuxejozahvwvidxb/logo-ridimensionato-no-sfondo-high.png?enable=upscale&enable-io=true&height=90';
  const fullCrew=[
    ['Autista',personName(x.autista_badge)],
    ['Capo servizio',personName(x.capo_badge)],
    ['Soccorritore 1',personName(x.soccorritore_1_badge)],
    ['Soccorritore 2',personName(x.soccorritore_2_badge)]
  ].filter(v=>v[1]);
  const is118=x.tipo_servizio==='Emergenza / Urgenza';
  const dataIt=x.data?x.data.split('-').reverse().join('/'):'—';
  const w=window.open('','_blank');
  const html='<!doctype html><html><head><meta charset="utf-8"><title>Foglio viaggio '+esc(x.numero_foglio_marcia||x.numero)+'</title><style>'+
  '@page{size:A4 portrait;margin:8mm}*{box-sizing:border-box}body{font-family:Arial,Helvetica,sans-serif;margin:0;color:#182c3a;font-size:11px}.head{display:flex;align-items:center;gap:12px;border-bottom:4px solid #12375d;padding-bottom:9px}.logo{width:70px;height:70px;object-fit:contain}.org{flex:1}.org h1{margin:0;color:#12375d;font-size:18px}.org p{margin:3px 0 0;font-size:10px}.doc{text-align:right}.doc h2{margin:0;color:#12375d;font-size:16px}.doc b{display:block;margin-top:5px;font-size:13px}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin-top:10px}.box{border:1px solid #b6c0c8;border-radius:5px;padding:7px 8px;min-height:42px}.box small{display:block;color:#66747f;font-size:8px;font-weight:700;text-transform:uppercase;margin-bottom:3px}.section{margin-top:10px}.section h3{margin:0 0 5px;padding:5px 7px;background:#eef3f7;border-left:5px solid #ffd400;color:#12375d;font-size:11px}.two{display:grid;grid-template-columns:1fr 1fr;gap:7px}.three{display:grid;grid-template-columns:repeat(3,1fr);gap:7px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #aab4bc;padding:5px 6px;text-align:left;vertical-align:top}th{background:#eef3f7;color:#12375d;font-size:9px}td{font-size:9px}.crew td:first-child{width:28%;font-weight:700}.footer{display:flex;justify-content:space-between;border-top:1px solid #c7d0d7;margin-top:12px;padding-top:5px;font-size:8px;color:#66747f}.state{font-weight:800;color:'+(x.stato==='CHIUSO'?'#287a50':'#a66b00')+'}.note{min-height:48px;white-space:pre-wrap}.amount{font-size:15px;font-weight:800;color:#12375d}@media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}}'+
  '</style></head><body>'+
  '<div class="head"><img class="logo" src="'+logo+'"><div class="org"><h1>CROCE GIALLA EMERGENZA ODV</h1><p>Via I° Maggio 1 · Dormelletto (NO)</p><p>Registro servizi · Documento operativo</p></div><div class="doc"><h2>FOGLIO VIAGGIO</h2><b>N° '+esc(x.numero_foglio_marcia||x.numero)+'</b><div>'+esc(dataIt)+'</div></div></div>'+
  '<div class="grid"><div class="box"><small>N° registro</small><b>'+esc(logicalRegistryNumber(x))+'</b></div><div class="box"><small>Tipo servizio</small>'+esc(x.tipo_servizio||'—')+'</div><div class="box"><small>Stato</small><span class="state">'+esc(x.stato||'APERTO')+'</span></div></div>'+
  (is118?'<div class="section"><h3>Dati 118</h3><div class="three"><div class="box"><small>N° scheda 118</small><b>'+esc(x.scheda_118||'—')+'</b></div><div class="box"><small>Richiedente</small>'+esc(x.richiedente_servizio||'—')+'</div><div class="box"><small>Mezzo</small>'+esc(vehicleName(x.mezzo))+' · '+esc(x.targa||'')+'</div></div></div>':
  '<div class="section"><h3>Servizio</h3><div class="three"><div class="box"><small>Richiedente</small>'+esc(x.richiedente_servizio||'—')+'</div><div class="box"><small>Paziente</small>'+esc([x.cognome_paziente,x.nome_paziente].filter(Boolean).join(' ')||'—')+'</div><div class="box"><small>Mezzo</small>'+esc(vehicleName(x.mezzo))+' · '+esc(x.targa||'')+'</div></div></div>')+
  '<div class="section"><h3>Percorso</h3><div class="three"><div class="box"><small>Partenza</small>'+esc(x.luogo_partenza||'—')+'</div><div class="box"><small>Carico / intervento</small>'+esc(x.luogo_carico||'—')+'</div><div class="box"><small>Fine / destinazione</small>'+esc(x.luogo_fine||x.ospedale_clinica||'—')+'</div></div></div>'+
  '<div class="section"><h3>Orari e chilometri</h3><table><thead><tr><th>Ora partenza</th><th>Ora destinazione</th><th>Ora fine</th><th>Km iniziali</th><th>Km finali</th><th>Km percorsi</th></tr></thead><tbody><tr><td>'+esc(x.ora_partenza||'—')+'</td><td>'+esc(x.ora_destinazione||'—')+'</td><td>'+esc(x.ora_fine||rv118Milestone(x)||'—')+'</td><td>'+esc(x.km_iniziali)+'</td><td>'+esc(x.km_finali)+'</td><td><b>'+esc(x.km_percorsi)+'</b></td></tr></tbody></table></div>'+
  '<div class="section"><h3>Equipaggio</h3><table class="crew"><tbody>'+(fullCrew.length?fullCrew.map(v=>'<tr><td>'+esc(v[0])+'</td><td><b>'+esc(v[1])+'</b></td></tr>').join(''):'<tr><td colspan="2">Nessun componente registrato</td></tr>')+'</tbody></table></div>'+
  (!is118?'<div class="section"><h3>Pagamento</h3><div class="three"><div class="box"><small>Metodo</small>'+esc(x.metodo_pagamento||'—')+'</div><div class="box"><small>N° ricevuta</small>'+esc(x.numero_ricevuta||'—')+'</div><div class="box"><small>Importo</small><span class="amount">'+money(x.importo)+'</span></div></div></div>':'')+
  '<div class="section"><h3>Annotazioni</h3><div class="box note">'+esc(x.note||'Nessuna annotazione')+'</div></div>'+
  '<div class="footer"><span>Croce Gialla Emergenza ODV · Registro servizi</span><span>Stampato il '+new Date().toLocaleString('it-IT')+'</span></div>'+
  '<script>window.onload=()=>window.print()<\/script></body></html>';
  w.document.write(html);w.document.close()
}

function buildStats(a){const km=a.reduce((s,x)=>s+(+x.km_percorsi||0),0),kmEmergenza=a.filter(x=>x.tipo_servizio==='Emergenza / Urgenza').reduce((s,x)=>s+(+x.km_percorsi||0),0),imp=a.reduce((s,x)=>s+(+x.importo||0),0);const count=f=>{const o={};a.forEach(x=>{const k=(f(x)||'Non specificato');o[k]=(o[k]||0)+1});return o};const kmPerMezzo={};a.forEach(x=>{const k=x.mezzo||'Non specificato';kmPerMezzo[k]=(kmPerMezzo[k]||0)+(+x.km_percorsi||0)});const pag={};a.forEach(x=>{const k=x.metodo_pagamento||'Non specificato';pag[k]??={viaggi:0,importo:0};pag[k].viaggi++;pag[k].importo+=(+x.importo||0)});return {viaggi:a.length,km,kmEmergenza,kmPerMezzo,importi:imp,mediaKm:a.length?km/a.length:0,schede118:a.filter(x=>x.scheda_118).length,privati:a.filter(x=>x.richiedente_servizio==='PRIVATO').length,importoMedio:a.length?imp/a.length:0,viaggiConIncasso:a.filter(x=>+x.importo>0).length,perMezzo:count(x=>x.mezzo),perTipo:count(x=>x.tipo_servizio),perRichiedente:count(x=>x.richiedente_servizio),pagamenti:pag,destinazioni:count(x=>x.luogo_fine)}}
function statsTable(obj){const r=Object.entries(obj||{}).sort((a,b)=>b[1]-a[1]);return r.length?'<table style="min-width:0"><tbody>'+r.map(x=>'<tr><td>'+esc(x[0])+'</td><td><b>'+x[1]+'</b></td></tr>').join('')+'</tbody></table>':'<div class="empty">Nessun dato</div>'}
function paymentTable(obj){const r=Object.entries(obj||{}).sort((a,b)=>b[1].importo-a[1].importo);return r.length?'<table style="min-width:0"><thead><tr><th>Metodo</th><th>Viaggi</th><th>Importo</th></tr></thead><tbody>'+r.map(x=>'<tr><td>'+esc(x[0])+'</td><td>'+x[1].viaggi+'</td><td>'+money(x[1].importo)+'</td></tr>').join('')+'</tbody></table>':'<div class="empty">Nessun dato</div>'}
function renderBars(target,a){const c=vehicles.map(v=>({name:vehicleName(v.codice),n:a.filter(x=>x.mezzo===v.codice).length})),mx=Math.max(1,...c.map(x=>x.n));$(target).innerHTML=c.map(x=>'<div class="barrow"><b>'+esc(x.name)+'</b><div class="bar"><i style="width:'+(x.n/mx*100)+'%"></i></div><span>'+x.n+' viaggi</span></div>').join('')}
function renderStats(){const ym=$('meseStatistiche').value,closed=isMonthClosed(ym),mr=monthRecord(ym);$('statoMeseStatistiche').textContent=monthStatusText(ym);let a=activeTrips().filter(x=>x.data.startsWith(ym)),s=(closed&&mr?.statistiche&&Object.keys(mr.statistiche).length)?mr.statistiche:buildStats(a);$('snapshotInfo').textContent=closed&&mr?.statistiche?'Statistiche consolidate alla chiusura del mese':'Statistiche aggiornate in tempo reale';$('sViaggi').textContent=s.viaggi||0;$('sKm').textContent=Math.round(s.km||0).toLocaleString('it-IT');$('sKmEmergenza').textContent=Math.round(s.kmEmergenza||0).toLocaleString('it-IT');$('sImporti').textContent=money(s.importi);$('sMedia').textContent=Math.round(s.mediaKm||0);$('s118').textContent=s.schede118||0;$('sPrivati').textContent=s.privati||0;$('sImportoMedio').textContent=money(s.importoMedio);$('sPagati').textContent=s.viaggiConIncasso||0;renderBars('barsStats',a);$('kmMezzoStats').innerHTML=vehicles.map(v=>'<div class="barrow"><b>'+esc(vehicleName(v.codice))+'</b><div class="bar"><i style="width:'+((Number(s.kmPerMezzo?.[v.codice]||0)/(Math.max(1,...vehicles.map(z=>Number(s.kmPerMezzo?.[z.codice]||0)))))*100)+'%"></i></div><span>'+Math.round(Number(s.kmPerMezzo?.[v.codice]||0)).toLocaleString('it-IT')+' km</span></div>').join('');$('tipoStats').innerHTML=statsTable(s.perTipo);$('richiedenteStats').innerHTML=statsTable(s.perRichiedente);$('pagamentiStats').innerHTML=paymentTable(s.pagamenti);const dest=Object.entries(s.destinazioni||{}).sort((a,b)=>b[1]-a[1]).slice(0,10);$('destStats').innerHTML=dest.length?'<table style="min-width:0"><tbody>'+dest.map(x=>'<tr><td>'+esc(x[0])+'</td><td><b>'+x[1]+'</b></td></tr>').join('')+'</tbody></table>':'<div class="empty">Nessun dato</div>';$('riepilogoStats').innerHTML='<table style="min-width:0"><tbody><tr><th>Mese</th><td>'+esc(ym)+'</td></tr><tr><th>Stato</th><td>'+(closed?'Chiuso':'Aperto')+'</td></tr><tr><th>Viaggi</th><td>'+s.viaggi+'</td></tr><tr><th>Km totali</th><td>'+Math.round(s.km||0).toLocaleString('it-IT')+'</td></tr><tr><th>Km Emergenza / Urgenza</th><td>'+Math.round(s.kmEmergenza||0).toLocaleString('it-IT')+'</td></tr>'+vehicles.map(v=>'<tr><th>Km '+esc(vehicleName(v.codice))+'</th><td>'+Math.round(Number(s.kmPerMezzo?.[v.codice]||0)).toLocaleString('it-IT')+'</td></tr>').join('')+'<tr><th>Importi</th><td>'+money(s.importi)+'</td></tr><tr><th>Schede 118</th><td>'+s.schede118+'</td></tr></tbody></table>';updateMonthAdminButton(ym,closed)}
function updateMonthAdminButton(ym,closed){const b=$('monthAdminBtn');if(!b)return;if(!isAdmin()||!ym||ym>=ymNow()){b.style.display='none';return}b.style.display='inline-block';b.textContent=closed?'Riapri mese':'Chiudi mese';b.className='btn '+(closed?'warning':'danger')}
async function toggleMonth(){if(!isAdmin())return;if(!rvDataReady)return alert('Prima della chiusura o riapertura verifica il caricamento completo del registro con Aggiorna.');const ym=$('meseStatistiche').value,closed=isMonthClosed(ym);if(!ym||ym>=ymNow())return;if(!closed){
 const chk=monthIssues(ym);
 if(chk.aperti.length||chk.incompleti.length){alert('IMPOSSIBILE CHIUDERE IL MESE '+ym+'\\n\\nViaggi totali: '+chk.a.length+'\\nFogli ancora aperti: '+chk.aperti.length+'\\nServizi con dati incompleti: '+chk.incompleti.length+'\\n\\nCompleta i fogli nella pagina Controlli.');return}
 const sheets=await fetchMonthOpenSheets(ym);
 if(sheets.error){alert('Impossibile verificare i fogli viaggio operativi: '+sheets.error+'. Chiusura non eseguita.');return}
 if(sheets.rows.length){alert('IMPOSSIBILE CHIUDERE IL MESE '+ym+'\\n\\nSono ancora presenti '+sheets.rows.length+' fogli viaggio operativi APERTI, anche se non ancora presenti nel Registro Servizi.\\n\\n'+sheets.rows.slice(0,12).map(x=>(x.numero_foglio||'Senza numero')+' · Mezzo '+x.mezzo+' · '+x.data_servizio).join('\\n')+'\\n\\nChiudili e verifica la sincronizzazione prima di consolidare il mese.');return}
}if(!confirm((closed?'Riaprire':'Chiudere')+' il mese '+ym+'?'))return;const mese=ym+'-01';let payload={mese,chiuso:!closed,updated_at:new Date().toISOString()};if(!closed){const s=buildStats(activeTrips().filter(x=>x.data.startsWith(ym)));payload.statistiche={...s,mese,generatoIl:new Date().toISOString()};payload.chiuso_at=new Date().toISOString();payload.chiuso_da=currentUser.id}else{payload.statistiche={};payload.chiuso_at=null;payload.chiuso_da=null}const {error}=await sb.from('registro_viaggi_mesi').upsert(payload,{onConflict:'mese'});if(error)return showError(error,'Gestione mese');await loadData()}
function buildAnnualStats(year){const a=activeTrips().filter(x=>(x.data||'').startsWith(String(year)+'-')),s=buildStats(a),perMese={};for(let m=1;m<=12;m++)perMese[String(m).padStart(2,'0')]=0;a.forEach(x=>{const m=x.data.slice(5,7);perMese[m]=(perMese[m]||0)+Number(x.km_percorsi||0)});return {...s,perMese}}
function renderAnnualStats(){const year=Number($('annoStatistiche').value||new Date().getFullYear()),s=buildAnnualStats(year);$('aViaggi').textContent=s.viaggi||0;$('aKm').textContent=Math.round(s.km||0).toLocaleString('it-IT');$('aKmEmergenza').textContent=Math.round(s.kmEmergenza||0).toLocaleString('it-IT');$('aImporti').textContent=money(s.importi);const maxKm=Math.max(1,...vehicles.map(v=>Number(s.kmPerMezzo?.[v.codice]||0)));$('aKmMezzo').innerHTML=vehicles.map(v=>'<div class="barrow"><b>'+esc(vehicleName(v.codice))+'</b><div class="bar"><i style="width:'+((Number(s.kmPerMezzo?.[v.codice]||0)/maxKm)*100)+'%"></i></div><span>'+Math.round(Number(s.kmPerMezzo?.[v.codice]||0)).toLocaleString('it-IT')+' km</span></div>').join('');const mesi=['Gen','Feb','Mar','Apr','Mag','Giu','Lug','Ago','Set','Ott','Nov','Dic'];$('aKmMese').innerHTML='<table style="min-width:0"><thead><tr><th>Mese</th><th>KM</th></tr></thead><tbody>'+mesi.map((n,i)=>'<tr><td>'+n+'</td><td><b>'+Math.round(Number(s.perMese[String(i+1).padStart(2,'0')]||0)).toLocaleString('it-IT')+'</b></td></tr>').join('')+'</tbody></table>'}
function renderDashboard(){const ym=ymNow(),a=activeTrips().filter(x=>x.data.startsWith(ym)),s=buildStats(a);renderRegistryDashboardExtras(ym,a);$('kViaggi').textContent=s.viaggi;$('kKm').textContent=s.km.toLocaleString('it-IT');$('kImporti').textContent=money(s.importi);const counts=Object.entries(s.perMezzo).sort((a,b)=>b[1]-a[1]);$('kMezzo').textContent=counts[0]?vehicleName(counts[0][0]).replace('Ambulanza ',''):'–';const u=a.filter(x=>x.stato==='CHIUSO').slice().sort((a,b)=>b.data.localeCompare(a.data)||b.numero-a.numero).slice(0,5);$('ultimi').innerHTML=u.length?'<div class="tablewrap"><table style="min-width:0"><thead><tr><th>N°</th><th>Data</th><th>Mezzo</th><th>Destinazione</th><th>Km</th></tr></thead><tbody>'+u.map(x=>'<tr><td>'+logicalRegistryNumber(x)+'</td><td>'+esc(x.data)+'</td><td>'+esc(vehicleName(x.mezzo))+'</td><td>'+esc(x.luogo_fine||'')+'</td><td>'+x.km_percorsi+'</td></tr>').join('')+'</tbody></table></div>':'<div class="empty">Nessun viaggio</div>';renderBars('barsDashboard',a)}
function renderAll(){if(!currentAccess)return;renderDashboard();renderArchivio();renderStats();renderAnnualStats();renderVehicles();if($('controlliBody'))renderControlli()}
function renderVehicles(){$('vehicleGrid').innerHTML=vehicles.map(v=>'<div class="vehicle"><strong>'+esc(vehicleName(v.codice))+'</strong><span>Targa: <b>'+esc(v.targa)+'</b></span><span>Stato: attivo</span></div>').join('')}
function rvArchiveExportScope(){
 const ym=rvValidPeriod($('meseArchivio').value),mezzo=rvSelectedVehicle||$('fMezzo').value,tipo=$('fTipo')?.value||'',dal=$('fDal').value,al=$('fAl').value,stato=$('fStato')?.value||'';
 const filters=[];
 if(mezzo)filters.push('Mezzo '+mezzo);
 if(tipo)filters.push('Tipo: '+({118:'Emergenza 118',ORDINARIO:'Ordinari',ASSISTENZA:'Assistenze',INTERNO:'Interni'}[tipo]||tipo));
 if(dal)filters.push('Dal '+dal.split('-').reverse().join('/'));
 if(al)filters.push('Al '+al.split('-').reverse().join('/'));
 if(stato)filters.push('Stato: '+stato);
 if($('fSearch').value.trim())filters.push('Ricerca testuale applicata');
 return {ym,filtered:filters.length>0,description:filters.length?filters.join(' · '):'Tutti i mezzi · tutti i tipi di servizio · intero mese'};
}
function exportXLSX(){const a=filteredArchive(),scope=rvArchiveExportScope();if(!a.length)return alert('Nessun viaggio da esportare.');const rows=a.map(x=>({'N° Registro mezzo':logicalRegistryNumber(x),'N° Foglio Marcia':displayRegistrySheetNumber(x),'Data':x.data,'Tipo servizio':x.tipo_servizio,'Richiedente':x.richiedente_servizio,'Scheda 118':x.scheda_118||'','Nome paziente':x.nome_paziente||'','Cognome paziente':x.cognome_paziente||'','Mezzo':vehicleName(x.mezzo),'Targa':x.targa,'Km iniziali':x.km_iniziali,'Km finali':x.km_finali,'Km percorsi':x.km_percorsi,'Ora partenza':x.ora_partenza||'','Luogo partenza':x.luogo_partenza||'','Ora destinazione':x.ora_destinazione||'','Luogo carico':x.luogo_carico||'','Tipo luogo carico':x.tipo_luogo_carico||'','Luogo fine':x.luogo_fine||'','Ospedale/Clinica':x.ospedale_clinica||'','Ora fine':x.ora_fine||'','Autista':personName(x.autista_badge),'Capo equipaggio':personName(x.capo_badge),'Soccorritore 1':personName(x.soccorritore_1_badge),'Soccorritore 2':personName(x.soccorritore_2_badge),'Metodo pagamento':x.metodo_pagamento||'','N° ricevuta':x.numero_ricevuta||'','Importo €':Number(x.importo||0),'Note':x.note||''}));const ws=XLSX.utils.json_to_sheet(rows),wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'Registro Viaggi');const info=XLSX.utils.aoa_to_sheet([['Documento',scope.filtered?'Estratto del Registro Servizi':'Registro Servizi mensile'],['Periodo',scope.ym],['Perimetro',scope.description],['Stato', 'Solo servizi chiusi'],['Servizi esportati',a.length],['Km dei servizi esportati',a.reduce((sum,x)=>sum+(Number(x.km_percorsi)||0),0)],['Numerazione','Progressivo del mezzo, identico alla visualizzazione in archivio']]);XLSX.utils.book_append_sheet(wb,info,'Perimetro');XLSX.writeFile(wb,(scope.filtered?'Estratto_Registro_Servizi_':'Registro_Viaggi_')+scope.ym+'.xlsx')}
function printMonth(){
  const a=filteredArchive(),scope=rvArchiveExportScope(),ym=scope.ym;if(!a.length)return alert('Nessun viaggio da stampare.');
  const docTitle=scope.filtered?'ESTRATTO DEL REGISTRO SERVIZI':'REGISTRO SERVIZI';
  const logo='https://primary.jwwb.nl/public/s/b/j/temp-jdsqfuxejozahvwvidxb/logo-ridimensionato-no-sfondo-high.png?enable=upscale&enable-io=true&height=90';
  const totalKm=a.reduce((s,x)=>s+(Number(x.km_percorsi)||0),0);
  const totalImporti=a.reduce((s,x)=>s+Number(x.importo||0),0);
  const tot118=a.filter(x=>x.tipo_servizio==='Emergenza / Urgenza').length;
  const meseLabel=ym?new Date(ym+'-01T12:00:00').toLocaleDateString('it-IT',{month:'long',year:'numeric'}):'Periodo selezionato';
  const w=window.open('','_blank');
  const rows=a.map(x=>{
    const crew=[personName(x.autista_badge),personName(x.capo_badge),personName(x.soccorritore_1_badge),personName(x.soccorritore_2_badge)].filter(Boolean).join(' · ');
    return '<tr><td><b>'+esc(logicalRegistryNumber(x))+'</b><br><small>Foglio '+esc(displayRegistrySheetNumber(x))+'</small></td><td>'+esc((x.data||'').split('-').reverse().join('/'))+'</td><td>'+esc(x.tipo_servizio||'')+(x.scheda_118?'<br><small>118: '+esc(x.scheda_118)+'</small>':'')+'</td><td>'+esc(vehicleName(x.mezzo))+'</td><td>'+esc(x.luogo_partenza||'')+'</td><td>'+esc(x.luogo_carico||'')+'</td><td>'+esc(x.luogo_fine||'')+'</td><td class="num">'+esc(x.km_percorsi)+'</td><td>'+esc(crew||'—')+'</td><td class="num">'+(x.tipo_servizio==='Emergenza / Urgenza'?'—':money(x.importo))+'</td></tr>';
  }).join('');
  const html='<!doctype html><html><head><meta charset="utf-8"><title>'+esc(docTitle)+' '+esc(ym)+'</title><style>'+
  '@page{size:A4 landscape;margin:7mm}*{box-sizing:border-box}body{font-family:Arial,Helvetica,sans-serif;margin:0;color:#182c3a;font-size:9px}.head{display:flex;align-items:center;gap:12px;border-bottom:4px solid #12375d;padding-bottom:7px}.logo{width:62px;height:62px;object-fit:contain}.org{flex:1}.org h1{margin:0;color:#12375d;font-size:17px}.org p{margin:2px 0 0;font-size:9px}.doc{text-align:right}.doc h2{margin:0;color:#12375d;font-size:15px}.doc b{display:block;margin-top:4px;font-size:11px}.summary{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:8px}.card{border:1px solid #b7c1c9;border-radius:5px;padding:6px 7px}.card small{display:block;color:#66747f;font-size:7px;font-weight:700;text-transform:uppercase}.card b{display:block;margin-top:2px;font-size:13px;color:#12375d}.status{margin-top:7px;padding:5px 7px;background:#eef3f7;border-left:5px solid #ffd400;font-weight:700}table{width:100%;border-collapse:collapse;margin-top:8px;table-layout:fixed}th,td{border:1px solid #aab4bc;padding:4px 4px;text-align:left;vertical-align:top;overflow-wrap:anywhere}th{background:#12375d;color:white;font-size:7.5px;text-transform:uppercase}td{font-size:7.7px;line-height:1.25}.num{text-align:right;white-space:nowrap}tbody tr:nth-child(even){background:#f7f9fb}small{font-size:6.8px}.footer{display:flex;justify-content:space-between;border-top:1px solid #c8d0d6;margin-top:7px;padding-top:4px;font-size:7px;color:#66747f}.c1{width:6%}.c2{width:7%}.c3{width:12%}.c4{width:8%}.c5,.c6,.c7{width:11%}.c8{width:5%}.c9{width:22%}.c10{width:7%}@media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}thead{display:table-header-group}tr{break-inside:avoid}}'+
  '</style></head><body>'+
  '<div class="head"><img class="logo" src="'+logo+'"><div class="org"><h1>CROCE GIALLA EMERGENZA ODV</h1><p>Via I° Maggio 1 · Dormelletto (NO)</p><p>Registro servizi · solo servizi chiusi</p></div><div class="doc"><h2>'+esc(docTitle)+'</h2><b>'+esc(meseLabel.toUpperCase())+'</b></div></div>'+
  '<div class="summary"><div class="card"><small>Servizi registrati</small><b>'+a.length+'</b></div><div class="card"><small>Servizi 118</small><b>'+tot118+'</b></div><div class="card"><small>Km complessivi</small><b>'+Math.round(totalKm).toLocaleString('it-IT')+'</b></div><div class="card"><small>Importi registrati</small><b>'+money(totalImporti)+'</b></div></div>'+
  '<div class="status">'+monthStatusText(ym)+' · Stampa generata il '+new Date().toLocaleString('it-IT')+'<br>'+esc(scope.filtered?'ESTRATTO · '+scope.description+' · Totali riferiti ai soli servizi selezionati':scope.description+' · Totali dei servizi chiusi del mese')+'</div>'+
  '<table><colgroup><col class="c1"><col class="c2"><col class="c3"><col class="c4"><col class="c5"><col class="c6"><col class="c7"><col class="c8"><col class="c9"><col class="c10"></colgroup><thead><tr><th>N° registro mezzo / Foglio</th><th>Data</th><th>Servizio</th><th>Mezzo</th><th>Partenza</th><th>Carico / intervento</th><th>Fine</th><th>Km</th><th>Equipaggio</th><th>Importo</th></tr></thead><tbody>'+rows+'</tbody></table>'+
  '<div class="footer"><span>Croce Gialla Emergenza ODV · Registro servizi</span><span>'+a.length+' servizi · '+Math.round(totalKm).toLocaleString('it-IT')+' km</span></div>'+
  '<script>window.onload=()=>window.print()<\/script></body></html>';
  w.document.write(html);w.document.close()
}
function auditLabel(x){const p=x.prima||{},d=x.dopo||{};if(x.azione==='INSERT')return 'CREATO';if(x.azione==='DELETE')return 'ELIMINATO';if(!p.eliminato_at&&d.eliminato_at)return 'SPOSTATO NEL CESTINO';if(p.eliminato_at&&!d.eliminato_at)return 'RIPRISTINATO';if(p.stato==='APERTO'&&d.stato==='CHIUSO')return 'FOGLIO CHIUSO';if(p.stato==='CHIUSO'&&d.stato==='APERTO')return 'FOGLIO RIAPERTO';return 'MODIFICATO'}
async function loadAdminTools(){if(!isAdmin())return;const [b,d,a]=await Promise.all([sb.from('registro_viaggi_backup').select('id,creato_il,tipo').order('creato_il',{ascending:false}).limit(10),sb.from('registro_viaggi').select('id,numero,data,tipo_servizio,eliminato_at').not('eliminato_at','is',null).order('eliminato_at',{ascending:false}).limit(30),sb.from('registro_viaggi_audit').select('id,viaggio_id,azione,actor_user_id,avvenuto_il,prima,dopo').order('avvenuto_il',{ascending:false}).limit(30)]);if(b.error||d.error||a.error)return showError(b.error||d.error||a.error,'Strumenti amministrazione');$('backupList').innerHTML=(b.data||[]).length?(b.data||[]).map(x=>'<div class="box" style="margin:6px 0"><b>'+esc(x.tipo)+'</b> · '+new Date(x.creato_il).toLocaleString('it-IT')+'</div>').join(''):'<div class="empty">Nessun backup automatico ancora disponibile.</div>';$('trashList').innerHTML=(d.data||[]).length?(d.data||[]).map(x=>'<div class="box" style="margin:6px 0">N° <b>'+x.numero+'</b> · '+esc(x.data)+' · '+esc(x.tipo_servizio)+' <button class="mini" style="background:#2c9a62;float:right" onclick="restoreTrip(\''+x.id+'\')">Ripristina</button></div>').join(''):'<div class="empty">Cestino vuoto.</div>';$('auditList').innerHTML=(a.data||[]).length?(a.data||[]).map(x=>{const num=x.dopo?.numero||x.prima?.numero||'–',who=x.actor_user_id===currentUser?.id?(currentAccess?.nome||'Utente corrente'):String(x.actor_user_id||'Sistema').slice(0,8);return '<div class="box" style="margin:6px 0"><b>'+esc(auditLabel(x))+'</b> · viaggio N° '+esc(num)+' · '+new Date(x.avvenuto_il).toLocaleString('it-IT')+' · '+esc(who)+'</div>'}).join(''):'<div class="empty">Nessuna attività.</div>'}
async function restoreTrip(id){if(!isAdmin())return;if(!confirm('Ripristinare questo viaggio?'))return;const {error}=await sb.from('registro_viaggi').update({eliminato_at:null,eliminato_da:null}).eq('id',id);if(error)return showError(error,'Ripristino');await loadData();await loadAdminTools()}
async function downloadBackup(){if(!isAdmin())return;try{const [t,m]=await Promise.all([rvReadAll(first=>sb.from('registro_viaggi').select('*',first?{count:'exact'}:{}).order('numero').order('id'),'id'),rvReadAll(first=>sb.from('registro_viaggi_mesi').select('*',first?{count:'exact'}:{}).order('mese'),'mese')]);const blob=new Blob([JSON.stringify({creatoIl:new Date().toISOString(),viaggi:t,mesi:m},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='backup_registro_viaggi_'+iso(new Date())+'.json';a.click();URL.revokeObjectURL(url)}catch(e){showError(e,'Backup non completato')}}
document.addEventListener('DOMContentLoaded',()=>{$('loginForm').addEventListener('submit',login);$('logoutBtn').addEventListener('click',logout);const ym=ymNow();$('meseArchivio').value=ym;$('meseStatistiche').value=ym;if($('meseControlli'))$('meseControlli').value=ym;$('annoStatistiche').value=ym.slice(0,4);$('meseArchivio').addEventListener('change',renderArchivio);$('meseStatistiche').addEventListener('change',renderStats);if($('meseControlli'))$('meseControlli').addEventListener('change',renderControlli);$('annoStatistiche').addEventListener('change',renderAnnualStats);bootstrap()});
