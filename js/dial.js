// The same control moves into the photo dialog. A light change never
// dispatches movement or a pulse to the underlying water.
function createTimeDial(day,weather,tide,sound,change){
  const $=id=>document.getElementById(id),panel=$('timePanel'),slider=$('timeSlider');
  const actions=[$('timeOpen'),$('lensTime')];
  const skies=Array.from($('skies').children),rates=Array.from($('daySpeed').children);
  const modes={fixed:'時刻を固定',auto:'6分で一周',fast:'24秒で一周',classic:'v0.14.0 の照明'};
  let owner=null,stamp='';
  const fronts=Array.from($('weatherPresets').children);
  const strip=$('frontTrack').firstElementChild;
  let forecast=tide.hunt?'life':weather.mode!=='clear';
  function tab(show){
    forecast=show;
    $('lifeControls').hidden=show!=='life';
    $('lifeTab').setAttribute('aria-pressed',show==='life');
    $('tideControls').hidden=show!=='tide';
    $('tideTab').setAttribute('aria-pressed',show==='tide');
    $('weatherControls').hidden=show!==true;
    $('timeControls').hidden=!!show;
    $('weatherTab').setAttribute('aria-pressed',show===true);
    $('clockTab').setAttribute('aria-pressed',!show);
    place();
  }
  function choose(mode){
    if(day.mode==='classic')day.rate('fixed');
    weather.set(mode);
    sound();change();refresh();
  }
  fronts.forEach(el=>el.onclick=()=>choose(el.dataset.weather));
  const tides=Array.from(panel.querySelectorAll('[data-tide]'));
  $('lifeTab').onclick=()=>tab('life');
  $('lifeRest').onclick=()=>{tide.choose('off');change();refresh();};
  $('sing').onclick=()=>{
    if(day.mode==='classic')day.rate('fixed');
    if(!tide.quiet)tide.choose('auto');
    close();sound();change('sing');refresh();
  };
  $('tideTab').onclick=()=>tab('tide');
  tides.forEach(el=>el.onclick=()=>{
    if(day.mode==='classic')day.rate('fixed');
    tide.choose(el.dataset.tide);sound();change(el.dataset.tide);refresh();
    if(tide.active)close();
  });
  $('weatherTab').onclick=()=>tab(true);
  $('clockTab').onclick=()=>tab(false);
  $('frontAuto').onclick=()=>choose(weather.automatic?SeaWeather.names[weather.state.kind]:'auto');
  $('flashToggle').onclick=()=>{
    weather.lightning(!weather.bolts);
    try{localStorage.setItem('lumen-drift.lightning',weather.bolts?'on':'off');}catch(_){}
    change();refresh();
  };
  $('fireFlash').onclick=()=>{
    if(!day.light.enabled)choose('storm');
    if(weather.strike()){
      sound();change();refresh();close();
    }
  };
  tab(forecast);
  function forecastUI(old){
    const active=weather.state.kind,cycle=weather.automatic;
    for(const el of actions){
      el.dataset.front=old?'clear':SeaWeather.names[active];
    }
    fronts.forEach((el,i)=>el.setAttribute('aria-pressed',!old&&active===i));
    $('frontAuto').setAttribute('aria-pressed',cycle&&!old);
    strip.style.transform='scaleX('+(cycle&&!old?weather.progress:0)+')';
    $('flashToggle').textContent='雷光 '+(weather.bolts?'ON':'OFF');
    $('flashToggle').setAttribute('aria-pressed',weather.bolts);
    $('fireFlash').disabled=!weather.bolts||!weather.ready;
    $('weatherStatus').textContent=old?'天候を選ぶと新しい照明に戻ります':
      cycle?weather.title+'　·　晴れから嵐へ、再び晴れへ':
      !weather.bolts?'雷光と雷鳴はオフです':
      !weather.ready?'次の雷光は数秒再生すると呼べます':
      '「雷光を呼ぶ」で嵐の一瞬を撮影できます';
  }
  function refresh(){
    const minute=Math.floor(day.minutes+1e-7);
    const key=minute+' '+day.mode+' '+day.light.enabled+' '+weather.revision+' '+
      weather.state.kind+' '+weather.ready+' '+Math.floor(weather.progress*60)+' '+tide.quiet+' '+tide.phase;
    if(key===stamp)return;
    stamp=key;
    const time=SeaTime.text(day.minutes),phase=SeaTime.period(day.minutes);
    const old=!day.light.enabled;
    forecastUI(old);
    const selected=tide.quiet?'off':tide.phase||'auto';
    tides.forEach(el=>el.setAttribute('aria-pressed',!old&&el.dataset.tide===selected));
    $('lifeRest').setAttribute('aria-pressed',tide.quiet);
    $('lifeStatus').textContent=old?'場面を選ぶと新しい照明に戻ります':
      tide.quiet?'静穏　·　潮と夜渡りを休止中':tide.hunt?tide.title+'　·　群れの動きと灯りに注目':
      '深海で待つか、場面を選んで呼び出せます';
    $('tideStatus').textContent=old?'潮を選ぶと新しい照明に戻ります':
      tide.quiet?'静穏　·　海の呼吸を休止中':tide.active?tide.title+'　·　通過後は自然に戻ります':
      '自然　·　潮の巡りを待つか、現象を選択';
    for(const el of actions)el.dataset.current=old?'':tide.phase;
    for(const el of actions){
      el.dataset.sky=old?1:phase;
      el.querySelector('b').textContent=old?'旧照明':time;
      el.setAttribute('aria-label','海の時間・天候・潮・生態　'+(old?'旧照明':time+' '+weather.title));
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
    if($('shutter').disabled)return;
    if(e.code==='Slash'){
      e.stopImmediatePropagation();e.preventDefault();
      if(!e.repeat)choose(SeaWeather.names[(weather.state.kind+1)%4]);
      return;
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
