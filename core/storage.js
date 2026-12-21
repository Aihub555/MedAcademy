/* Local-only study data. All new writes go through the shared Web Lock when available. */
(() => {
  'use strict';
  const KEY='medacademy.v1', LEGACY='medacademy.research.v1', RESET='medacademy.reset.v1';
  const blank=()=>({version:2,done:{},errors:[],cards:[],notes:{},izharUrl:'',labs:{},research:{},attempts:[],study:{},studyCursor:{}});
  const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
  const str=v=>typeof v==='string'&&v.length<=100000;
  const finite=v=>typeof v==='number'&&Number.isFinite(v);
  const cleanMap=(v,test)=>{if(!obj(v)||Object.keys(v).length>20000||!Object.entries(v).every(([k,x])=>k.length<=1000&&!['__proto__','constructor','prototype'].includes(k)&&test(x)))throw Error('Некорректный словарь');return Object.fromEntries(Object.entries(v))};
  const select=(v,keys)=>Object.fromEntries(keys.map(k=>[k,v[k]]));
  function records(v,keys,test){if(!Array.isArray(v)||v.length>20000||!v.every(x=>obj(x)&&test(x)))throw Error('Некорректные записи');return v.map(x=>select(x,keys))}
  const modelParams={cardiac:['hr','sv'],enzyme:['s','km','v'],oxygen:['hb','sat','pa'],pk:['c','h','t'],gen:['a','b'],epi:['prev','sens','spec']};
  function labs(v){
    if(!obj(v))throw Error('Некорректные лаборатории');
    const out={};
    for(const [k,x] of Object.entries(v)){
      if(k==='visualQuiz'){out[k]=cleanMap(x,y=>obj(y)&&typeof y.known==='boolean'&&finite(y.date));out[k]=Object.fromEntries(Object.entries(out[k]).map(([q,y])=>[q,select(y,['known','date'])]));continue}
      const params=k.startsWith('model:')&&modelParams[k.slice(6)];
      if(!params)continue;
      if(!obj(x)||!obj(x.values)||!Number.isInteger(x.phase)||x.phase<0||x.phase>3||!params.every(p=>finite(x.values[p])))throw Error('Некорректный эксперимент');
      out[k]={values:select(x.values,params),phase:x.phase};
    }return out;
  }
  function validate(s){
    if(!obj(s)||(s.version!==undefined&&s.version!==1&&s.version!==2))throw Error('Неподдерживаемая версия копии');
    const d=blank();
    d.done=cleanMap(s.done,x=>typeof x==='boolean');d.notes=cleanMap(s.notes,str);
    d.errors=records(s.errors,['q','chosen','correct','explanation','date'],x=>['q','chosen','correct','explanation','date'].every(k=>str(x[k])));
    d.cards=records(s.cards,['id','front','back','course','stage','due'],x=>['id','front','back','course'].every(k=>str(x[k]))&&finite(x.due)&&Number.isSafeInteger(x.stage)&&x.stage>=0);
    if(!str(s.izharUrl)||(s.izharUrl&&new URL(s.izharUrl).protocol!=='https:'))throw Error('Некорректная ссылка');d.izharUrl=s.izharUrl;
    d.labs=labs(s.labs??{});const research=cleanMap(s.research??{},str);for(const k of ['question','hypothesis','evidence','conclusion'])if(Object.hasOwn(research,k))d.research[k]=research[k];
    d.attempts=records(s.attempts??[],['id','course','question','answer','correct','kind','date','confidence'],x=>['id','course','question','answer','kind'].every(k=>str(x[k]))&&['quiz','self'].includes(x.kind)&&typeof x.correct==='boolean'&&finite(x.date)&&(x.confidence===null||Number.isInteger(x.confidence)&&x.confidence>=0&&x.confidence<=100));
    const study=cleanMap(s.study??{},x=>obj(x)&&Number.isSafeInteger(x.rounds)&&x.rounds>=0&&Number.isSafeInteger(x.stage)&&x.stage>=0&&x.stage<=6&&finite(x.due)&&finite(x.last)&&Number.isSafeInteger(x.score)&&x.score>=0&&x.score<=x.total&&Number.isSafeInteger(x.total)&&x.total>0&&x.total<=100&&typeof x.passed==='boolean'&&(!x.passed||x.rounds>0));
    d.study=Object.fromEntries(Object.entries(study).map(([k,x])=>[k,select(x,['rounds','stage','due','last','score','total','passed'])]));
    d.studyCursor=cleanMap(s.studyCursor??{},x=>['theory','visual','terms','quiz'].includes(x));
    return d;
  }
  function read(){
    const raw=localStorage.getItem(KEY),old=raw?JSON.parse(raw):{};
    const state={...blank(),...old};
    if(!Object.hasOwn(old,'research')){const legacy=localStorage.getItem(LEGACY);if(legacy)try{state.research=JSON.parse(legacy)||{}}catch(_){}}
    return validate(state);
  }
  const epoch=()=>localStorage.getItem(RESET)||'';
  const locked=fn=>globalThis.navigator?.locks?.request?navigator.locks.request('medacademy-data-v2',fn):Promise.resolve().then(fn);
  function update(mutator){const before=epoch();return locked(()=>{if(before!==epoch())throw Error('Данные были очищены в другой вкладке');const s=read();mutator(s);const safe=validate(s);localStorage.setItem(KEY,JSON.stringify(safe));return safe})}
  function attempt(s,course,question,answer,correct,kind='quiz',confidence=null){s.attempts.push({id:Date.now()+'-'+Math.random().toString(36).slice(2),course,question,answer,correct,kind,date:Date.now(),confidence});if(s.attempts.length>20000)s.attempts.shift()}
  function experiment(id,value){return update(s=>{s.labs[id]=value})}
  function record(question,answer,known,actual,confidence=null){return update(s=>{
    attempt(s,'visual',question,actual,known,'self',confidence);
    if(!known){s.errors.push({q:question,chosen:actual,correct:answer,explanation:answer,date:new Date().toISOString().slice(0,10)});if(!s.cards.some(c=>c.front===question&&c.back===answer))s.cards.push({id:Date.now()+'-'+Math.random().toString(36).slice(2),front:question,back:answer,course:'visual',stage:0,due:Date.now()})}
    s.labs.visualQuiz={...s.labs.visualQuiz,[question]:{known,date:Date.now()}};
  })}
  function quiz(course,q,chosen,confidence=null){return update(s=>{const ok=chosen===q.i;attempt(s,course,q.q,q.a[chosen],ok,'quiz',confidence);if(!ok)s.errors.push({q:q.q,chosen:q.a[chosen],correct:q.a[q.i],explanation:q.e,date:new Date().toISOString().slice(0,10)})})}
  function restore(raw){const state=validate(JSON.parse(raw));return locked(()=>{localStorage.setItem(KEY,JSON.stringify(state));localStorage.removeItem(LEGACY);localStorage.setItem(RESET,Date.now()+'-'+Math.random());return state})}
  function clear(){return locked(async()=>{if(globalThis.MedAssets)await MedAssets.clear();localStorage.removeItem(KEY);localStorage.removeItem(LEGACY);localStorage.setItem(RESET,Date.now()+'-'+Math.random());return blank()})}
  window.MedCore={KEY,RESET,read,update,experiment,record,quiz,restore,clear,validate,locked,epoch};
})();
