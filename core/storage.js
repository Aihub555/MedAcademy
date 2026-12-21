/* Shared local study data; preserve original medacademy.v1 and migrate legacy diary on read. */
(() => {
  'use strict';
  const KEY = 'medacademy.v1';
  const blank = () => ({done:{}, errors:[], cards:[], notes:{}, izharUrl:'', labs:{}, research:{}});
  function read() {
    const raw = localStorage.getItem(KEY);
    const old = raw ? JSON.parse(raw) : {};
    const state = {...blank(), ...old};
    if (!Object.hasOwn(old,'research')) {
      const legacy = localStorage.getItem('medacademy.research.v1');
      if (legacy) { try { state.research = JSON.parse(legacy) || {}; } catch (_) {} }
    }
    return state;
  }
  function update(mutator) {
    const state = read();
    mutator(state);
    localStorage.setItem(KEY, JSON.stringify(state));
    return state;
  }
  function experiment(id, value) { return update(s => {s.labs[id] = value;}); }
  function record(question, answer, known, attempt='Нуждаюсь в повторении') {
    return update(s => {
      if (!known) s.errors.push({q:question,chosen:attempt,correct:answer,explanation:answer,date:new Date().toISOString().slice(0,10)});
      if (!known && !s.cards.some(c => c.front === question && c.back === answer))
        s.cards.push({id:Date.now()+'-'+Math.random().toString(36).slice(2),front:question,back:answer,course:'visual',stage:0,due:Date.now()});
      s.labs.visualQuiz = {...s.labs.visualQuiz, [question]: {known, date:Date.now()}};
    });
  }
  function validate(s) {
    const obj = v => v && typeof v === 'object' && !Array.isArray(v);
    const str = v => typeof v === 'string';
    if (!obj(s) || !obj(s.done) || !obj(s.notes) || !Array.isArray(s.errors) || !Array.isArray(s.cards) || !str(s.izharUrl)) throw Error('Неверный формат резервной копии');
    if (!Object.values(s.done).every(v=>typeof v==='boolean') || !Object.values(s.notes).every(str) ||
        !s.errors.every(e=>obj(e)&&['q','chosen','correct','explanation','date'].every(k=>str(e[k]))) ||
        !s.cards.every(c=>obj(c)&&['id','front','back','course'].every(k=>str(c[k]))&&Number.isFinite(c.due)&&Number.isInteger(c.stage)&&c.stage>=0)) throw Error('Некорректные записи');
    if (s.izharUrl && new URL(s.izharUrl).protocol !== 'https:') throw Error('Некорректная ссылка');
    if (s.labs!==undefined && !obj(s.labs) || s.research!==undefined && (!obj(s.research)||!Object.values(s.research).every(str))) throw Error('Некорректные данные лабораторий');
    return {...blank(), ...s};
  }
  function restore(raw) { const state=validate(JSON.parse(raw)); localStorage.setItem(KEY,JSON.stringify(state)); return state; }
  window.MedCore = {read, update, experiment, record, restore};
})();
