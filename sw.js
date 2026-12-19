const name='sh-walk-v1',paths=['./','./index.html','./app.js','./icon.png','./manifest.webmanifest','./trip.bin'];
const urls=paths.map(p=>new URL(p,self.registration.scope).href);
self.addEventListener('install',e=>e.waitUntil(caches.open(name).then(c=>c.addAll(urls)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
 if(!urls.includes(e.request.url)||e.request.method!=='GET')return;
 e.respondWith((async()=>{
 const cache=await caches.open(name);
 try{const r=await fetch(e.request);if(r.ok){await cache.put(e.request,r.clone());return r}if(r.status<500)return r}catch{}
 return (await cache.match(e.request))||Response.error()
 })())
});
