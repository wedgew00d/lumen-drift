// Sea time is in simulation minutes. Scrubbing changes light immediately,
// while migration and swimming remain on the fixed 60 Hz simulation clock.
const SeaTime=(()=>{
  const presets=[360,720,1080,1320];
  const cycle=m=>((m%1440)+1440)%1440;
  // minutes, horizontal displacement per unit descent, water RGB, key RGB,
  // scattering RGB, dawn / sunset / nocturnal activity.
  const moon=[-.27,.155,.16,.36,.138,.276,.58,.235,.43,.84,0,0,1];
  const noon=[.34,1,1,1,1,1,1,.48,1.08,1.24,0,0,0];
  const keys=[
    [0,...moon],
    [255,.36,.23,.13,.46,.32,.24,.66,.34,.22,.64,.15,0,.83],
    [360,.95,1.16,.51,.92,1.26,.69,.66,1.63,.71,.51,1,0,.27],
    [465,.8,1.04,.88,1,1.19,.97,.79,1.15,1.18,.88,.4,0,0],
    [720,...noon],
    [880,-.37,.92,.93,.97,1.07,.96,.82,.94,1.07,.95,0,.12,0],
    [1000,-.77,1.1,.62,.59,1.25,.68,.34,1.59,.81,.29,0,.62,.08],
    [1080,-1.04,1.34,.31,.68,1.27,.49,.37,1.72,.59,.28,0,1,.34],
    [1155,-.83,.45,.12,.47,.55,.21,.43,.68,.18,.49,0,.44,.72],
    [1320,...moon],[1440,...moon]
  ];
  const pad=n=>String(n).padStart(2,'0');
  function text(m){
    const t=Math.floor(cycle(m)+1e-7)%1440;
    return pad(Math.floor(t/60))+':'+pad(t%60);
  }
  function period(m){
    const t=cycle(m);
    return t<300||t>=1170?3:t<465?0:t<990?1:2;
  }
  function sample(m,enabled=true,out={}){
    const t=cycle(m);
    let i=1;
    while(i<keys.length-1&&keys[i][0]<t)i++;
    const a=keys[i-1],b=keys[i],p=(t-a[0])/(b[0]-a[0]),k=p*p*(3-2*p);
    const at=j=>enabled?a[j]+k*(b[j]-a[j]):noon[j-1];
    out.slope=at(1);
    for(const [name,j] of [['water',2],['sun',5],['beam',8]]){
      const c=out[name]||(out[name]=[]);
      for(let n=0;n<3;n++)c[n]=at(j+n);
    }
    out.dawn=at(11);out.dusk=at(12);out.night=at(13);out.enabled=enabled;
    return out;
  }
  function create(m=720,mode='auto'){
    if(!Number.isFinite(m))m=720;
    let minutes=cycle(m),way=mode,active=true,revision=0;
    const light=sample(minutes);
    function sync(){sample(minutes,active&&way!=='classic',light);}
    function set(v){
      if(!Number.isFinite(v))return;
      minutes=cycle(v);way='fixed';sync();revision++;
    }
    function rate(v){
      if(!['auto','fast','fixed','classic'].includes(v))return;
      if((way==='classic')!==(v==='classic'))revision++;
      way=v;sync();
    }
    function step(dt){
      if(!active||way==='classic'||way==='fixed')return;
      minutes=cycle(minutes+dt*(way==='fast'?60:4));sync();
    }
    function enable(v){if(active!==v){active=v;sync();revision++;}}
    sync();
    return {light,set,step,rate,enable,get revision(){return revision;},get minutes(){return minutes;},get mode(){return way;}};
  }
  return {create,presets,period,text,sample};
})();
// Deep shafts are indirect light. Keep the cool floor under the warm
// lobe so distant silhouettes stay legible even when the sun is below it.
const deepSkyGLSL=`
  uniform vec4 seaLife,seaRay,storm;
  vec3 deepRay(vec3 base){
    vec3 c=mix(base,vec3(.83,.51,.73),seaLife.x*.86);
    c=mix(c,vec3(1.14,.24,.18),seaLife.y*.81);
    c=mix(c,vec3(.19,.18,.69),seaLife.z*(1.-seaLife.y)*.88);
    c=mix(c,c*vec3(.47,.46,.65)+vec3(.037,.04,.19),storm.x);
    return c*(1.-.29*storm.z)+vec3(.69,1.39,2.1)*storm.w;
  }
  float slant(float base){
    return base+seaLife.w*(seaRay.w-.34)*.67;
  }
`;
if(typeof module!=='undefined')module.exports=SeaTime;
