const {test,before,after}=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium,webkit}=require('playwright');const os=require('node:os');
async function asset(page,id,expected){await page.locator('#'+id).click();await page.waitForFunction(()=>document.querySelector('#asset-status').textContent.length>0);const status=await page.locator('#asset-status').innerText();assert.ok(status.includes(expected),id+': '+status)}
let server,base,networkBlocked=false,blockedRequests=0;const prefix='/MedAcademy/';
before(async()=>{server=http.createServer((req,res)=>{if(networkBlocked){blockedRequests++;req.socket.destroy();return}const u=new URL(req.url,'http://localhost');if(!u.pathname.startsWith(prefix)){res.writeHead(404).end();return}const file=path.resolve('.'+u.pathname.slice(prefix.length-1));if(!file.startsWith(process.cwd()+path.sep)){res.writeHead(404).end();return}const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};fs.readFile(file,(err,b)=>{if(err)res.writeHead(404).end();else res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'}).end(b)})});await new Promise(r=>server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+server.address().port+prefix});
after(async()=>{if(server){server.closeAllConnections();await new Promise(r=>server.close(r))}});
for(const [name,type] of Object.entries({chromium,webkit})){
 test(name+' offline, study data, local assets, no upload', {timeout:120000},async()=>{
  networkBlocked=false;blockedRequests=0;const profile=fs.mkdtempSync(path.join(os.tmpdir(),'medacademy-'+name+'-'));const ctx=await type.launchPersistentContext(profile,{viewport:{width:390,height:844},serviceWorkers:'allow'});try{
   const page=ctx.pages()[0]||await ctx.newPage();const bad=[],errors=[];
   ctx.on('request',r=>{if(!r.url().startsWith(base)&&!r.url().startsWith('blob:')&&!r.url().startsWith('data:')||r.method()!=='GET')bad.push(r.method()+' '+r.url())});page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
   await page.goto(base+'index.html');await page.waitForFunction(()=>!!navigator.serviceWorker.controller,{},{timeout:30000});
   await page.locator('[data-course="usmle"]').click();await page.locator('[data-tab="quiz"]').click();await page.locator('#confidence').fill('90');await page.locator('[data-answer="1"]').click();await page.waitForFunction(()=>MedCore.read().attempts.length===1);
   await page.locator('#home').click();await page.locator('[data-act="attempts"]').click();assert.ok((await page.locator('#app').innerText()).includes('90%'));
   // First test actual origin failure in both engines, independent of Playwright's offline emulation.
   networkBlocked=true;await page.goto(base+'mechanisms.html?model=enzyme#lab');await page.waitForSelector('#metric');assert.ok((await page.locator('#metric').innerText()).includes('40.00'));assert.equal(new URL(page.url()).searchParams.get('model'),'enzyme');
   await page.goto(base+'visual.html');await page.locator('#obj').setInputFiles({name:'synthetic.obj',mimeType:'text/plain',buffer:Buffer.from('v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3')});await page.waitForFunction(()=>document.querySelector('#modelstatus').textContent.includes('3 вершин'));
   await asset(page,'save-model','сохранена локально');await page.reload();await asset(page,'load-model','восстановлена');
   const png=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=c.height=2;c.getContext('2d').fillRect(0,0,2,2);return c.toDataURL('image/png').split(',')[1]});await page.locator('#images').setInputFiles({name:'original-name.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});await page.waitForFunction(()=>!document.querySelector('#scan').hidden);await asset(page,'save-scans','Серия сохранена');assert.deepEqual(await page.evaluate(async()=> (await MedAssets.load('scans')).map(x=>x.name)),['slice-0001.png']);
   const other=await ctx.newPage();await other.goto(base+'index.html');await Promise.all([page.evaluate(()=>MedCore.update(s=>{s.notes.visual='a'})),other.evaluate(()=>MedCore.update(s=>{s.notes.other='b'}))]);assert.equal(await page.evaluate(()=>MedCore.read().notes.other),'b');assert.equal(await other.evaluate(()=>MedCore.read().notes.visual),'a');await other.close();
   await page.goto(base+'index.html');await page.locator('[data-act="privacy"]').click();await page.locator('[data-act="erase"]').click();await page.waitForFunction(()=>document.querySelector('#privacy-status').textContent.includes('удалены'));assert.equal(await page.evaluate(()=>MedCore.read().attempts.length),0);assert.equal(await page.evaluate(async()=> (await MedAssets.load('obj')).length),0);assert.equal(await page.evaluate(async()=> (await MedAssets.load('scans')).length),0);
   // Exercise genuine browser network emulation separately; do not silently skip an engine.
   if(name==='chromium'){await ctx.setOffline(true);await page.goto(base+'mechanisms.html?model=pk#lab');assert.ok((await page.locator('#metric').innerText()).includes('20.00'));await ctx.setOffline(false)}
   assert.deepEqual(bad,[]);assert.deepEqual(errors,[]);;
  }finally{networkBlocked=false;await ctx.close();fs.rmSync(profile,{recursive:true,force:true})}
 });
}
