const cacheName='flash-web-7769ae003d';
const assets=['/flash.html','/flash.webmanifest','/flash-180.png','/flash-192.png','/flash-512.png','/f728a6f3b7-app.js','/41cec74881-styles.css','/model.json','/snapshot.json','/lake.jpg','/valley.jpg'];
self.addEventListener('install',event=>event.waitUntil(caches.open(cacheName).then(c=>c.addAll(assets.map(path=>new Request(path,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('flash-web-')&&k!==cacheName)await caches.delete(k);await self.clients.claim()})()));
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url);
 if(url.origin!==location.origin||event.request.method!=='GET'||!assets.includes(url.pathname))return;
 event.respondWith((async()=>{
  const c=await caches.open(cacheName);
  const saved=await c.match(url.pathname);
  if(saved&&url.pathname!=='/flash.html')return saved;
  try{const response=await fetch(event.request);if(response.ok){await c.put(url.pathname,response.clone());return response}return saved||response}
  catch(e){return saved||Response.error()}
 })())
});
