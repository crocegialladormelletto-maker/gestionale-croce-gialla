import postgres from "npm:postgres@3.4.7";
import webpush from "npm:web-push@3.6.7";
const sql=postgres(Deno.env.get("SUPABASE_DB_URL")!,{max:2,prepare:false,idle_timeout:20});
const origin="https://crocegialladormelletto-maker.github.io";
const url=Deno.env.get("SUPABASE_URL")!;
const allowedOrigin=(o:string|null)=>o===origin;
const json=(body:unknown,status=200,o:string|null=null)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store",...(allowedOrigin(o)?{"Access-Control-Allow-Origin":o!,"Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin"}:{})}});
async function sha(s:string){return [...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s)))].map(v=>v.toString(16).padStart(2,"0")).join("");}
function equal(a:string,b:string){if(a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0;}
async function config(){
 const [conf]=await sql`select * from agenda_pres_push.config where id=true`;
 if(!conf)throw Error("configurazione mancante");
 if(conf.vapid_public&&conf.vapid_private)return conf;
 const k=webpush.generateVAPIDKeys();
 await sql`update agenda_pres_push.config set vapid_public=${k.publicKey},vapid_private=${k.privateKey} where id=true and vapid_public is null`;
 return (await sql`select * from agenda_pres_push.config where id=true`)[0];
}
function validEndpoint(s:unknown):s is string{
 if(typeof s!=="string"||s.length>2048)return false;
 try{const u=new URL(s);const h=u.hostname;return u.protocol==="https:"&&!u.port&&!u.username&&!u.password&&!u.hash&&(h==="fcm.googleapis.com"||h==="updates.push.services.mozilla.com"||h==="web.push.apple.com"||h.endsWith(".push.apple.com")||h.endsWith(".notify.windows.com")||h==="notify.windows.com");}catch{return false;}
}
const validKey=(s:unknown,n:number)=>typeof s==="string"&&s.length===n&&/^[A-Za-z0-9_-]+$/.test(s);
async function admin(req:Request){
 const bearer=req.headers.get("Authorization");
 if(!bearer?.startsWith("Bearer "))return null;
 const response=await fetch(url+"/auth/v1/user",{headers:{Authorization:bearer,apikey:Deno.env.get("SUPABASE_ANON_KEY")!}});
 if(!response.ok)return null;
 const {id}=await response.json();
 if(!id)return null;
 const [a]=await sql`select user_id from public.accessi_app where user_id=${id} and ruolo='AMMINISTRATORE' and attivo=true`;
 return a?.user_id??null;
}
async function send(conf:any,d:any,title:string,body:string,tag:string,ttl=900){
 try{
 if(!validEndpoint(d.endpoint))return false;
 await webpush.sendNotification({endpoint:d.endpoint,keys:{p256dh:d.p256dh,auth:d.auth_key}},JSON.stringify({title,body,tag}),{TTL:ttl,timeout:10000,vapidDetails:{subject:"mailto:crocegialladormelletto@gmail.com",publicKey:conf.vapid_public,privateKey:conf.vapid_private}});
 return true;
 }catch(e:any){
 if([404,410].includes(e?.statusCode))await sql`delete from agenda_pres_push.devices where id=${d.id}`;
 console.warn("Invio push non riuscito",e?.statusCode??"errore di trasporto");
 return false;
 }
}
async function dispatch(conf:any){
 const devices=await sql`select d.* from agenda_pres_push.devices d join public.accessi_app a on a.user_id=d.user_id where a.attivo and a.ruolo='AMMINISTRATORE'`;
 if(!devices.length)return {sent:0};
 const events=await sql`
 select id, data_evento::text as giorno, ora_inizio::text as ora,
 ((data_evento+ora_inizio) at time zone 'Europe/Rome') as starts,
 extract(epoch from (((data_evento+ora_inizio) at time zone 'Europe/Rome')-now()))/60 as remain
 from public.agenda_presidenza where stato='PROGRAMMATO' and ora_inizio is not null
 and data_evento between (now() at time zone 'Europe/Rome')::date and (now() at time zone 'Europe/Rome')::date+1
 and ((data_evento+ora_inizio) at time zone 'Europe/Rome') > now()
 and ((data_evento+ora_inizio) at time zone 'Europe/Rome') <= now()+interval '24 hours'`;
 const [day]=await sql`select (now() at time zone 'Europe/Rome')::date::text as today, to_char(now() at time zone 'Europe/Rome','HH24:MI') as ora,
 (select count(*)::int from public.agenda_presidenza where data_evento=(now() at time zone 'Europe/Rome')::date and stato='PROGRAMMATO') as total`;
 const jobs:{key:string,title:string,body:string,ttl:number}[]=[];
 for(const e of events){
 const remain=Number(e.remain);
 const m=[30,120,1440].find(x=>remain<=x&&remain>x-15);
 if(!m)continue;
 const lead=m===1440?"24 ore":m===120?"2 ore":"30 minuti";
 jobs.push({key:e.id+":"+e.giorno+":"+e.ora+":"+m,title:"Promemoria Presidente",body:"Appuntamento tra circa "+lead+". Apri il gestionale per i dettagli.",ttl:900});
 }
 if(day.ora>="07:30"&&day.ora<"07:45"&&day.total>0)jobs.push({key:"riepilogo:"+day.today,title:"Agenda del Presidente — oggi",body:"Hai "+day.total+(day.total===1?" appuntamento programmato":" appuntamenti programmati")+". Apri l’agenda per gli orari.",ttl:3600});
 // Agenda manutenzioni: stessi dispositivi abbinati, avvisi indipendenti.
 let maintenanceOK=true;
 try{
  const due=await sql`select * from agenda_pres_push.maintenance_due(now())`;
  for(const a of due){
   const lead=a.lead==='7g'?'7 giorni':a.lead==='24h'?'24 ore':'2 ore';
   const when=a.ora==='senza-ora'?' (orario da definire)':' alle '+a.ora.slice(0,5);
   jobs.push({key:'manut:'+a.id+':'+a.giorno+':'+a.ora+':'+a.lead,title:'Agenda manutenzioni',body:'Mezzo '+a.mezzo+': intervento tra circa '+lead+when+'. Apri l’agenda per i dettagli.',ttl:3600});
  }
 }catch(e){maintenanceOK=false;console.error('Verifica manutenzioni non riuscita',e instanceof Error?e.name:'errore');}
 let sent=0;
 for(const d of devices)for(const job of jobs){
 const claim=await sql`insert into agenda_pres_push.deliveries(device_id,event_key) values(${d.id},${job.key})
 on conflict(device_id,event_key) do update set last_attempt=now()
 where agenda_pres_push.deliveries.sent_at is null and agenda_pres_push.deliveries.last_attempt < now()-interval '2 minutes' returning device_id`;
 if(!claim.length)continue;
 if(await send(conf,d,job.title,job.body,job.key,job.ttl)){await sql`update agenda_pres_push.deliveries set sent_at=now() where device_id=${d.id} and event_key=${job.key}`;sent++;}
 }
 await sql`delete from agenda_pres_push.deliveries where last_attempt<now()-interval '30 days'`;
 return {sent,maintenanceOK};
}
Deno.serve(async(req)=>{
 const o=req.headers.get("origin");
 if(req.method==="OPTIONS")return json({},allowedOrigin(o)?200:403,o);
 if(req.method!=="POST")return json({error:"Metodo non consentito"},405,o);
 try{
 const cron=req.headers.get("x-agenda-cron");
 if(cron){const c=await config();if(!equal(cron,c.cron_secret))return json({error:"Non autorizzato"},401);return json(await dispatch(c));}
 if(!allowedOrigin(o))return json({error:"Origine non consentita"},403,o);
 const user=await admin(req);if(!user)return json({error:"Accesso non autorizzato"},403,o);
 const b=await req.json();
 const c=await config();
 if(b.action==="key")return json({publicKey:c.vapid_public},200,o);
 const endpoint=b.subscription?.endpoint??b.endpoint;
 if(!validEndpoint(endpoint))return json({error:"Dispositivo non supportato"},400,o);
 if(b.action==="subscribe"){
 if(typeof b.code!=="string"||!equal(await sha(b.code.trim().toUpperCase()),c.pair_hash))return json({error:"Codice di abbinamento non valido"},403,o);
 if(!validKey(b.subscription?.keys?.p256dh,87)||!validKey(b.subscription?.keys?.auth,22))return json({error:"Iscrizione non valida"},400,o);
 await sql`insert into agenda_pres_push.devices(user_id,endpoint,p256dh,auth_key) values(${user},${endpoint},${b.subscription.keys.p256dh},${b.subscription.keys.auth}) on conflict(endpoint) do update set user_id=excluded.user_id,p256dh=excluded.p256dh,auth_key=excluded.auth_key`;
 return json({ok:true},200,o);
 }
 const [d]=await sql`select * from agenda_pres_push.devices where endpoint=${endpoint} and user_id=${user}`;
 if(b.action==="status")return json({active:!!d},200,o);
 if(!d)return json({error:"Dispositivo non abbinato"},404,o);
 if(b.action==="unsubscribe"){await sql`delete from agenda_pres_push.devices where id=${d.id}`;return json({ok:true},200,o);}
 if(b.action==="test"){const ok=await send(c,d,"Croce Gialla — prova notifiche","Le notifiche degli Appuntamenti Presidente sono attive su questo dispositivo.","pres-test");return json({ok,error:ok?undefined:"Il servizio push non ha accettato la notifica"},ok?200:502,o);}
 return json({error:"Azione non valida"},400,o);
 }catch(e){console.error("Agenda push:",e instanceof Error?e.name:"errore");return json({error:"Errore del servizio promemoria"},500,o);}
});