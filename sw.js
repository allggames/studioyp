/* Studio YP — PWA installation and offline notice. Do not cache portal, API or user records. */
const CACHE="studioyp-offline-shell-v1";
const OFFLINE=new URL("./offline.html",self.location.href).href;
const ICON=new URL("./assets/icon-192.png",self.location.href).href;
const SCOPE=new URL("./",self.location.href);
self.addEventListener("install",e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll([OFFLINE,ICON])).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(names=>Promise.all(names.filter(n=>n.startsWith("studioyp-offline-shell-")&&n!==CACHE).map(n=>caches.delete(n)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{
 const url=new URL(e.request.url);
 if(e.request.method!=="GET"||e.request.mode!=="navigate"||url.origin!==SCOPE.origin||!url.pathname.startsWith(SCOPE.pathname))return;
 e.respondWith(fetch(e.request).catch(()=>caches.match(OFFLINE).then(r=>r||new Response("Sin conexión. Volvé a intentar cuando tengas internet.",{headers:{"Content-Type":"text/plain; charset=utf-8"}}))));
});
