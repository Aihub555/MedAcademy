/* User-initiated local storage of de-identified teaching files only. */
(() => {
  const name='medacademy-teaching-assets-v1', store='assets';
  function open(){
    return new Promise((resolve,reject)=>{
      if(!window.indexedDB){reject(Error('IndexedDB недоступна'));return}
      const r=indexedDB.open(name,1);
      r.onupgradeneeded=()=>r.result.createObjectStore(store);
      r.onerror=()=>reject(r.error);r.onsuccess=()=>resolve(r.result);
      r.onblocked=()=>reject(Error('Закройте другие вкладки MedAcademy'));
    });
  }
  async function run(mode,action){
    const db=await open();
    return new Promise((resolve,reject)=>{
      let value;
      try{
        const tx=db.transaction(store,mode),r=action(tx.objectStore(store));
        r.onsuccess=()=>{value=r.result};
        tx.oncomplete=()=>{db.close();resolve(value)};
        tx.onabort=tx.onerror=()=>{db.close();reject(tx.error||Error('Хранилище недоступно'))};
      }catch(e){db.close();reject(e)}
    });
  }
  const pack=f=>({name:f.name,type:f.type,lastModified:f.lastModified,blob:f});
  const unpack=f=>new File([f.blob],f.name,{type:f.type,lastModified:f.lastModified});
  window.MedAssets={
    save:(key,files)=>run('readwrite',s=>s.put(files.map(pack),key)),
    load:async key=>(await run('readonly',s=>s.get(key))||[]).map(unpack),
    remove:key=>run('readwrite',s=>s.delete(key))
  };
})();
