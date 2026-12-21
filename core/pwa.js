(() => {
  const status=document.querySelector('[data-pwa-status]');
  window.addEventListener('storage',e=>{if(e.key==='medacademy.reset.v1')location.reload()});
  const set=s=>{if(status)status.textContent=s};
  if(!('serviceWorker' in navigator)||!window.isSecureContext){set('Offline-установка недоступна: используйте HTTPS или localhost.');return}
  function report(){set(navigator.serviceWorker.controller?(navigator.onLine?'Автономная оболочка активна. Внешние ресурсы требуют сети.':'Без сети: встроенные лаборатории доступны.'):'Подготовка автономной оболочки…')}
  report();
  navigator.serviceWorker.addEventListener('controllerchange',report);
  window.addEventListener('online',report);window.addEventListener('offline',report);
  navigator.serviceWorker.getRegistration().then(existing=>existing&&existing.active?existing:navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'})).then(reg=>{
    if(navigator.onLine)reg.update().catch(()=>{});
    navigator.serviceWorker.ready.then(report);
  }).catch(()=>{if(navigator.serviceWorker.controller)report();else set('Не удалось установить offline-режим. При наличии сети обновите страницу.')});
})();
