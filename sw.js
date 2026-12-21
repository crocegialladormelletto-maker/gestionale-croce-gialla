// Service Worker App Volontari - configurazione stabile
const CACHE_NAME = 'cge-volontari-static-v54';
const APP_BASE = '/gestionale-croce-gialla/';
const STATIC_ASSETS = [
  APP_BASE + 'app-volontari.html',
  APP_BASE + 'manifest-volontari.webmanifest',
  APP_BASE + 'icons/icon-192-v6.png',
  APP_BASE + 'icons/icon-512-v6.png',
  APP_BASE + 'icons/nexus-logo.webp'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(STATIC_ASSETS))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys
        .filter(key => key.startsWith('cge-volontari-static-') && key !== CACHE_NAME)
        .map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (request.mode === 'navigate' && url.pathname.startsWith(APP_BASE)) {
    // Il gestionale non va mai sostituito con la vecchia pagina di installazione.
    // Mostra invece un errore di connessione e conserva i dati sul server.
    // Tablet 08: mantieni ESATTAMENTE lo stesso collegamento del dispositivo,
    // ma recupera il nuovo index.html anche quando il CDN ha una copia precedente.
    // Nessun intervento sulle bozze locali o sulla sessione del tablet.
    const isTablet = (url.pathname === APP_BASE || url.pathname === APP_BASE + 'index.html')
      && url.searchParams.get('area') === 'tablet'
      && /^0[6-9]$/.test(url.searchParams.get('mezzo') || '');
    // Le app tablet gia installate possono conservare il vecchio start_url.
    // Instrada anche quelle alla pagina tablet corretta, senza perdere sessione o dati.
    if (isTablet) {
      const current = new URL(request.url);
      const updated = new URL(APP_BASE + 'tablet-09-v14-42.html', current.origin);
      for (const [key, value] of current.searchParams) updated.searchParams.set(key, value);
      updated.searchParams.set('_cge_app_build', current.searchParams.get('mezzo') === '09' ? '14.87-tablet-09-codici-20261215' : '14.86-tablet-pagamento');
      event.respondWith(Promise.resolve(Response.redirect(updated.href, 302)));
      return;
    }
    event.respondWith(
      fetch(request, {cache:'no-store'}).catch(async () => {
        if (url.pathname === APP_BASE + 'app-volontari.html') {
          const cached = await caches.match(APP_BASE + 'app-volontari.html');
          if (cached) return cached;
        }
        return new Response('<!doctype html><html lang="it"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Connessione assente</title><body style="font:16px system-ui;padding:24px"><h2>Connessione temporaneamente non disponibile</h2><p>I servizi non sono stati cancellati. Riconnettiti e riapri l’app.</p></body></html>', {status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});
      })
    );
    return;
  }

  if (!STATIC_ASSETS.includes(url.pathname)) return;

  event.respondWith(
    fetch(request, {cache:'no-store'}).then(response => {
      if (response && response.ok) {
        const copy = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(url.pathname, copy));
      }
      return response;
    }).catch(() => caches.match(request))
  );
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

/* Promemoria privati Agenda Presidente: attivi esclusivamente per i dispositivi abbinati. */
self.addEventListener('push',event=>{
 let msg={};try{msg=event.data?.json()||{}}catch(_){}
 if(!msg.title)return;
 event.waitUntil(self.registration.showNotification(String(msg.title).slice(0,100),{body:String(msg.body||'Apri gli Appuntamenti Presidente.').slice(0,200),icon:APP_BASE+'icons/icon-192.png',badge:APP_BASE+'icons/icon-192.png',tag:'agenda-presidente-'+String(msg.tag||'promemoria').slice(0,150),data:{cgePresidentAgenda:true,maintenance:String(msg.tag||'').startsWith('manut:')}}));
});
self.addEventListener('notificationclick',event=>{
 if(!event.notification.data?.cgePresidentAgenda)return;
 event.notification.close();
 event.waitUntil(self.clients.openWindow(APP_BASE+'?agenda='+(event.notification.data.maintenance?'maintenance':'pres')));
});
