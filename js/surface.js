// Water seen from below. Near vertices are denser to resolve the silhouettes of crests.
function createSwell(T, scene, SU) {
  const geom=new T.PlaneGeometry(1,1,192,160);
  const attr=geom.attributes.position;
  for(let i=0;i<attr.count;i++){
    const u=attr.getX(i),v=attr.getY(i)+.5;
    attr.setXYZ(i,u*(1350+3100*v*v),0,260-630*v-2800*v*v*v);
  }
  const uniforms={...SU,crestLight:{value:true},mirrorTex:{value:null},screen:{value:new T.Vector2()}};
  // Parametric coordinates are shared by wave crests, rain rings and air.
  // Each drop is confined to one cell. Two offset scales break the grid.
  const drops=`
    vec4 impact(vec2 id,float clock){
      vec3 p=fract(vec3(id.xyx)*vec3(.1031,.1030,.0973));
      p+=dot(p,p.yzx+33.33);
      vec3 seed=fract((p.xxy+p.yzz)*p.zyx);
      float t=clock*(.86+.42*seed.z)+seed.y;
      vec2 at=fract(seed.xy+floor(t)*vec2(.382,.618));
      return vec4((at-.5)*.32+.5,fract(t),fract(seed.z+floor(t)*.281));
    }`;
  const rainOptics=drops+`
    void ring(vec2 st,float clock,float density,inout vec2 bend,inout float light){
      vec2 id=floor(st);
      vec4 hit=impact(id,clock);
      vec2 delta=st-id-hit.xy;
      float t=hit.z,r=length(delta);
      float d=r-(.026+.297*t);
      float aa=clamp(.56*length(fwidth(st)),.009,.085);
      float width=.012+aa;
      float cover=smoothstep(.0,.065,t)*(1.-smoothstep(.56,1.,t))*
                  smoothstep(hit.w*.9,hit.w*.9+.1,density)*(1.-smoothstep(.27,.34,r));
      float lip=exp(-abs(d)/width),inner=exp(-abs(d+.066)/width);
      float wave=lip-.74*exp(-abs(d+.03)/width)+.45*inner;
      vec2 dir=delta/max(.002,r);
      bend+=dir*wave*cover*.49;
      light+=cover*((lip+.43*inner)*(.68+.43*dir.y)+.37*lip)*min(1.,.041/width);
      light+=3.5*exp(-r*r*610.-t*11.)*smoothstep(hit.w*.9,hit.w*.9+.1,density);
    }`;
  const waves=`
      uniform vec4 storm;
      void wave(vec2 coord,inout vec3 p,inout vec2 grad,vec2 dir,float lengthW,float amp,float speed){
        float k=6.283185/lengthW;
        float phase=dot(coord,dir)*k+uTime*speed;
        float s=sin(phase),c=cos(phase);
        p.y+=amp*s;
        p.xz+=dir*(amp*.48*c);
        grad+=dir*(amp*k*c/(1.-amp*k*.48*s));
      }
      void displace(vec2 coord,out vec3 p,out vec2 g){
        p=vec3(coord.x,0.,coord.y);g=vec2(0.);
        if(storm.z>0.){
          wave(coord,p,g,vec2(-.94,.34),175.,10.8*storm.z,1.62);
          wave(coord,p,g,vec2(-.76,.65),78.,3.8*storm.z,2.29);
          wave(coord,p,g,vec2(-.98,-.2),38.,1.36*storm.z,3.1);
        }
        wave(coord,p,g,vec2(.64,.77),125.,4.3,1.13);
        wave(coord,p,g,vec2(-.41,.91),68.,2.1,1.68);
        wave(coord,p,g,vec2(.93,-.37),44.,.86,1.98);
        wave(coord,p,g,vec2(.24,.97),28.,.54,2.54);
      }`;
  const mat=new T.ShaderMaterial({
    side:T.DoubleSide,uniforms,
    vertexShader:`
      uniform float uTime;
      varying vec3 world,slope;
      varying vec2 waterXZ;
      ${waves}
      void main(){
        vec3 p;vec2 g;waterXZ=position.xz;displace(waterXZ,p,g);
        world=p;slope=vec3(-g.x,1.,-g.y);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 world,slope;
      varying vec2 waterXZ;
      uniform vec4 storm;
      ${rainOptics}
      uniform sampler2D tNoise,mirrorTex;
      uniform vec2 screen;
      uniform bool crestLight;
      uniform vec3 uCam,uFogC,seaColor;
      uniform vec4 seaRay,seaLife;
      uniform float uTime;
      void main(){
        vec2 q=world.xz;
        vec3 ray=normalize(world-uCam);
        float dist=length(world-uCam);
        vec2 tap=q*vec2(.004,.007)+vec2(.018,-.026)*uTime;
        float n=texture2D(tNoise,tap).r;
        vec2 ripple=vec2(texture2D(tNoise,tap+vec2(.014,0.)).r,
          texture2D(tNoise,tap+vec2(0.,.022)).r)-n;
        float rings=0.;
        vec2 bend=vec2(0.);
        if(storm.y>0.){
          ring(waterXZ/62.,uTime*1.1,storm.y,bend,rings);
          ring(waterXZ/27.+vec2(17.,86.),uTime*1.53,.84*storm.y,bend,rings);
          bend*=1.-smoothstep(410.,790.,dist);
        }
        vec3 N=normalize(slope+vec3(bend.x,0.,bend.y)+vec3(ripple.x,0.,ripple.y)*(.48-.41*smoothstep(210.,700.,dist)));
        float cosI=clamp(dot(ray,N),0.,1.);
        vec3 reflected=reflect(ray,N);
        vec2 uv=gl_FragCoord.xy/screen;
        uv.y=1.-uv.y;
        uv+=vec2(reflected.x-ray.x,reflected.y+ray.y)*vec2(.15,.28);
        vec3 sea=texture2D(mirrorTex,clamp(uv,.005,.995)).rgb;
        float gleam=pow(max(0.,dot(reflected,normalize(vec3(mix(.17,-.56*seaRay.w,seaLife.w),-.71,-.68)))),14.);
        float silver=smoothstep(.45,.75,cosI);
        vec3 inside=vec3(.009,.077,.108)+sea*vec3(.34,.52,.58)
           +vec3(.035,.27,.31)*max(0.,.45+N.z);
        vec3 sky=mix(vec3(.1,.66,.71),vec3(1.38,1.62,1.44),smoothstep(.54,.8,cosI));
        vec3 color=mix(inside,sky,silver);
        color+=vec3(.25,.62,.64)*gleam+vec3(.8,1.04,.98)*exp(-abs(cosI-.59)*27.);
        color+=vec3(.05,.25,.23)*smoothstep(1.,7.,world.y);
        if(crestLight){
          // Approximate the extra optical path through the swell on the sunward side.
          float height=clamp((world.y+5.)*.092,0.,1.);
          float path=height/(.42+cosI);
          vec3 trans=exp(-vec3(1.7,.81,.45)*path);
          float lip=smoothstep(.48,.93,height)*smoothstep(-.16,.26,dot(N.xz,vec2(mix(-.45,-seaRay.w,seaLife.w),.89)));
          float edge=exp(-abs(cosI-.51)*21.);
          vec3 lit=color*trans+vec3(.008,.19,.21)*(1.-trans.r);
          lit+=vec3(.18,1.05,.78)*lip*(.44+.8*n)+vec3(.59,1.,.88)*edge*(.15+lip);
          color=mix(color,lit,1.-smoothstep(300.,630.,dist));
        }
        if(seaLife.w>.5){
          // Reflection in a sloping wave facet. Use view direction for
          // the broad track and the displaced normals for broken glints.
          float slope=seaRay.w;
          vec3 key=normalize(vec3(-.48*slope,.22,-1.));
          float across=ray.x+.48*slope-.28*N.x+.12*ripple.x;
          float strip=exp(-across*across*46.);
          float facet=max(0.,dot(reflect(ray,N),normalize(vec3(key.x,-.32,key.z))));
          float streak=pow(facet,73.)*(.67+1.7*smoothstep(.35,.61,n));
          vec3 skyTint=mix(vec3(1.),seaRay.rgb*vec3(1.55,.87,.72),.56+.44*seaLife.z);
          vec3 shade=mix(seaColor,skyTint,smoothstep(.24,.87,cosI)*.75);
          color*=shade;
          float shine=exp(-abs(cosI-.59)*24.)+.48*silver+.42*smoothstep(.35,.62,n);
          color+=seaRay.rgb*(.53*strip*shine+streak*(.84+1.1*strip));
          vec3 fire=vec3(1.89,1.16,.59)*seaLife.y+vec3(1.66,1.36,1.08)*seaLife.x;
          vec3 ice=vec3(.87,1.22,1.41)*seaLife.z;
          color+=(ice+fire)*strip*(.33+1.32*pow(cosI,3.)+.42*streak);
          color+=vec3(.08,.62,.75)*seaLife.z*smoothstep(2.4,6.5,world.y)*smoothstep(.31,.64,n);
        }
        if(storm.x>0.){
          // An opening in the cloud moves across the same patch that feeds
          // the underwater shafts. Crest foam stays on the displaced sheet.
          float cloud=texture2D(tNoise,q*.00163+vec2(-uTime*.012,.21)).r;
          float gap=smoothstep(.4,.68,cloud+.12*N.x);
          float cap=smoothstep(2.,12.,world.y+N.x*5.);
          float lace=texture2D(tNoise,q*vec2(.011,.022)+ripple*.08+uTime*.019).b;
          float foam=smoothstep(.29,.78,cap*(.53+lace))*storm.z;
          vec3 ambient=vec3(.041,.127,.204)+vec3(.12,.21,.24)*gap;
          color=mix(color,color*vec3(.55,.73,.91)*(.49+.91*gap)+ambient*(.18+silver),storm.x);
          color+=vec3(.27,.62,.69)*foam*(.37+.83*lace);
          vec3 rim=mix(vec3(.34,1.31,1.49),vec3(1.19,1.41,1.69),seaLife.y+storm.w*.25);
          color+=rim*rings*(1.-smoothstep(275.,755.,dist))*(1.23+.43*storm.w);
          float sheet=ray.x+.22+.23*N.x+.07*ripple.y;
          float pulse=exp(-sheet*sheet*21.);
          color+=vec3(.76,1.07,1.74)*storm.w*(.28+gap*.91+1.6*pulse)*(.3+silver+.56*foam);
        }
        color=mix(color,uFogC*.92,smoothstep(330.,1450.,dist));
        gl_FragColor=vec4(color,.312);
      }`
  });
  const sheet=new T.Mesh(geom,mat);sheet.frustumCulled=false;scene.add(sheet);
  // Small pockets of entrained air, moving with the same waves as the surface.
  const air=new T.BufferGeometry(), data=[];
  let seed=8701;
  function rand(){seed=seed*16807%2147483647;return seed/2147483647}
  for(let i=0;i<480;i++){
    const x=rand()*1420-710,z=210-rand()*520;
    for(let j=0;j<12;j++)data.push(x+18*(rand()-.5),rand(),z+9*(rand()-.5));
  }
  air.setAttribute('position',new T.Float32BufferAttribute(data,3));
  const bubbles=new T.Points(air,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float uTime;
      uniform vec2 screen;
      varying float strength;
      ${waves}
      void main(){
        vec3 p;vec2 g;displace(position.xz,p,g);
        float r=position.y;
        float life=fract(r+uTime*(.22+.16*r));
        strength=smoothstep(-2.,4.,p.y)*sin(3.14159*life);
        p.y-=.45+(1.-life)*(2.+16.*r*r)*(1.+storm.z);
        p.x+=sin(4.*life+9.*r)*1.4;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        strength*=1.-smoothstep(210.,540.,gl_Position.w);
        gl_PointSize=clamp(screen.y*(.28+1.28*r*r)/max(1.,gl_Position.w),1.,9.);
      }`,
    fragmentShader:`
      varying float strength;
      uniform vec4 seaLife,seaRay;
      void main(){
        vec2 d=gl_PointCoord*2.-1.;
        float rim=1.-smoothstep(.0,.33,abs(length(d)-.67));
        float flash=exp(-10.*dot(d+vec2(.24,.42),d+vec2(.24,.42)));
        gl_FragColor=vec4(mix(vec3(.56,1.,.96),seaRay.rgb,.74*seaLife.w),strength*(.44*rim+.9*flash));
      }`
  }));
  bubbles.frustumCulled=false;
  scene.add(bubbles);
  // Coordinate the entrained air with the large capillary ring field.
  // The small ring field has no geometry. Hide the entire batch on dry days.
  const impacts=[];
  for(let z=-11;z<=3;z++)for(let x=-4;x<=16;x++)
    for(let j=0;j<8;j++)impacts.push(x,j/8,z);
  const sprayGeometry=new T.BufferGeometry();
  sprayGeometry.setAttribute('position',new T.Float32BufferAttribute(impacts,3));
  const spray=new T.Points(sprayGeometry,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float uTime;
      uniform vec2 screen;
      varying float glow;
      ${waves}
      ${drops}
      void main(){
        vec4 hit=impact(position.xz,uTime*1.1);
        vec2 center=(position.xz+hit.xy)*62.;
        vec3 p;vec2 g;
        displace(center,p,g);
        float id=position.y,t=hit.z;
        float angle=31.*id+hit.w*6.28;
        float radius=(1.9+10.*id)*t;
        float air=t*(1.-.49*t)*(11.+14.*id)*(1.+.5*storm.z);
        p.xz+=vec2(sin(angle),cos(angle))*radius+vec2(6.,1.)*t*storm.z;
        p.y-=air+.4+radius*.41*sin(2.*angle);
        vec4 eye=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp(screen.y*projectionMatrix[1][1]*(.43+.81*id)/max(1.,-eye.z),1.,12.);
        glow=smoothstep(hit.w*.9,hit.w*.9+.1,storm.y)*smoothstep(0.,.11,t)*
             (1.-smoothstep(.31,.96,t))*(1.-smoothstep(265.,657.,-eye.z));
      }`,
    fragmentShader:`varying float glow;
      void main(){
        vec2 q=gl_PointCoord-.5;
        float edge=exp(-abs(length(q)-.33)*15.);
        float hot=exp(-length(q-vec2(-.1,.22))*8.);
        gl_FragColor=vec4(.48,.96,1.18,glow*(.74*edge+1.47*hot));
      }`
  }));
  spray.renderOrder=4;spray.frustumCulled=false;scene.add(spray);
  const mirror=new T.PerspectiveCamera();
  return function drawReflection(renderer,cam,target,flat,active,w,h,crest){
    spray.visible=bubbles.visible=false;
    flat.visible=!active;
    sheet.visible=false;
    if(!active||cam.position.y < -h*.5*4.3-10)return;
    mirror.copy(cam);
    mirror.position.y=-cam.position.y;
    mirror.layers.set(0);mirror.layers.enable(2);
    const shadow=renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate=false;
    renderer.setRenderTarget(target);renderer.clear();
    renderer.render(scene,mirror);
    renderer.shadowMap.autoUpdate=shadow;
    uniforms.mirrorTex.value=target.texture;
    uniforms.screen.value.set(w,h);
    uniforms.crestLight.value=crest;
    spray.visible=uniforms.storm.value.y>0;
    bubbles.visible=crest;
    sheet.visible=true;
  };
}
