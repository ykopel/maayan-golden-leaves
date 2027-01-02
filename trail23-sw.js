// The entry supplies the Vite build stamp in the worker script URL.
const prefix='maayan-trail23-'
const version=prefix+(new URL(location.href).searchParams.get('v')||'1')
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 await self.clients.claim()
 // Keep one previous shell for an interrupted upgrade.
 const old=(await caches.keys()).filter(k=>k.startsWith(prefix)&&k!==version)
 await Promise.all(old.slice(0,-1).map(k=>caches.delete(k)))
})()))
self.addEventListener('message',e=>{
 if(e.data?.type==='shell')e.waitUntil(caches.open(version).then(cache=>
  Promise.allSettled(e.data.urls.filter(url=>new URL(url).origin===location.origin).map(url=>cache.add(new Request(url,{cache:'reload'}))))))
})
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url)
 if(req.method!=='GET'||url.origin!==location.origin)return
 event.respondWith((async()=>{
  const cache=await caches.open(version)
  const navigation=req.mode==='navigate'
  const key=navigation?new URL('trail23.html',location.href).href:req.url
  const saved=await cache.match(key)
  if(navigation){
   try{
    const controller=new AbortController()
    const timer=setTimeout(()=>controller.abort(),8000)
    const fresh=await fetch(req,{cache:'no-cache',signal:controller.signal}).finally(()=>clearTimeout(timer))
    if(fresh.ok)await cache.put(key,fresh.clone()).catch(()=>{})
    return fresh.ok?fresh:saved||fresh
   }catch{ return saved||Response.error() }
  }
  const range=req.headers.get('range')
  let response=saved
  if(!response){
   response=await fetch(range?key:req)
   if(response.status===200)await cache.put(key,response.clone()).catch(()=>{})
  }
  const match=range?.match(/^bytes=(\d+)-(\d*)$/)
  if(!match||!response.ok)return response
  const body=await response.blob(),start=Number(match[1]),end=Math.min(body.size-1,Number(match[2]||body.size-1))
  if(start>end)return new Response(null,{status:416})
  return new Response(body.slice(start,end+1),{status:206,headers:{
   'Content-Type':body.type,'Accept-Ranges':'bytes','Content-Length':String(end-start+1),
   'Content-Range':'bytes '+start+'-'+end+'/'+body.size
  }})
 })())
})
