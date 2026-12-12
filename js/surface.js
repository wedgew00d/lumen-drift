// Water seen from below. Near vertices are denser to resolve the silhouettes of crests.
function createSwell(T, scene, SU) {
  const geom=new T.PlaneGeometry(1,1,192,160);
  const attr=geom.attributes.position;
  for(let i=0;i<attr.count;i++){
    const u=attr.getX(i),v=attr.getY(i)+.5;
    attr.setXYZ(i,u*(1350+3100*v*v),0,260-630*v-2800*v*v*v);
  }
  const uniforms={...SU,crestLight:{value:true},mirrorTex:{value:null},screen:{value:new T.Vector2()}};
  const waves=`      void wave(inout vec3 p,inout vec2 grad,vec2 dir,float lengthW,float amp,float speed){
        float k=6.283185/lengthW;
        float phase=dot(position.xz,dir)*k+uTime*speed;
        float s=sin(phase),c=cos(phase);
        p.y+=amp*s;
        p.xz+=dir*(amp*.48*c);
        grad+=dir*(amp*k*c/(1.-amp*k*.48*s));
      }
      void displace(out vec3 p,out vec2 g){
        p=vec3(position.x,0.,position.z);g=vec2(0.);
        wave(p,g,vec2(.64,.77),125.,4.3,1.13);
        wave(p,g,vec2(-.41,.91),68.,2.1,1.68);
        wave(p,g,vec2(.93,-.37),44.,.86,1.98);
        wave(p,g,vec2(.24,.97),28.,.54,2.54);
      }`;
  const mat=new T.ShaderMaterial({
    side:T.DoubleSide,uniforms,
    vertexShader:`
      uniform float uTime;
      varying vec3 world,slope;
      ${waves}
      void main(){
        vec3 p;vec2 g;displace(p,g);
        world=p;slope=vec3(-g.x,1.,-g.y);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 world,slope;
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
        vec3 N=normalize(slope+vec3(ripple.x,0.,ripple.y)*(.48-.41*smoothstep(210.,700.,dist)));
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
        color=mix(color,uFogC*.92,smoothstep(330.,1450.,dist));
        gl_FragColor=vec4(color,.312);
      }`
  });
  const sheet=new T.Mesh(geom,mat);sheet.frustumCulled=false;scene.add(sheet);
  // Small pockets of entrained air, moving with the same four waves as the surface.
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
        vec3 p;vec2 g;displace(p,g);
        float r=position.y;
        float life=fract(r+uTime*(.22+.16*r));
        strength=smoothstep(-2.,4.,p.y)*sin(3.14159*life);
        p.y-=.45+(1.-life)*(2.+16.*r*r);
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
  const mirror=new T.PerspectiveCamera();
  return function drawReflection(renderer,cam,target,flat,active,w,h,crest){
    bubbles.visible=false;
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
    bubbles.visible=crest;
    sheet.visible=true;
  };
}
