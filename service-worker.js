const CACHE_NAME = 'cyber-runner-v1';
const CORE = ['./','./index.html','./style.css','./game.js','./manifest.json','./icon.svg','./icon-192.png','./icon-512.png'];
const THREE_CDN = 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js';
self.addEventListener('install', event => {
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE_NAME);
    await cache.addAll(CORE);
    try { await cache.add(THREE_CDN); } catch(e) { /* first install may be offline; game needs one online load */ }
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(k=>k!==CACHE_NAME).map(k=>caches.delete(k)));
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET')return;
  const url=new URL(req.url);
  if(url.origin===location.origin){
    event.respondWith((async()=>{
      const cache=await caches.open(CACHE_NAME);
      const cached=await cache.match(req);
      if(cached)return cached;
      try{const response=await fetch(req);if(response.ok)cache.put(req,response.clone());return response}
      catch(e){return cache.match('./index.html')}
    })());
  }else if(url.href===THREE_CDN){
    event.respondWith((async()=>{const cache=await caches.open(CACHE_NAME);return (await cache.match(req))||fetch(req)})());
  }
});