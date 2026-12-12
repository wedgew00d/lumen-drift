// 深海の生態系. Distances below are measured on the dive plane.
// The living lights, fish steering and shadow use the same visitor position.
const DeepLife=(()=>{
  function ease(a,b,x){
    const v=Math.max(0,Math.min(1,(x-a)/(b-a)));
    return v*v*(3-2*v);
  }
  function bell(x){return Math.exp(-x*x);}
  function create(tide){
    let serial=-1,enabled=false,hunt=false,age=0,quiet=0,shade=0;
    const origin={x:0,y:0,k:1},head={x:0,y:0,dir:1};
    const echo={x:0,y:0,age:30};
    // A reply crosses the basin after the caller. The distant creatures
    // can answer even when the whale itself is outside the photograph.
    function call(x,y){
      if(enabled){echo.x=x;echo.y=y;echo.age=0;}
    }
    function answer(x,y){
      if(!enabled||echo.age>=11)return 0;
      const distance=Math.hypot(x-echo.x,y-echo.y);
      const t=echo.age-.43-distance/87;
      return ease(35,114,distance)*(bell(t*2.65)+.48*bell((t-1.18)*3.7));
    }
    function tick(audio){
      if(echo.age>=11)return;
      const before=echo.age;echo.age+=1/60;
      if(!enabled||quiet>.4)return;
      for(const t of [2.15,3.27,4.06])
        if(before<t&&echo.age>=t)audio?.event({t:'chorus',hz:t===2.15?293.66:t===3.27?440:587.33});
    }
    function sample(on,camera,w,h){
      enabled=on;
      hunt=enabled&&tide.hunt;
      age=tide.seconds;quiet=shade=0;
      if(!on||!tide.active)return;
      if(serial!==tide.serial){
        serial=tide.serial;
        origin.x=camera.x;origin.y=Math.min(-78,camera.y);
        origin.k=Math.max(.48,Math.min(w/400,h/212,1.48));
      }
      const k=origin.k;
      if(hunt){
        head.dir=-1;
        head.x=origin.x+(12-age)*52*k;
        head.y=origin.y+(31+9*Math.sin(age*.71))*k;
        quiet=ease(4.3,6.9,age)*(1-ease(20,24,age));
        shade=ease(7.2,9,age)*(1-ease(19.5,22.5,age));
      }else if(!tide.alone){
        head.dir=tide.dir;
        head.x=origin.x+((age-8)*37+46)*k*tide.dir;
        head.y=origin.y+(20+7*Math.sin(age*.58))*k;
        shade=ease(0,3,age)*(1-ease(14,18,age));
      }
    }
    function hush(x,y){
      if(!quiet)return 0;
      return quiet*(1-ease(225,380,Math.hypot(x-origin.x,y-origin.y)/origin.k));
    }
    function revive(x,y){
      if(!hunt||age<20)return 0;
      const d=Math.hypot((x-origin.x)/origin.k-90,(y-origin.y)/origin.k+30);
      return bell((age-23-d/77)*1.62)+.39*bell((age-25.25-d/77)*2.1);
    }
    // A lateral line detects the approaching bow wave before the head
    // enters view. Neighbours nearer the path turn earlier than stragglers.
    function danger(x,y){
      if(!shade&&!hunt)return 0;
      const k=origin.k,lead=(x-head.x)*head.dir/k,dy=(y-head.y)/k;
      let pressure=shade*(1-ease(38,132,Math.abs(dy)))*
        ease(hunt?-454:-219,-38,lead)*(1-ease(34,145,lead));
      if(hunt){
        const distance=(x-origin.x)/k;
        pressure=Math.max(pressure,ease(3,5.3,age+distance*.006)*(1-ease(7.2,10,age))*
          (1-ease(206,330,Math.abs(distance))));
      }
      return pressure;
    }
    function reset(){serial=-1;enabled=false;echo.age=30;quiet=shade=0;hunt=false;}
    return {sample,call,tick,reset,answer,revive,danger,hush,origin,head,echo,
      get enabled(){return enabled;},get hunt(){return hunt;},get quiet(){return quiet;},
      get shade(){return shade;},get age(){return age;}};
  }
  return {create};
})();
if(typeof module!=='undefined')module.exports=DeepLife;
