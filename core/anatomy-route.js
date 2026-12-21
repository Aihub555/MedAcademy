/* Deterministic local study coach: no model API, no server. */
(() => {
  const {lessons,roadmap}=ANATOMY_CONTENT, day=86400000, intervals=[1,3,7,14,30,60];
  const byId=id=>lessons.find(l=>l.id===id);
  function available(state,l){const i=lessons.indexOf(l);return i===0||lessons.slice(0,i).every(x=>state.study[x.id]?.passed)}
  function next(state,now=Date.now()){const due=lessons.find(l=>state.study[l.id]?.passed&&state.study[l.id].due<=now);return due?{lesson:due,mode:'review'}:{lesson:lessons.find(l=>!state.study[l.id]?.passed)||null,mode:'learn'}}
  function grade(state,id,answers,confidence,now=Date.now()){
    const l=byId(id);if(!l||!available(state,l))throw Error('Сначала завершите предыдущий урок');
    if(answers.length!==l.qs.length||confidence.length!==answers.length||answers.some((a,i)=>!Number.isInteger(a)||a<0||a>=l.qs[i][1].length)||confidence.some(c=>c!==null&&(!Number.isInteger(c)||c<0||c>100)))throw Error('Ответьте на все вопросы');
    let score=0;const previous=state.study[id];const dueReview=previous?.passed&&previous.due<=now;
    l.qs.forEach((q,i)=>{const a=answers[i],ok=a===q[2],ex=q[3].map((x,j)=>String.fromCharCode(65+j)+'. '+x).join('\n');if(ok)score++;
      state.attempts.push({id:now+'-'+id+'-'+i+'-'+Math.random().toString(36).slice(2),course:'anatomy',question:q[0],answer:q[1][a],correct:ok,kind:'quiz',date:now,confidence:confidence[i]});
      if(!ok){state.errors.push({q:q[0],chosen:q[1][a],correct:q[1][q[2]],explanation:ex,date:new Date(now).toISOString().slice(0,10)});addCard(state,q[0],q[1][q[2]]+'\n'+q[3][q[2]],now,true)}
    });
    state.attempts=state.attempts.slice(-20000);state.errors=state.errors.slice(-20000);
    const perfect=score===l.qs.length,passed=!!previous?.passed||perfect;
    let stage=previous?.stage??0,due=previous?.due??now;
    if(perfect&&(!previous?.passed||dueReview)){stage=previous?.passed?Math.min(stage+1,5):0;due=now+intervals[stage]*day}
    if(!perfect){stage=0;due=now+10*60000}
    state.studyCursor[id]='theory';
    state.study[id]={rounds:(previous?.rounds??0)+1,stage,due,last:now,score,total:l.qs.length,passed};
    if(perfect)l.recall.forEach(([q,a])=>addCard(state,q,a,now,false));
    return {score,total:l.qs.length,passed};
  }
  function addCard(s,q,a,now,reset){const old=s.cards.find(c=>c.front===q&&c.back===a);if(old){if(reset){old.stage=0;old.due=now}return}if(s.cards.length>=20000)return;s.cards.push({id:now+'-'+Math.random().toString(36).slice(2),front:q,back:a,course:'anatomy',stage:0,due:now});}
  window.AnatomyRoute={lessons,roadmap,byId,available,next,grade};
})();
