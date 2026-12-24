/* NEXUS: interfaccia operativa per Amministrazione e Centralino. Solo presentazione dei moduli già esistenti.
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
  // Stessa interfaccia operativa per entrambi i ruoli già autorizzati.
  // Mantiene i controlli nativi su dati/azioni amministrativi; nessun nuovo permesso.
  let enabled = true;
  const isCentralino = () => document.body.classList.contains('cge-role-centralino') && !document.body.classList.contains('cge-role-amministrazione');
  const authorized = () => {
    const admin=document.body.classList.contains('cge-role-amministrazione'),central=document.body.classList.contains('cge-role-centralino');
    return admin!==central && !!byId('app') && !byId('app').classList.contains('hidden');
  };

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
  const signalStates=[['neutral','Programmato'],['red','Equipaggio da completare'],['blue','Assegnato'],['yellow','In corso'],['green','Completato'],['neutral','Annullato']];
  function statusLegend(){
    const legend=make('div','nx-status-legend');
    for(const tone of signalStates){const item=make('span','nx-beta-indicator');paint(item,tone);legend.append(item)}
    return legend;
  }
  function statusCard(title,variant){
    const card=make('section','nx-status-card '+variant);
    card.append(make('h3','nx-status-head',title));
    const content=make('div','nx-status-content');card.append(content);
    return {card,content};
  }
  function newCrewPanel(form){
    const card=make('div','section');card.dataset.nxLayout='equipaggio';
    card.append(make('h3','','Equipaggio'));
    const grid=make('div','grid2'),coverage=make('div','nx-crew-coverage');
    coverage.setAttribute('role','status');
    const info=make('p','muted');
    const roles=[['AUTISTA','Autista'],['CAPO_SERVIZIO','Capo servizio'],['SOCCORRITORE','Soccorritore'],['SECONDO_SOCCORRITORE','Secondo soccorritore'],['ACCOMPAGNATORE','Accompagnatore (facoltativo)']];
    const picks=roles.map(([role,label],i)=>{
      const field=make('div','field'),select=make('select'),lab=make('label','',label);
      select.id='nxNewCrew'+i;lab.htmlFor=select.id;
      const blank=make('option','','Da assegnare');blank.value='';select.append(blank);
      field.append(lab,select);grid.append(field);return {role,select};
    });
    card.append(grid,coverage,info);card.hidden=true;form.insertBefore(card,byId('newServiceSave'));
    const candidates=role=>typeof qualifiedPeople==='function'?qualifiedPeople(role).filter(p=>!p.stato_anagrafico||norm(p.stato_anagrafico)==='ATTIVO'):[];
    const chosen=()=>picks.filter(x=>x.select.value).map(x=>({ruolo:x.role,badge_personale:x.select.value}));
    const multi=()=>!!byId('newMultiDateToggle')?.checked;
    const mode=()=>authorized()&&enabled&&!!form.closest('#new')?.classList.contains('nx-beta-on');
    const checks=window.NexusCrewChecks?.mountDraft(card,chosen,mode,multi);
    function draftTone(){
      const crew=chosen(),mezzo=byId('m')?.value||'';
      if(multi()||(!mezzo&&!crew.length))return ['neutral','Programmato · da salvare'];
      const complete=!!mezzo&&crewComplete({mezzo,equipaggio_minimo:mezzo==='06'?1:2,capo_servizio_obbligatorio:false},crew);
      return complete?['blue','Equipaggio completo · da salvare']:['red','Equipaggio da completare · da salvare'];
    }
    function refresh(){
      if(!mode())return;
      const disabled=multi();
      const names=chosen();
      for(const {role,select} of picks){
        const prev=disabled?'':select.value;
        const eligible=candidates(role);
        const groups=[['Dipendenti',[]],['Volontari',[]],['Altri operatori',[]]];
        for(const p of eligible){
          const type=p.dipendente===true||p.dipendente==='true'?0:p.dipendente===false||p.dipendente==='false'?1:2;
          groups[type][1].push(p);
        }
        const blank=make('option','','Da assegnare');blank.value='';
        const children=[blank];
        for(const [label,rows] of groups){
          if(!rows.length)continue;
          const group=make('optgroup');group.label=label;
          for(const p of rows){
            const o=make('option','',String(p.nome_completo||p.badge)+' · '+String(p.badge));
            o.value=String(p.badge);o.disabled=names.some(x=>x.ruolo!==role&&x.badge_personale===o.value);group.append(o);
          }
          children.push(group);
        }
        select.replaceChildren(...children);select.value=eligible.some(p=>String(p.badge)===prev)?prev:'';select.disabled=disabled;
      }
      const crew=chosen(),veh=byId('m')?.value||'';
      const min=veh==='06'?1:2;const tone=draftTone();
      coverage.textContent=disabled?'Equipaggi da assegnare separatamente dopo la programmazione':tone[1]+' · '+crew.length+'/'+min+' operatori'+(!veh?' · Seleziona il mezzo':'');
      coverage.dataset.tone=tone[0];
      info.textContent=disabled?'Per più date, assegna gli operatori ai singoli servizi dal calendario.':'Seleziona solo gli operatori abilitati. Le assegnazioni vengono registrate insieme al servizio quando premi Salva servizio.';
      checks?.refresh();
    }
    function collect(){
      if(!mode()||multi())return [];
      const rows=chosen();
      if(new Set(rows.map(r=>r.badge_personale)).size!==rows.length)throw Error('Lo stesso operatore non può essere assegnato a due ruoli.');
      if(rows.some(r=>!candidates(r.ruolo).some(p=>String(p.badge)===r.badge_personale)))throw Error('Uno o più operatori non sono più abilitati. Controlla l’equipaggio.');
      return rows;
    }
    return {card,picks,chosen,mode,draftTone,refresh,collect,clear:()=>{picks.forEach(x=>x.select.value='');refresh()}};
  }
  const specs = {
    new: [
      ['d','generale servizio',true],
      ['newMultiDateToggle','varie servizio'],
      ['presaServizio','generale varie'],
      ['pn','paziente',true],
      ['eventRefName','paziente varie'],
      ['lp','generale',true],
      ['newSediaMotorizzata','varie note'],
      ['newFreeService','contabilita note'],
      ['newServiceAttachments','varie note'],
      ['newOperatorCode','generale'],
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
    .nx-service-summary[hidden],.nx-detail-status-view[hidden],.nx-status-board[hidden],#form>[data-nx-layout="equipaggio"][hidden]{display:none!important}
    .nx-service-summary{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;padding:12px 14px;background:#f4f8fc;border-bottom:1px solid #d5e0eb}
    .nx-summary-item{min-width:0;border-left:3px solid var(--nx-summary-color,#297ac0);padding:3px 9px}
    .nx-summary-label{font-size:11px;text-transform:uppercase;color:#466178;font-weight:650}
    .nx-summary-value{font-size:14px;color:#12375d;font-weight:850;overflow-wrap:anywhere;line-height:1.35}
    .nx-status-board{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-items:start;gap:14px}
    .nx-status-card{border:1px solid #cddce9;border-radius:10px;overflow:hidden;background:#fff}
    .nx-status-head{margin:0!important;padding:12px 14px!important;font-size:16px;background:#e3f5ef;color:#116b58;border-bottom:1px solid #cddce9}
    .nx-status-card.history .nx-status-head{background:#eee9f9;color:#6354a0}
    .nx-status-content{padding:14px}
    .nx-status-current{background:#edf3f9;padding:12px;border:1px solid #c7d7e7;border-radius:7px;display:flex;align-items:center;font-size:15px;margin-bottom:12px}
    .nx-status-current .nx-beta-indicator{font-size:14px}
    .nx-status-legend{display:flex;flex-wrap:wrap;gap:7px;margin:12px 0}
    .nx-status-disabled-actions{display:flex;flex-wrap:wrap;gap:7px}
    .nx-status-disabled-actions button{background:#f2f6fa;color:#7890a5;border:1px solid #d6e0e9;border-radius:6px;padding:10px 12px;font-weight:750}
    .nx-history-empty{border-left:3px solid #9db9d4;background:#f4f8fb;padding:12px;font-size:14px}
    .nx-crew-coverage{padding:10px;margin-top:12px;border-radius:7px;background:#f0f4f8;color:#274966;font-weight:800}
    .nx-crew-coverage[data-tone="red"]{background:#fff1f0;color:#a91e19}
    .nx-crew-coverage[data-tone="blue"]{background:#eaf2ff;color:#174eae}
    .nx-detail-status-view{margin:12px 0}
    #serviceDetail.nx-beta-on[data-nx-active-tab="stato"] #dActions{--nx-accent:#168a74}
    #serviceDetail.nx-beta-on[data-nx-active-tab="stato"] [data-nx-layout="history"]{--nx-accent:#7b68bc}
    @media(min-width:981px){
      #serviceDetail.nx-beta-on[data-nx-active-tab="stato"]>.pad{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;align-items:start}
      #serviceDetail.nx-beta-on[data-nx-active-tab="stato"]>.pad>*{grid-column:1/-1;min-width:0}
      #serviceDetail.nx-beta-on[data-nx-active-tab="stato"]>.pad>#dActions{grid-column:1;grid-row:3}
      #serviceDetail.nx-beta-on[data-nx-active-tab="stato"]>.pad>[data-nx-layout="history"]{grid-column:2;grid-row:3}
    }
    @media(max-width:980px){.nx-status-board{grid-template-columns:1fr}.nx-service-summary{grid-template-columns:repeat(2,minmax(0,1fr))}}
    @media(max-width:500px){.nx-service-summary{grid-template-columns:1fr}}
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
      #new.nx-beta-on[data-nx-active-tab="servizio"] #form>[data-nx-layout="equipaggio"]{grid-column:1;grid-row:1;align-self:stretch}
      #new.nx-beta-on[data-nx-active-tab="servizio"] #form>[data-nx-layout="orari"]{grid-column:2;grid-row:1;align-self:stretch}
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
    const summary=make('div','nx-service-summary');summary.hidden=true;
    const summaryItems=[['Paziente','#297ac0'],['Data / partenza','#dfb20d'],['Destinazione','#168a74'],['Mezzo','#7b68bc']].map(([label,color])=>{
      const item=make('div','nx-summary-item');item.style.setProperty('--nx-summary-color',color);
      const caption=make('div','nx-summary-label',label),value=make('div','nx-summary-value','Da indicare');item.append(caption,value);summary.append(item);return {caption,value};
    });
    const val=key=>byId(key)?.value||'';
    const setText=(el,value)=>{if(el.textContent!==value)el.textContent=value};
    function refreshSummary(){
      if(!authorized()||!enabled)return;
      const fresh=id==='new',event=isEventType(typeField?.value);
      const restricted=norm(typeField?.value).includes('PENITENZIAR')||norm(typeField?.value)==='SERVIZIO INTERNO';
      const person=restricted?'Non previsto':event?val(fresh?'eventRefName':'dEventRefName'):[val(fresh?'pc':'dpc'),val(fresh?'pn':'dpn')].filter(Boolean).join(' ');
      const date=val(fresh?'d':'ddate'),time=val(fresh?'op':'dOp');
      const formatted=date?date.split('-').reverse().join('/'):'';
      const dest=[val(fresh?'strutt':'dstruct'),val(fresh?'dest':'ddest')].filter(Boolean).join(' · ');
      const veh=val(fresh?'m':'dvehicle');
      setText(summaryItems[0].caption,event?'Referente':'Paziente');
      [person||'Da indicare',[formatted,time].filter(Boolean).join(' · ')||'Da indicare',dest||'Da indicare',veh||'Da assegnare'].forEach((value,i)=>setText(summaryItems[i].value,value));
    }
    let draftCrew=null,statusBoard=null,detailStatusView=null,centralSignal=null;
    if(id==='new'){
      draftCrew=newCrewPanel(form);entries.push({el:draftCrew.card,group:['servizio'],half:false});
      statusBoard=make('div','nx-status-board');statusBoard.hidden=true;
      const status=statusCard('● Semaforo operativo','operational'),history=statusCard('● Storico operativo','history');
      const state=make('div','nx-status-current');centralSignal=make('span','nx-beta-indicator');centralSignal.setAttribute('aria-live','polite');state.append(centralSignal);
      const actions=make('div','nx-status-disabled-actions');
      for(const label of ['Avvia servizio','Termina servizio','Annulla servizio']){const b=make('button','',label);b.type='button';b.disabled=true;actions.append(b);}
      status.content.append(make('label','','Stato del servizio'),state,actions,statusLegend(),make('p','muted','I comandi operativi e lo storico effettivo saranno disponibili dopo il salvataggio. Il pagamento resta indipendente.'));
      const empty=make('div','nx-history-empty');empty.append(make('strong','','Nuovo servizio'),make('p','muted','Nessuna registrazione ancora effettuata.'));history.content.append(empty);
      statusBoard.append(status.card,history.card);form.insertBefore(statusBoard,byId('newServiceSave'));entries.push({el:statusBoard,group:['stato'],half:false});
      window.NexusNewCrew=Object.freeze({collect:draftCrew.collect,mode:draftCrew.mode,selectGeneral:()=>{if(draftCrew.mode())select('generale')},selectService:()=>{if(draftCrew.mode())select('servizio')}});
    }else{
      const actions=byId('dActions'),history=findSection(scope,'dHistory');
      if(actions){
        detailStatusView=make('div','nx-detail-status-view');detailStatusView.hidden=true;
        const state=make('div','nx-status-current');centralSignal=make('span','nx-beta-indicator');centralSignal.setAttribute('aria-live','polite');state.append(centralSignal);
        detailStatusView.append(state,statusLegend());
        actions.querySelector('h3')?.after(detailStatusView);
      }
      if(history)history.dataset.nxLayout='history';
      window.NexusShowSavedCrew=()=>{if(scope.classList.contains('nx-beta-on'))select('servizio')};
    }
    nav.append(...buttons); hero.after(toolbar,summary,nav,hints);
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
      stato:'',
      servizio:id==='new'?'Scegli mezzo, orari ed equipaggio prima del salvataggio.':''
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
      const tariffTab=buttons.find(b=>b.dataset.nxTab==='contabilita');
      const tariffLabel=isCentralino()?'Tariffa':'Contabilità';
      if(tariffTab.textContent!==tariffLabel)tariffTab.textContent=tariffLabel;
      if(statusBoard)statusBoard.hidden=!scope.classList.contains('nx-beta-on')||key!=='stato';
      if(detailStatusView)detailStatusView.hidden=!scope.classList.contains('nx-beta-on')||key!=='stato';
      if(draftCrew&&scope.classList.contains('nx-beta-on'))draftCrew.refresh();
      refreshSummary();
      refreshSignal();
      const hint=key==='contabilita'&&isCentralino()?'Tariffe e importi del servizio secondo i permessi già previsti. Emissione e registrazione contabile restano riservate all’Amministrazione.':key==='paziente'&&event?'Indica il referente della manifestazione. I dati non vengono memorizzati nell’anagrafica pazienti.':key==='varie'&&event&&id==='new'?'Puoi programmare la stessa assistenza su più date e allegare la documentazione.':hintsByTab[key]||'';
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
      summary.hidden=!on;
      if(draftCrew)draftCrew.card.hidden=!on;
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
      const crew=byId('dCrewList');
      const tone=id==='new'?(draftCrew?.draftTone()||['neutral','Programmato · da salvare']):operationalTone(byId('dStatOp')?.textContent,byId('dStatGest')?.textContent,crew?.dataset.nxCrewKnown==='true',crew?.dataset.nxCrewComplete==='true');
      paint(signal,tone);if(centralSignal)paint(centralSignal,tone);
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
    scope.addEventListener('input',()=>{refreshSummary();refreshSignal()});
    scope.addEventListener('change',()=>{if(draftCrew&&scope.classList.contains('nx-beta-on'))draftCrew.refresh();refreshSummary();refreshSignal()});
    scope.addEventListener('click',()=>queueMicrotask(refreshSummary));
    if(draftCrew){
      form.addEventListener('reset',()=>queueMicrotask(()=>{draftCrew.clear();refreshSummary();refreshSignal()}));
      new MutationObserver(()=>{if(!scope.classList.contains('hidden')&&draftCrew.mode()){draftCrew.refresh();refreshSummary();refreshSignal()}}).observe(scope,{attributes:true,attributeFilter:['class']});
    }
    toggle.addEventListener('click',()=>{
      if(enabled&&draftCrew?.chosen().length){
        if(!confirm('Passando alla schermata classica verranno azzerate le assegnazioni non ancora salvate. Continuare?'))return;
        draftCrew.clear();
      }
      setEnabled(!enabled);
    });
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
