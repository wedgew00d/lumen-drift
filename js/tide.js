// 海の呼吸. All times are simulation ticks. Pausing, framing a photo or
// changing the sun must never advance a migration or roll a new visitor.
const LivingSea=(()=>{
  const names={shadow:'巨影',school:'大回遊',cloud:'発光雲',relay:'光の連鎖',stars:'星降りの潮'};
  const cues={voyage:4,shadow:8,school:15,cloud:23,relay:29,stars:43};
  function create(mode,reduced=false){
    let alone=false,active=false,quiet=false,rare=false,frame=0,wait=0,count=0,dir=1,serial=0;
    let random=190058;
    function dice(n){
      random=(Math.imul(random,1664525)+1013904223)>>>0;
      return Math.floor(random*n/4294967296);
    }
    function begin(time,stars,direction){
      alone=time===10;serial++;active=true;quiet=false;rare=stars;dir=direction;frame=time*60;
    }
    function rest(seconds){
      active=false;rare=false;frame=0;wait=seconds*60;
    }
    function choose(key){
      if(Object.hasOwn(cues,key))begin(cues[key],key==='stars',1);
      else{
        quiet=key==='off'||(key!=='auto'&&reduced);
        rest(16);
      }
    }
    choose(mode);
    function step(audio,enabled){
      if(quiet||!enabled)return;
      if(!active){
        if(--wait<=0){
          count++;
          // A school can arrive alone. Every fourth passage turns to starfall.
          begin(count%4===2?10:0,count%4===0,dice(2)?1:-1);
        }
        return;
      }
      frame++;
      if(frame===(rare?54:38)*60){rest(18+dice(14));return;}
      if(frame%60===0){
        const t=frame/60;
        if(t===5||t===12||t===26||t===29||t===36||t===42||t===45){
          if(t<36||rare)audio?.event({t:'tide',at:t});
        }
      }
    }
    function phase(){
      const t=frame/60;
      return !active?'':t<11&&!alone?'shadow':t<19?'school':t<26?'cloud':rare&&t>=34?'stars':'relay';
    }
    return {step,choose,get active(){return active;},get quiet(){return quiet;},
      get alone(){return alone;},get rare(){return rare;},get seconds(){return frame/60;},get serial(){return serial;},
      get dir(){return dir;},get phase(){return phase();},get title(){return names[phase()]||'';}};
  }
  return {create,names};
})();
if(typeof module!=='undefined')module.exports=LivingSea;
