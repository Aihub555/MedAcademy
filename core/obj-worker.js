'use strict';
function parseOBJ(raw){
  const v=[],f=[];let indices=0;
  for(const line of raw.split(/\r?\n/)){
    const a=line.trim().split(/\s+/);
    if(a[0]==='v'){const p=a.slice(1,4).map(Number);if(p.length===3&&p.every(Number.isFinite)){v.push(p);if(v.length>100000)throw Error('Слишком много вершин')}}
    else if(a[0]==='f'){
      const tokens=a.slice(1).filter(t=>t!=='');
      if(!tokens.every(s=>/^-?\d+(?:\/-?\d*?(?:\/-?\d+)?)?$/.test(s)))throw Error('Некорректный индекс OBJ');
      const p=tokens.map(s=>Number(s.split('/')[0])).map(i=>i<0?v.length+i:i-1);
      if(p.length<3||p.length>512||p.some(i=>!Number.isSafeInteger(i)))throw Error('Некорректная грань');
      indices+=p.length;if(indices>180000||f.length>=30000)throw Error('Слишком сложная сетка');f.push(p);
    }
  }
  if(!v.length||!f.length||f.some(p=>p.some(i=>i<0||i>=v.length)))throw Error('Неподдерживаемая сетка');
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  for(const p of v)p.forEach((x,i)=>{lo[i]=Math.min(lo[i],x);hi[i]=Math.max(hi[i],x)});
  const m=Math.max(...hi.map((x,i)=>x-lo[i]));if(!Number.isFinite(m)||m<=0)throw Error('Пустая геометрия');
  return {v:v.map(p=>p.map((x,i)=>(x-lo[i])*2/m-(hi[i]-lo[i])/m)),f};
}
self.onmessage=e=>{try{self.postMessage({mesh:parseOBJ(e.data)})}catch(err){self.postMessage({error:err.message})}};
