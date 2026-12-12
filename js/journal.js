// The notebook lives outside the game frame. It never feeds pointer input
// back into swimming and only animates the current, discovered specimen.
function createJournal(Z,sim,stations,freeze,travel,viewingSchool){
  const $=id=>document.getElementById(id);
  const book=$('journal'),open=$('logOpen'),rail=$('rail'),canvas=$('bookArt');
  const {places,kinds,key,region}=DiveLog;
  const current=()=>region(Z,sim.p);
  const unseen=new Set();
  let storage;
  try{storage=localStorage;}catch(_){}
  const log=DiveLog.survey(Z,storage,i=>{
    unseen.add(i);open.classList.add('new');
    open.setAttribute('aria-label','潜航手帳に新しい生物を記録');
  });
  let guide=false,area=0,entry=0,chart,request=0,epoch=0,drag=null;
  const known=i=>log.found[kinds[i][0]]!==undefined;
  const isVisited=i=>!!(log.regions&(1<<i));
  const number=i=>String(i+1).padStart(2,'0');
  const entries=i=>kinds.map((k,j)=>k[1]===i?j:-1).filter(j=>j>=0);
  const representative=i=>{
    const group=entries(i);
    return group.find(j=>unseen.has(j))??group.find(known)??group[0];
  };
  // Account for perspective before testing whether a subject is in view.
  // Only the dedicated garden lens or a close swim records the small polyps.
  function encounter(camera,w,h,whale,ray,bell,bottom,moon,shoalSeen,octopus,eye,visitor){
    const p=sim.p;
    function inside(x,y,z,r=0){
      const k=camera.z/(camera.z-z);
      return Math.abs(camera.x-x)*k<w*.5+r&&Math.abs(camera.y-y)*k<h*.5+r;
    }
    if(visitor&&inside(visitor.x,visitor.y,visitor.z))log.record(12,p);
    switch(current()){
      case 0:
        if(!known(0)&&sim.fish.some(f=>f.k===0&&inside(f.x,f.y,-f.d)))log.record(0,p);
        break;
      case 1:if(ray&&inside(ray.x,ray.y,ray.z,12))log.record(1,p);break;
      case 2:if(bell&&inside(bell.x,bell.y,bell.z,32))log.record(2,p);break;
      case 3:if(inside(984,-892,-36,18))log.record(3,p);break;
      case 4:
        if(whale&&inside(whale.x,whale.y,whale.z,36))log.record(4,p);
        if((bottom||Math.hypot(p.x-1618,p.y+901)<71)&&inside(1618,-901,-7,9))log.record(5,p);
        if(shoalSeen)log.record(9,p);
        break;
      case 8:
        if(eye&&inside(eye.x,eye.y,eye.z,17))log.record(11,p);
        break;
      case 7:
        if(octopus&&inside(octopus.x,octopus.y,octopus.z,16))log.record(10,p);
        break;
      case 6:
        if(moon&&inside(moon.x,moon.y,moon.z,27))log.record(8,p);
        break;
      case 5:
        if(inside(2305,-943,-3)||inside(2389,-925,-4)||inside(2185,-923,-4))log.record(6,p);
        if(inside(2300,-867,-12)||inside(2191,-890,-12)||inside(2453,-886,-12))log.record(7,p);
        break;
    }
  }
  function flush(){
    log.flush();
    $('saveStatus').textContent=log.saved?'このブラウザに自動保存':'保存できないため、このページを開いている間だけ記録';
    $('saveStatus').classList.toggle('unsaved',!log.saved);
  }
  addEventListener('storage',e=>{if(e.key===key){log.merge(e.newValue);if(book.open)render();}});
  addEventListener('pagehide',flush);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)flush();});
  setInterval(()=>log.flush(),2400);

  function context(el){
    const w=el.clientWidth,h=el.clientHeight,d=Math.min(2,devicePixelRatio||1);
    const x=Math.ceil(w*d),y=Math.ceil(h*d);
    if(el.width!==x||el.height!==y){el.width=x;el.height=y;}
    const c=el.getContext('2d');
    c.setTransform(d,0,0,d,0,0);
    c.clearRect(0,0,w,h);
    return {c,w,h};
  }
  function plate(c,w,h,t){
    const id=kinds[entry][0],cx=w*.5,cy=h*.5;
    const r=Math.min(w*.47,h*.54),rand=Z.mulberry(6390);
    const gradient=c.createRadialGradient(cx,cy,0,cx,cy,Math.max(w,h)*.68);
    gradient.addColorStop(0,'#124460');gradient.addColorStop(.58,'#072131');gradient.addColorStop(1,'#030d1b');
    c.fillStyle=gradient;c.fillRect(0,0,w,h);
    c.strokeStyle='#77cae214';c.lineWidth=1;
    c.beginPath();
    for(let x=cx%32;x<w;x+=32){c.moveTo(x,0);c.lineTo(x,h);}
    for(let y=cy%32;y<h;y+=32){c.moveTo(0,y);c.lineTo(w,y);}
    c.stroke();
    for(let j=0;j<130;j++){
      c.fillStyle=j%8?'#98e9ee49':'#c9ffff93';
      const v=.4+rand()*1.2;
      c.fillRect(rand()*w,((rand()*h-t*v*3)%h+h)%h,v,v);
    }
    c.beginPath();
    for(let i=0;i<120;i++){
      const a=i*Math.PI/60;
      const b=i%10===0?10:3;
      c.moveTo(cx+Math.cos(a)*r*.94,cy+Math.sin(a)*r*.94);
      c.lineTo(cx+Math.cos(a)*(r*.94-b),cy+Math.sin(a)*(r*.94-b));
    }
    c.strokeStyle='#85ecf349';c.stroke();
    for(const k of [.53,.83,.98]){
      c.beginPath();c.arc(cx,cy,r*k,0,Math.PI*2);
      c.strokeStyle=k===.83?'#95f3f12f':'#80dded17';c.stroke();
    }
    const size=Math.min(w*.92,h*((id==='whale'||id==='astral'||id==='hunter')?2.1:1.31));
    if(!known(entry))c.globalAlpha=.18;
    specimen(c,id,cx,cy,size,t);
    c.globalAlpha=1;
    if(!known(entry)){
      c.fillStyle='#072133bb';c.fillRect(0,0,w,h);
      c.font='32px monospace';c.textAlign='center';c.fillStyle='#94becd';c.fillText('?',cx,cy+10);
    }
  }
  function paint(now=performance.now()){
    if(!book.open)return;
    const {c,w,h}=context(canvas);
    if(!w||!h)return;
    if(guide)plate(c,w,h,(now-epoch)*.001);
    else chart.paint(c,w,h,area,sim.p);
  }
  let lastPaint=0;
  function animate(now){
    if(now-lastPaint>40){paint(now);lastPaint=now;}
    request=requestAnimationFrame(animate);
  }
  const still=matchMedia('(prefers-reduced-motion: reduce)');
  function render(){
    cancelAnimationFrame(request);
    if(!book.open)return;
    if(!guide&&!chart)chart=createChart(Z,log,stations);
    canvas.style.cursor='';
    book.classList.toggle('map',!guide);
    book.classList.toggle('zoom',!guide&&chart.mag>1);
    $('atlasTab').setAttribute('aria-pressed',!guide);
    $('guideTab').setAttribute('aria-pressed',guide);
    $('atlasTab').querySelector('b').textContent=places.filter((_,j)=>isVisited(j)).length+' / '+places.length;
    $('guideTab').querySelector('b').textContent=Object.keys(log.found).length+' / '+kinds.length;
    for(const id of ['mapTools','mapLegend'])$(id).hidden=guide;
    $('plateId').hidden=!guide;
    $('plateId').textContent='PLATE  /  '+number(entry);
    const [id,r,name,en,hint,desc]=kinds[entry],seen=known(entry);
    const zone=guide?r:area,place=places[zone];
    const depth=(-stations[zone][1]*Z.M_PER_UNIT).toFixed(1)+' m';
    const list=entries(zone),count=list.filter(known).length;
    $('plateTitle').textContent=guide?'BIOLOGICAL RECORD':'DEPTH  /  '+(-sim.p.y*Z.M_PER_UNIT).toFixed(1)+' m';
    $('recordStatus').textContent=guide?('No. '+number(entry)+(seen?'　観察済み':'　未発見')):
      ('水域 '+number(area)+(area===current()?'　現在地':isVisited(area)?'　訪問済み':'　未踏'));
    $('recordName').textContent=guide?(seen?name:'未発見の生物'):place[0];
    $('latin').textContent=guide?(seen?en:'Unknown specimen'):place[1];
    $('recordMeta').textContent=guide?place[0]+(seen?'　初見 '+log.found[id].toFixed(1)+' m':'　探索のヒント'):
      '移動先 '+depth+'　生物 '+count+' / '+list.length;
    $('recordNote').textContent=guide?(seen?desc:hint):place[3];
    $('seeOther').textContent=guide?'地図で見る':'図鑑を見る';
    $('revisit').textContent=guide&&seen?'現地へ':'水域へ移動';
    $('enlarge').textContent=chart.mag>1?'−':'＋';
    $('enlarge').setAttribute('aria-label',chart.mag>1?'地図を縮小':'地図を拡大');
    if(guide){
      unseen.delete(entry);
      if(!unseen.size){open.classList.remove('new');open.setAttribute('aria-label','潜航手帳');}
    }
    const active=rail.contains(document.activeElement);
    rail.replaceChildren();
    const selected=guide?entry:area;
    (guide?kinds:places).forEach((k,i)=>{
      const button=document.createElement('button');
      button.className='entry';
      const discovered=guide?known(i):isVisited(i);
      button.classList.toggle('known',discovered);
      button.classList.toggle('unread',guide?unseen.has(i):entries(i).some(j=>unseen.has(j)));
      button.setAttribute('aria-current',i===selected);
      const text=guide?(discovered?k[2]:'未発見'):k[0];
      button.setAttribute('aria-label',number(i)+' '+text);
      if(guide){
        const art=document.createElement('canvas');art.setAttribute('aria-hidden','true');button.append(art);
      }else{
        const mark=document.createElement('span');mark.textContent=number(i);button.append(mark);
      }
      button.append(text);
      button.onclick=()=>select(i);
      rail.append(button);
    });
    if(guide)Array.from(rail.children).forEach((el,i)=>{
      const {c,w,h}=context(el.firstChild);
      if(!known(i))c.globalAlpha=.24;
      specimen(c,kinds[i][0],w*.5,h*.5,Math.min(w*.94,h*1.44),0,true);
    });
    if(active)rail.children[selected].focus({preventScroll:true});
    book.querySelector('.bookInfo').scrollTop=0;
    epoch=performance.now();paint(epoch);
    if(guide&&seen&&!still.matches)request=requestAnimationFrame(animate);
  }
  function select(i){
    if(guide)entry=i;else{area=i;chart.focus(i);}
    render();
  }
  function tab(showGuide){
    if(guide===showGuide)return;
    if(showGuide){
      if(kinds[entry][1]!==area||!known(entry))entry=representative(area);
    }else{area=kinds[entry][1];chart.focus(area);}
    guide=showGuide;render();
  }
  function show(){
    if(book.open)return;
    freeze(true);
    log.visit(sim.p);flush();
    area=current();entry=area===4&&viewingSchool()&&known(9)?9:representative(area);guide=false;
    if(chart)chart.zoom(1,area);
    book.showModal();render();
    $('atlasTab').focus({preventScroll:true});
  }
  function close(){
    if(!book.open)return;
    cancelAnimationFrame(request);drag=null;
    book.close();freeze(false);
  }
  $('bookClose').onclick=close;
  book.oncancel=e=>{e.preventDefault();close();};
  open.onclick=show;
  $('guideTab').onclick=()=>tab(true);
  $('atlasTab').onclick=()=>tab(false);
  $('seeOther').onclick=()=>tab(!guide);
  $('revisit').onclick=()=>{
    const dest=guide?kinds[entry][1]:area;
    close();travel(dest,guide&&known(entry)?kinds[entry][0]:null);
  };
  $('enlarge').onclick=()=>{chart.zoom(chart.mag>1?1:2.5,area);render();};
  $('locate').onclick=()=>{area=current();chart.zoom(1,area);render();};
  canvas.onpointerdown=e=>{
    if(guide)return;
    canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,id:e.pointerId,total:0};
  };
  canvas.onpointermove=e=>{
    if(!drag){
      canvas.style.cursor=!guide&&chart.hit(e.offsetX,e.offsetY)?'pointer':'';
      return;
    }
    if(e.pointerId!==drag.id)return;
    const x=e.clientX-drag.x,y=e.clientY-drag.y;
    drag.total+=Math.hypot(x,y);drag.x=e.clientX;drag.y=e.clientY;
    if(chart.mag>1){chart.pan(x,y);paint();}
  };
  canvas.onpointercancel=()=>{drag=null;};
  canvas.onpointerup=e=>{
    if(!drag||e.pointerId!==drag.id)return;
    const r=canvas.getBoundingClientRect(),k=chart.hit(e.clientX-r.left,e.clientY-r.top);
    const tap=drag.total<9;
    drag=null;
    if(!tap||!k)return;
    if(k.entry!==undefined){guide=true;select(k.entry);}
    else select(k.area);
  };
  addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    if(!book.open&&e.code!=='KeyZ')return;
    e.stopImmediatePropagation();
    if(e.code==='KeyZ'||e.code==='Escape'){
      e.preventDefault();
      if(!e.repeat){if(book.open)close();else show();}
    }else if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
      e.preventDefault();
      const n=guide?kinds.length:places.length;
      select(((guide?entry:area)+(e.code==='ArrowLeft'?-1:1)+n)%n);
    }
  },true);
  new ResizeObserver(()=>{if(book.open)render();}).observe(canvas);
  return {log,encounter,show,close,get active(){return book.open;}};
}
