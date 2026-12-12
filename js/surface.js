// Water seen from below. Near vertices are denser to resolve the silhouettes of crests.
function createSwell(T, scene, SU) {
  const geom=new T.PlaneGeometry(1,1,192,160);
  const attr=geom.attributes.position;
  for(let i=0;i<attr.count;i++){
    const u=attr.getX(i),v=attr.getY(i)+.5;
    attr.setXYZ(i,u*(1350+3100*v*v),0,260-630*v-2800*v*v*v);
  }
  const uniforms={...SU,mirrorTex:{value:null},screen:{value:new T.Vector2()}};
  const mat=new T.ShaderMaterial({
    side:T.DoubleSide,uniforms,
    vertexShader:`
      uniform float uTime;
      varying vec3 world,slope;
      void wave(inout vec3 p,inout vec2 grad,vec2 dir,float lengthW,float amp,float speed){
        float k=6.283185/lengthW;
        float phase=dot(position.xz,dir)*k+uTime*speed;
        float s=sin(phase),c=cos(phase);
        p.y+=amp*s;
        p.xz+=dir*(amp*.48*c);
        grad+=dir*(amp*k*c/(1.-amp*k*.48*s));
      }
      void main(){
        vec3 p=position;vec2 g=vec2(0.);
        wave(p,g,vec2(.64,.77),125.,4.3,1.13);
        wave(p,g,vec2(-.41,.91),68.,2.1,1.68);
        wave(p,g,vec2(.93,-.37),44.,.86,1.98);
        wave(p,g,vec2(.24,.97),28.,.54,2.54);
        world=p;slope=vec3(-g.x,1.,-g.y);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 world,slope;
      uniform sampler2D tNoise,mirrorTex;
      uniform vec2 screen;
      uniform vec3 uCam,uFogC;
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
        float gleam=pow(max(0.,dot(reflected,normalize(vec3(.17,-.71,-.68)))),14.);
        float silver=smoothstep(.45,.75,cosI);
        vec3 inside=vec3(.009,.077,.108)+sea*vec3(.34,.52,.58)
           +vec3(.035,.27,.31)*max(0.,.45+N.z);
        vec3 sky=mix(vec3(.1,.66,.71),vec3(1.38,1.62,1.44),smoothstep(.54,.8,cosI));
        vec3 color=mix(inside,sky,silver);
        color+=vec3(.25,.62,.64)*gleam+vec3(.8,1.04,.98)*exp(-abs(cosI-.59)*27.);
        color+=vec3(.05,.25,.23)*smoothstep(1.,7.,world.y);
        color=mix(color,uFogC*.92,smoothstep(330.,1450.,dist));
        gl_FragColor=vec4(color,.312);
      }`
  });
  const sheet=new T.Mesh(geom,mat);sheet.frustumCulled=false;scene.add(sheet);
  const mirror=new T.PerspectiveCamera();
  return function drawReflection(renderer,cam,target,flat,active,w,h){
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
    sheet.visible=true;
  };
}
