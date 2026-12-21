/* User-initiated local storage of de-identified teaching files only. */
(() => {
  const name='medacademy-teaching-assets-v1', store='assets';
  function open(){
    return new Promise((resolve,reject)=>{
      if(!window.indexedDB){reject(Error('IndexedDB недоступна'));return}
      const r=indexedDB.open(name,1);let expired=false;const timer=setTimeout(()=>{expired=true;reject(Error('IndexedDB не ответила. Попробуйте открыть приложение в обычном режиме браузера.'))},10000);
      r.onupgradeneeded=()=>r.result.createObjectStore(store);
      r.onerror=()=>{clearTimeout(timer);reject(r.error)};r.onsuccess=()=>{clearTimeout(timer);if(expired)r.result.close();else resolve(r.result)};
      r.onblocked=()=>{expired=true;clearTimeout(timer);reject(Error('Закройте другие вкладки MedAcademy'))};
    });
  }
  async function run(mode,action){
    const db=await open();
    return new Promise((resolve,reject)=>{
      let value,timer;
      try{
        const tx=db.transaction(store,mode),r=action(tx.objectStore(store));
        timer=setTimeout(()=>{try{tx.abort()}catch(_){}db.close();reject(Error('Превышено время ожидания локальной записи'))},10000);
        r.onsuccess=()=>{value=r.result};
        tx.oncomplete=()=>{clearTimeout(timer);db.close();resolve(value)};
        tx.onabort=tx.onerror=()=>{clearTimeout(timer);db.close();reject(tx.error||Error('Хранилище недоступно'))};
      }catch(e){clearTimeout(timer);db.close();reject(e)}
    });
  }
  const pack=async f=>({name:f.name,type:f.type,lastModified:f.lastModified,bytes:await f.arrayBuffer()});
  async function decode(file){if(typeof createImageBitmap==='function'){try{const b=await createImageBitmap(file);return {image:b,width:b.width,height:b.height,close:()=>b.close()}}catch(_){}}const url=URL.createObjectURL(file);try{const img=new Image();await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error('Не удалось декодировать изображение'));img.src=url});return {image:img,width:img.naturalWidth,height:img.naturalHeight,close:()=>URL.revokeObjectURL(url)}}catch(e){URL.revokeObjectURL(url);throw e}}
  async function sanitizeScans(files){
    const out=[];let bytes=0;
    for(const [i,file] of files.entries()){
      const bitmap=await decode(file);
      try{
        if(bitmap.width*bitmap.height>12000000)throw Error('Срез превышает 12 мегапикселей');
        const canvas=document.createElement('canvas');canvas.width=bitmap.width;canvas.height=bitmap.height;
        canvas.getContext('2d').drawImage(bitmap.image,0,0);
        const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Не удалось создать PNG')),'image/png'));
        bytes+=blob.size;if(blob.size>20*1024*1024||bytes>200*1024*1024)throw Error('Очищенная серия превышает лимит хранения');
        out.push(new File([blob],'slice-'+String(i+1).padStart(4,'0')+'.png',{type:'image/png',lastModified:0}));canvas.width=canvas.height=1;
      }finally{bitmap.close()}
    }return out;
  }
  function write(action,epoch=MedCore.epoch()){return MedCore.locked(()=>{if(epoch!==MedCore.epoch())throw Error('Данные очищены в другой вкладке');return run('readwrite',action)})}
  const unpack=f=>new File([f.bytes??f.blob],f.name,{type:f.type,lastModified:f.lastModified});
  window.MedAssets={
    save:async(key,files,epoch=MedCore.epoch())=>{const packed=await Promise.all(files.map(pack));return write(s=>s.put(packed,key),epoch)},
    load:async key=>(await run('readonly',s=>s.get(key))||[]).map(unpack),
    remove:key=>write(s=>s.delete(key)),
    clear:()=>run('readwrite',s=>s.clear()),sanitizeScans
  };
})();
