const {test,before,after}=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium,webkit}=require('playwright');
let server,base;const prefix='/MedAcademy/';
before(async()=>{server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost');if(!u.pathname.startsWith(prefix)){res.writeHead(404).end();return}const file=path.resolve('.'+u.pathname.slice(prefix.length-1));if(!file.startsWith(process.cwd()+path.sep)){res.writeHead(404).end();return}const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};fs.readFile(file,(err,b)=>{if(err)res.writeHead(404).end();else res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'}).end(b)})});await new Promise(r=>server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+server.address().port+prefix});
after(async()=>{if(server){server.closeAllConnections();await new Promise(r=>server.close(r))}});
for(const [name,type] of Object.entries({chromium,webkit})){
 test(name+' offline, study data, local assets, no upload', {timeout:120000},async()=>{
  const browser=await type.launch();try{
   const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'allow'}),page=await ctx.newPage();const bad=[],errors=[];
   ctx.on('request',r=>{if(!r.url().startsWith(base)&&!r.url().startsWith('blob:')&&!r.url().startsWith('data:')||r.method()!=='GET')bad.push(r.method()+' '+r.url())});page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
   await page.goto(base+'index.html');await page.waitForFunction(()=>!!navigator.serviceWorker.controller,{},{timeout:30000});
   await page.locator('[data-course="usmle"]').click();await page.locator('[data-tab="quiz"]').click();await page.locator('#confidence').fill('90');await page.locator('[data-answer="1"]').click();await page.waitForFunction(()=>MedCore.read().attempts.length===1);
   await page.locator('#home').click();await page.locator('[data-act="attempts"]').click();assert.ok((await page.locator('#app').innerText()).includes('90%'));
   await ctx.setOffline(true);await page.goto(base+'mechanisms.html?model=enzyme#lab');await page.waitForSelector('#metric');assert.ok((await page.locator('#metric').innerText()).includes('40.00'));
   await page.goto(base+'visual.html');await page.locator('#obj').setInputFiles({name:'synthetic.obj',mimeType:'text/plain',buffer:Buffer.from('v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3')});await page.waitForFunction(()=>document.querySelector('#modelstatus').textContent.includes('3 вершин'));
   await page.locator('#save-model').click();await page.waitForFunction(()=>document.querySelector('#asset-status').textContent.includes('сохранена локально'));await page.reload();await page.locator('#load-model').click();await page.waitForFunction(()=>document.querySelector('#asset-status').textContent.includes('восстановлена'));
   await page.goto(base+'index.html');await page.locator('[data-act="privacy"]').click();await page.locator('[data-act="erase"]').click();await page.waitForFunction(()=>document.querySelector('#privacy-status').textContent.includes('удалены'));assert.equal(await page.evaluate(()=>MedCore.read().attempts.length),0);assert.equal(await page.evaluate(async()=> (await MedAssets.load('obj')).length),0);
   assert.deepEqual(bad,[]);assert.deepEqual(errors,[]);await ctx.close();
  }finally{await browser.close()}
 });
}
