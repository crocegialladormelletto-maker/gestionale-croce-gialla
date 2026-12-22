/* NEXUS · Segnalazioni checklist. Uses the caller's existing authenticated Supabase client. */
(function(root){
  'use strict';
  const TABLE='checklist_anomalie', BUCKET='checklist-anomalie-foto', PAGE=25;
  const statuses={APERTA:'Aperta',PRESA_IN_CARICO:'Presa in carico',CHIUSA:'Chiusa'};
  const categories={MEZZI:'Mezzi',MATERIALE_SANITARIO:'Materiale sanitario',DA_VERIFICARE:'Da verificare'};
  const validVehicle=/^0[789]$/, validUUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const css=`
  .nx-anomaly-root{color:#172033}.nx-anomaly-root h2{color:#0b2d57;margin:0;font-size:1.35rem}
  .nx-anomaly-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap;border-bottom:3px solid #ffd21c;padding:12px 0}
  .nx-anomaly-filters,.nx-anomaly-actions,.nx-anomaly-pagination{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:12px 0}
  .nx-anomaly-root label{display:flex;gap:5px;flex-direction:column;font-size:.86rem;font-weight:700;color:#0b2d57}
  .nx-anomaly-root select,.nx-anomaly-root textarea,.nx-anomaly-root input[type=file]{font:inherit;border:1px solid #bfd0e1;border-radius:8px;padding:8px;max-width:100%;background:#fff;color:#172033}
  .nx-anomaly-root button{font:inherit;font-weight:700;min-height:44px;border:1px solid #c5d2e0;border-radius:8px;padding:8px 11px;background:#fff;color:#0b2d57;cursor:pointer}
  .nx-anomaly-root button.nx-anomaly-primary{background:#0b2d57;color:white;border-color:#0b2d57}.nx-anomaly-root button:disabled{opacity:.55;cursor:not-allowed}
  .nx-anomaly-list{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,360px),1fr));gap:10px}
  .nx-anomaly-card{border:1px solid #dbe3eb;border-left:5px solid #ec7049;border-radius:10px;background:#fff;padding:12px;min-width:0}
  .nx-anomaly-card[data-stato=PRESA_IN_CARICO]{border-left-color:#e4a300}.nx-anomaly-card[data-stato=CHIUSA]{border-left-color:#168654}
  .nx-anomaly-card h3{margin:0 0 7px;font-size:1.05rem;overflow-wrap:anywhere}.nx-anomaly-card p{margin:7px 0;overflow-wrap:anywhere;white-space:pre-wrap}
  .nx-anomaly-meta{font-size:.84rem;color:#596777}.nx-anomaly-badges{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}
  .nx-anomaly-badge{border-radius:8px;background:#edf3f9;padding:5px 8px;font-size:.78rem;font-weight:800}.nx-anomaly-badge.nx-anomaly-esito{background:#fff0e2;color:#8b3514}
  .nx-anomaly-photo{border-top:1px solid #e3eaf1;margin-top:8px;padding-top:8px}
  .nx-anomaly-photo form{display:grid;gap:6px;margin-top:8px}.nx-anomaly-photo form label[for]{display:block}
  .nx-anomaly-photo img{max-width:100%;max-height:300px;object-fit:contain;display:block;margin:10px auto;border-radius:8px}
  .nx-anomaly-root [hidden]{display:none!important}.nx-anomaly-status{font-size:.9rem;min-height:1.4em;margin:8px 0}.nx-anomaly-status[data-error=true]{color:#a41b16}
  .nx-anomaly-nota textarea{resize:vertical;min-height:60px;width:100%;box-sizing:border-box}
  .nx-anomaly-root details{border:1px solid #dae2eb;border-radius:8px;padding:8px}.nx-anomaly-root summary{cursor:pointer;color:#0b2d57;font-weight:700}
  `;
  const el=(tag,cls,val)=>{const a=document.createElement(tag);if(cls)a.className=cls;if(val!==undefined)a.textContent=String(val);return a};
  const action=(text,handler,primary=false)=>{const b=el('button',primary?'nx-anomaly-primary':'',text);b.type='button';b.addEventListener('click',handler);return b};
  const option=(value,label)=>{const o=el('option','',label);o.value=value;return o};
  const field=(title,child)=>{const label=el('label','',title);label.append(child);return label};
  const msg=(n,text,error=false)=>{n.textContent=text;n.dataset.error=String(error)};
  const safePath=r=>{if(!validVehicle.test(String(r.mezzo))||!validUUID.test(String(r.id)))throw Error('Segnalazione non valida');return r.mezzo+'/'+r.id+'/foto.jpg'};
  function dateLabel(d){const m=String(d||'').match(/^(\d{4})-(\d{2})-(\d{2})$/);return m?m[3]+'/'+m[2]+'/'+m[1]:String(d||'—')}
  function clockLabel(d){return String(d||'').slice(0,5)}
  function instantLabel(d){if(!d)return '—';try{return new Date(d).toLocaleString('it-IT',{timeZone:'Europe/Rome'})}catch(_){return '—'}}
  function formatKey(k){return String(k||'').replace('||',' · ')}
  async function jpeg(file){
    if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Scegli una foto JPEG, PNG o WebP.');
    if(file.size>20*1024*1024)throw Error('La foto supera 20 MB: scegline una più piccola.');
    let image,url;
    try{
      if(typeof createImageBitmap==='function')image=await createImageBitmap(file);
      else {
        url=URL.createObjectURL(file);
        image=await new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>no(Error('Foto non leggibile.'));i.src=url});
      }
      const w=image.width||image.naturalWidth,h=image.height||image.naturalHeight;
      if(!w||!h)throw Error('Foto non leggibile.');
      const factor=Math.min(1,1600/Math.max(w,h)),canvas=document.createElement('canvas');
      canvas.width=Math.max(1,Math.round(w*factor));canvas.height=Math.max(1,Math.round(h*factor));
      const ctx=canvas.getContext('2d');if(!ctx)throw Error('Impossibile elaborare la foto.');
      ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
      const blob=await new Promise((ok,no)=>canvas.toBlob(x=>x?ok(x):no(Error('Impossibile elaborare la foto.')),'image/jpeg',.84));
      if(blob.type!=='image/jpeg'||blob.size>5*1024*1024)throw Error('Foto troppo grande o formato non valido.');
      return blob;
    }finally{if(image&&typeof image.close==='function')image.close();if(url)URL.revokeObjectURL(url)}
  }
  function mount({client,container,access}){
    if(!client||!container)throw Error('Client o contenitore mancante.');
    const admin=access?.ruolo==='AMMINISTRATORE'&&access.attivo!==false;
    const central=access?.ruolo==='CENTRALINO'&&access.attivo!==false;
    const tablet=access?.ruolo==='TABLET'&&access.attivo!==false&&validVehicle.test(String(access.mezzo));
    if(!document.getElementById('nx-anomaly-css')){const style=el('style');style.id='nx-anomaly-css';style.textContent=css;document.head.append(style)}
    const panel=el('div','nx-anomaly-root');container.replaceChildren(panel);
    const top=el('div','nx-anomaly-head'),intro=el('div'),heading=el('h2','','Segnalazioni checklist');
    intro.append(heading,el('div','nx-anomaly-meta','Anomalie dei nuovi controlli salvati • gestione interna'));
    const refreshButton=action('Aggiorna',()=>refresh());top.append(intro,refreshButton);panel.append(top);
    const filters=el('div','nx-anomaly-filters'),state=el('select'),veh=el('select'),cat=el('select');
    [['ATTIVE','Da gestire'],['APERTA','Aperte'],['PRESA_IN_CARICO','Prese in carico'],['CHIUSA','Chiuse'],['TUTTE','Tutte']].forEach(o=>state.append(option(...o)));
    [['','Tutti i mezzi'],['07','07'],['08','08'],['09','09']].forEach(o=>veh.append(option(...o)));
    [['','Tutte le categorie'],...Object.entries(categories)].forEach(o=>cat.append(option(...o)));
    filters.append(field('Stato',state));if(!tablet)filters.append(field('Mezzo',veh));filters.append(field('Categoria',cat));
    if(tablet)veh.value=String(access.mezzo);
    const linked=el('div','nx-anomaly-meta'),clearLink=action('Mostra tutte le checklist',()=>clearChecklist());clearLink.hidden=true;
    filters.append(clearLink);panel.append(filters,linked);
    const status=el('div','nx-anomaly-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
    const list=el('div','nx-anomaly-list'),pagination=el('div','nx-anomaly-pagination');
    const prev=action('← Precedente',()=>{if(page>0){page--;refresh()}}),next=action('Successiva →',()=>{page++;refresh()});
    const pageLabel=el('span','nx-anomaly-meta');pagination.append(prev,pageLabel,next);panel.append(status,list,pagination);
    let page=0,request=0,checklistId=null,urls=new Set();
    function cleanUrls(){urls.forEach(x=>URL.revokeObjectURL(x));urls.clear()}
    function clearChecklist(){checklistId=null;state.value='ATTIVE';page=0;return refresh()}
    function showChecklist(id){if(!validUUID.test(String(id||'')))return clearChecklist();checklistId=String(id);state.value='TUTTE';cat.value='';if(!tablet)veh.value='';page=0;return refresh()}
    [state,veh,cat].forEach(s=>s.addEventListener('change',()=>{page=0;refresh()}));
    async function refresh(){
      const seq=++request;cleanUrls();list.replaceChildren();prev.disabled=true;next.disabled=true;
      linked.textContent=checklistId?'Mostro solo le segnalazioni della checklist selezionata.':'';
      clearLink.hidden=!checklistId;
      if(!admin&&!central&&!tablet){msg(status,'Non autorizzato alla consultazione delle segnalazioni.',true);return}
      refreshButton.disabled=true;msg(status,'Caricamento segnalazioni in corso…');
      try{
        let q=client.from(TABLE).select('id,checklist_id,mezzo,data_controllo,ora_controllo,compilatore,chiave_controllo,categoria,esito,nota,creato_il,stato,presa_in_carico_il,chiusa_il,nota_risoluzione',{count:'exact'});
        if(checklistId)q=q.eq('checklist_id',checklistId);
        if(tablet||veh.value)q=q.eq('mezzo',tablet?String(access.mezzo):veh.value);
        if(state.value==='ATTIVE')q=q.in('stato',['APERTA','PRESA_IN_CARICO']);else if(state.value!=='TUTTE')q=q.eq('stato',state.value);
        if(cat.value)q=q.eq('categoria',cat.value);
        const {data,error,count}=await q.order('creato_il',{ascending:false}).order('id',{ascending:false}).range(page*PAGE,page*PAGE+PAGE-1);
        if(seq!==request)return;if(error)throw error;
        const rows=Array.isArray(data)?data:[],total=Number.isInteger(count)?count:null;
        if(!rows.length&&page>0){page--;return refresh()}
        if(!rows.length)msg(status,'Nessuna segnalazione trovata con questi filtri.');
        else msg(status,total===null?'Segnalazioni visualizzate: '+rows.length:'Segnalazioni trovate: '+total);
        rows.forEach(r=>list.append(card(r,seq)));
        prev.disabled=page===0;next.disabled=total===null?rows.length<PAGE:(page+1)*PAGE>=total;pageLabel.textContent='Pagina '+(page+1)+(total!==null?' di '+Math.max(1,Math.ceil(total/PAGE)):'');
      }catch(e){if(seq===request)msg(status,'Segnalazioni non disponibili. Verifica la connessione o i permessi e riprova.',true)}
      finally{if(seq===request)refreshButton.disabled=false}
    }
    function card(r,seq){
      const a=el('article','nx-anomaly-card');a.dataset.stato=r.stato;
      a.append(el('h3','',formatKey(r.chiave_controllo)),el('div','nx-anomaly-meta','Mezzo '+r.mezzo+' · '+dateLabel(r.data_controllo)+' '+clockLabel(r.ora_controllo)+' · '+(r.compilatore||'—')));
      const badges=el('div','nx-anomaly-badges');badges.append(el('span','nx-anomaly-badge nx-anomaly-esito',r.esito),el('span','nx-anomaly-badge',categories[r.categoria]||categories.DA_VERIFICARE),el('span','nx-anomaly-badge',statuses[r.stato]||'Da verificare'));a.append(badges);
      a.append(el('p','','Nota del controllo: '+(r.nota||'—')));
      if(r.presa_in_carico_il)a.append(el('p','nx-anomaly-meta','Presa in carico: '+instantLabel(r.presa_in_carico_il)));
      if(r.chiusa_il)a.append(el('p','nx-anomaly-meta','Chiusa: '+instantLabel(r.chiusa_il)),el('p','','Risoluzione: '+(r.nota_risoluzione||'—')));
      const recordMsg=el('div','nx-anomaly-status');recordMsg.setAttribute('role','status');
      if(admin&&r.stato!=='CHIUSA'){
        const actions=el('div','nx-anomaly-actions');let note=null,b;
        if(r.stato==='PRESA_IN_CARICO'){note=el('textarea');note.maxLength=2000;note.placeholder='Descrivi cosa è stato risolto';const noteBox=field('Nota di risoluzione obbligatoria',note);noteBox.classList.add('nx-anomaly-nota');a.append(noteBox)}
        b=action(r.stato==='APERTA'?'Prendi in carico':'Chiudi segnalazione',async()=>{
          const target=r.stato==='APERTA'?'PRESA_IN_CARICO':'CHIUSA',n=note?.value.trim();
          if(target==='CHIUSA'&&!n){msg(recordMsg,'Inserisci una nota di risoluzione.',true);note.focus();return}
          if(!window.confirm(target==='CHIUSA'?'Confermi la chiusura della segnalazione?':'Confermi la presa in carico?'))return;
          b.disabled=true;
          try{
            const payload=target==='CHIUSA'?{stato:target,nota_risoluzione:n}:{stato:target};
            const {data,error}=await client.from(TABLE).update(payload).eq('id',r.id).eq('stato',r.stato).select('id');
            if(error)throw error;if(!Array.isArray(data)||data.length!==1)throw Error('Modifica non confermata');
            if(seq===request)await refresh();
          }catch(e){msg(recordMsg,'Modifica non confermata: aggiorna la lista e riprova.',true);b.disabled=false}
        },true);actions.append(b);a.append(actions)
      }
      a.append(recordMsg);
      const photo=el('details','nx-anomaly-photo');photo.append(el('summary','','Foto del materiale o del mezzo'));
      const photoMsg=el('div','nx-anomaly-status');photoMsg.setAttribute('role','status');
      const photoBox=el('div');let localUrl=null;
      const view=action('Visualizza foto (se presente)',async()=>{
        view.disabled=true;photoBox.replaceChildren();
        if(localUrl){URL.revokeObjectURL(localUrl);urls.delete(localUrl);localUrl=null}
        msg(photoMsg,'Caricamento foto…');
        try{
          const {data,error}=await client.storage.from(BUCKET).download(safePath(r));if(error||!data)throw Error('Foto non disponibile');
          if(seq!==request||!photoBox.isConnected)return;
          // Never navigate to an arbitrary downloaded blob; render only as an image.
          localUrl=URL.createObjectURL(data);urls.add(localUrl);
          const img=el('img');img.alt='Foto allegata a questa segnalazione';img.onerror=()=>{msg(photoMsg,'Il file non è una foto leggibile.',true);img.remove()};img.onload=()=>msg(photoMsg,'Foto allegata.');img.src=localUrl;photoBox.append(img);
        }catch(e){msg(photoMsg,'Nessuna foto disponibile o accesso non consentito.',true)}
        finally{view.disabled=false}
      });photo.append(view,photoMsg,photoBox);
      if(admin){
        const remove=action('Rimuovi foto',async()=>{
          if(!window.confirm('Rimuovere definitivamente la fotografia? La segnalazione e la checklist resteranno salvate.'))return;
          remove.disabled=true;
          try{
            const {data,error}=await client.storage.from(BUCKET).remove([safePath(r)]);
            if(error||!Array.isArray(data)||!data.length)throw Error('Rimozione non confermata');
            photoBox.replaceChildren();if(localUrl){URL.revokeObjectURL(localUrl);urls.delete(localUrl);localUrl=null}
            msg(photoMsg,'Foto rimossa. La segnalazione rimane nell’archivio.');
          }catch(e){msg(photoMsg,'Rimozione non confermata o foto assente.',true)}
          finally{remove.disabled=false}
        });photo.append(remove)
      }
      if(r.stato!=='CHIUSA'){
        const uploadForm=el('form');const file=el('input');file.type='file';file.accept='image/jpeg,image/png,image/webp';file.setAttribute('capture','environment');file.setAttribute('aria-label','Seleziona foto del materiale o del mezzo');
        const ack=el('input');ack.type='checkbox';const ackLabel=el('label');ackLabel.style.display='block';ackLabel.append(ack,document.createTextNode(' Confermo che la foto mostra solo l’attrezzatura o il mezzo: non contiene persone, pazienti, cartelle o altri dati personali.'));
        const up=el('button','nx-anomaly-primary','Allega foto');up.type='submit';uploadForm.append(file,ackLabel,up);
        const warning=el('div','nx-anomaly-meta','Facoltativa: una sola foto per segnalazione. Non sostituisce la nota del controllo. La foto viene ridimensionata e rielaborata prima del caricamento.');
        uploadForm.append(warning);photo.append(uploadForm);
        uploadForm.addEventListener('submit',async e=>{
          e.preventDefault();if(!ack.checked){msg(photoMsg,'Conferma prima che la foto non contenga dati personali.',true);return}
          const selected=file.files?.[0];if(!selected){msg(photoMsg,'Seleziona una foto.',true);return}
          up.disabled=true;msg(photoMsg,'Preparazione foto…');
          try{
            const blob=await jpeg(selected);
            if(seq!==request||!uploadForm.isConnected)return;
            msg(photoMsg,'Caricamento foto…');
            const {error}=await client.storage.from(BUCKET).upload(safePath(r),blob,{contentType:'image/jpeg',upsert:false,cacheControl:'0'});
            if(error)throw error;file.value='';ack.checked=false;uploadForm.hidden=true;
            msg(photoMsg,'Foto caricata.');view.click();
          }catch(e){msg(photoMsg,'Foto non caricata: verifica formato, connessione o se una foto è già presente. Non è stato sovrascritto alcun file.',true)}
          finally{up.disabled=false}
        });
      }
      a.append(photo);return a;
    }
    return {refresh,showChecklist,clearChecklist,destroy(){request++;cleanUrls();panel.remove()}};
  }
  root.NexusAnomalie={mount};
})(window);
