/* Version derived from the app-shell contents. Run node scripts/check-shell.cjs after changes. */
const VERSION='f3067732';
const ROOT=new URL(self.registration.scope);
const PREFIX='medacademy-shell-'+ROOT.pathname+'-';
const CACHE=PREFIX+VERSION;
const FILES=["index.html","visual.html","mechanisms.html","offline.html","manifest.webmanifest","icon.svg","core/storage.js","core/pwa.js","core/assets.js","core/obj-worker.js","usmle.html","core/usmle-content.js","core/usmle-route.js","anatomy.html","core/anatomy-content.js","core/anatomy-route.js"];
const URLS=FILES.map(p=>new URL(p,ROOT).href);
const HOME=new URL('index.html',ROOT).href;
const OFFLINE=new URL('offline.html',ROOT).href;
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(URLS.map(url=>new Request(url,{cache:'reload'})))));
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const key of await caches.keys())if((key.startsWith(PREFIX)&&key!==CACHE)||key==='medacademy-shell-v2')await caches.delete(key);
    await self.clients.claim();
  })());
});
function shellURL(request){
  const u=new URL(request.url);
  u.search='';u.hash='';
  if(u.href===ROOT.href)return HOME;
  return URLS.includes(u.href)?u.href:null;
}
async function network(request){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),3500);
  try{const response=await fetch(request,{signal:controller.signal});if(response.status>=500)throw Error('Server unavailable');return response}
  finally{clearTimeout(timer)}
}
async function fallback(cache){
  const response=await cache.match(OFFLINE);
  if(!response)return new Response('MedAcademy: offline',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
  return new Response((await response.text()).replaceAll('__SCOPE__',ROOT.href),{status:503,headers:{'Content-Type':'text/html; charset=utf-8'}});
}
self.addEventListener('fetch',event=>{
  const request=event.request,u=new URL(request.url);
  if(request.method!=='GET'||u.origin!==ROOT.origin||!u.pathname.startsWith(ROOT.pathname))return;
  const known=shellURL(request);
  if(!known&&request.mode!=='navigate')return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    if(known&&known!==OFFLINE){
      const cached=await cache.match(known);
      if(cached){
        // A cached response may have a different URL (root alias or query string).
        // For navigations construct a fresh response so the document keeps its requested URL.
        if(request.mode==='navigate')return new Response(await cached.arrayBuffer(),{status:cached.status,headers:{'Content-Type':'text/html; charset=utf-8'}});
        return cached;
      }
      try{const response=await network(request);if(response.ok&&!response.redirected)await cache.put(known,response.clone());return response}
      catch(e){return request.mode==='navigate'?fallback(cache):Response.error()}
    }
    if(known===OFFLINE)return fallback(cache);
    try{return await network(request)}catch(e){return fallback(cache)}
  })());
});
