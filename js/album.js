// Keep photos out of the small, synchronous trail store. A thumbnail index
// loads independently of the full-size JPEG, even with hundreds of entries.
function createAlbum(onCamera,freeze){
  const $=id=>document.getElementById(id);
  const album=$('album'),strip=$('contactSheet'),image=$('fullPhoto'),save=$('exportPhoto');
  let opening,entries=[],selected=-1,epoch=0,request=0,fullURL='',thumbURL='';
  const temporary=new Map(),urls=[];
  const storage='このブラウザに記録されます。残したい写真は「保存」で端末にも保存してください。';
  function connect(){
    if(!opening)opening=new Promise((resolve,reject)=>{
      const open=indexedDB.open('lumen-drift.photos.v1',1);
      open.onupgradeneeded=()=>{
        for(const key of ['index','prints'])open.result.createObjectStore(key);
      };
      open.onsuccess=()=>{
        const db=open.result;
        db.onversionchange=()=>{db.close();opening=null;};
        resolve(db);
      };
      open.onblocked=open.onerror=()=>reject(Error('Open failed'));
    }).catch(e=>{opening=null;throw e;});
    return opening;
  }
  async function transaction(stores,mode,run){
    const db=await connect();
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(stores,mode);
      tx.onabort=tx.onerror=()=>reject(tx.error||Error('Transaction failed'));
      let result;
      tx.oncomplete=()=>resolve(result?.result);
      try{result=run(tx);}catch(e){tx.abort();reject(e);}
    });
  }
  function badge(thumb){
    const badge=$('film').querySelector('img');
    if(thumbURL)URL.revokeObjectURL(thumbURL);
    thumbURL=thumb?URL.createObjectURL(thumb):'';
    badge.hidden=!thumb;$('film').querySelector('svg').style.display=thumb?'none':'';
    if(thumb)badge.src=thumbURL;else badge.removeAttribute('src');
  }
  async function add(meta,blob){
    const id=meta.id;
    try{
      await transaction(['index','prints'],'readwrite',tx=>{
        tx.objectStore('index').add(meta,id);
        tx.objectStore('prints').add(blob,id);
      });
    }catch(_){
      meta.temporary=true;
      temporary.set(id,{meta,blob});
    }
    badge(meta.thumb);
    return !meta.temporary;
  }
  function release(){
    if(fullURL)URL.revokeObjectURL(fullURL);
    fullURL='';save.removeAttribute('href');image.removeAttribute('src');image.hidden=true;
    request++;
  }
  function clear(){
    release();urls.splice(0).forEach(url=>URL.revokeObjectURL(url));
    strip.replaceChildren();entries=[];selected=-1;
  }
  function confirm(value){
    $('eraseConfirm').hidden=!value;$('fileActions').hidden=value;
  }
  function message(text){
    $('emptyPage').textContent=text;
    $('emptyPage').hidden=!text;
  }
  async function select(i){
    if(i<0||i>=entries.length)return;
    const m=entries[i];selected=i;
    release();confirm(false);const order=request;
    [...strip.children].forEach((el,j)=>el.setAttribute('aria-current',j===i));
    strip.children[i].scrollIntoView({block:'nearest',inline:'nearest'});
    $('numberPhoto').textContent=(i+1)+' / '+entries.length;
    const info=$('photoInfo').children;
    info[0].textContent=m.zone+'　'+m.depth+' m'+(m.sea?'　'+m.sea:'');
    info[1].textContent=new Date(m.at).toLocaleString('ja-JP',{dateStyle:'medium',timeStyle:'short'});
    info[2].textContent=m.focal+' mm  ·  F'+m.f+'  ·  '+m.ev+' EV  ·  '+m.width+' × '+m.height;
    $('storageNote').textContent=m.temporary?'一時保存中です。閉じる前に「保存」で端末へ保存してください。':storage;
    $('caption').hidden=false;
    message('読み込み中…');
    try{
      const data=m.temporary?temporary.get(m.id).blob:
        await transaction('prints','readonly',tx=>tx.objectStore('prints').get(m.id));
      if(order!==request)return;
      fullURL=URL.createObjectURL(data);
      image.src=save.href=fullURL;save.download=m.name;
      image.alt=m.zone+'の水中写真';image.hidden=false;message('');
    }catch(_){if(order===request)message('写真を読み込めませんでした。');}
  }
  async function refresh(i=0){
    clear();const tag=++epoch;
    $('caption').hidden=true;
    message('読み込み中…');
    let loaded=[],available=true;
    try{loaded=await transaction('index','readonly',tx=>tx.objectStore('index').getAll());}
    catch(_){available=false;}
    if(tag!==epoch)return;
    entries=loaded.concat([...temporary.values()].map(o=>o.meta)).sort((a,b)=>b.at-a.at);
    badge(entries[0]?.thumb);
    if(!entries.length){
      message('まだ写真はありません。\n「撮影へ」から、海の一瞬を残してみよう。');
      $('numberPhoto').textContent='0 / 0';
      $('storageNote').textContent=available?storage:'ブラウザの記録領域が使えません。写真はこのページだけの一時保存になります。';
      return;
    }
    entries.forEach((m,j)=>{
      const button=document.createElement('button'),img=new Image();
      button.setAttribute('aria-label',(j+1)+'枚目 '+m.zone);img.alt='';
      img.loading='lazy';img.src=URL.createObjectURL(m.thumb);urls.push(img.src);
      button.appendChild(img);button.onclick=()=>select(j);strip.appendChild(button);
    });
    select(Math.min(entries.length-1,i));
  }
  function show(){
    if(album.open)return;
    album.showModal();freeze();refresh();
  }
  function close(){
    epoch++;clear();album.close();freeze();
  }
  $('closeAlbum').onclick=close;
  $('takeMore').onclick=()=>{close();onCamera();};
  $('removePhoto').onclick=()=>confirm(true);
  $('cancelErase').onclick=()=>confirm(false);
  $('eraseNow').onclick=async()=>{
    const m=entries[selected],tag=epoch;
    if(!m)return;
    $('eraseNow').disabled=true;
    try{
      if(m.temporary)temporary.delete(m.id);
      else await transaction(['index','prints'],'readwrite',tx=>{
        for(const key of ['index','prints'])tx.objectStore(key).delete(m.id);
      });
      if(tag===epoch)refresh(selected);
    }catch(_){$('storageNote').textContent='削除できませんでした。';}
    finally{$('eraseNow').disabled=false;}
  };
  $('albumTab').onclick=show;
  $('film').onclick=show;
  album.oncancel=e=>{e.preventDefault();close();};
  function keys(e){
    if(e.code==='Escape'||e.code==='KeyZ'){
      e.preventDefault();
      if(!e.repeat){if($('eraseConfirm').hidden)close();else confirm(false);}
    }
    if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
      e.preventDefault();select(selected+(e.code==='ArrowLeft'?-1:1));
    }
  }
  return {show,add,keys,get active(){return album.open;}};
}
