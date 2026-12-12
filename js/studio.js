// The viewfinder borrows the existing WebGL canvas. Its clock and controls
// live outside the swimming loop, including when the game was already paused.
function createStudio(engine){
  const $=id=>document.getElementById(id);
  const studio=$('studio'),gate=$('gate'),matte=$('matte'),canvas=$('c');
  const clamp=(v,a,b)=>Math.min(b,Math.max(v,a));
  const formats=[[640,360],[480,480],[432,540]],stops=[1.4,2,2.8,4,5.6,8,11,16,22];
  const settings=['focal','distance','aperture','ev'].map($);
  const buttons=selector=>Array.from(studio.querySelectorAll(selector));
  const pointers=new Map();
  let shooting=false,busy=false,ratio=0,speed=0,origin,state,changed=false;
  let animation,order=0,last=0,acc=0,noticeAt,focusAt,drag,pinch;
  const album=createAlbum(()=>{
    if(shooting)return;
    if($('journal').open)engine.closeBook();
    open();
  },()=>{last=0;changed=true;engine.resetTime();});
  function notice(text,time=3000){
    clearTimeout(noticeAt);
    $('photoNotice').hidden=!text;
    $('photoNotice').textContent=text;
    if(time)noticeAt=setTimeout(()=>$('photoNotice').hidden=true,time);
  }
  function rate(n){
    speed=n;last=acc=0;
    for(const b of buttons('[data-rate]'))b.setAttribute('aria-pressed',+b.dataset.rate===speed);
  }
  function fit(){
    if(!shooting)return;
    const [w,h]=formats[ratio],k=Math.min(matte.clientWidth/w,matte.clientHeight/h);
    gate.style.width=w*k+'px';gate.style.height=h*k+'px';
  }
  new ResizeObserver(fit).observe(matte);
  function format(i){
    ratio=i;
    const [w,h]=formats[i];state.w=w;state.h=h;
    for(const b of buttons('[data-ratio]'))b.setAttribute('aria-pressed',+b.dataset.ratio===i);
    $('pixels').textContent=w*4+' × '+h*4+'   JPG';
    fit();read();
  }
  function read(){
    const [lens,aim,stop,light]=settings.map(el=>+el.value);
    Object.assign(state,{focal:lens,focus:aim,f:stops[stop],ev:light});
    state.span=9000/lens;
    const values=[lens+' mm',aim.toFixed(1)+' m','F'+stops[stop],(light>0?'+':'')+light.toFixed(1)+' EV'];
    settings.forEach((el,i)=>{
      el.previousElementSibling.textContent=values[i];
      el.style.setProperty('--fill',100*(el.value-el.min)/(el.max-el.min)+'%');
    });
    changed=true;
  }
  function reset(){
    state={x:origin.x,y:origin.y};
    $('focal').value=String(Math.round(9000/origin.span));
    $('distance').value='66';$('aperture').value='6';$('ev').value='0';
    $('reticle').hidden=true;
    format(innerHeight>innerWidth?2:0);
  }
  function open(){
    if(shooting||album.active||$('journal').open)return;
    shooting=true;
    origin=engine.begin();
    $('photoZone').textContent=origin.zone;
    $('photoDepth').textContent=origin.depth+' m';
    gate.prepend(canvas);studio.showModal();
    notice('');rate(0);reset();
    $('shutter').focus({preventScroll:true});
    animation=requestAnimationFrame(animate);
  }
  function close(){
    if(busy||!shooting)return;
    cancelAnimationFrame(animation);
    shooting=false;rate(0);pointers.clear();drag=pinch=null;
    $('view').append(canvas);studio.close();engine.end();
  }
  function advance(){
    if(busy)return;
    rate(0);engine.step();changed=true;
  }
  function ping(){
    if(busy)return;
    engine.pulse(state);
    if(!speed)rate(.25);
  }
  function draw(){
    engine.render(state,false);changed=false;
  }
  function animate(now){
    if(!shooting)return;
    animation=requestAnimationFrame(animate);
    if(busy||album.active||document.hidden){last=0;return;}
    const delta=last?clamp(now-last,0,100):0;last=now;
    acc+=delta*speed*.06;
    for(;acc>=1;acc--){engine.step();changed=true;}
    if(changed)draw();
  }
  function pan(dx,dy){
    state.x=clamp(state.x+dx,Math.max(24,origin.x-230),Math.min(DiveSim.WORLD-24,origin.x+230));
    state.y=clamp(state.y+dy,Math.max(DiveSim.SEABED+18,origin.y-148),Math.min(-5,origin.y+148));
    $('reticle').hidden=true;changed=true;
  }
  function magnify(f){
    $('focal').value=Math.round(f);read();
  }
  function focusAtPoint(x,y){
    const box=gate.getBoundingClientRect();
    const a=clamp((x-box.left)/box.width,0,1),b=clamp((y-box.top)/box.height,0,1);
    if(changed)draw();
    $('distance').value=engine.pick(a,1-b);
    read();
    const mark=$('reticle');
    mark.style.left=100*a+'%';mark.style.top=100*b+'%';mark.hidden=false;
    clearTimeout(focusAt);focusAt=setTimeout(()=>mark.hidden=true,1200);
  }
  gate.onpointerdown=e=>{
    if(busy||e.button!==0)return;
    gate.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,e);
    if(pointers.size===1)drag={x:e.clientX,y:e.clientY,travel:0};
    else{
      drag=null;
      const [a,b]=pointers.values();
      pinch={dist:Math.max(2,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)),lens:state.focal};
    }
  };
  gate.onpointermove=e=>{
    if(!pointers.has(e.pointerId)||busy)return;
    pointers.set(e.pointerId,e);
    if(pinch&&pointers.size===2){
      const [a,b]=pointers.values();
      magnify(pinch.lens*Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)/pinch.dist);
    }else if(drag){
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      const scale=state.span/Math.max(gate.clientWidth,gate.clientHeight);
      drag.travel+=Math.hypot(dx,dy);drag.x=e.clientX;drag.y=e.clientY;
      if(drag.travel>4)pan(-dx*scale,dy*scale);
    }
  };
  gate.onpointerup=gate.onpointercancel=e=>{
    if(!pointers.delete(e.pointerId))return;
    if(drag&&e.type==='pointerup'&&drag.travel<=4&&!busy)focusAtPoint(e.clientX,e.clientY);
    drag=pinch=null;
  };
  gate.onwheel=e=>{
    e.preventDefault();
    if(!busy)magnify(state.focal*Math.exp(-e.deltaY*.0017));
  };
  const blob=(c,q)=>new Promise((ok,fail)=>c.toBlob(b=>b?ok(b):fail(Error('JPEG failed')),'image/jpeg',q));
  async function shoot(){
    if(busy||!shooting||album.active)return;
    busy=true;rate(0);
    const at=Date.now(),id=at.toString(36)+'-'+(++order)+'-'+Math.random().toString(36).slice(2,8);
    const shot={...state,sea:engine.seaTime()};
    $('shutter').disabled=true;
    notice('撮影中…',0);
    try{
      // Copy before the browser clears the drawing buffer. Neither the finder
      // marks nor the HTML controls are part of the WebGL render.
      const print=document.createElement('canvas'),thumb=document.createElement('canvas');
      try{
        engine.render(shot,true);
        print.width=canvas.width;print.height=canvas.height;
        print.getContext('2d',{alpha:false}).drawImage(canvas,0,0);
      }finally{draw();}
      thumb.width=260;thumb.height=Math.round(260*print.height/print.width);
      thumb.getContext('2d').drawImage(print,0,0,thumb.width,thumb.height);
      const [data,small]=await Promise.all([blob(print,.96),blob(thumb,.82)]);
      const saved=await album.add({...shot,at,id,thumb:small,width:print.width,height:print.height,
        zone:origin.zone,depth:origin.depth,name:'Lumen-Drift-'+id+'.jpg'},data);
      gate.classList.add('flash');
      setTimeout(()=>gate.classList.remove('flash'),340);
      notice(saved?'写真帖に記録しました　'+print.width+' × '+print.height:
        '一時保存しました。写真帖の「保存」で端末に残してください。',saved?2500:7000);
    }catch(e){
      notice('撮影できませんでした。ほかのアプリを閉じて再度お試しください。',6000);
    }finally{busy=false;$('shutter').disabled=false;}
  }
  $('photoOpen').onclick=open;
  $('shutter').onclick=shoot;
  $('endPhoto').onclick=close;
  $('homeLens').onclick=reset;
  $('photoPing').onclick=ping;
  $('advanceOne').onclick=advance;
  studio.oncancel=e=>{e.preventDefault();close();};
  $('gridToggle').onclick=()=>{
    $('guides').hidden=!$('guides').hidden;
    $('gridToggle').setAttribute('aria-pressed',!$('guides').hidden);
  };
  for(const el of settings)el.oninput=read;
  for(const b of buttons('[data-rate]'))b.onclick=()=>rate(+b.dataset.rate);
  for(const b of buttons('[data-ratio]'))b.onclick=()=>format(+b.dataset.ratio);
  studio.addEventListener('click',e=>{if(busy){e.stopImmediatePropagation();e.preventDefault();}},true);
  addEventListener('keydown',e=>{
    if(album.active){e.stopImmediatePropagation();album.keys(e);return;}
    if(e.metaKey||e.ctrlKey||e.altKey)return;
    if(!shooting){
      if(e.code==='Digit8'&&!e.shiftKey&&!$('journal').open){
        e.stopImmediatePropagation();e.preventDefault();if(!e.repeat)open();
      }
      return;
    }
    e.stopImmediatePropagation();
    if(busy){e.preventDefault();return;}
    const move={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowDown:[0,-1],ArrowUp:[0,1]}[e.code];
    if(move&&e.target.tagName!=='INPUT'){
      e.preventDefault();pan(move[0]*state.span/45,move[1]*state.span/45);
    }
    if(e.repeat){if(e.code==='Space')e.preventDefault();return;}
    switch(e.code){
      case 'Escape':case 'Digit8':e.preventDefault();close();break;
      case 'Space':e.preventDefault();shoot();break;
      case 'KeyG':$('gridToggle').click();break;
      case 'KeyQ':ping();break;
      case 'KeyR':rate(speed?0:1);break;
      case 'Period':advance();break;
    }
  },true);
  return {open,close,album,invalidate(){changed=true;},get active(){return shooting;},get speed(){return speed;}};
}
