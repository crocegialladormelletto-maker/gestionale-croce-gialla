/* NEXUS: nuova interfaccia amministrativa. Solo presentazione dei moduli già esistenti.
   Non sostituisce campi, listener, form, permessi, chiamate al database o RPC. */
(() => {
  'use strict';
  const tabs = [
    ['generale','Generale','#297ac0'],
    ['varie','Varie','#168a74'],
    ['paziente','Paziente','#7b68bc'],
    ['servizio','Servizio','#337eb0'],
    ['stato','Stato servizio','#168a74'],
    ['contabilita','Contabilità','#dfb20d'],
    ['note','Note servizio','#d28145']
  ];
  const byId = id => document.getElementById(id);
  const scopes = [];
  const serviceTypes = Object.freeze(['Dimissione','Trasferimento','Visita','Day Hospital','Ricovero','Assistenza manifestazione','Servizio interno','Servizio Penitenziaria','Altro']);
  const norm = x => String(x || '').trim().toUpperCase();
  const isEventType = x => norm(x).includes('ASSISTENZA') && (norm(x).includes('MANIFESTAZION') || norm(x)==='ASSISTENZA');
  // Presentation only; accounting/payment state never determines this indicator.
  function operationalTone(op, management, crewKnown, crewComplete){
    op=norm(op); management=norm(management);
    if([op,management].some(x=>['ANNULLATO','CANCELLATO'].includes(x)))return ['neutral','Annullato'];
    if([op,management].some(x=>['COMPLETATO','TERMINATO','DA CONTABILIZZARE','CONTABILIZZATO','CHIUSO'].includes(x)))return ['green','Completato'];
    if([op,management].includes('IN CORSO'))return ['yellow','In corso'];
    if([op,management].includes('PRESO IN CARICO'))return ['yellow','Preso in carico'];
    if(![op,management].some(x=>['DA ESEGUIRE','DA ASSEGNARE','EQUIPAGGIO INCOMPLETO','ASSEGNATO','CONFERMATO','PROGRAMMATO','DA CONFERMARE','BOZZA','CREATO'].includes(x)))return ['neutral','Stato da verificare'];
    if(crewKnown===true)return crewComplete?['blue','Assegnato']:['red','Equipaggio da completare'];
    return ['neutral','Programmato · equipaggio da verificare'];
  }
  function crewComplete(service,crew){
    if(!service||!Array.isArray(crew))return false;
    const min=Number(service.equipaggio_minimo)>0?Number(service.equipaggio_minimo):(String(service.mezzo)==='06'?1:2);
    return crew.length>=min && crew.some(x=>x.ruolo==='AUTISTA') &&
      (!service.capo_servizio_obbligatorio||crew.some(x=>x.ruolo==='CAPO_SERVIZIO'));
  }
  // Monitor uses only the existing privacy-filtered snapshot. Today's records
  // have exact crew requirements; weekly records have the DB's calculated status.
  function monitorTone(service){
    if(!service)return ['neutral','Stato da verificare'];
    const state=norm(service.stato);
    const known=Array.isArray(service.equipaggio)&&service.equipaggio_minimo!=null&&
      Number(service.equipaggio_minimo)>0&&typeof service.capo_servizio_obbligatorio==='boolean';
    if(known)return operationalTone('',state,true,crewComplete(service,service.equipaggio));
    if(['CONFERMATO','ASSEGNATO'].includes(state))return ['blue','Assegnato'];
    if(['DA ASSEGNARE','EQUIPAGGIO INCOMPLETO'].includes(state))return ['red','Equipaggio da completare'];
    return operationalTone('',state,false,false);
  }
  window.NexusOperational = Object.freeze({monitorTone});
  const paint = (element, tone) => {
    if(element.dataset.nxTone!==tone[0])element.dataset.nxTone=tone[0];
    if(element.textContent!==tone[1])element.textContent=tone[1];
  };
  // Production: the new workspace is the default for authorized administrators.
  // The classic workspace remains available for the current browser session.
  let enabled = true;
  const authorized = () => document.body.classList.contains('cge-role-amministrazione') &&
    !document.body.classList.contains('cge-role-centralino') &&
    !!byId('app') && !byId('app').classList.contains('hidden');

  // Do not assume a section's order: identify it by an existing, unique field.
  const findSection = (scope, id) => {
    const field = byId(id);
    const section = field?.closest('.section');
    // Some financial sub-sections are nested. The mapped section must be in this scope.
    return section && scope.contains(section) ? section : null;
  };
  const make = (tag, cls, text) => {
    const el = document.createElement(tag); if (cls) el.className = cls;
    if (text) el.textContent = text; return el;
  };
  // Group only the eligible candidates already supplied by qualifiedPeople().
  // Keep the original select, option values, role filtering and save handler.
  const crewOptionOrder = new WeakMap();
  function syncCrewGroups(on){
    const select=byId('dCrewPerson');
    if(!select)return;
    const groups=Array.from(select.children).filter(el=>el.matches('optgroup[data-nx-crew-group]'));
    const options=Array.from(select.options);
    const chosen=select.value;
    if(!on){
      if(!groups.length)return;
      options.sort((a,b)=>(crewOptionOrder.get(a)??0)-(crewOptionOrder.get(b)??0));
      select.replaceChildren(...options);select.value=chosen;return;
    }
    if(groups.length||!options.some(o=>o.value))return;
    const records=typeof people!=='undefined'&&Array.isArray(people)?people:[];
    if(!records.length)return;
    const personByBadge=new Map(records.map(p=>[String(p.badge),p]));
    const buckets=new Map([['Dipendenti',[]],['Volontari',[]],['Altri operatori',[]]]);
    const placeholders=[];
    options.forEach((option,i)=>{
      crewOptionOrder.set(option,i);
      if(!option.value){placeholders.push(option);return;}
      const p=personByBadge.get(option.value);
      const label=p?.dipendente===true||p?.dipendente==='true'?'Dipendenti':
        p?.dipendente===false||p?.dipendente==='false'?'Volontari':'Altri operatori';
      buckets.get(label).push(option);
    });
    const children=[...placeholders];
    for(const [label,items] of buckets){
      if(!items.length)continue;
      const group=document.createElement('optgroup');group.label=label;
      group.dataset.nxCrewGroup='true';group.append(...items);children.push(group);
    }
    select.replaceChildren(...children);select.value=chosen;
  }
  const specs = {
    new: [
      ['d','generale servizio',true],
      ['newMultiDateToggle','varie servizio'],
      ['presaServizio','generale varie'],
      ['pn','paziente',true],
      ['eventRefName','paziente varie'],
      ['lp','generale servizio',true],
      ['newSediaMotorizzata','varie note'],
      ['newFreeService','contabilita note'],
      ['newServiceAttachments','varie note'],
    ],
    serviceDetail: [
      ['dRecordedOperator','generale stato'],
      ['dTake','stato'],
      ['dDocumentType','contabilita'],
      ['ddate','generale servizio',true],
      ['dPresaServizio','generale varie'],
      ['dpn','paziente'],
      ['dEventRefName','paziente varie'],
      ['dBillName','contabilita'],
      ['dlp','generale servizio',true],
      ['dSediaMotorizzata','varie note'],
      ['dAmount','contabilita'],
      ['dNotes','note'],
      ['dAttachmentFile','varie note'],
      ['dCrewRole','servizio'],
      ['dFoglioNumero','servizio contabilita'],
      ['dHistory','stato']
    ]
  };
  const style = make('style');
  style.id = 'nexus-service-beta-css';
  style.textContent = `
    .nx-beta-toolbar{padding:10px 14px;background:#eaf1f8;border-bottom:1px solid #c9d9e8;display:flex;align-items:center;gap:12px;flex-wrap:wrap}
    .nx-beta-toolbar[hidden],.nx-beta-tabs[hidden],.nx-beta-hint[hidden]{display:none!important}
    .nx-beta-toggle{border:1px solid #b89a0d;border-radius:8px;padding:9px 13px;background:#ffcf24;color:#12375d;font-weight:800;cursor:pointer}
    .nx-beta-toolbar .nx-beta-caption{font-size:12px;color:#45617c;font-weight:600}
    .nx-beta-indicator{display:inline-flex;align-items:center;gap:6px;border:1px solid #c9d8e6;border-radius:20px;padding:5px 9px;background:#fff;color:#274966;font-size:12px;font-weight:750;line-height:1.25;white-space:normal}
    .nx-beta-indicator:before{content:"";display:inline-block;width:11px;height:11px;min-width:11px;border-radius:50%;background:var(--nx-signal,#94a3b8);box-shadow:0 0 0 2px #ffffff,0 0 0 3px #dce5ee}
    .nx-beta-indicator[data-nx-tone="red"]{--nx-signal:#d92d20;color:#a91e19;background:#fff1f0}
    .nx-beta-indicator[data-nx-tone="yellow"]{--nx-signal:#e9b400;color:#725400;background:#fff9de}
    .nx-beta-indicator[data-nx-tone="green"]{--nx-signal:#168647;color:#146039;background:#e8f7ed}
    .nx-beta-indicator[data-nx-tone="blue"]{--nx-signal:#2563eb;color:#174eae;background:#eaf2ff}
    .nx-beta-indicator[data-nx-tone="neutral"]{--nx-signal:#94a3b8;color:#526477;background:#f4f6f9}
    .nx-beta-toolbar>.nx-beta-indicator{margin-left:auto}
    .monitor-status[data-nx-monitor-tone="red"],.monitor-week-status[data-nx-monitor-tone="red"]{background:#fff1f0;color:#a91e19;border-color:#d92d20}
    .monitor-status[data-nx-monitor-tone="blue"],.monitor-week-status[data-nx-monitor-tone="blue"]{background:#eaf2ff;color:#174eae;border-color:#2563eb}
    .monitor-status[data-nx-monitor-tone="yellow"],.monitor-week-status[data-nx-monitor-tone="yellow"]{background:#fff9de;color:#725400;border-color:#ca9800}
    .monitor-status[data-nx-monitor-tone="green"],.monitor-week-status[data-nx-monitor-tone="green"]{background:#e8f7ed;color:#146039;border-color:#168647}
    .monitor-status[data-nx-monitor-tone="neutral"],.monitor-week-status[data-nx-monitor-tone="neutral"]{background:#f4f6f9;color:#526477;border-color:#94a3b8}
    .monitor-status[data-nx-monitor-tone],.monitor-week-status[data-nx-monitor-tone]{border-width:1px;border-style:solid;border-left-width:7px;line-height:1.2}
    .monitor-week-status{display:inline-block;margin-top:5px;padding:4px 7px;border-radius:6px;font-size:12px;font-weight:800}
    .monitor-service[data-nx-monitor-tone="red"]{border-left-color:#d92d20}
    .monitor-service[data-nx-monitor-tone="blue"]{border-left-color:#2563eb}
    .monitor-service[data-nx-monitor-tone="yellow"]{border-left-color:#ca9800}
    .monitor-service[data-nx-monitor-tone="green"]{border-left-color:#168647}
    .monitor-service[data-nx-monitor-tone="neutral"]{border-left-color:#94a3b8}
    .nx-beta-indicator[hidden],body:not(.nx-beta-status-on) .nx-beta-indicator{display:none!important}
    #calendar .cal-event .nx-beta-indicator{display:flex;width:max-content;max-width:100%;margin-bottom:4px;padding:3px 6px;font-size:11px}
    #calendar .cal-detail-item .nx-beta-indicator{margin:4px 0}
    .nx-beta-mode-control[hidden],.nx-beta-classic-control[hidden]{display:none!important}
    .nx-beta-tabs{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:7px;background:#eaf1f8;padding:0 12px 10px}
    .nx-beta-tab{position:relative;background:#fff;border:1px solid #c7d7e7;border-radius:7px;min-height:44px;padding:9px 6px;font-weight:700;color:#254761;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .nx-beta-tab::before{content:"";height:3px;position:absolute;left:8px;right:8px;top:0;border-radius:0 0 3px 3px;background:var(--nx-accent)}
    .nx-beta-tab[aria-selected="true"]{background:#12375d;color:white;border-color:#12375d}
    .nx-beta-tab[aria-selected="true"]::before{background:#ffcf24;left:0;right:0;height:4px}
    .nx-beta-hint{margin:10px 14px;border:1px solid #d5e0eb;background:#f4f8fc;border-left:4px solid #dfb20d;border-radius:7px;padding:10px 13px;font-size:13px;color:#234661}
    .nx-beta-on [data-nx-beta-filtered="true"]{display:none!important}
    .nx-beta-on .pad{background:#edf3f9;padding:16px}
    .nx-beta-on #form,.nx-beta-on #detailForm{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:start}
    .nx-beta-on #form>*,.nx-beta-on #detailForm>*{grid-column:1/-1;min-width:0}
    /* Place related cards side by side instead of leaving an empty half-row.
       Keep the original DOM, form ownership and field names intact. */
    @media(min-width:981px){
      .nx-beta-on:is([data-nx-active-tab="generale"],[data-nx-active-tab="servizio"]) :is(#form,#detailForm)>[data-nx-layout="orari"]{grid-column:1;grid-row:1;align-self:stretch}
      .nx-beta-on:is([data-nx-active-tab="generale"],[data-nx-active-tab="servizio"]) :is(#form,#detailForm)>[data-nx-layout="percorso"]{grid-column:2;grid-row:1;align-self:stretch}
      .nx-beta-on[data-nx-active-tab="generale"] #form>[data-nx-layout="gestionali"]{grid-column:1;grid-row:2;align-self:stretch}
      .nx-beta-on[data-nx-active-tab="generale"] #form>[data-nx-layout="operatore"]{grid-column:2;grid-row:2;align-self:stretch}
    }
    .nx-beta-on :is(#form,#detailForm)>.section[data-nx-layout]{margin-bottom:0}
    .nx-beta-on #form>.section[data-nx-layout="operatore"]{border:1px solid #cddce9;border-top:4px solid #d28145;border-radius:10px;background:#fff;box-shadow:0 2px 6px #12375d0b}
    .nx-beta-on #form>.section[data-nx-layout="operatore"]>.field{max-width:none!important}
    .nx-beta-on[data-nx-active-tab="generale"] #form>.section[data-nx-layout="gestionali"] .grid3{grid-template-columns:1fr}
    .nx-beta-on[data-nx-active-tab="generale"] #form>.section[data-nx-layout="gestionali"] .field{max-width:none!important}
    .nx-beta-on .section[data-nx-beta-group]{margin:0 0 12px;border:1px solid #cddce9;border-radius:10px;border-top:4px solid var(--nx-accent,#297ac0);background:white;box-shadow:0 2px 6px #12375d0b}
    .nx-beta-on .section[data-nx-beta-group]>h3{color:#12375d;font-weight:800}
    .nx-beta-on .section:not(.hidden) input:not([type="checkbox"]):not([type="radio"]),.nx-beta-on .section:not(.hidden) select,.nx-beta-on .section:not(.hidden) textarea{border-color:#b3c5d8;border-radius:6px}
    .nx-beta-on .section.nx-beta-half .grid3,.nx-beta-on .section.nx-beta-half .grid4{grid-template-columns:repeat(2,minmax(0,1fr))}
    .nx-beta-on #form>#newServiceSave,.nx-beta-on #detailForm>.nx-beta-savebar{position:sticky;bottom:8px;z-index:5;justify-self:end;box-shadow:0 3px 13px #12375d23}
    .nx-beta-on #form>#newServiceSave,.nx-beta-on #dSave{background:#ffcf24;color:#12375d;font-weight:850}
    .nx-beta-on #detailForm>.nx-beta-savebar{background:#e8f0f8;border:1px solid #c9d9e8;border-radius:8px;padding:8px}
    .nx-beta-on #fmsg,.nx-beta-on #dSaveMsg{grid-column:1/-1}
    .nx-beta-toolbar button:focus-visible,.nx-beta-tabs button:focus-visible{outline:3px solid #5babed;outline-offset:2px}
    @media(max-width:1050px){.nx-beta-tabs{grid-template-columns:repeat(4,minmax(0,1fr))}}
    @media(max-width:980px){.nx-beta-on #form,.nx-beta-on #detailForm{grid-template-columns:1fr}}
    @media(max-width:760px){.nx-beta-tabs{grid-template-columns:repeat(2,minmax(0,1fr))}}
    @media(max-width:540px){.nx-beta-on .section.nx-beta-half .grid3,.nx-beta-on .section.nx-beta-half .grid4,.nx-beta-on .section.nx-beta-half .grid2{grid-template-columns:1fr}}
  `;
  document.head.append(style);

  function attach(id) {
    const scope = byId(id);
    if (!scope) return;
    const hero = scope.querySelector(':scope > .hero');
    const form = byId(id === 'new' ? 'form' : 'detailForm');
    if (!hero || !form) return;
    // Fail closed on changes in the original form instead of guessing.
    const mapped = specs[id].map(([key, group, half]) => [findSection(scope,key),group,half]);
    if (mapped.some(([el]) => !el) || new Set(mapped.map(([el])=>el)).size !== mapped.length) return;
    const entries = mapped.map(([el,group,half]) => ({el,group:group.split(' '),half}));
    const layoutFields=id==='new'?
      [['d','orari'],['lp','percorso'],['presaServizio','gestionali'],['newOperatorCode','operatore']]:
      [['ddate','orari'],['dlp','percorso'],['dPresaServizio','gestionali']];
    for(const [field,layout] of layoutFields){
      const section=findSection(scope,field);
      if(section?.parentElement===form)section.dataset.nxLayout=layout;
    }
    if (id === 'new') {
      // The note is in the existing financial section. Keep its original DOM
      // node/form owner, showing it independently without moving any inputs.
      const finance = findSection(scope,'newFreeService');
      const note = byId('note')?.closest('.field');
      if (!finance || !note || note.parentElement !== finance) return;
      for (const child of finance.children) {
        if (child === note) entries.push({el:child,group:['note'],half:false});
        else entries.push({el:child,group:['contabilita'],half:false});
      }
    }
    const toolbar = make('div','nx-beta-toolbar'); toolbar.hidden = true;
    const toggle=make('button','nx-beta-toggle','Nuova interfaccia'); toggle.type='button';
    toggle.setAttribute('aria-pressed','false');
    const signal=make('span','nx-beta-indicator');signal.hidden=true;signal.setAttribute('aria-live','polite');
    toolbar.append(toggle,make('span','nx-beta-caption','Stessi dati e comandi di NEXUS'),signal);
    const typeField=byId(id==='new'?'t':'dtype');
    const originalLabel=typeField?.closest('.field')?.querySelector('label');
    const originalLabelText=originalLabel?.textContent;
    // New service already offers the exact nine canonical choices. For existing
    // ordinary services mirror the original input with a select, never renaming
    // or replacing the input read by the established save handler.
    let typeProxy=null;
    if(id==='serviceDetail'&&typeField){
      typeProxy=make('select','nx-beta-mode-control');typeProxy.hidden=true;
      typeProxy.setAttribute('aria-label','Motivo del servizio');
      for(const type of serviceTypes){const o=make('option','',type);o.value=type;typeProxy.append(o)}
      typeField.classList.add('nx-beta-classic-control');typeField.after(typeProxy);
      typeProxy.addEventListener('change',()=>{
        if(!authorized()||!enabled||typeField.disabled||!serviceTypes.includes(typeProxy.value))return;
        typeField.value=typeProxy.value;
        typeField.dispatchEvent(new Event('input',{bubbles:true}));
      });
    }
    const nav=make('div','nx-beta-tabs'); nav.hidden=true; nav.setAttribute('role','tablist'); nav.setAttribute('aria-label','Sezioni del servizio');
    const hints=make('div','nx-beta-hint'); hints.hidden=true; hints.setAttribute('role','status');
    const buttons=tabs.map(([key,label,accent],i) => {
      const b=make('button','nx-beta-tab',label); b.type='button'; b.setAttribute('role','tab');
      b.dataset.nxTab=key; b.style.setProperty('--nx-accent',accent);
      b.addEventListener('click',()=>select(key));
      b.addEventListener('keydown',e=>{
        if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
        e.preventDefault(); const target=e.key==='Home'?0:e.key==='End'?tabs.length-1:(i+(e.key==='ArrowRight'?1:tabs.length-1))%tabs.length;
        select(tabs[target][0]); buttons[target].focus();
      });
      return b;
    });
    nav.append(...buttons); hero.after(toolbar,nav,hints);
    let active='generale', validating=false;
    const savebar=byId('dSave')?.closest('.actions');
    if(id==='serviceDetail'&&savebar)savebar.classList.add('nx-beta-savebar');
    entries.forEach(({el,group,half})=>{
      el.dataset.nxBetaGroup=group.join(' ');
      if(half) el.classList.add('nx-beta-half');
      el.style.setProperty('--nx-accent',tabs.find(t=>t[0]===group[0])?.[2]||'#297ac0');
    });
    const hintsByTab={
      paziente: id==='new'?'Cerca il paziente nell’anagrafica già esistente oppure compila un nuovo paziente e scegli se memorizzarlo.':'Dati del paziente del servizio. Le correzioni dell’anagrafica generale rimangono nella sezione Anagrafica pazienti.',
      contabilita:'Importo e documento amministrativo usano i comandi originali. Registra gli incassi nel Registro Incassi; per un Foglio Viaggio chiuso usa la rettifica contabile prevista.',
      note:'Le note operative esistenti restano destinate agli equipaggi; non inserire dati amministrativi nelle note operative.',
      stato:id==='new'?'La creazione avviene con Salva servizio. Stato e storico saranno disponibili dopo il salvataggio.':'',
      servizio:id==='new'?'Verifica data, orari e disponibilità del mezzo prima di salvare.':''
    };
    function select(key){
      active=key;
      scope.dataset.nxActiveTab=key;
      buttons.forEach(b=>{
        const selected=b.dataset.nxTab===key; b.setAttribute('aria-selected',String(selected)); b.tabIndex=selected?0:-1;
      });
      for(const {el,group} of entries)el.dataset.nxBetaFiltered=String(!group.includes(key));
      const event = isEventType(typeField?.value);
      const patientTab=buttons.find(b=>b.dataset.nxTab==='paziente');
      const patientLabel=event?'Referente':'Paziente';
      if(patientTab.textContent!==patientLabel)patientTab.textContent=patientLabel;
      const hint=key==='paziente'&&event?'Indica il referente della manifestazione. I dati non vengono memorizzati nell’anagrafica pazienti.':key==='varie'&&event&&id==='new'?'Puoi programmare la stessa assistenza su più date e allegare la documentazione.':hintsByTab[key]||'';
      if(hints.textContent!==hint)hints.textContent=hint; hints.hidden=!scope.classList.contains('nx-beta-on')||!hint;
    }
    function sync(){
      const legacy118=id==='serviceDetail'&&/^(118|EMERGENZA(?:\s*118)?)$/i.test(String(typeField?.value||'').trim());
      const allowed=authorized()&&!legacy118;
      toolbar.hidden=!allowed;
      const on=allowed&&enabled;
      scope.classList.toggle('nx-beta-on',on);
      toggle.textContent=on?'← Interfaccia classica':'Nuova interfaccia';
      toggle.setAttribute('aria-pressed',String(on));
      nav.hidden=!on;
      signal.hidden=!on;
      if(originalLabel&&originalLabelText){
        const label=on?'Motivo del servizio'+(id==='new'?' *':''):originalLabelText;
        if(originalLabel.textContent!==label)originalLabel.textContent=label;
      }
      if(typeProxy){
        const canMirror=on&&serviceTypes.includes(typeField.value);
        typeProxy.hidden=!canMirror;typeField.hidden=canMirror;
        typeProxy.disabled=typeField.disabled;
        if(canMirror&&typeProxy.value!==typeField.value)typeProxy.value=typeField.value;
      }
      if(id==='serviceDetail')syncCrewGroups(on);
      refreshSignal();
      select(active);
    }
    function refreshSignal(){
      if(id==='new'){paint(signal,['neutral','Nuovo · da salvare']);return}
      const crew=byId('dCrewList');
      paint(signal,operationalTone(byId('dStatOp')?.textContent,byId('dStatGest')?.textContent,
        crew?.dataset.nxCrewKnown==='true',crew?.dataset.nxCrewComplete==='true'));
    }
    const refreshType=()=>{sync()};
    typeField?.addEventListener('input',refreshType);
    typeField?.addEventListener('change',refreshType);
    const detailObserver=new MutationObserver(refreshType);
    const referent=byId(id==='new'?'newEventContactSection':'detailEventContactSection');
    if(referent)detailObserver.observe(referent,{attributes:true,attributeFilter:['class']});
    if(id==='serviceDetail'){
      for(const name of ['dStatOp','dStatGest','dsubtitle','dCrewList']){
        const node=byId(name);
        if(node)detailObserver.observe(node,{childList:true,subtree:true,attributes:name==='dCrewList',attributeFilter:name==='dCrewList'?['data-nx-crew-known','data-nx-crew-complete']:undefined});
      }
      if(typeField)detailObserver.observe(typeField,{attributes:true,attributeFilter:['disabled']});
      const selector=byId('dCrewPerson');
      if(selector)detailObserver.observe(selector,{childList:true});
    }
    toggle.addEventListener('click',()=>setEnabled(!enabled));
    // Preserve native required/number/email checks and reveal the first field
    // rejected by the browser even when it lives in an inactive tab.
    form.addEventListener('invalid',e=>{
      if(!enabled||!authorized()||validating)return;
      validating=true; queueMicrotask(()=>{validating=false});
      const target=e.target;
      const entry=entries.filter(x=>x.el.contains(target)).pop();
      if(entry&&!entry.group.includes(active))select(entry.group[0]);
    },true);
    scopes.push({sync}); sync();
  }
  function syncStatusClass(){
    const on=enabled&&authorized();
    if(document.body.classList.contains('nx-beta-status-on')!==on)document.body.classList.toggle('nx-beta-status-on',on);
  }
  function setEnabled(on){
    if(on&&!authorized())return;
    enabled=on;
    syncStatusClass();
    scopes.forEach(s=>s.sync());
  }
  function attachCalendar(){
    const scope=byId('calendar'),grid=byId('calGrid'),details=byId('calDayDetails');
    if(!scope||!grid||!details)return;
    const hero=scope.querySelector(':scope > .hero');if(!hero)return;
    const toolbar=make('div','nx-beta-toolbar');toolbar.hidden=true;
    const toggle=make('button','nx-beta-toggle','Semaforo operativo');toggle.type='button';
    const caption=make('span','nx-beta-caption','Lo stato operativo è distinto dal pagamento');
    toolbar.append(toggle,caption);hero.after(toolbar);
    toggle.addEventListener('click',()=>setEnabled(!enabled));
    function indicator(node,tone,prepend){
      let label=node.querySelector(':scope > .nx-beta-indicator');
      if(!label){label=make('span','nx-beta-indicator');if(prepend)node.prepend(label);else node.append(label)}
      paint(label,tone);
    }
    function render(){
      if(!authorized()||!enabled)return;
      // Use the very records already loaded by the current calendar; no new
      // request, no matching on patient names, titles or position.
      const rows=typeof opCalEvents!=='undefined'&&Array.isArray(opCalEvents)?opCalEvents:[];
      const byService=new Map(rows.filter(e=>e.kind==='service'&&e.raw?.id).map(e=>[String(e.raw.id),e.raw]));
      function toneFor(service){
        const known=service.nxCrewKnown===true;
        return operationalTone(service.stato,service.stato_gestionale,known,known&&crewComplete(service,service.assignments));
      }
      for(const button of grid.querySelectorAll('button[data-nx-service-id]')){
        const record=byService.get(button.dataset.nxServiceId);if(record)indicator(button,toneFor(record),true);
      }
      for(const card of details.querySelectorAll('.cal-detail-item.service')){
        const open=card.querySelectorAll('[data-cal-open-service]');
        if(open.length!==1)continue; // Shared transports keep their native presentation.
        const record=byService.get(open[0].dataset.calOpenService);
        if(record)indicator(card,toneFor(record),true);
      }
    }
    function sync(){
      toolbar.hidden=!authorized();
      toggle.textContent=enabled&&authorized()?'← Calendario classico':'Semaforo operativo';
      toggle.setAttribute('aria-pressed',String(enabled&&authorized()));
      render();
    }
    const observer=new MutationObserver(render);
    observer.observe(grid,{childList:true,subtree:true});
    observer.observe(details,{childList:true,subtree:true});
    scopes.push({sync});sync();
  }
  function boot(){
    attach('new');
    attach('serviceDetail');
    attachCalendar();
    // The existing application is responsible for role changes and login.
    // Never unhide admin-only sections or change access permissions.
    const observer=new MutationObserver(()=>{
      syncStatusClass();
      scopes.forEach(s=>s.sync());
    });
    syncStatusClass();
    observer.observe(document.body,{attributes:true,attributeFilter:['class']});
    if(byId('app'))observer.observe(byId('app'),{attributes:true,attributeFilter:['class']});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();
