// Weather advances with the ocean simulation, independently of the solar clock.
// One second is always 60 ticks, including in photo mode and test captures.
const SeaWeather=(()=>{
  const names=['clear','cloud','rain','storm'],labels=['晴れ','曇り','雨','嵐'];
  // Cloud coverage, impact density, wind. Auto fronts interpolate these
  // continuously so no mesh, foam or sound layer has to restart on a cut.
  const states=[[0,0,0],[.65,0,.1],[.81,.76,.22],[1,1,1]];
  const fronts=[[0,0],[5,0],[13,1],[17,1],[25,2],[30,2],[36,3],[47,3],[52,2],[60,0]];
  const ease=x=>x*x*(3-2*x);
  function create(initial='clear',allow=true){
    let mode='clear',enabled=true,bolts=allow,tick=0,number=0;
    let cooldown=0,age=Infinity,wait=135,revision=0,rumble=false;
    const state={cloud:0,rain:0,wind:0,flash:0,kind:0};
    function sample(){
      let a=0,b=0,k=0;
      if(enabled&&mode==='auto'){
        let i=1;
        while(fronts[i][0]*60<tick)i++;
        const start=fronts[i-1],end=fronts[i];
        a=start[1];b=end[1];
        k=ease((tick/60-start[0])/(end[0]-start[0]));
      }else if(enabled)a=b=names.indexOf(mode);
      const from=states[a],to=states[b];
      state.kind=k<.5?a:b;
      state.cloud=from[0]+(to[0]-from[0])*k;
      state.rain=from[1]+(to[1]-from[1])*k;
      state.wind=from[2]+(to[2]-from[2])*k;
      // One soft attack and a broad decay. No secondary full-screen flashes.
      state.flash=age<15?ease(age/15):age<102?1-ease((age-15)/87):0;
    }
    function reset(){
      age=Infinity;wait=135;number=0;rumble=false;revision++;sample();
    }
    function set(value){
      if(!names.includes(value)&&value!=='auto')return;
      mode=value;tick=0;reset();
    }
    function enable(v){if(enabled!==v){enabled=v;reset();}}
    function lightning(v){
      bolts=!!v;
      reset();
    }
    function strike(){
      if(!enabled||!bolts||cooldown>0)return false;
      if(mode!=='storm'&&(mode!=='auto'||state.wind<.75))set('storm');
      // Directly expose the peak, even on a frozen frame. Thunder is fired
      // by a later simulation tick, never by a preview or photo redraw.
      age=15;cooldown=255;wait=738;rumble=true;sample();return true;
    }
    function step(){
      if(!enabled)return false;
      if(mode==='auto')tick=(tick+1)%3600;
      if(Number.isFinite(age))age++;
      if(cooldown>0)cooldown--;
      sample();
      if(bolts&&state.wind>.74){
        if(--wait<=0&&cooldown===0){
          age=0;cooldown=270;rumble=true;
          wait=[641,854,739,597][number++%4];
          state.flash=0;
        }
      }else wait=135;
      if(rumble&&age>=52){rumble=false;return true;}
      return false;
    }
    set(initial);
    return {state,set,enable,step,strike,lightning,get mode(){return mode;},
      get title(){return labels[state.kind];},get automatic(){return mode==='auto';},
      get bolts(){return bolts;},get revision(){return revision;},
      get progress(){return tick/3600;},get ready(){return cooldown===0;}};
  }
  return {names,labels,create};
})();
if(typeof module!=='undefined')module.exports=SeaWeather;
