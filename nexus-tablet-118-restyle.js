/* NEXUS Mobile: only direct 118 travel sheets on authenticated tablets 07/09.
 * Presentation only. Reparents the original controls inside the same form.
 * No storage, network, new values, validation or save/close/print handlers. */
(function(){
 'use strict';
 const $=id=>document.getElementById(id);
 const form=$('tabletSheetForm'),panel=$('tabletSheetPanel'),detail=$('tabletDetail'),app=$('tabletApp'),route=$('tablet118RouteSection');
 if(!form||!panel||!detail||!app||!route||!window.MutationObserver)return;
 const build='20270102-esito118';
 const css=`
/* Scoped to a real 118 sheet, never ordinary services. */
#tabletDetail.nx118-active{--nx118-navy:#0b2d57;--nx118-yellow:#ffd626;--nx118-line:#d7e3ef;--nx118-bg:#edf3f9;--nx118-text:#20354b;color:var(--nx118-text);background:var(--nx118-bg)}
#tabletDetail.nx118-active>.hero{background:linear-gradient(115deg,#0b2d57,#1a4c80)!important;color:#fff!important;border-bottom:4px solid #ffd626}
#tabletDetail.nx118-active>.hero h2,#tabletDetail.nx118-active>.hero p{color:#fff!important}
#tabletDetail.nx118-active>.hero .btn{min-height:44px}
#tabletDetail.nx118-active>.hero>.actions>div:first-child{padding-left:55px;min-height:46px;background:url('/gestionale-croce-gialla/icons/icon-192-v6.png') no-repeat left center/43px auto}

#tabletDetail.nx118-active>.pad{padding:10px 12px calc(var(--nx118-footer-height,112px) + 22px)}
#tabletDetail.nx118-active #tabletServiceData{padding:10px 14px;margin:6px 0!important;background:white;border:1px solid var(--nx118-line);border-radius:12px}
#tabletDetail.nx118-active #tabletServiceData h3{margin:0 0 4px;font-size:14px;color:#0b2d57}
#tabletDetail.nx118-active #tabletServiceData .tablet-fields{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}
#tabletDetail.nx118-active #tabletServiceData .tablet-fields .field{margin:0!important;min-width:0}
#tabletDetail.nx118-active #tabletServiceData>h3,#tabletDetail.nx118-active #tabletServiceData>.notice{display:none!important}

#tabletDetail.nx118-active #tabletServiceData .field .notice{padding:5px 9px}
#tabletDetail.nx118-active #tabletServiceData>.notice{padding:7px 10px;margin:4px 0;font-size:12px}
#tabletDetail.nx118-active #tabletActionBar:empty{display:none!important}
#tabletDetail.nx118-active #tabletSheetPanel{padding:0!important;margin:12px 0!important;border:0!important;background:transparent!important;overflow:visible!important}
#tabletDetail.nx118-active #tabletSheetTitle{position:absolute!important;width:1px!important;height:1px!important;overflow:hidden!important;clip-path:inset(50%);white-space:nowrap;margin:0!important}
#tabletDetail.nx118-active #tabletSheetPanel>.stats{display:grid!important;grid-template-columns:1.45fr .65fr .7fr .85fr;gap:8px;margin:9px 0 12px!important}
#tabletDetail.nx118-active #tabletSheetPanel>.stats .stat{padding:10px 12px!important;min-width:0;display:block;background:white!important;border:1px solid var(--nx118-line)!important;border-radius:11px;box-shadow:0 2px 6px #1835530b}
#tabletDetail.nx118-active #tabletSheetPanel>.stats .stat:first-child{border-left:5px solid #ffd626!important}
#tabletDetail.nx118-active #tabletSheetPanel>.stats .stat small{display:block;color:#60748a;font-size:11px;font-weight:800;letter-spacing:.25px}
#tabletDetail.nx118-active #tabletSheetPanel>.stats .stat b{display:block;color:#0b2d57;font-size:20px!important;white-space:normal;overflow-wrap:anywhere}
#tabletDetail.nx118-active #tabletSheetState[data-nx118-state="APERTO"]{color:#16673e;background:#e6f4ea;padding:3px 6px;border-radius:6px;display:inline-block!important}
#tabletDetail.nx118-active #tabletSheetState[data-nx118-state="CHIUSO"]{color:#405571;background:#e6edf6;padding:3px 6px;border-radius:6px;display:inline-block!important}
.nx118-old,#tabletDetail.nx118-active #tablet118RouteSection{display:none!important}
#tabletDetail.nx118-active #tabletSheetForm{overflow:visible!important;display:block!important;padding:0!important}
#tabletDetail.nx118-active .nx118-quick{display:flex;align-items:center;gap:7px;position:sticky;top:0;z-index:25;padding:9px;background:#f8fbff;border:1px solid #d5e1ec;border-radius:12px;box-shadow:0 3px 12px #112d5120;margin:11px 0 14px;overflow-x:auto}
#tabletDetail.nx118-active .nx118-quick button{flex:1 0 auto;padding:10px 9px;min-height:45px;background:white;border:1px solid #c5d5e5;border-radius:9px;color:#0b2d57;font-weight:750;font-size:13px;white-space:nowrap;cursor:pointer}
#tabletDetail.nx118-active .nx118-quick button[aria-current="true"]{background:#0b2d57;color:white;border-color:#0b2d57}
#tabletDetail.nx118-active .nx118-quick button:last-child{background:#ffd626;border-color:#dfba0a;color:#17314c}
#tabletDetail.nx118-active .nx118-quick button:last-child[aria-current="true"]{background:#0b2d57;color:white;border-color:#0b2d57}
#tabletDetail.nx118-active .nx118-board{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,.95fr);gap:12px;align-items:start}
#tabletDetail.nx118-active .nx118-column{min-width:0;display:flex;flex-direction:column;gap:12px}
#tabletDetail.nx118-active .nx118-card{background:white;border:1px solid #d7e3ef;border-radius:14px;box-shadow:0 3px 10px #12385a0b;overflow:hidden;scroll-margin-top:96px;min-width:0}
#tabletDetail.nx118-active .nx118-card h3{margin:0!important;padding:11px 13px;background:#174779;color:white!important;font-weight:800;font-size:16px;line-height:1.35;display:flex;align-items:center;gap:8px}
#tabletDetail.nx118-active .nx118-card h3 span{display:inline-flex;align-items:center;justify-content:center;min-width:27px;height:27px;border-radius:7px;background:#ffffff25;font-weight:850;font-size:12px}
#tabletDetail.nx118-active .nx118-card.nx118-dispatch h3{background:#1d6aa9}
#tabletDetail.nx118-active .nx118-card.nx118-return h3{background:#22604c}
#tabletDetail.nx118-active .nx118-body{padding:13px}
#tabletDetail.nx118-active .nx118-grid{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:0!important;align-items:start}
#tabletDetail.nx118-active .nx118-grid.nx118-code,#tabletDetail.nx118-active .nx118-grid.nx118-km{grid-template-columns:repeat(3,minmax(0,1fr))}
#tabletDetail.nx118-active .nx118-grid .field{margin:0!important;min-width:0;width:100%;max-width:none!important}
#tabletDetail.nx118-active .nx118-grid .field label{color:#36516e!important;font-weight:750!important;font-size:12px!important;line-height:1.35;margin:0 0 5px}
#tabletDetail.nx118-active .nx118-grid .field input:not([type=checkbox]),#tabletDetail.nx118-active .nx118-grid .field select,#tabletDetail.nx118-active .nx118-grid .field textarea{width:100%;min-width:0;min-height:47px;font:inherit;font-size:15px!important;border:1px solid #bccee0!important;padding:10px 9px!important;border-radius:9px!important;background:#fff;color:#203a54!important}
#tabletDetail.nx118-active .nx118-grid .field input:focus,#tabletDetail.nx118-active .nx118-grid .field select:focus,#tabletDetail.nx118-active .nx118-grid .field textarea:focus{outline:2px solid #2571b9;outline-offset:1px}
#tabletDetail.nx118-active .nx118-grid .field :disabled{background:#edf3f9!important;color:#425870!important;opacity:1}
#tabletDetail.nx118-active .nx118-grid .field textarea{min-height:104px;resize:vertical}
#tabletDetail.nx118-active .nx118-grid .field:has([data-ts-field="numero_scheda_118"]){grid-column:1/-1}
#tabletDetail.nx118-active .nx118-grid .field:has([data-ts-field="numero_scheda_118"]) input,#tabletDetail.nx118-active .nx118-grid .field:has([data-ts-field="km_arrivo"]) input{border:2px solid #e6bb0a!important;background:#fffdf0;font-weight:800;font-size:17px!important}
#tabletDetail.nx118-active .nx118-time .field{border-left:3px solid #a6c3df;padding-left:9px}
#tabletDetail.nx118-active .nx118-time .field:nth-child(-n+2){border-color:#2a76b5}
#tabletDetail.nx118-active .nx118-time .field:nth-child(n+5){border-color:#4f9a80}
#tabletDetail.nx118-active .nx118-time input[type=time]{font-size:17px!important;font-weight:750}
#tabletDetail.nx118-active #tabletKmTotal{background:#e8f1fa!important;font-weight:850;color:#134778!important}
#tabletDetail.nx118-active .nx118-transport .field label.check{margin:0!important;display:flex;flex-wrap:wrap;align-items:center;gap:7px;background:#eef5fb;border:1px solid #c9daea;border-radius:9px;padding:11px;min-height:48px}
#tabletDetail.nx118-active .nx118-transport input[type=checkbox]{width:21px!important;height:21px!important;accent-color:#0b2d57;flex:none;margin:0!important}
#tabletDetail.nx118-active .nx118-helper{font-size:12px;color:#60748a;margin:0 0 10px;line-height:1.45}
#tabletDetail.nx118-active .nx118-subhead{font-size:15px;font-weight:800;color:#22604c;margin:15px 0 9px}
#tabletDetail.nx118-active .nx118-meta{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px}
#tabletDetail.nx118-active .nx118-meta small{display:block;font-weight:750;color:#60748a;font-size:11px}
#tabletDetail.nx118-active .nx118-meta b{display:block;background:#e8f1fa;border:1px solid #c5d7e9;border-radius:8px;padding:9px;color:#174779}
#tabletDetail.nx118-active .nx118-meter{height:6px;background:#e5edf5;border-radius:8px;margin-top:7px;overflow:hidden}
#tabletDetail.nx118-active .nx118-meter i{display:block;width:0;height:100%;background:#25834e;transition:width .15s}
#tabletDetail.nx118-active select[data-nx118-code="R"]{background:#ffe5e5!important;color:#a42329!important;font-weight:800;border-color:#d58e8f!important}
#tabletDetail.nx118-active select[data-nx118-code="G"]{background:#fff3bf!important;color:#785b0b!important;font-weight:800;border-color:#d8b63e!important}
#tabletDetail.nx118-active select[data-nx118-code="V"]{background:#daf3e3!important;color:#165e3d!important;font-weight:800;border-color:#9ecdb0!important}
#tabletDetail.nx118-active select[data-nx118-code="B"]{background:#f9fafb!important;border-color:#8899a6!important;color:#4b5864!important;font-weight:800}
#tabletDetail.nx118-active .nx118-bottom{display:grid;grid-column:1/-1;grid-template-columns:1fr 1fr;gap:12px;align-items:start;min-width:0}
#tabletDetail.nx118-active .nx118-notes .nx118-grid{grid-template-columns:1fr}
#tabletDetail.nx118-active #tabletSheetForm>.tablet-sheet-bar{position:fixed!important;z-index:45!important;bottom:0!important;left:0!important;right:0!important;top:auto!important;width:100%!important;max-width:none!important;background:#fff!important;border-top:1px solid #cbd9e7!important;box-shadow:0 -4px 16px #16375b22;padding:9px 18px max(9px,env(safe-area-inset-bottom))!important;margin:0!important;display:flex!important;flex-direction:row-reverse;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;border-radius:0!important}
#tabletDetail.nx118-active #tabletSheetForm>.tablet-sheet-bar>.actions{display:flex;justify-content:flex-end;align-items:center;gap:8px;margin:0!important;flex-wrap:wrap}
#tabletDetail.nx118-active #tabletSheetForm>.tablet-sheet-bar>.actions .btn{min-height:49px;min-width:108px;padding:11px 14px;font-weight:850;border-radius:9px}
#tabletDetail.nx118-active #tabletSaveSheet{background:#ffd626!important;color:#17314c!important;border-color:#d9b500!important}
#tabletDetail.nx118-active #tabletCloseSheet{background:#0b2d57!important;color:#fff!important;border-color:#0b2d57!important}
#tabletDetail.nx118-active #tabletPrintSheet{background:#edf4fc!important;color:#153956!important;border-color:#cddced!important}
#tabletDetail.nx118-active #tabletSheetForm>.tablet-sheet-bar>.muted{margin:0!important;max-width:360px;flex:1;min-width:140px;font-size:11px}
#tabletDetail.nx118-active #tabletSheetMsg{flex:1 1 100%;max-height:85px;overflow:auto;order:-1;margin:0!important}
#tabletDetail.nx118-active[data-nx118-status=CHIUSO] #tabletSheetForm>.tablet-sheet-bar>.muted{display:none!important}
#tabletDetail.nx118-active #tabletSheetMsg:empty{display:none!important}
#tabletDetail.nx118-active #tabletSheetMsg>*{margin:0!important;padding:5px 9px!important;font-size:12px}
@media(max-width:850px){#tabletDetail.nx118-active>.pad{padding-inline:7px!important}#tabletDetail.nx118-active .nx118-body{padding:10px}#tabletDetail.nx118-active .nx118-quick{gap:4px;padding:6px}#tabletDetail.nx118-active .nx118-quick button{font-size:12px;padding:8px 7px}#tabletDetail.nx118-active .nx118-grid.nx118-code{grid-template-columns:1fr}#tabletDetail.nx118-active .nx118-grid.nx118-km{grid-template-columns:1fr 1fr}#tabletDetail.nx118-active .nx118-km .field:last-child{grid-column:1/-1}#tabletDetail.nx118-active #tabletSheetPanel>.stats .stat b{font-size:17px!important}#tabletDetail.nx118-active .nx118-card h3{font-size:14px;padding:10px}}
@media(max-width:610px){#tabletDetail.nx118-active .nx118-board,#tabletDetail.nx118-active .nx118-bottom{grid-template-columns:1fr}#tabletDetail.nx118-active #tabletSheetPanel>.stats{grid-template-columns:1fr 1fr}#tabletDetail.nx118-active .nx118-grid.nx118-code{grid-template-columns:1fr 1fr}#tabletDetail.nx118-active .nx118-code .field:last-child{grid-column:1/-1}#tabletDetail.nx118-active #tabletSheetForm>.tablet-sheet-bar>.muted{display:none!important}#tabletDetail.nx118-active #tabletSheetForm>.tablet-sheet-bar{padding:7px 7px max(7px,env(safe-area-inset-bottom))!important}#tabletDetail.nx118-active #tabletSheetForm>.tablet-sheet-bar>.actions{width:100%;flex-wrap:nowrap}#tabletDetail.nx118-active #tabletSheetForm>.tablet-sheet-bar>.actions .btn{flex:1;min-width:0;padding:9px 5px;font-size:12px}#tabletDetail.nx118-active .nx118-quick button{flex:0 0 auto}}
@media print{#tabletDetail.nx118-active .nx118-quick,#tabletDetail.nx118-active #tabletSheetForm>.tablet-sheet-bar{display:none!important}#tabletDetail.nx118-active .nx118-card{break-inside:avoid}#tabletDetail.nx118-active>.pad{padding-bottom:0!important}}
`;
 const style=document.createElement('style');style.id='nexus-tablet-118-restyle-style';style.textContent=css;document.head.append(style);
 let state=null,queued=false,failed=false;
 const node=(tag,className,text)=>{const n=document.createElement(tag);if(className)n.className=className;if(text!==undefined)n.textContent=text;return n};
 const timeFields=['ora_partenza_servizio','ora_arrivo_destinazione','ora_ripartenza','ora_arrivo_dea','ora_operativita','ora_arrivo_sede'];
 const crewIds=['tablet118Driver','tablet118Leader','tablet118Rescuer','tablet118Second'];
 const get=k=>form.querySelector('[data-ts-field="'+k+'"]');
 const field=el=>el?.closest('.field');
 const norm=s=>String(s||'').trim().toUpperCase();
 function eligible(){
  try{
   return typeof prof!=='undefined'&&prof?.ruolo==='TABLET'&&typeof tabletMezzo!=='undefined'&&['07','09'].includes(String(tabletMezzo))&&typeof tabletCurrentSheet!=='undefined'&&tabletCurrentSheet&&String(tabletCurrentSheet.mezzo)===String(tabletMezzo)&&norm(tabletCurrentSheet.tipo_servizio)==='118'&&typeof tabletCurrentService!=='undefined'&&!tabletCurrentService&&
    !app.classList.contains('hidden')&&!detail.classList.contains('hidden')&&!panel.classList.contains('hidden')&&!route.classList.contains('hidden');
  }catch(_){return false}
 }
 function mount(){
  const initialGrid=field(get('numero_scheda_118'))?.parentElement,crewGrid=$('tablet118CrewFields'),generic=$('tabletGenericOperationalFields'),noteField=field(get('annotazioni')||app.querySelector('[data-ts-field="annotazioni"]')),bar=form.querySelector('.tablet-sheet-bar')||app.querySelector('.tablet-sheet-bar'),stats=panel.querySelector(':scope > .stats'),msg=$('tabletSheetMsg');
  const routeFields=['tablet118From','tablet118Load','tablet118Dest','tablet118Return'].map(id=>field($(id)));
  const checks=['trasportato_da_msa','trasportato_da_elisoccorso'].map(k=>field(get(k)));
  const outcomes=['esito_intervento_118','esito_intervento_118_note','rifiuto_trasporto_documentazione'].map(k=>field(get(k)));
  const invio=['colore','patologia','luogo'].map(k=>field(get('codice_invio_'+k)));
  const rientro=['colore','patologia','luogo'].map(k=>field(get('codice_rientro_'+k)));
  const km=[field(get('km_partenza')),field(get('km_arrivo')),field($('tabletKmTotal'))];
  const times=timeFields.map(k=>field(get(k)));
  const crew=crewIds.map(id=>field($(id))),scheme=field(get('numero_scheda_118'));
  // Detect any changed source layout and leave the original page intact rather than hiding unknown controls.
  const every=[scheme,...times,...km,...routeFields,...checks,...outcomes,...invio,...rientro,...crew,noteField];
  if(!initialGrid||!crewGrid||!generic||!bar||!stats||!msg||every.some(x=>!x||!app.contains(x))||!app.contains(bar)||!bar.contains($('tabletSaveSheet'))||!bar.contains($('tabletCloseSheet'))||!bar.contains($('tabletPrintSheet'))||new Set(every).size!==every.length)return false;
  const routeInputs=[...route.querySelectorAll('input,select,textarea')];
  const routeMoved=[...routeFields,...checks,...outcomes,...invio,...rientro];
  if(routeInputs.some(x=>!routeMoved.some(f=>f.contains(x))))return false;
  // Ensure the only fields left in the original first grid are the three existing hidden non-118 ones.
  const allowedLeft=new Set(['ora_carico_paziente','inizio_fermo','fine_fermo']);
  if([...initialGrid.querySelectorAll('input,select,textarea')].some(x=>!every.some(f=>f.contains(x))&&!allowedLeft.has(x.dataset.tsField)))return false;
  state={moves:[],old:[],created:[],board:null,nav:null,progress:null,lastSheet:null,resize:null};
  try{
   const move=(n,to)=>{const mark=document.createComment('nexus-118-original');n.parentNode.insertBefore(mark,n);state.moves.push({n,mark});to.append(n)};
   const hideOld=n=>{if(n){n.classList.add('nx118-old');state.old.push(n)}};
   const add=(n,to)=>{to.append(n);state.created.push(n);return n};
   const card=(id,title,number,cls='')=>{
    const c=node('section','nx118-card '+cls);c.id='nx118-'+id;
    const h=node('h3');h.append(node('span','',number),document.createTextNode(title));c.append(h);
    const body=node('div','nx118-body');c.append(body);
    return {c,body};
   };
   const grid=(body,cls='')=>{const g=node('div','nx118-grid '+cls);body.append(g);return g};
   const paragraph=(body,text)=>body.append(node('p','nx118-helper',text));
   const nav=node('nav','nx118-quick');nav.setAttribute('aria-label','Sezioni foglio viaggio 118');
   const board=node('div','nx118-board');board.dataset.build=build;form.prepend(nav,board);state.created.push(nav,board);state.nav=nav;state.board=board;
   const left=node('div','nx118-column'),right=node('div','nx118-column'),bottom=node('div','nx118-bottom');board.append(left,right,bottom);
   const mission=card('mission','Identificazione intervento','01');left.append(mission.c);move(scheme,grid(mission.body));
   const metadata=node('div','nx118-meta'),vehicle=node('div'),day=node('div');
   vehicle.append(node('small','','Mezzo'),node('b','','—'));day.append(node('small','','Data servizio'),node('b','','—'));metadata.append(vehicle,day);mission.body.append(metadata);state.vehicle=vehicle.querySelector('b');state.day=day.querySelector('b');
   const dispatch=card('invio','Codice di invio','I','nx118-dispatch');left.append(dispatch.c);paragraph(dispatch.body,'Codice assegnato alla partenza dell’intervento.');let g=grid(dispatch.body,'nx118-code');invio.forEach(f=>move(f,g));
   const path=card('percorso','Percorso intervento','03');left.append(path.c);g=grid(path.body);routeFields.forEach(f=>move(f,g));
   const timing=card('orari','Orari effettivi','02');right.append(timing.c);paragraph(timing.body,'Registra gli orari reali dell’intervento.');g=grid(timing.body,'nx118-time');times.forEach(f=>move(f,g));
   const operators=card('equipaggio','Equipaggio','04');right.append(operators.c);g=grid(operators.body);crew.forEach(f=>move(f,g));
   const other=card('altro-mezzo','Trasportato da altro mezzo','+');right.append(other.c);paragraph(other.body,'Seleziona la voce corrispondente al trasporto effettuato da un altro mezzo.');g=grid(other.body,'nx118-transport');checks.forEach(f=>move(f,g));
   const outcome=card('esito','Esito dell’intervento 118','!');right.append(outcome.c);
   paragraph(outcome.body,'Se il paziente rifiuta il trasporto, seleziona la voce dedicata. Mantieni gli orari e i chilometri effettivi.');
   g=grid(outcome.body,'nx118-outcome');outcomes.forEach(f=>move(f,g));
   const close=card('rientro','Rientro e chilometri','05','nx118-return');bottom.append(close.c);g=grid(close.body,'nx118-km');km.forEach(f=>move(f,g));
   close.body.append(node('div','nx118-subhead','Codice di rientro'));paragraph(close.body,'Compila il codice di rientro solo quando previsto.');g=grid(close.body,'nx118-code');rientro.forEach(f=>move(f,g));
   const notes=card('note','Annotazioni di servizio','✎','nx118-notes');bottom.append(notes.c);
   const noteInput=noteField.querySelector('[data-ts-field="annotazioni"]');
   // Legacy markup placed notes outside the form, so the existing open handler
   // did not load them in that case. Display the current sheet's persisted notes,
   // never a value left behind by a different service.
   if(!form.contains(noteInput)){
    state.originalNote={el:noteInput,value:noteInput.value,disabled:noteInput.disabled};
    noteInput.value=String(tabletCurrentSheet.annotazioni??'');
    noteInput.disabled=norm(tabletCurrentSheet.stato)==='CHIUSO';
   }
   move(noteField,grid(notes.body));
   paragraph(notes.body,'Prima di chiudere verifica i dati inseriti. Salva dati lascia il foglio aperto.');
   [['01 Missione',mission.c],['02 Orari',timing.c],['03 Percorso',path.c],['04 Equipaggio',operators.c],['Esito 118',outcome.c],['05 Rientro / KM',close.c]].forEach(([label,target],index)=>{
    const b=node('button','',label);b.type='button';b.setAttribute('aria-current',index===0?'true':'false');b.addEventListener('click',()=>{nav.querySelectorAll('button').forEach(x=>x.setAttribute('aria-current',String(x===b)));target.scrollIntoView({behavior:'smooth',block:'start'});});nav.append(b);
   });
   const stat=node('div','stat');stat.append(node('small','','Dati principali'));state.progress=node('b','','0 / 4');stat.append(state.progress);const meter=node('div','nx118-meter');state.meter=node('i');meter.append(state.meter);stat.append(meter);add(stat,stats);
   hideOld(initialGrid);hideOld(initialGrid.previousElementSibling?.classList.contains('tablet-section-title')?initialGrid.previousElementSibling:null);
   hideOld(crewGrid);hideOld(generic.previousElementSibling?.classList.contains('tablet-section-title')?generic.previousElementSibling:null);
   // Before moving, capture the original notes grid and its heading from its saved location.
   const noteMark=state.moves.find(m=>m.n===noteField)?.mark;
   const noteGrid=noteMark?.parentElement;hideOld(noteGrid);hideOld(noteGrid?.previousElementSibling?.classList.contains('tablet-section-title')?noteGrid.previousElementSibling:null);
   const oldNotice=[...panel.children].find(n=>n.classList.contains('notice')&&n.textContent.includes('Sequenza operativa'));hideOld(oldNotice);
   // The installed markup can end the form prematurely after the 118 route.
   // In this direct 118 view only, restore the original submit bar into its intended form.
   // Notes and four crew controls above are also native nodes; no duplicates or replacement handlers.
   if(!form.contains(bar))move(bar,form);
   move(msg,bar);
   detail.classList.add('nx118-active');
   if(window.ResizeObserver){state.resize=new ResizeObserver(()=>{if(state)detail.style.setProperty('--nx118-footer-height',Math.ceil(bar.getBoundingClientRect().height)+'px')});state.resize.observe(bar)}
   update();return true;
  }catch(e){unmount();console.warn('NEXUS 118: grafica originale mantenuta',e);return false}
 }
 function unmount(){
  if(!state)return;
  detail.classList.remove('nx118-active');state.resize?.disconnect();detail.style.removeProperty('--nx118-footer-height');delete detail.dataset.nx118Status;
  for(const {n,mark} of [...state.moves].reverse()){if(mark.parentNode){mark.parentNode.insertBefore(n,mark);mark.remove()}}
  state.old.forEach(n=>n.classList.remove('nx118-old'));
  if(state.originalNote){state.originalNote.el.value=state.originalNote.value;state.originalNote.el.disabled=state.originalNote.disabled;}
  state.created.forEach(n=>n.remove());
  for(const field of form.querySelectorAll('[data-nx118-code]'))delete field.dataset.nx118Code;
  if($('tabletSheetState'))delete $('tabletSheetState').dataset.nx118State;
  state=null;
 }
 function update(){
  if(!state||!eligible())return;
  const sheet=tabletCurrentSheet;
  const filled=[get('numero_scheda_118'),$('tablet118Driver'),$('tablet118Leader'),get('km_arrivo')].filter(el=>String(el?.value||'').trim()!=='').length;
  state.progress.textContent=filled+' / 4';state.progress.title='Numero scheda, autista, capo servizio e KM rientro compilati. Indicatore informativo, non controllo di chiusura.';
  state.meter.style.width=(filled*25)+'%';
  state.vehicle.textContent=String(sheet.mezzo||'—');
  const date=String(sheet.data_servizio||'').slice(0,10);state.day.textContent=/^\d{4}-\d{2}-\d{2}$/.test(date)?date.split('-').reverse().join('/'):'—';
  detail.dataset.nx118Status=norm(sheet.stato);if($('tabletSheetState'))$('tabletSheetState').dataset.nx118State=norm(sheet.stato);
  ['codice_invio_colore','codice_rientro_colore'].forEach(k=>{const el=get(k);if(el)el.dataset.nx118Code=el.value;});
  if(state.lastSheet!==String(sheet.id||'')){state.lastSheet=String(sheet.id||'');state.nav.querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-current',String(i===0)));}
 }
 function sync(){
  queued=false;
  if(!eligible()){unmount();failed=false;return}
  if(!state&&!failed){failed=!mount()}
  if(state)update();
 }
 function queue(){if(!queued){queued=true;Promise.resolve().then(sync)}}
 [app,detail,panel,route].forEach(n=>new MutationObserver(queue).observe(n,{attributes:true,attributeFilter:['class']}));
 for(const id of ['tabletSheetTitle','tabletSheetNumber','tabletSheetVehicle','tabletSheetState']){const el=$(id);if(el)new MutationObserver(queue).observe(el,{childList:true,characterData:true,subtree:true});}
 form.addEventListener('input',update);form.addEventListener('change',update);
 queue();
})();

/* NEXUS Mobile: restyling dei fogli ordinari su 06/07/08/09.
 * Riutilizza i controlli, gli eventi e le funzioni native. I blocchi pertinenti
 * al servizio tornano nel form originale affinché il salvataggio li legga.
 * Il 118, il gestionale e la creazione immediata restano fuori da questo ambito. */
(function(){
 'use strict';
 const $=id=>document.getElementById(id);
 const form=$('tabletSheetForm'),panel=$('tabletSheetPanel'),detail=$('tabletDetail'),app=$('tabletApp'),route=$('tablet118RouteSection');
 if(!form||!panel||!detail||!app||!route||!window.MutationObserver)return;
 const css=`
#tabletDetail.nxord-active{--nxord-line:#d7e3ef;--nxord-blue:#0b2d57;--nxord-yellow:#ffd626;color:#20354b;background:#edf3f9}
#tabletDetail.nxord-active>.hero{background:linear-gradient(115deg,#0b2d57,#1a4c80)!important;color:white!important;border-bottom:4px solid #ffd626}
#tabletDetail.nxord-active>.hero h2,#tabletDetail.nxord-active>.hero p{color:white!important}
#tabletDetail.nxord-active>.hero>.actions>div:first-child{padding-left:55px;min-height:46px;background:url('/gestionale-croce-gialla/icons/icon-192-v6.png') no-repeat left center/43px auto}
#tabletDetail.nxord-active>.pad{padding:10px 12px calc(var(--nxord-footer-height,112px) + 22px)}
#tabletDetail.nxord-active #tabletServiceData{padding:12px 14px;margin:6px 0!important;background:white;border:1px solid var(--nxord-line);border-radius:12px}
#tabletDetail.nxord-active #tabletServiceData h3{margin:0 0 8px;font-size:15px;color:#0b2d57}
#tabletDetail.nxord-active #tabletServiceData .tablet-fields{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px}
#tabletDetail.nxord-active #tabletServiceData .field{margin:0!important;min-width:0}
#tabletDetail.nxord-active #tabletServiceData .field .notice{padding:7px 9px;overflow-wrap:anywhere}
#tabletDetail.nxord-active #tabletActionBar:empty{display:none!important}
#tabletDetail.nxord-active #tabletSheetPanel{padding:0!important;margin:12px 0!important;border:0!important;background:transparent!important;overflow:visible!important}
#tabletDetail.nxord-active #tabletSheetTitle{position:absolute!important;width:1px!important;height:1px!important;overflow:hidden!important;clip-path:inset(50%);white-space:nowrap;margin:0!important}
#tabletDetail.nxord-active #tabletSheetPanel>.stats{display:grid!important;grid-template-columns:1.55fr .65fr .85fr;gap:8px;margin:9px 0 12px!important}
#tabletDetail.nxord-active #tabletSheetPanel>.stats .stat{padding:10px 12px!important;min-width:0;display:block;background:white!important;border:1px solid var(--nxord-line)!important;border-radius:11px;box-shadow:0 2px 6px #1835530b}
#tabletDetail.nxord-active #tabletSheetPanel>.stats .stat:first-child{border-left:5px solid #ffd626!important}
#tabletDetail.nxord-active #tabletSheetPanel>.stats .stat small{display:block;color:#60748a;font-size:11px;font-weight:800;letter-spacing:.25px}
#tabletDetail.nxord-active #tabletSheetPanel>.stats .stat b{display:block;color:#0b2d57;font-size:20px!important;white-space:normal;overflow-wrap:anywhere}
#tabletDetail.nxord-active[data-nxord-status=APERTO] #tabletSheetState{color:#16673e;background:#e6f4ea;padding:3px 6px;border-radius:6px;display:inline-block!important}
#tabletDetail.nxord-active[data-nxord-status=CHIUSO] #tabletSheetState{color:#405571;background:#e6edf6;padding:3px 6px;border-radius:6px;display:inline-block!important}
#tabletDetail.nxord-active #tabletSheetPanel>.notice{padding:9px 12px;font-size:12px;margin:8px 0}
#tabletDetail.nxord-active .nxord-old{display:none!important}
#tabletDetail.nxord-active #tabletSheetForm{overflow:visible!important;display:block!important;padding:0!important}
#tabletDetail.nxord-active .nxord-nav{display:flex;align-items:center;gap:7px;position:sticky;top:0;z-index:25;padding:9px;background:#f8fbff;border:1px solid #d5e1ec;border-radius:12px;box-shadow:0 3px 12px #112d5120;margin:11px 0 14px;overflow-x:auto}
#tabletDetail.nxord-active .nxord-nav button{flex:1 0 auto;padding:10px 9px;min-height:45px;background:white;border:1px solid #c5d5e5;border-radius:9px;color:#0b2d57;font-weight:750;font-size:13px;white-space:nowrap;cursor:pointer}
#tabletDetail.nxord-active .nxord-nav button[aria-current=true]{background:#0b2d57;color:white;border-color:#0b2d57}
#tabletDetail.nxord-active .nxord-board{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px;align-items:start}
#tabletDetail.nxord-active .nxord-col{min-width:0;display:flex;flex-direction:column;gap:12px}
#tabletDetail.nxord-active .nxord-card{background:white;border:1px solid #d7e3ef;border-radius:14px;box-shadow:0 3px 10px #12385a0b;overflow:hidden;scroll-margin-top:94px;min-width:0}
#tabletDetail.nxord-active .nxord-card>h3{margin:0!important;padding:11px 13px;background:#174779;color:white!important;font-weight:800;font-size:16px;line-height:1.35;display:flex;align-items:center;gap:8px}
#tabletDetail.nxord-active .nxord-card>h3 span{display:inline-flex;align-items:center;justify-content:center;min-width:27px;height:27px;border-radius:7px;background:#ffffff25;font-weight:850;font-size:12px}
#tabletDetail.nxord-active .nxord-card.nxord-km>h3{background:#22604c}
#tabletDetail.nxord-active .nxord-card.nxord-payment>h3{background:#0b2d57;border-bottom:4px solid #ffd626}
#tabletDetail.nxord-active .nxord-body{padding:13px}
#tabletDetail.nxord-active .nxord-grid,#tabletDetail.nxord-active .nxord-body .tablet-fields:not(.hidden){display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:0!important;align-items:start}
#tabletDetail.nxord-active #nxord-note .nxord-grid{grid-template-columns:1fr}
#tabletDetail.nxord-active .nxord-grid.nxord-km-grid{grid-template-columns:repeat(3,minmax(0,1fr))}
#tabletDetail.nxord-active .nxord-card .field{margin:0!important;min-width:0!important;width:100%;max-width:none!important}
#tabletDetail.nxord-active .nxord-card .field label{color:#36516e!important;font-weight:750!important;font-size:12px!important;line-height:1.35;margin:0 0 5px}
#tabletDetail.nxord-active .nxord-card .field input:not([type=checkbox]),#tabletDetail.nxord-active .nxord-card .field select,#tabletDetail.nxord-active .nxord-card .field textarea{width:100%;min-width:0;min-height:47px;font:inherit;font-size:15px!important;border:1px solid #bccee0!important;padding:10px 9px!important;border-radius:9px!important;background:white;color:#203a54!important}
#tabletDetail.nxord-active .nxord-card .field :disabled{background:#edf3f9!important;color:#425870!important;opacity:1}
#tabletDetail.nxord-active .nxord-card .field textarea{min-height:104px;resize:vertical}
#tabletDetail.nxord-active .nxord-card .field input:focus,#tabletDetail.nxord-active .nxord-card .field select:focus,#tabletDetail.nxord-active .nxord-card .field textarea:focus{outline:2px solid #2571b9;outline-offset:1px}
#tabletDetail.nxord-active .nxord-time .field{border-left:3px solid #a6c3df;padding-left:9px}
#tabletDetail.nxord-active .nxord-time input{font-size:17px!important;font-weight:750}
#tabletDetail.nxord-active #tabletKmTotal{background:#e8f1fa!important;font-weight:850;color:#134778!important}
#tabletDetail.nxord-active [data-ts-field=km_arrivo],#tabletDetail.nxord-active [data-ts-field=importo_inserito]{border:2px solid #e6bb0a!important;background:#fffdf0;font-weight:800;font-size:17px!important}
#tabletDetail.nxord-active .nxord-body>.notice,#tabletDetail.nxord-active .nxord-body>div>.notice{margin:0 0 10px;padding:8px 10px;font-size:12px;overflow-wrap:anywhere}
#tabletDetail.nxord-active .nxord-body .tablet-section-title{font-size:15px!important;color:#174779!important;margin:15px 0 9px!important}
#tabletDetail.nxord-active .nxord-body .btn{min-height:44px}
#tabletDetail.nxord-active .nxord-card input[type=checkbox]{width:21px!important;height:21px!important;accent-color:#0b2d57;flex:none}
#tabletDetail.nxord-active #tabletPrivacyPanel{max-width:100%;overflow:auto}
#tabletDetail.nxord-active #tabletPrivacySignatureCanvas{max-width:100%;touch-action:none!important}
#tabletDetail.nxord-active #tabletReceiptSection .actions{flex-wrap:wrap}
#tabletDetail.nxord-active #tabletSheetForm>.tablet-sheet-bar{position:fixed!important;z-index:45!important;bottom:0!important;left:0!important;right:0!important;top:auto!important;width:100%!important;max-width:none!important;background:#fff!important;border-top:1px solid #cbd9e7!important;box-shadow:0 -4px 16px #16375b22;padding:9px 18px max(9px,env(safe-area-inset-bottom))!important;margin:0!important;display:flex!important;flex-direction:row-reverse;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;border-radius:0!important}
#tabletDetail.nxord-active #tabletSheetForm>.tablet-sheet-bar>.actions{display:flex;justify-content:flex-end;align-items:center;gap:8px;margin:0!important;flex-wrap:wrap}
#tabletDetail.nxord-active #tabletSheetForm>.tablet-sheet-bar>.actions .btn{min-height:49px;min-width:105px;padding:11px 14px;font-weight:850;border-radius:9px}
#tabletDetail.nxord-active #tabletSaveSheet{background:#ffd626!important;color:#17314c!important;border-color:#d9b500!important}
#tabletDetail.nxord-active #tabletCloseSheet{background:#0b2d57!important;color:#fff!important;border-color:#0b2d57!important}
#tabletDetail.nxord-active #tabletPrintSheet{background:#edf4fc!important;color:#153956!important;border-color:#cddced!important}
#tabletDetail.nxord-active #tabletSheetForm>.tablet-sheet-bar>.muted{margin:0!important;max-width:360px;flex:1;min-width:140px;font-size:11px}
#tabletDetail.nxord-active[data-nxord-status=CHIUSO] #tabletSheetForm>.tablet-sheet-bar>.muted{display:none!important}
#tabletDetail.nxord-active #tabletSheetMsg{flex:1 1 100%;max-height:85px;overflow:auto;order:-1;margin:0!important}
#tabletDetail.nxord-active #tabletSheetMsg:empty{display:none!important}
#tabletDetail.nxord-active #tabletSheetMsg>*{margin:0!important;padding:5px 9px!important;font-size:12px}
@media(max-width:850px){#tabletDetail.nxord-active>.pad{padding-inline:7px!important}#tabletDetail.nxord-active .nxord-body{padding:10px}#tabletDetail.nxord-active .nxord-nav{gap:4px;padding:6px}#tabletDetail.nxord-active .nxord-nav button{font-size:12px;padding:8px 7px}#tabletDetail.nxord-active .nxord-grid.nxord-km-grid{grid-template-columns:1fr 1fr}#tabletDetail.nxord-active .nxord-km-grid .field:last-child{grid-column:1/-1}#tabletDetail.nxord-active #tabletSheetPanel>.stats .stat b{font-size:17px!important}}
@media(max-width:700px){#tabletDetail.nxord-active .nxord-board{grid-template-columns:1fr}#tabletDetail.nxord-active #tabletServiceData .tablet-fields{grid-template-columns:1fr 1fr}#tabletDetail.nxord-active .nxord-grid.nxord-km-grid{grid-template-columns:repeat(3,minmax(0,1fr))}#tabletDetail.nxord-active .nxord-km-grid .field:last-child{grid-column:auto}#tabletDetail.nxord-active #tabletSheetForm>.tablet-sheet-bar>.muted{display:none!important}#tabletDetail.nxord-active #tabletSheetForm>.tablet-sheet-bar{padding:7px 7px max(7px,env(safe-area-inset-bottom))!important}#tabletDetail.nxord-active #tabletSheetForm>.tablet-sheet-bar>.actions{width:100%;flex-wrap:nowrap}#tabletDetail.nxord-active #tabletSheetForm>.tablet-sheet-bar>.actions .btn{flex:1;min-width:0;padding:9px 5px;font-size:12px}#tabletDetail.nxord-active .nxord-nav button{flex:0 0 auto}}
@media(max-width:420px){#tabletDetail.nxord-active #tabletSheetPanel>.stats{grid-template-columns:1fr 1fr}#tabletDetail.nxord-active #tabletSheetPanel>.stats .stat:first-child{grid-column:1/-1}#tabletDetail.nxord-active .nxord-grid.nxord-km-grid{grid-template-columns:1fr 1fr}#tabletDetail.nxord-active .nxord-km-grid .field:last-child{grid-column:1/-1}}
@media print{#tabletDetail.nxord-active .nxord-nav,#tabletDetail.nxord-active #tabletSheetForm>.tablet-sheet-bar{display:none!important}#tabletDetail.nxord-active>.pad{padding-bottom:0!important}}
`;
 const style=document.createElement('style');style.id='nexus-tablet-ordinary-style';style.textContent=css;document.head.append(style);
 let state=null,queued=false,failed=false;
 const node=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
 const field=el=>el?.closest('.field');
 const get=k=>app.querySelector('[data-ts-field="'+k+'"]');
 const norm=s=>String(s||'').trim().toUpperCase();
 function eligible(){
  try{
   const f=tabletCurrentSheet,t=tabletCurrentService?.tipo_servizio||f?.tipo_servizio;
   return prof?.ruolo==='TABLET'&&['06','07','08','09'].includes(String(tabletMezzo))&&f&&String(f.mezzo)===String(tabletMezzo)&&['APERTO','CHIUSO'].includes(norm(f.stato))&&!!t&&!tabletIs118Type(t)&&!tabletIs118Type(f.tipo_servizio)&&!app.classList.contains('hidden')&&!detail.classList.contains('hidden')&&!panel.classList.contains('hidden')&&route.classList.contains('hidden')&&!detail.classList.contains('nx118-active');
  }catch(_){return false}
 }
 function mount(){
  const timeKeys=['ora_partenza_servizio','ora_carico_paziente','ora_arrivo_destinazione','ora_ripartenza','ora_operativita','ora_arrivo_sede','inizio_fermo','fine_fermo'];
  const times=timeKeys.map(k=>field(get(k))),km=[field(get('km_partenza')),field(get('km_arrivo')),field($('tabletKmTotal'))];
  const initial=times[0]?.parentElement,crew=$('tabletGenericOperationalFields'),note=field(get('annotazioni')),patient=$('tabletPatientEditSection'),billing=$('tabletBillingSection'),payment=$('tabletServicePaymentSection'),bar=app.querySelector('.tablet-sheet-bar'),msg=$('tabletSheetMsg');
  const required=[...times,...km,initial,crew,note,patient,billing,payment,bar,msg];
  if(required.some(n=>!n||!detail.contains(n))||!bar.contains($('tabletSaveSheet'))||!bar.contains($('tabletCloseSheet'))||!bar.contains($('tabletPrintSheet'))||!payment.contains(get('importo_inserito')))return false;
  const known=new Set(['numero_scheda_118','ora_arrivo_dea']);
  if([...initial.querySelectorAll('input,select,textarea')].some(x=>![...times,...km].some(n=>n.contains(x))&&!known.has(x.dataset.tsField)))return false;
  state={moves:[],created:[],old:[],resize:null,owners:new Set()};
  try{
   const move=(n,to)=>{
    for(const el of [n,...n.querySelectorAll('input,select,textarea,button')])if(el.form===form)state.owners.add(el);
    const mark=document.createComment('nexus-ordinary-original');n.parentNode.insertBefore(mark,n);state.moves.push({n,mark});to.append(n);
   };
   const hide=n=>{if(n){n.classList.add('nxord-old');state.old.push(n)}};
   const oldHeading=n=>n?.previousElementSibling?.classList.contains('tablet-section-title')?n.previousElementSibling:null;
   const nav=node('nav','nxord-nav');nav.setAttribute('aria-label','Sezioni foglio viaggio ordinario');
   const board=node('div','nxord-board');board.dataset.build='20261223-ordinary-v1';
   form.prepend(nav,board);state.created.push(nav,board);
   const left=node('div','nxord-col'),right=node('div','nxord-col');board.append(left,right);
   const card=(id,title,num,col,extra='')=>{
    const c=node('section','nxord-card '+extra),h=node('h3'),body=node('div','nxord-body');
    c.id='nxord-'+id;h.append(node('span','',num),document.createTextNode(title));c.append(h,body);col.append(c);return {c,body};
   };
   const grid=(body,cl='')=>{const x=node('div','nxord-grid '+cl);body.append(x);return x};
   const link=(label,target)=>{const b=node('button','',label);b.type='button';b.addEventListener('click',()=>{nav.querySelectorAll('button').forEach(x=>x.setAttribute('aria-current',String(x===b)));target.scrollIntoView({behavior:'smooth',block:'start'});});nav.append(b)};
   const hours=card('orari','Orari effettivi','01',left);let g=grid(hours.body,'nxord-time');times.forEach(f=>move(f,g));link('01 Orari',hours.c);
   const distance=card('km','Chilometri','02',left,'nxord-km');g=grid(distance.body,'nxord-km-grid');km.forEach(f=>move(f,g));link('02 KM',distance.c);
   const operators=card('equipaggio','Equipaggio','03',left);hide(oldHeading(crew));move(crew,operators.body);link('03 Equipaggio',operators.c);
   // Monta solo i blocchi pertinenti; quelli nascosti per eventi/interni
   // rimangono nella posizione originale e non entrano nel payload di salvataggio.
   if(!patient.classList.contains('hidden')){
    const p=card('paziente','Paziente, destinazione e privacy','04',right);
    hide(patient.querySelector(':scope > h3'));move(patient,p.body);link('04 Paziente / privacy',p.c);
    // L'archivio può aprirsi direttamente dal 118 o da un altro paziente.
    // Nessuna anteprima o tratto di firma della scheda precedente deve restare visibile.
    if(norm(tabletCurrentSheet.stato)==='CHIUSO'){
     const f=tabletCurrentSheet;
     $('tabletPrivacyPanel')?.classList.add('hidden');
     tabletPrivacyClearCanvas();
     tabletPrivacySignatureStatusUI();
     void tabletPrivacyLoadSavedSignature();
     if($('tabletPrivacyWhen'))$('tabletPrivacyWhen').textContent=f.privacy_informativa_resa?'Informativa registrata'+(f.privacy_informativa_resa_il?' il '+new Date(f.privacy_informativa_resa_il).toLocaleString('it-IT'):'')+'.':'Informativa non ancora registrata come resa.';
     if($('tabletPrivacySignatureWhen'))$('tabletPrivacySignatureWhen').textContent=f.privacy_firma_stato==='FIRMATO'?'Firma registrata'+(f.privacy_firma_il?' il '+new Date(f.privacy_firma_il).toLocaleString('it-IT'):'')+'.':f.privacy_firma_stato==='IMPOSSIBILITATO'?'Paziente registrato come impossibilitato a firmare.':'Firma non ancora registrata.';
    }
   }
   if(!billing.classList.contains('hidden')){
    const b=card('fatturazione','Dati per fatturazione','04',right);
    hide(billing.querySelector(':scope > h3'));move(billing,b.body);link('04 Fatturazione',b.c);
   }
   const pay=card('importo','Importo e ricevuta','05',right,'nxord-payment');hide(payment.querySelector(':scope > h3'));move(payment,pay.body);link('05 Importo',pay.c);
   const notes=card('note','Annotazioni di servizio','06',left);
   const noteGrid=note.parentElement;hide(oldHeading(noteGrid));
   // L'uscita dal layout 118 può ripristinare il vecchio valore del nodo.
   // Il nuovo foglio deve sempre mostrare le annotazioni della propria riga.
   const noteInput=note.querySelector('[data-ts-field=annotazioni]');
   if(noteInput){noteInput.value=String(tabletCurrentSheet.annotazioni??'');noteInput.disabled=norm(tabletCurrentSheet.stato)==='CHIUSO'}
   move(note,grid(notes.body));hide(noteGrid);link('06 Note',notes.c);
   hide(oldHeading(initial));hide(initial);
   if(!form.contains(bar))move(bar,form);
   move(msg,bar);
   detail.classList.add('nxord-active');
   if(window.ResizeObserver){state.resize=new ResizeObserver(()=>{if(state)detail.style.setProperty('--nxord-footer-height',Math.ceil(bar.getBoundingClientRect().height)+'px')});state.resize.observe(bar)}
   nav.querySelector('button')?.setAttribute('aria-current','true');
   update();return true;
  }catch(e){unmount();console.warn('NEXUS ordinari: grafica originale mantenuta',e);return false}
 }
 function unmount(){
  if(!state)return;
  detail.classList.remove('nxord-active');delete detail.dataset.nxordStatus;detail.style.removeProperty('--nxord-footer-height');state.resize?.disconnect();
  for(const {n,mark} of [...state.moves].reverse()){if(mark.parentNode){mark.parentNode.insertBefore(n,mark);mark.remove()}}
  state.old.forEach(n=>n.classList.remove('nxord-old'));
  state.created.forEach(n=>n.remove());
  // Il parser HTML può associare controlli esterni al form tramite il puntatore
  // del form. Il riposizionamento può annullarlo: ripristina l'associazione.
  for(const el of state.owners)if(el.form!==form&&!el.hasAttribute('form'))el.setAttribute('form',form.id);
  state=null;
 }
 function update(){
  if(!state||!eligible())return;
  detail.dataset.nxordStatus=norm(tabletCurrentSheet.stato);
 }
 function sync(){
  queued=false;
  if(!eligible()){unmount();failed=false;return}
  if(!state&&!failed)failed=!mount();
  if(state)update();
 }
 function queue(){if(!queued){queued=true;Promise.resolve().then(sync)}}
 // L'originale configura la visibilità prima dell'idratazione dei dati.
 // Smonta sincronicamente prima di passare al 118 o ad altro servizio:
 // il layout 118 ritrova sempre i controlli nella posizione originale.
 const configure=tabletConfigureTimeFields;
 tabletConfigureTimeFields=function(is118){unmount();failed=false;const result=configure.apply(this,arguments);queue();return result};
 [app,detail,panel,route,$('tabletPatientEditSection'),$('tabletBillingSection')].filter(Boolean).forEach(n=>new MutationObserver(queue).observe(n,{attributes:true,attributeFilter:['class']}));
 for(const id of ['tabletSheetTitle','tabletSheetNumber','tabletSheetVehicle','tabletSheetState']){const el=$(id);if(el)new MutationObserver(queue).observe(el,{childList:true,characterData:true,subtree:true})}
 queue();
})();
