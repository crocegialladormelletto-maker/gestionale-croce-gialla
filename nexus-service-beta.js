/* NEXUS: prova amministratori. Solo presentazione dei moduli già esistenti.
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
  let enabled = false;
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
    .nx-beta-on #form>.nx-beta-half,.nx-beta-on #detailForm>.nx-beta-half{grid-column:auto}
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
    @media(max-width:760px){.nx-beta-on #form,.nx-beta-on #detailForm{grid-template-columns:1fr}.nx-beta-on #form>.nx-beta-half,.nx-beta-on #detailForm>.nx-beta-half{grid-column:1/-1}.nx-beta-tabs{grid-template-columns:repeat(2,minmax(0,1fr))}}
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
    const toggle=make('button','nx-beta-toggle','Nuova interfaccia – Beta'); toggle.type='button';
    toggle.setAttribute('aria-pressed','false');
    toolbar.append(toggle,make('span','nx-beta-caption','Prova amministratori · stessi dati e comandi di NEXUS'));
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
      buttons.forEach(b=>{
        const selected=b.dataset.nxTab===key; b.setAttribute('aria-selected',String(selected)); b.tabIndex=selected?0:-1;
      });
      for(const {el,group} of entries)el.dataset.nxBetaFiltered=String(!group.includes(key));
      const hint=hintsByTab[key]||'';
      hints.textContent=hint; hints.hidden=!scope.classList.contains('nx-beta-on')||!hint;
    }
    function sync(){
      const allowed=authorized();
      toolbar.hidden=!allowed;
      const on=allowed&&enabled;
      scope.classList.toggle('nx-beta-on',on);
      toggle.textContent=on?'← Interfaccia classica':'Nuova interfaccia – Beta';
      toggle.setAttribute('aria-pressed',String(on));
      nav.hidden=!on;
      select(active);
    }
    toggle.addEventListener('click',()=>{
      if(!authorized())return;
      enabled=!enabled; scopes.forEach(s=>s.sync());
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
  function boot(){
    attach('new');
    attach('serviceDetail');
    // The existing application is responsible for role changes and login.
    // Never unhide admin-only sections or change access permissions.
    const observer=new MutationObserver(()=>{
      if(!authorized())enabled=false;
      scopes.forEach(s=>s.sync());
    });
    observer.observe(document.body,{attributes:true,attributeFilter:['class']});
    if(byId('app'))observer.observe(byId('app'),{attributes:true,attributeFilter:['class']});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();
