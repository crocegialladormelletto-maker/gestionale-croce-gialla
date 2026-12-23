/* NEXUS · Statistiche operative dipendenti, in sola lettura.
   Riutilizza i turni e i fogli chiusi già caricati dalla pagina Statistiche.
   Nessun dato relativo a pazienti, retribuzioni o credenziali viene letto qui. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const section=$('statistics'),anchor=section?.querySelector('.stats-page-grid');
if(!section||!anchor||$('statsEmployeesPanel'))return;
const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const key=b=>String(b??'').trim();
const num=n=>Number.isFinite(Number(n))?Number(n):0;
const hours=n=>num(n).toLocaleString('it-IT',{maximumFractionDigits:1})+' h';
const shortDate=d=>{const x=String(d||'').slice(0,10);return /^\d{4}-\d{2}-\d{2}$/.test(x)?x.split('-').reverse().join('/'):'—'};
const active=p=>p.attivo!==false&&(p.stato_anagrafico||'ATTIVO')==='ATTIVO';
const name=p=>String(p.nome_completo||[p.cognome,p.nome].filter(Boolean).join(' ')||'Badge '+p.badge);
const panel=document.createElement('div');
panel.id='statsEmployeesPanel';panel.className='stats-card';panel.style.cssText='margin-top:12px;border-top:4px solid #174779';
panel.innerHTML=`
 <div class="actions" style="justify-content:space-between;align-items:center">
  <div><h3 style="margin:0">👥 Statistiche dipendenti</h3><div class="muted">Attività operativa nel periodo selezionato, separata da quella dei volontari.</div></div>
  <div class="actions"><a class="btn secondary" href="timbrature-amministrazione/" target="_blank" rel="noopener">🕒 Timbrature dipendenti</a><button type="button" class="btn secondary" id="statsEmployeeCsv" disabled>⬇ CSV dipendenti</button></div>
 </div>
 <div id="statsEmployeesStatus" class="muted" role="status" aria-live="polite" style="margin:10px 0">Aggiorna le statistiche per consultare i dipendenti.</div>
 <div id="statsEmployeesContent"></div>`;
anchor.after(panel);
const status=$('statsEmployeesStatus'),content=$('statsEmployeesContent'),csvBtn=$('statsEmployeeCsv');
let snapshot=null,selectedBadge='';
const roles=[['badge_autista','Autista'],['badge_capo_servizio','Capo servizio'],['badge_soccorritore','Soccorritore'],['badge_secondo','Secondo soccorritore'],['badge_accompagnatore','Accompagnatore'],['badge_affiancato','Affiancato']];
function build(people,shiftRows,extraRows,closedSheets,from,to){
 const employees=new Map((people||[]).filter(p=>p.dipendente===true&&key(p.badge)).map(p=>[key(p.badge),{badge:key(p.badge),name:name(p),active:active(p),shifts:[],extras:[],services:[],months:{}}]));
 function monthly(e,date){const m=String(date||'').slice(0,7);if(!/^\d{4}-\d{2}$/.test(m))return null;return e.months[m]||(e.months[m]={shifts:0,services:0,hours:0})}
 for(const s of shiftRows||[]){
  const e=employees.get(key(s.badge));if(!e)continue;
  const r={date:s.date,type:s.type||'Turno',role:s.role||'—',source:s.source||'Turni',hours:Math.max(0,num(s.hours))};
  e.shifts.push(r);const m=monthly(e,s.date);if(m){m.shifts++;m.hours+=r.hours}
 }
 for(const s of extraRows||[]){
  const e=employees.get(key(s.badge));if(!e)continue;
  const r={date:s.date,type:s.type||'Servizio',role:s.role||'—',hours:Math.max(0,num(s.hours))};
  e.extras.push(r);const m=monthly(e,s.date);if(m)m.hours+=r.hours;
 }
 const unique=new Set(),seen=new Set();
 for(const f of closedSheets||[]){
  if(f.stato!=='CHIUSO'||!f.id)continue;
  const crew=new Map();
  for(const [col,role] of roles){const b=key(f[col]);if(!employees.has(b))continue;if(!crew.has(b))crew.set(b,[]);crew.get(b).push(role)}
  for(const [b,r] of crew){
   const k=f.id+'|'+b;if(seen.has(k))continue;seen.add(k);unique.add(String(f.id));
   const e=employees.get(b);e.services.push({date:f.data_servizio,number:f.numero_foglio||'—',vehicle:f.mezzo||'—',type:f.tipo_servizio_altro||f.tipo_servizio||'Servizio',role:r.join(' / ')});
   const m=monthly(e,f.data_servizio);if(m)m.services++;
  }
 }
 const list=[...employees.values()].map(e=>{
  e.shiftHours=e.shifts.reduce((a,r)=>a+r.hours,0);e.extraHours=e.extras.reduce((a,r)=>a+r.hours,0);e.totalHours=e.shiftHours+e.extraHours;
  e.services.sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))||String(a.number).localeCompare(String(b.number)));
  e.shifts.sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
  return e;
 }).sort((a,b)=>a.name.localeCompare(b.name,'it'));
 return {from,to,employees:list,active:list.filter(e=>e.active).length,uniqueServices:unique.size,assignments:list.reduce((a,e)=>a+e.services.length,0),shifts:list.reduce((a,e)=>a+e.shifts.length,0),hours:list.reduce((a,e)=>a+e.totalHours,0)};
}
function permitted(from,to){return typeof prof!=='undefined'&&prof?.ruolo==='AMMINISTRATORE'&&$('statsFrom')?.value===from&&$('statsTo')?.value===to}
function loading(from,to){if(!permitted(from,to))return;snapshot=null;csvBtn.disabled=true;content.replaceChildren();status.textContent='Caricamento statistiche dipendenti…'}
function fail(from,to){if(!permitted(from,to))return;snapshot=null;csvBtn.disabled=true;content.replaceChildren();status.textContent='Statistiche dipendenti non disponibili. Aggiorna il periodo per riprovare.'}
function table(headers,body,empty){return '<div style="overflow:auto;max-height:420px"><table style="width:100%;min-width:620px"><thead><tr>'+headers.map(h=>'<th>'+safe(h)+'</th>').join('')+'</tr></thead><tbody>'+(body||'<tr><td colspan="'+headers.length+'" class="muted">'+safe(empty)+'</td></tr>')+'</tbody></table></div>'}
function stat(label,value,note=''){return '<div class="stat"><small>'+safe(label)+'</small><b>'+safe(value)+'</b>'+(note?'<span class="muted">'+safe(note)+'</span>':'')+'</div>'}
function render(data,from,to){
 if(!permitted(from,to))return;
 if(!data||data.from!==from||data.to!==to){fail(from,to);return}
 snapshot=data;csvBtn.disabled=false;
 if(!data.employees.some(e=>e.badge===selectedBadge))selectedBadge='';
 status.textContent='Dal '+shortDate(from)+' al '+shortDate(to)+' · Solo servizi chiusi e turni assegnati.';
 const rows=data.employees.map(e=>'<tr><td><b>'+safe(e.name)+'</b><div class="muted">Badge '+safe(e.badge)+(e.active?'':' · Non attivo')+'</div></td><td>'+e.services.length+'</td><td>'+e.shifts.length+'</td><td>'+safe(hours(e.shiftHours))+'</td><td>'+safe(hours(e.extraHours))+'</td><td><b>'+safe(hours(e.totalHours))+'</b></td><td><button class="btn secondary" type="button" data-employee-detail="'+safe(e.badge)+'">Dettaglio</button></td></tr>').join('');
 content.innerHTML='<div class="report-summary">'+stat('DIPENDENTI ATTIVI',data.active,'Anagrafica attuale')+stat('SERVIZI EFFETTUATI',data.uniqueServices,'Fogli chiusi con almeno un dipendente')+stat('TURNI / PRESENZE',data.shifts,'Assegnazioni nel periodo')+stat('ORE OPERATIVE STIMATE',hours(data.hours),'Turni + servizi fuori turno')+'</div>'+
  '<p class="muted">Le ore operative sono stime dai turni e dai servizi non già coperti da un turno, non ore timbrate né retributive. Un servizio con più dipendenti viene contato una sola volta nel totale generale, ma compare nella statistica di ciascun dipendente.</p>'+
  table(['Dipendente','Servizi','Turni','Ore da turni','Ore fuori turno','Ore operative',''],rows,'Nessun dipendente in anagrafica.')+
  '<div class="actions" style="justify-content:space-between;align-items:end;margin-top:18px"><h3 style="margin:0">👤 Statistica singolo dipendente</h3><div class="field" style="min-width:220px"><label for="statsEmployeeSelect">Dipendente</label><select id="statsEmployeeSelect"><option value="">Seleziona dipendente</option>'+data.employees.map(e=>'<option value="'+safe(e.badge)+'">'+safe(e.name)+'</option>').join('')+'</select></div></div><div id="statsEmployeeDetail" style="margin-top:10px"></div>';
 const selector=$('statsEmployeeSelect');selector.value=selectedBadge;
 selector.onchange=()=>detail(selector.value);
 content.querySelectorAll('[data-employee-detail]').forEach(b=>b.onclick=()=>{selector.value=b.dataset.employeeDetail;detail(selector.value);$('statsEmployeeDetail').scrollIntoView({behavior:'smooth',block:'nearest'})});
 detail(selectedBadge);
}
function detail(badge){
 const box=$('statsEmployeeDetail');if(!box)return;
 selectedBadge=badge;const e=snapshot?.employees.find(p=>p.badge===badge);
 if(!e){box.innerHTML='<div class="notice">Seleziona un dipendente per vedere il dettaglio.</div>';return}
 const months=Object.entries(e.months).sort(([a],[b])=>a.localeCompare(b)),max=Math.max(1,...months.map(([,v])=>v.hours));
 const byType=new Map();e.services.forEach(r=>byType.set(r.type,(byType.get(r.type)||0)+1));
 box.innerHTML='<div class="report-summary">'+stat('SERVIZI CHIUSI',e.services.length)+stat('TURNI ASSEGNATI',e.shifts.length)+stat('ORE DA TURNI',hours(e.shiftHours))+stat('ORE FUORI TURNO',hours(e.extraHours))+'</div>'+
 '<div class="grid2" style="margin-top:12px"><div><b>Servizi per tipologia</b><div style="margin-top:8px">'+([...byType].sort((a,b)=>b[1]-a[1]).map(([k,v])=>'<div class="box">'+safe(k)+' <b style="float:right">'+v+'</b></div>').join('')||'<div class="muted">Nessun servizio.</div>')+'</div></div>'+
 '<div><b>Ore operative per mese</b><div class="stats-mini-bars" style="margin-top:8px">'+(months.map(([m,v])=>'<div class="stats-mini-row"><span>'+safe(m)+'</span><div class="stats-mini-track"><div class="stats-mini-fill" style="width:'+Math.max(0,v.hours/max*100)+'%"></div></div><b>'+safe(hours(v.hours))+'</b></div>').join('')||'<div class="muted">Nessuna attività.</div>')+'</div></div></div>'+
 '<h4>Servizi effettuati ('+e.services.length+')</h4>'+table(['Data','Foglio viaggio','Tipo','Mezzo','Ruolo'],e.services.map(r=>'<tr><td>'+shortDate(r.date)+'</td><td><b>'+safe(r.number)+'</b></td><td>'+safe(r.type)+'</td><td>'+safe(r.vehicle)+'</td><td>'+safe(r.role)+'</td></tr>').join(''),'Nessun servizio chiuso nel periodo.')+
 '<h4>Turni assegnati ('+e.shifts.length+')</h4>'+table(['Data','Tipo','Ruolo','Fonte','Ore stimate'],e.shifts.map(r=>'<tr><td>'+shortDate(r.date)+'</td><td>'+safe(r.type)+'</td><td>'+safe(r.role)+'</td><td>'+safe(r.source)+'</td><td>'+safe(hours(r.hours))+'</td></tr>').join(''),'Nessun turno assegnato nel periodo.');
}
csvBtn.onclick=()=>{
 const s=snapshot;if(!s||!permitted(s.from,s.to))return;
 const rows=[['Statistiche operative dipendenti',s.from,s.to],['Ore stimate – non timbrate'],['Dipendente','Badge','Servizi chiusi','Turni assegnati','Ore da turni','Ore fuori turno','Totale ore operative'],...s.employees.map(e=>[e.name,e.badge,e.services.length,e.shifts.length,e.shiftHours.toFixed(2),e.extraHours.toFixed(2),e.totalHours.toFixed(2)])];
 const escCsv=v=>'"'+String(v??'').replace(/"/g,'""').replace(/^[=+@-]/,"'$&")+'"';
 const blob=new Blob(['\ufeff'+rows.map(r=>r.map(escCsv).join(';')).join('\n')],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='Statistiche_dipendenti_'+s.from+'_'+s.to+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),500);
};
window.nexusEmployeeStats={build,loading,fail,render};
})();
