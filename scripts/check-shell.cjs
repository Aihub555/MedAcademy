const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const sw=fs.readFileSync('sw.js','utf8');
const files=JSON.parse(sw.match(/const FILES=(\[[^\n]+\]);/)[1]);
let hash=2166136261;
for(const path of files)for(const c of path+'\0'+fs.readFileSync(path,'utf8'))hash=Math.imul(hash^c.codePointAt(0),16777619)>>>0;
assert.equal(sw.match(/const VERSION='([^']+)'/)[1],hash.toString(16),'App-shell version is stale; update VERSION to '+hash.toString(16));
for(const path of files){
 const source=fs.readFileSync(path,'utf8');
 if(path.endsWith('.js'))new vm.Script(source,{filename:path});
 if(path.endsWith('.html'))for(const m of source.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g))new vm.Script(m[1],{filename:path});
}
new vm.Script(sw,{filename:'sw.js'});
console.log('Shell version and JS syntax OK');
