// The same control moves into the photo dialog. A light change never
// dispatches movement or a pulse to the underlying water.
function createTimeDial(day,change){
  const $=id=>document.getElementById(id),panel=$('timePanel'),slider=$('timeSlider');
  const actions=[$('timeOpen'),$('lensTime')];
  const skies=Array.from($('skies').children),rates=Array.from($('daySpeed').children);
  const modes={fixed:'時刻を固定',auto:'6分で一周',fast:'24秒で一周',classic:'v0.14.0 の照明'};
  let owner=null,stamp='';
  function refresh(){
    const minute=Math.floor(day.minutes+1e-7),key=minute+' '+day.mode+' '+day.light.enabled;
    if(key===stamp)return;
    stamp=key;
    const time=SeaTime.text(day.minutes),phase=SeaTime.period(day.minutes);
    const old=!day.light.enabled;
    for(const el of actions){
      el.dataset.sky=old?1:phase;
      el.querySelector('b').textContent=old?'旧照明':time;
      el.setAttribute('aria-label','海の時間　'+(old?'旧照明':time));
    }
    const title=old?'旧照明':time;
    $('dialHour').textContent=title;
    slider.value=minute%1440;
    slider.setAttribute('aria-valuetext',time);
    skies.forEach((el,i)=>el.setAttribute('aria-pressed',!old&&phase===i));
    rates.forEach(el=>el.setAttribute('aria-pressed',el.dataset.cycle===day.mode));
    $('seaStatus').textContent=old&&day.mode!=='classic'?'時刻を選ぶと新しい照明に戻ります':
      modes[day.mode]+(day.mode==='fixed'?'　·　スライダーで調整':day.mode==='classic'?'':'　·　再生に連動');
  }
  function place(){
    if(!owner)return;
    const box=owner.getBoundingClientRect();
    const camera=owner===actions[1],portrait=innerHeight>innerWidth;
    // On tall phones use the lower control area, leaving the sea unobscured.
    let y=box.top>innerHeight*.6?box.top-panel.offsetHeight-6:box.bottom+7;
    let x=camera?innerWidth*.974-panel.offsetWidth:innerWidth*.03;
    if(portrait){
      x=(innerWidth-panel.offsetWidth)/2;
      y=camera?$('studio').querySelector('footer').getBoundingClientRect().top-panel.offsetHeight-4:
        innerHeight*.5;
    }else if(!camera){
      y=Math.max(y,$('perf').getBoundingClientRect().bottom+8);
    }
    panel.style.left=Math.max(6,Math.min(x,innerWidth-panel.offsetWidth-6))+'px';
    panel.style.top=Math.max(4,Math.min(y,innerHeight-panel.offsetHeight-4))+'px';
  }
  function close(){
    if(!owner)return;
    panel.hidden=true;owner.setAttribute('aria-expanded',false);owner=null;
  }
  function toggle(el){
    if(owner===el){close();return;}
    close();
    $('fxPanel').classList.remove('show');
    owner=el;
    (el===actions[1]?$('studio'):document.body).append(panel);
    panel.hidden=false;
    el.setAttribute('aria-expanded',true);
    refresh();place();
  }
  function set(v){day.set(v);change();refresh();}
  actions.forEach(el=>el.onclick=()=>toggle(el));
  skies.forEach((el,i)=>el.onclick=()=>set(SeaTime.presets[i]));
  rates.forEach(el=>el.onclick=()=>{
    day.rate(el.dataset.cycle);change();refresh();
  });
  slider.oninput=()=>set(+slider.value);
  $('closeTime').onclick=close;
  addEventListener('pointerdown',e=>{
    if(owner&&!panel.contains(e.target)&&!owner.contains(e.target))close();
  },true);
  addEventListener('resize',place);
  addEventListener('keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey||$('journal').open||$('album').open)return;
    if(e.code==='Escape'&&owner){
      e.stopImmediatePropagation();e.preventDefault();close();return;
    }
    if(e.code==='BracketLeft'||e.code==='BracketRight'){
      e.stopImmediatePropagation();e.preventDefault();
      if(!e.repeat)set(SeaTime.presets[(SeaTime.period(day.minutes)+(e.code==='BracketRight'?1:3))%4]);
      return;
    }
    if(owner&&panel.contains(e.target)&&/^(Arrow|Enter|Home|End|Page|Space)/.test(e.code)){
      e.stopImmediatePropagation();return;
    }
    if(['Digit8','KeyH','KeyZ','Space'].includes(e.code))close();
  },true);
  refresh();
  return {refresh,close};
}
