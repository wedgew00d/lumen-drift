// Single-scattering approximation in the stage's world units (4 units / metre).
// The light buffer spans the scene grid, not the display resolution.
function waterLight(T, material, make, pass, noise, bio,sky) {
  const slot=value=>({value});
  const u={
    ...bio.u,storm:sky.storm,seaRay:sky.seaRay,seaLife:sky.seaLife,depthMap:slot(null), noise, eye:slot(new T.Vector3()), size:slot(new T.Vector2()),
    lamp:slot(new T.Vector3()), axis:slot(new T.Vector3()), lampPower:slot(0),
    lightVP:slot(new T.Matrix4()), lampZ:slot(null), shadows:slot(false),
    time:slot(0), steps:slot(24), dye:slot(null), live:slot(false),
    sources:slot(null), flash:slot(0), bellLight:slot(-1)
  };
  const volume=material(`
    #include <packing>
    ${bio.volume}
    ${DiveSim.fieldUV}
    varying vec2 v;
    uniform sampler2D depthMap,noise,lampZ,dye;
    uniform mat4 lightVP;
    uniform vec3 eye,lamp,axis; uniform vec4 sources[6];
    uniform vec2 size;
    uniform vec4 seaRay,seaLife,storm;
    uniform float lampPower,time,flash,bellLight;
    uniform bool shadows,live;
    uniform int steps;
    float visibility(vec3 p){
      if(!shadows)return 1.;
      vec4 l=lightVP*vec4(p,1.);
      vec3 s=l.xyz/max(.001,l.w);
      if(s.z<0.||s.z>1.||any(greaterThan(abs(s.xy-.5),vec2(.5))))return 0.;
      return smoothstep(-.002,.002,unpackRGBAToDepth(texture2D(lampZ,s.xy))-s.z+.001);
    }
    float haze(vec3 p){
      vec2 uv=(p.xy+vec2(.39,-.6)*p.z)*.002;
      return .34+texture2D(noise,uv+time*vec2(.009,-.002)).r
                 +.36*texture2D(noise,uv.yx*3.4-time*.012).r;
    }
    // Back-project the water surface onto tilted, gently diverging light shafts.
    float sun(vec3 p, vec2 plane){
      float x=plane.x+(mix(.36,seaRay.w,seaLife.w)-.0016*(plane.x-245.))*plane.y+.025*p.z;
      float drift=texture2D(noise,vec2(x*.002,time*.018)).r;
      float band=texture2D(noise,vec2(x*.0016,time*.011)).r;
      float b=texture2D(noise,vec2(x*.0026+drift*.038,p.z*.00022-time*.026)).b;
      float needle=texture2D(noise,vec2(x*.0065+drift*.076,p.z*.00015+time*.019)).b;
      return (.14+smoothstep(.28,.72,band))*(1.1*pow(b,4.)+.76*pow(needle,6.));
    }
    void main(){
      float z=texture2D(depthMap,v).r;
      float endZ=min(540.,50000./(5000.-4990.*z));
      vec3 ray=vec3((v-.5)*size/250.,-1.);
      float ds=max(0.,endZ-72.)/float(steps);
      float h=texture2D(noise,gl_FragCoord.xy/128.).g;
      vec3 sum=vec3(0.);
      // Evaluate the broad lobe only once per ray, outside the 12/28 samples.
      vec2 plane=eye.xy+ray.xy*250.;
      float energy=1.,track=0.;
      if(seaLife.w>.5 && eye.y+abs(ray.y)*540.>-530.){
        float x=plane.x+plane.y*seaRay.w-300.+seaRay.w*117.;
        float core=exp(-x*x*.00047);
        float stripe=exp(-abs(x+13.)*.17)+.51*exp(-abs(x-17.)*.28);
        float weight=clamp(seaLife.x+seaLife.y+.56*seaLife.z,0.,1.);
        energy=mix(.93,.68+core*.8+stripe*.55,weight);
        track=.22*core+.29*stripe;
      }
      float sheet=0.;
      if(storm.x>0.){
        float x=plane.x+plane.y*seaRay.w;
        float cloud=texture2D(noise,vec2(x*.00163-time*.012,.21)).r;
        energy*=mix(1.,.34+.92*smoothstep(.36,.68,cloud),storm.x);
        sheet=storm.w*(.19+1.12*exp(-abs(x-246.)*.019)+.38*cloud);
      }
      for(int i=0;i<28;i++){
        if(i>=steps)break;
        float d=72.+ds*(float(i)+.25+.5*h);
        vec3 p=eye+ray*d;
        if(p.y>0.)continue;
        float den=haze(p);
        if(live&&abs(p.z)<36.)den+=.55*min(1.,texture2D(dye,swimUV(p.xy)).r);
        vec3 ins=vec3(0.);
        if(p.y>-530.){
          float k=energy*sun(p,plane)*exp(.007*p.y)*smoothstep(-530.,-290.,p.y);
          vec3 beam=seaRay.rgb;
          if(seaLife.w>.5){
            k+=track*exp(.012*p.y)*(.56+.42*sin(time*.82+p.z*.026));
            beam=mix(beam,vec3(.09,.31,.53),smoothstep(65.,420.,-p.y)*.72);
          }
          beam+=vec3(.63,1.09,2.01)*sheet;
          ins+=beam*k*1.86;
        }
        vec3 r=p-lamp;
        float dist=length(r);
        if(lampPower>.001&&dist<280.){
          float cone=smoothstep(.905,.991,dot(axis,r)/max(.01,dist));
          if(cone>0.)ins+=lampPower*vec3(1.06,1.19,1.18)*cone*visibility(p)
            *smoothstep(2.,16.,dist)*(1.-smoothstep(12.,214.,dist))*.99;
        }
        // Sample all six emitters, so the nearest pair never pop during a swim.
        vec3 jelly=sources[0].xyz;
        vec3 b=p-jelly;
        for(int m=0;m<6;m++){
          vec4 src=sources[m];
          vec3 delta=p-src.xyz;
          float scale=.18+.82*src.w;
          float glow=exp(-dot(delta,delta)*.00031/(scale*scale));
          vec3 tint=(m==1||m==3||m==5)?vec3(.82,.16,.62):vec3(.04,.75,1.5);
          float power=(m==0&&bellLight>=0.)?bellLight:.75+.19*sin((time+src.x)*2.8)+flash*.56;
          ins+=tint*glow*power;
        }
        if(p.y < -520.){
          if(bioOn)ins+=bioWater(p);
          // Fine blue light scattered below the bell. Sample on a flared cone.
          vec2 q=eye.xy+ray.xy*250.-jelly.xy;
          float rim=q.x/(1.+max(-q.y,0.)*.004)+4.*sin(q.y*.043+time)+.042*b.z;
          float lace=texture2D(noise,vec2(rim*.003,time*.021+q.y*.00042)).b;
          ins+=vec3(.008,.31,.60)*exp(-rim*rim*.00052-b.z*b.z*.000068)
              *smoothstep(-20.,12.,-q.y)*(.32+lace*lace)*exp(-abs(q.y)*.008);
          ins+=vec3(.008,.055,.134)*smoothstep(-1000.,-775.,p.y)*(1.-smoothstep(-650.,-520.,p.y))*(.4+den*.5);
        }
        vec3 anchor=p-vec3(340.,-961.,-43.);
        ins+=vec3(1.,.37,.075)*exp(-dot(anchor,anchor)*.0008)*.86;
        sum+=ins*den*ds*length(ray)*.004*exp(-.0025*max(0.,d-135.));
      }
      gl_FragColor=vec4(sum,1.);
    }`,u);
  // Geometric mean of a sparse scene grid. No GPU-to-CPU readback.
  let old=make(1,1,0),next=make(1,1,0),prev=-1;
  const auto=material(`
    varying vec2 v; uniform sampler2D raw,history;uniform float dt;
    void main(){
      float l=0.;
      for(int y=0;y<6;y++)for(int x=0;x<10;x++){
        vec3 c=texture2D(raw,(vec2(float(x),float(y))+.5)/vec2(10.,6.)).rgb;
        l+=log(.025+dot(max(c,vec3(0.)),vec3(.21,.72,.07)));
      }
      float target=clamp(.54*pow(.22/exp(l/60.),.42),.32,1.22);
      float before=texture2D(history,vec2(.5)).r*2.;
      float t=dt<0.?1.:1.-exp(-dt*(target>before?1.8:4.2));
      gl_FragColor=vec4(.5*mix(before,target,t),0.,0.,1.);
    }`,{raw:slot(null),history:slot(null),dt:slot(0)});
  const uniforms={newWater:slot(true),effects:slot(new T.Vector4()),fogMap:slot(null),meter:slot(null)};
  function render(rt,cam,spot,lampPower,t,j,current,settings,final){
    let fx=uniforms.effects.value;
    uniforms.newWater.value=settings.on&&!settings.old;
    fx.set(+settings.scatter,+settings.absorb,+settings.refract,+settings.film);
    if(!uniforms.newWater.value)return;
    if(settings.scatter){
      u.depthMap.value=rt.scene.depthTexture;u.eye.value.copy(cam.position);
      u.size.value.set(rt.scene.width,rt.scene.height).multiplyScalar(1/final.zoom.value);
      u.lamp.value.copy(spot.position);u.axis.value.subVectors(spot.target.position,spot.position).normalize();
      u.lampPower.value=lampPower;u.shadows.value=!!(spot.castShadow&&spot.shadow.map);
      u.lampZ.value=spot.shadow.map?.texture||null;u.lightVP.value.copy(spot.shadow.matrix);
      u.time.value=t;u.steps.value=settings.fine?28:12;
      u.live.value=!!current;u.dye.value=current?.dye||null;
      u.sources.value=j.sources;
      u.bellLight.value=j.giant?.light??-1;
      u.flash.value=.68*Math.exp(-final.age.value*2.);
      pass(volume,rt.mist);
    }
    uniforms.fogMap.value=rt.mist.texture;
    if(prev!==t){
      auto.uniforms.raw.value=rt.scene.texture;auto.uniforms.history.value=old.texture;
      auto.uniforms.dt.value=prev<0?-1:Math.min(.1,t-prev);prev=t;
      pass(auto,next);[old,next]=[next,old];
    }
    uniforms.meter.value=old.texture;
  }
  return {uniforms,render,resetMeter(){prev=-1;}};
}
