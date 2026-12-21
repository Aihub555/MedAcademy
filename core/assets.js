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
  async function sanitizeScans(files){
    const out=[];let bytes=0;
    for(const [i,file] of files.entries()){
      const bitmap=await createImageBitmap(file);
      try{
        if(bitmap.width*bitmap.height>12000000)throw Error('Срез превышает 12 мегапикселей');
        const canvas=document.createElement('canvas');canvas.width=bitmap.width;canvas.height=bitmap.height;
        canvas.getContext('2d').drawImage(bitmap,0,0);
        const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Не удалось создать PNG')),'image/png'));
        bytes+=blob.size;if(blob.size>20*1024*1024||bytes>200*1024*1024)throw Error('Очищенная серия превышает лимит хранения');
        out.push(new File([blob],'slice-'+String(i+1).padStart(4,'0')+'.png',{type:'image/png',lastModified:0}));canvas.width=canvas.height=1;
      }finally{bitmap.close()}
    }return out;
  }
  function write(action,epoch=MedCore.epoch()){return MedCore.locked(()=>{if(epoch!==MedCore.epoch())throw Error('Данные очищены в другой вкладке');return run('readwrite',action)})}
  const unpack=f=>new File([f.blob],f.name,{type:f.type,lastModified:f.lastModified});
  window.MedAssets={
    save:(key,files,epoch)=>write(s=>s.put(files.map(pack),key),epoch),
    load:async key=>(await run('readonly',s=>s.get(key))||[]).map(unpack),
    remove:key=>write(s=>s.delete(key)),
    clear:()=>run('readwrite',s=>s.clear()),sanitizeScans
  };
})();
