/* Croce Gialla - estensioni Anagrafica pazienti, novembre 2026 */
(function(){
'use strict';
const $p=id=>document.getElementById(id);
const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const FIELDS=['destinazioni_abituali','contatto_nome','contatto_relazione','contatto_telefono','note_operative'];
const ADDRESS_FIELDS=['ritiro_via','ritiro_civico','ritiro_comune','ritiro_cap','ritiro_provincia'];
const ADDRESS_IDS=['paPickupStreet','paPickupNumber','paPickupCity','paPickupCap','paPickupProvince'];
const RESIDENCE_FIELDS=['residenza_via','residenza_civico','residenza_comune','residenza_cap','residenza_provincia'];
const RESIDENCE_IDS=['paResidenceStreet','paResidenceNumber','paResidenceCity','paResidenceCap','paResidenceProvince'];
function assembleAddress(parts){return [[parts[0],parts[1]].filter(Boolean).join(' '),[parts[3],parts[2]].filter(Boolean).join(' '),parts[4]?'('+parts[4]+')':''].filter(Boolean).join(', ');}
const IDS=['paDestinations','paContactName','paContactRelation','paContactPhone','paOperationalNotes'];
const SELECT='id,nome,cognome,codice_fiscale,data_nascita,telefono,indirizzo,email,residenza_via,residenza_civico,residenza_comune,residenza_cap,residenza_provincia,indirizzo_ritiro_abituale,ritiro_via,ritiro_civico,ritiro_comune,ritiro_cap,ritiro_provincia,destinazioni_abituali,contatto_nome,contatto_relazione,contatto_telefono,note_operative,updated_at,updated_by';
const section=$p('paSave')?.closest('.section');
if(!section || typeof sb==='undefined')return;
const toolbar=$p('paSave').parentElement;
const info=document.createElement('div');
info.innerHTML=`
<div class="section" style="background:transparent;border:0;padding:10px 2px;margin:0;box-shadow:none">
 <div class="field"><label for="paDestinations">Destinazioni abituali (una per riga)</label><textarea id="paDestinations" maxlength="2000" rows="2" placeholder="Ospedale, ambulatorio, RSA e indirizzo"></textarea></div>
 <div style="font-weight:800;color:#11385b;margin:12px 0 8px">Contatto di riferimento</div>
 <div class="grid3">
  <div class="field"><label for="paContactName">Nome del referente</label><input id="paContactName" maxlength="160"></div>
  <div class="field"><label for="paContactRelation">Rapporto con il paziente</label><input id="paContactRelation" maxlength="100"></div>
  <div class="field"><label for="paContactPhone">Telefono del referente</label><input id="paContactPhone" maxlength="60"></div>
 </div>
 <div class="field" style="margin-top:10px"><label for="paOperationalNotes">Note operative per l'equipaggio</label><textarea id="paOperationalNotes" maxlength="2000" rows="2" placeholder="Indicazioni logistiche, citofono, accessi. Non inserire diagnosi."></textarea></div>
</div>
<div id="paRestrictionInfo" role="status" aria-live="polite"></div>
<div id="paLastUpdated" class="muted"></div>`;
const pickupHeading=[...section.querySelectorAll('h3')].find(el=>el.textContent.includes('Prelievo abituale'));
const pickupGrid=pickupHeading?.nextElementSibling;
const details=document.createElement('details');details.id='paAdditionalDetails';
details.style.cssText='border:1px solid #dce5ef;border-radius:12px;background:#f6f9fc;margin:12px 0;overflow:hidden';
const summary=document.createElement('summary');summary.textContent='Informazioni aggiuntive (facoltative)';
summary.style.cssText='padding:14px 18px;font-weight:800;color:#11385b;cursor:pointer';
details.append(summary);
const content=document.createElement('div');content.style.cssText='padding:8px 14px 14px';
if(pickupHeading&&pickupGrid){content.append(pickupHeading,pickupGrid);}
content.append(info);details.append(content);
toolbar.before(details);
// I vecchi indirizzi sono stati copiati nei cinque campi di residenza.
// Il campo originale resta nel DOM solo per compatibilità con i fogli viaggio.
const legacyResidenceField=$p('paAddress')?.closest('.field');
if(legacyResidenceField)legacyResidenceField.style.display='none';
const residenceFieldIds=['paResVia','paResCivico','paResComune','paResCap','paResProvincia'];
const residenceFieldKeys=['residenza_via','residenza_civico','residenza_comune','residenza_cap','residenza_provincia'];
const residenceGrid=$p('paResVia')?.closest('.grid3');
const reviewNotice=document.createElement('div');
reviewNotice.className='muted hidden';
reviewNotice.id='paResidenceReviewNotice';
reviewNotice.style.cssText='margin-top:8px;color:#704800';
reviewNotice.textContent='Indirizzo storico non completamente separabile: il testo originale è riportato nella casella Via/Piazza. Verifica i dettagli prima di modificarlo.';
if(residenceGrid)residenceGrid.after(reviewNotice);
const audit=document.createElement('div');audit.id='paAuditPanel';audit.className='hidden';audit.innerHTML='<h3>🕓 Storico modifiche</h3><div id="paAuditRows" class="muted"></div>';
$p('patientTransportHistory').before(audit);
let viewSeq=0,historySeq=0;
const oldFormRow=patientFormRow;
patientFormRow=function(){
 const row=oldFormRow();
 FIELDS.forEach((key,i)=>row[key]=$p(IDS[i]).value.trim()||null);
 // I vecchi indirizzi non devono sparire quando si aggiorna soltanto un recapito.
 if(!row.indirizzo_ritiro_abituale && adminPatientRecord?.id===adminPatientId)
   row.indirizzo_ritiro_abituale=adminPatientRecord.indirizzo_ritiro_abituale||null;
 return row;
};
const oldOpen=patientAdminOpen;
patientAdminOpen=function(p,clearSearch=true){
 oldOpen(p,clearSearch);
 const seq=++viewSeq;
 IDS.forEach(id=>$p(id).value='');
 reviewNotice.classList.add('hidden');
 $p('paLastUpdated').textContent='';
 $p('paRestrictionInfo').innerHTML='';
 audit.classList.toggle('hidden',!p?.id);
 $p('paAuditRows').textContent=p?.id?'Caricamento…':'';
 details.open=false;
 if(!p?.id)return;
 (async()=>{
  const r=await sb.from('anagrafica_pazienti').select(SELECT).eq('id',p.id).single();
  if(seq!==viewSeq||adminPatientId!==p.id)return;
  if(r.error){$p('paLastUpdated').textContent='Dettagli non disponibili: '+r.error.message;return;}
  const row=r.data;adminPatientRecord=row;
  FIELDS.forEach((key,i)=>$p(IDS[i]).value=row[key]||'');
  // Leggi sempre dal record aggiornato, non dai vecchi risultati della ricerca.
  residenceFieldKeys.forEach((key,i)=>{$p(residenceFieldIds[i]).value=row[key]||'';});
  $p('paAddress').value=row.indirizzo||'';
  const needsReview=!!row.indirizzo && row.residenza_via===row.indirizzo;
  reviewNotice.classList.toggle('hidden',!needsReview);
  if(row.updated_at)$p('paLastUpdated').textContent='Ultimo aggiornamento: '+new Date(row.updated_at).toLocaleString('it-IT');
  await Promise.allSettled([checkRestriction(row,seq),loadAudit(row.id,seq)]);
 })();
};
const LABELS={nome:'Nome',cognome:'Cognome',codice_fiscale:'Codice fiscale',data_nascita:'Data nascita',telefono:'Telefono',indirizzo:'Indirizzo',residenza_via:'Via residenza',residenza_civico:'Civico residenza',residenza_comune:'Comune residenza',residenza_cap:'CAP residenza',residenza_provincia:'Provincia residenza',email:'Email',indirizzo_ritiro_abituale:'Ritiro abituale',ritiro_via:'Via',ritiro_civico:'Civico',ritiro_comune:'Comune',ritiro_cap:'CAP',ritiro_provincia:'Provincia',destinazioni_abituali:'Destinazioni frequenti',contatto_nome:'Referente',contatto_relazione:'Relazione',contatto_telefono:'Telefono referente',note_operative:'Note operative'};
async function loadAudit(id,seq){
 const r=await sb.from('anagrafica_pazienti_modifiche').select('operazione,modificato_il,modificato_da,dati_precedenti,dati_nuovi').eq('paziente_id',id).order('modificato_il',{ascending:false}).limit(50);
 if(seq!==viewSeq||adminPatientId!==id)return;
 if(r.error){$p('paAuditRows').textContent='Storico non disponibile: '+r.error.message;return;}
 const rows=r.data||[];
 let names=new Map();
 const ids=[...new Set(rows.map(x=>x.modificato_da).filter(Boolean))];
 if(ids.length){
  const u=await sb.from('accessi_app').select('user_id,nome').in('user_id',ids);
  if(!u.error)names=new Map((u.data||[]).map(x=>[x.user_id,x.nome]));
 }
 if(seq!==viewSeq||adminPatientId!==id)return;
 $p('paAuditRows').innerHTML=rows.length?rows.map(x=>{
  const a=x.dati_precedenti||{},b=x.dati_nuovi||{};
  const fields=Object.keys(LABELS).filter(k=>a[k]!==b[k]&&!(a[k]==null&&b[k]==null)).map(k=>LABELS[k]);
  return '<div class="box" style="margin:7px 0"><b>'+safe(new Date(x.modificato_il).toLocaleString('it-IT'))+' · '+safe(x.operazione)+'</b><div class="muted">Operatore: '+safe(names.get(x.modificato_da)||'Non disponibile')+'</div><div>'+safe(fields.join(', ')||'Anagrafica')+'</div></div>';
 }).join(''):'Nessuna modifica registrata dall’attivazione dello storico.';
}
async function checkRestriction(p,seq){
 const cf=String(p.codice_fiscale||'').trim().toUpperCase();
 let r;
 if(cf)r=await sb.from('clienti_restrizioni').select('id').eq('stato','ATTIVA').eq('codice_fiscale_piva',cf).limit(1);
 if(!cf||(!r.error&&!r.data?.length)){
  r=await sb.from('clienti_restrizioni').select('id').eq('stato','ATTIVA').ilike('denominazione',[p.cognome,p.nome].join(' ')).limit(1);
 }
 if(seq!==viewSeq||adminPatientId!==p.id)return;
 if(r.error){$p('paRestrictionInfo').innerHTML='<div class="notice warn">Verifica restrizioni non disponibile: controllare manualmente.</div>';return}
 if(r.data?.length)$p('paRestrictionInfo').innerHTML='<div class="notice warn"><b>⚠ Restrizione amministrativa attiva.</b> Verifica in <a href="clienti-con-restrizioni/" target="_blank" rel="noopener">Clienti con Restrizioni</a> prima di confermare un trasporto ordinario. Le emergenze 118 non vengono bloccate.</div>';
}
// Aggiorna lo storico con due sezioni e il riutilizzo del flusso Duplica servizio.
loadPatientTransportHistory=async function(id){
 const seq=++historySeq;
 const status=$p('patientTransportStatus'),container=$p('patientTransportRows');
 status.textContent='Caricamento servizi…';container.innerHTML='';
 const r=await sb.from('servizi_giornalieri').select('id,data_servizio,ora_partenza_prevista,tipo_servizio,mezzo,destinazione,stato_gestionale').eq('paziente_id',id).order('data_servizio',{ascending:false}).limit(200);
 if(seq!==historySeq||adminPatientId!==id)return;
 if(r.error){status.textContent='Impossibile leggere i servizi: '+r.error.message;return}
 const rows=r.data||[],today=todaySafe();
 const future=rows.filter(x=>x.data_servizio>=today&&!['CHIUSO','ANNULLATO'].includes(x.stato_gestionale));
 const past=rows.filter(x=>!future.includes(x));
 status.textContent=future.length+' futuri o programmati · '+past.length+' precedenti'+(rows.length>=200?' (ultimi 200 collegati)':'');
 const sheetMap=new Map();
 if(rows.length){
  const a=await sb.from('fogli_viaggio').select('servizio_giornaliero_id,numero_foglio').in('servizio_giornaliero_id',rows.map(x=>x.id));
  if(!a.error)(a.data||[]).forEach(x=>sheetMap.set(x.servizio_giornaliero_id,x.numero_foglio));
 }
 if(seq!==historySeq||adminPatientId!==id)return;
 const group=(title,list)=>'<h4>'+title+' ('+list.length+')</h4>'+(!list.length?'<div class="muted">Nessun servizio in questa sezione.</div>':'<div style="overflow-x:auto"><table style="width:100%;min-width:730px"><thead><tr><th>Data</th><th>Ora</th><th>Tipo</th><th>Destinazione</th><th>Mezzo</th><th>Foglio viaggio</th><th>Azioni</th></tr></thead><tbody>'+list.map(x=>'<tr><td>'+safe(x.data_servizio)+'</td><td>'+safe(String(x.ora_partenza_prevista||'').slice(0,5)||'—')+'</td><td>'+safe(x.tipo_servizio||'—')+'</td><td>'+safe(x.destinazione||'—')+'</td><td>'+safe(x.mezzo||'—')+'</td><td>'+safe(sheetMap.get(x.id)||'—')+'</td><td><button type="button" class="btn secondary" data-pa-open="'+safe(x.id)+'">Apri</button> <button type="button" class="btn yellow" data-pa-repeat="'+safe(x.id)+'">Ripeti trasporto</button></td></tr>').join('')+'</tbody></table></div>');
 container.innerHTML='<div class="notice">Ripeti trasporto apre la funzione Duplica servizio: controlla nuova data, orari, mezzo e importo prima di salvarlo.</div>'+group('📅 Trasporti futuri',future)+group('🚑 Storico trasporti',past);
 container.querySelectorAll('[data-pa-open]').forEach(b=>b.onclick=()=>openService(b.dataset.paOpen));
 container.querySelectorAll('[data-pa-repeat]').forEach(b=>b.onclick=()=>duplicateServiceRequest(b.dataset.paRepeat));
};
// Quando si richiama un paziente nel nuovo servizio, riprende ritiro e note logistiche.
const oldUse=usePatientForService;
usePatientForService=function(p){
 oldUse(p);
 const id=p?.id;if(!id)return;
 (async()=>{
  const r=await sb.from('anagrafica_pazienti').select('indirizzo_ritiro_abituale,note_operative,destinazioni_abituali').eq('id',id).single();
  if(r.error||servicePatientId!==id)return;
  if(r.data.indirizzo_ritiro_abituale&&!$p('loadAddress').value)$p('loadAddress').value=r.data.indirizzo_ritiro_abituale;
  if(r.data.note_operative&&!$p('note').value.trim())$p('note').value=r.data.note_operative;
  const lines=String(r.data.destinazioni_abituali||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  if(lines.length&&!$p('dest').value){
   const wrap=$p('dest').parentElement;
   let sel=$p('paDestSelect');
   if(!sel){sel=document.createElement('select');sel.id='paDestSelect';sel.style.marginTop='6px';wrap.append(sel);sel.onchange=()=>{if(sel.value)$p('dest').value=sel.value;};}
   sel.innerHTML='<option value="">Scegli una destinazione abituale (facoltativo)</option>'+lines.map(x=>'<option value="'+safe(x)+'">'+safe(x)+'</option>').join('');
  }
 })();
};
const oldReset=resetNewServiceForm;
resetNewServiceForm=function(){oldReset();$p('paDestSelect')?.remove()};
// Controllo restrizioni sui pazienti selezionati per i nuovi servizi.
const priorUse=usePatientForService;
usePatientForService=function(p){
 priorUse(p);
 if(!p?.id)return;
 const current=p.id;
 (async()=>{
  const cf=String(p.codice_fiscale||'').trim().toUpperCase();
  let r;
  if(cf)r=await sb.from('clienti_restrizioni').select('id').eq('stato','ATTIVA').eq('codice_fiscale_piva',cf).limit(1);
  if(!cf||(!r.error&&!r.data?.length))r=await sb.from('clienti_restrizioni').select('id').eq('stato','ATTIVA').ilike('denominazione',[p.cognome,p.nome].join(' ')).limit(1);
  if(servicePatientId!==current)return;
  if(r.data?.length)msg('patientLookupMsg','⚠ Restrizione amministrativa attiva: chiedere verifica prima di confermare il trasporto ordinario. Il 118 non è bloccato.','warn');
 })();
};
})();

/* NEXUS · Storico pagamenti per paziente (sola consultazione amministrativa). */
(function(){
'use strict';
const history=document.getElementById('patientTransportHistory');
if(!history||document.getElementById('paPaymentHistory'))return;
const panel=document.createElement('section');
panel.id='paPaymentHistory';
panel.className='hidden';
panel.style.cssText='margin-top:20px;border-top:1px solid #d6e2ee;padding-top:15px';
panel.innerHTML=`
 <div class="actions" style="justify-content:space-between;align-items:center">
  <h3 style="margin:0">💶 Storico pagamenti</h3>
  <button id="paPaymentRefresh" type="button" class="btn secondary">↻ Aggiorna pagamenti</button>
 </div>
 <p class="muted">Dati del Registro Incassi, collegati all’anagrafica tramite i servizi. I pagamenti si registrano esclusivamente nel Registro Incassi.</p>
 <div id="paPaymentStatus" class="muted" role="status" aria-live="polite"></div>
 <div id="paPaymentContent"></div>`;
history.before(panel);
const status=panel.querySelector('#paPaymentStatus'),content=panel.querySelector('#paPaymentContent');
const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cents=n=>Math.round(Number(n||0)*100);
const money=n=>(n/100).toLocaleString('it-IT',{style:'currency',currency:'EUR'});
const date=d=>{const x=String(d||'').slice(0,10);return /^\d{4}-\d{2}-\d{2}$/.test(x)?x.slice(8,10)+'/'+x.slice(5,7)+'/'+x.slice(0,4):'—'};
const today=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Rome'});
const admin=()=>prof?.ruolo==='AMMINISTRATORE'&&prof?.attivo===true;
const internal=t=>/(?:^|\s)INTERN[OIA](?:\s|$)/.test(String(t||'').toUpperCase().replace(/[_-]/g,' '));
let seq=0;
function reset(){
 ++seq;panel.classList.add('hidden');status.textContent='';content.replaceChildren();
}
async function pages(factory){
 const rows=[];
 for(let offset=0;;offset+=500){
  const r=await factory().range(offset,offset+499);
  if(r.error)throw new Error(r.error.message);
  rows.push(...(r.data||[]));
  if((r.data||[]).length<500)return rows;
 }
}
async function byIds(table,fields,key,ids,order,extra){
 const result=[];
 for(let offset=0;offset<ids.length;offset+=80){
  const batch=ids.slice(offset,offset+80);
  result.push(...await pages(()=>{
   let q=sb.from(table).select(fields).in(key,batch).order(order);
   if(extra)q=extra(q);
   return q;
  }));
 }
 return result;
}
function render(services,balances,sheets,payments){
 const serviceMap=new Map(services.map(x=>[x.id,x]));
 const balanceMap=new Map(balances.map(x=>[x.servizio_id,x]));
 const sheetMap=new Map(sheets.map(x=>[x.id,x]));
 const byService=new Map(),byServicePay=new Map();
 sheets.forEach(x=>{if(!byService.has(x.servizio_giornaliero_id))byService.set(x.servizio_giornaliero_id,[]);byService.get(x.servizio_giornaliero_id).push(x)});
 // Il movimento ha un identificativo unico; mai sommare anche l'importo della nota o del foglio.
 const movements=[...new Map(payments.map(p=>[p.id,p])).values()].filter(p=>p.stato==='REGISTRATO'&&serviceMap.has(p.servizio_id));
 movements.forEach(p=>{if(!byServicePay.has(p.servizio_id))byServicePay.set(p.servizio_id,[]);byServicePay.get(p.servizio_id).push(p)});
 const now=today();
 const rows=services.map(s=>{
  const b=balanceMap.get(s.id),fs=byService.get(s.id)||[],ps=byServicePay.get(s.id)||[];
  const eligible=!internal(s.tipo_servizio)&&String(s.tipo_servizio||'').trim()!=='118'&&!fs.some(f=>internal(f.tipo_servizio));
  const due=b?cents(b.importo_dovuto):null,paid=ps.reduce((a,p)=>a+cents(p.importo),0);
  const mismatch=!b||(cents(b.importo_incassato)!==paid)||ps.some(p=>p.foglio_viaggio_id&&sheetMap.get(p.foglio_viaggio_id)?.servizio_giornaliero_id!==s.id);
  return {s,b,fs,ps,due,paid,remaining:b?Math.max(0,due-paid):null,future:s.data_servizio>now,cancelled:s.stato_gestionale==='ANNULLATO',eligible,mismatch};
 }).filter(r=>r.eligible&&(r.due===null||r.due>0||r.ps.length>0)).sort((a,b)=>String(b.s.data_servizio||'').localeCompare(String(a.s.data_servizio||'')));
 const rowMap=new Map(rows.map(r=>[r.s.id,r]));
 const years=[...new Set(rows.map(r=>String(r.s.data_servizio||'').slice(0,4)).filter(y=>/^\d{4}$/.test(y)))].sort().reverse();
 content.innerHTML='<div class="actions" style="margin:12px 0;align-items:end"><div class="field"><label for="paPaymentYear">Anno del servizio</label><select id="paPaymentYear"><option value="">Tutti gli anni</option>'+years.map(y=>'<option>'+safe(y)+'</option>').join('')+'</select></div></div><div id="paPaymentTables"></div>';
 const selector=content.querySelector('#paPaymentYear'),tables=content.querySelector('#paPaymentTables');
 function refresh(){
  const selected=rows.filter(r=>!selector.value||String(r.s.data_servizio||'').startsWith(selector.value+'-'));
  const selectedIds=new Set(selected.map(r=>r.s.id));
  const posted=selected.flatMap(r=>r.ps).sort((a,b)=>String(b.data_pagamento||'').localeCompare(String(a.data_pagamento||''))||String(a.id).localeCompare(String(b.id)));
  const current=selected.filter(r=>!r.future&&!r.cancelled),bad=selected.some(r=>r.mismatch);
  const sum=(arr,key)=>arr.reduce((a,r)=>a+(r[key]||0),0);
  const totalPaid=posted.reduce((a,p)=>a+cents(p.importo),0);
  const cards=[['Totale dovuto (servizi non futuri)',bad?'Da verificare':money(sum(current,'due')),'#11385b'],['Totale incassato',money(totalPaid),'#17653a'],['Residuo da incassare (servizi non futuri)',bad?'Da verificare':money(sum(current,'remaining')),'#a13924']];
  const fv=r=>r.fs.map(f=>f.numero_foglio).filter(Boolean).join(' · ')||'—';
  const state=r=>r.mismatch?'⚠ Da verificare':r.cancelled?'Annullato':r.future?(r.paid>0?'Anticipo registrato':'Programmato'):r.due<=0?'Importo da verificare':r.remaining===0?'Saldato':r.paid>0?'Parziale':'Da incassare';
  const pill=r=>r.mismatch||r.cancelled?'r':r.future?'b':r.remaining===0?'g':r.paid>0?'b':'r';
  const table=(headers,body,empty)=>'<div style="overflow:auto;max-height:420px"><table style="width:100%;min-width:650px"><thead><tr>'+headers.map(h=>'<th>'+safe(h)+'</th>').join('')+'</tr></thead><tbody>'+ (body||'<tr><td colspan="'+headers.length+'" class="muted">'+safe(empty)+'</td></tr>')+'</tbody></table></div>';
  tables.innerHTML='<div class="grid3" style="margin:10px 0">'+cards.map(([label,val,color])=>'<div class="box" style="border-top:3px solid '+color+';padding:14px"><div class="muted">'+safe(label)+'</div><strong style="font-size:23px;color:'+color+'">'+safe(val)+'</strong></div>').join('')+'</div>'+
   (bad?'<div class="notice warn">Uno o più saldi non coincidono con i movimenti registrati. Verifica nel Registro Incassi. I totali dovuto e residuo non sono mostrati finché i dati non coincidono.</div>':'')+
   '<h4>Situazione per servizio</h4><p class="muted">I servizi futuri non sono conteggiati nel dovuto o nel residuo; eventuali anticipi già registrati rientrano nell’incassato.</p>'+
   table(['Data servizio','Tipo','Foglio viaggio','Dovuto','Incassato','Residuo','Stato'],selected.map(r=>'<tr><td>'+date(r.s.data_servizio)+'</td><td>'+safe(r.s.tipo_servizio||'—')+'</td><td><b>'+safe(fv(r))+'</b></td><td>'+safe(r.due===null?'—':money(r.due))+'</td><td>'+safe(money(r.paid))+'</td><td>'+safe(r.mismatch||r.cancelled||r.future?'—':money(r.remaining))+'</td><td><span class="pill '+pill(r)+'">'+safe(state(r))+'</span></td></tr>').join(''),'Nessun servizio con importo contabile collegato.')+
   '<h4 style="margin-top:18px">Movimenti di incasso registrati</h4><p class="muted">Solo incassi confermati, compresi quelli parziali e quelli registrati tramite nota di debito; esclusi annullati e segnalazioni del tablet.</p>'+
   table(['Data incasso','Data servizio','Foglio viaggio','Modalità','Importo'],posted.map(p=>{const r=rowMap.get(p.servizio_id);return '<tr><td>'+date(p.data_pagamento)+'</td><td>'+date(r.s.data_servizio)+'</td><td><b>'+safe(sheetMap.get(p.foglio_viaggio_id)?.numero_foglio||fv(r))+'</b></td><td>'+safe(p.modalita||'—')+'</td><td><b>'+safe(money(cents(p.importo)))+'</b></td></tr>'}).join(''),'Nessun incasso confermato nel periodo.');
  status.textContent=selected.length+' servizi con importo contabile · '+posted.length+' movimenti registrati';
 }
 selector.onchange=refresh;refresh();
}
async function load(id){
 const request=++seq;
 status.textContent='';content.replaceChildren();
 if(!id||!admin()){panel.classList.add('hidden');return}
 panel.classList.remove('hidden');status.textContent='Caricamento pagamenti collegati…';
 const isCurrent=()=>request===seq&&adminPatientId===id&&admin();
 try{
  const services=await pages(()=>sb.from('servizi_giornalieri').select('id,data_servizio,tipo_servizio,stato_gestionale').eq('paziente_id',id).order('id'));
  if(!isCurrent())return;
  const ids=services.map(s=>s.id);
  const [balances,sheets,payments]=await Promise.all([
   byIds('v_contabilita_servizi','servizio_id,importo_dovuto,importo_incassato,residuo,stato_contabile','servizio_id',ids,'servizio_id'),
   byIds('fogli_viaggio','id,servizio_giornaliero_id,numero_foglio,tipo_servizio','servizio_giornaliero_id',ids,'id'),
   byIds('pagamenti_servizi','id,servizio_id,foglio_viaggio_id,data_pagamento,importo,modalita,stato','servizio_id',ids,'id',q=>q.eq('stato','REGISTRATO'))
  ]);
  if(!isCurrent())return;
  render(services,balances,sheets,payments);
 }catch(e){
  if(!isCurrent())return;
  content.replaceChildren();status.textContent='Impossibile leggere i pagamenti. Riprova con “Aggiorna pagamenti”.';
  console.warn('Storico pagamenti paziente: lettura non riuscita',e?.message||'');
 }
}
const original=patientAdminOpen;
patientAdminOpen=function(p,clearSearch=true){
 reset();original(p,clearSearch);if(p?.id&&admin())void load(p.id);
};
panel.querySelector('#paPaymentRefresh').onclick=()=>void load(adminPatientId);
})();
