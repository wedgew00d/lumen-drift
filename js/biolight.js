// A shared set of emitters for rock, sprites and participating water.
// xyz and radius are in stage units. No re-sorting when the camera zooms in.
function createBioLight(T){
  const slot=value=>({value});
  const pos=Array.from({length:4},()=>new T.Vector4(0,0,0,1));
  const color=pos.map(()=>new T.Vector3());
  const u={
    bioPos:slot(pos),bioRGB:slot(color),bioOn:slot(false),bioPhase:slot(new T.Vector2()),
    bioShadow:slot(false),bioZ:slot(null),bioVP:slot(new T.Matrix4())
  };
  const shared=`
    uniform vec4 bioPos[4];
    uniform vec3 bioRGB[4];
    uniform vec2 bioPhase;
    uniform bool bioOn,bioShadow;
    uniform sampler2D bioZ;
    uniform mat4 bioVP;
    // One broad projection covers the seafloor and backdrop. Fade the
    // occlusion at the edge of the projection, never the light itself.
    float bioVisible(vec3 p){
      if(!bioShadow)return 1.;
      vec4 clip=bioVP*vec4(p,1.);
      if(clip.w<9.)return 1.;
      vec3 q=.5+.5*clip.xyz/clip.w;
      float edge=max(abs(q.x-.5),abs(q.y-.5));
      if(edge>=.5||q.z>1.)return 1.;
      float d=texture2D(bioZ,q.xy).r;
      float behind=(q.z-d)*clip.w*clip.w/8.;
      return 1.-.86*smoothstep(2.,10.,behind)*(1.-smoothstep(.38,.5,edge));
    }
    // Light passing between the folded oral arms. Use the same directions
    // in water and on solid receivers, independent of the observer.
    float bioFan(vec3 p){
      float down=max(0.,-p.y);
      float x=(p.x+.18*p.z)/(42.+down*.7);
      float a=x*13.+bioPhase.x+.41*bioPhase.y+sin(p.z*.032+x*3.);
      float opening=.5+.5*sin(a+sin(a*.62+bioPhase.x));
      return smoothstep(0.,50.,down)*opening*opening*opening;
    }
    float bioFall(float r){
      float f=max(0.,1.-r*r);
      return f*f/(1.+3.6*r*r);
    }
  `;
  const surface=shared+`
    vec3 bioSurface(vec3 p,vec3 N,vec3 baseColor,float rough){
      vec3 result=vec3(0.);
      vec3 V=normalize(cameraPosition-p);
      float grazing=1.-clamp(dot(N,V),0.,1.);
      float shade=bioVisible(p+N*1.8);
      float fan=bioFan(p-bioPos[0].xyz);
      for(int i=0;i<4;i++){
        vec3 v=bioPos[i].xyz-p;
        float d=length(v);
        float r=d/bioPos[i].w;
        if(r>=1.)continue;
        vec3 L=v/max(d,.01);
        float nl=max(0.,dot(N,L));
        vec3 H=V+L;
        float lobe=pow(max(0.,dot(N,H)/max(.001,length(H))),mix(42.,9.,rough));
        float spec=(.053+.34*(1.-rough))*lobe*nl;
        spec+=.53*grazing*grazing*nl;
        float strength=bioFall(r);
        if(i==0)strength*=shade*(.69+1.11*fan);
        vec3 tint=bioRGB[i]*exp(-vec3(.0052,.0015,.0007)*d);
        result+=tint*strength*(baseColor*(.035+nl*1.85)+spec);
      }
      // Compress intense highlights before the scene-wide grade and bloom.
      float peak=max(result.x,max(result.y,result.z));
      return result/(1.+.67*peak);
    }
  `;
  const volume=shared+`
    vec3 bioWater(vec3 p){
      vec3 delta=p-bioPos[0].xyz;
      float r=length(delta);
      if(r>294.)return vec3(0.);
      float rays=bioFan(delta);
      float scatter=bioFall(r/294.)*smoothstep(8.,72.,r);
      vec3 light=bioRGB[0]*scatter*(.019+.65*rays)*bioVisible(p);
      float echo=length(p-bioPos[1].xyz);
      light+=bioRGB[1]*bioFall(echo/154.)*.10;
      return light;
    }
  `;
  // Only opaque casters need depth. This avoids rendering the jelly, HUD,
  // particles or alpha cards into a point-light cubemap six times per frame.
  const shadowCam=new T.PerspectiveCamera(128,1,8,372);
  const depth=new T.MeshDepthMaterial({side:T.DoubleSide});
  shadowCam.layers.set(4);
  let target;
  function shadow(renderer,scene,make){
    if(!target){
      target=make(384,384,2);
      scene.traverse(m=>{
        if(m.castShadow && m.material?.isMeshStandardMaterial && !m.material.transparent)
          m.layers.enable(4);
      });
    }
    const p=pos[0];
    shadowCam.position.set(p.x,p.y,p.z);
    shadowCam.lookAt(p.x,p.y-120,p.z-155);
    shadowCam.updateMatrixWorld();
    u.bioVP.value.multiplyMatrices(shadowCam.projectionMatrix,shadowCam.matrixWorldInverse);
    const oldMaterial=scene.overrideMaterial, auto=renderer.shadowMap.autoUpdate;
    try{
      renderer.shadowMap.autoUpdate=false;
      scene.overrideMaterial=depth;
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene,shadowCam);
    }finally{
      scene.overrideMaterial=oldMaterial;
      renderer.shadowMap.autoUpdate=auto;
    }
    u.bioZ.value=target.depthTexture;
  }
  function update(renderer,scene,make,j,shadows){
    const g=j?.giant;
    u.bioOn.value=!!g;
    u.bioShadow.value=!!g&&shadows;
    if(!g)return;
    const {x,y,z,t,stroke,arrival}=g;
    const pulse=(at,k)=>Math.exp(-(((arrival-at)*k)**2));
    const heart=pulse(.24,4.1),rim=pulse(.78,3.5);
    // The cool bell opens, then a warm reply runs down the oral arms.
    const front=Math.max(0,Math.min(1,(arrival-.75)/1.38));
    const reply=pulse(1.36,2.4);
    pos[0].set(x,y+12+stroke*6,z,326);
    const beat=.86+1.19*stroke;
    color[0].set(.08*beat+2.67*heart+.87*rim,.91*beat+.48*heart+1.38*rim,
      1.37*beat+.66*heart+1.15*rim);
    pos[1].set(x+9*Math.sin(t*.91)+front*13,y-22-front*100,z+8,208);
    color[1].set(2.2*reply,.47*reply,1.05*reply);
    u.bioPhase.value.set(.65*Math.sin(t*.69),stroke);
    for(let i=1;i<=2;i++){
      const s=j.sources[i], k=j.emission[i];
      pos[i+1].set(s.x,s.y,s.z,96+s.w*112);
      if(i===1)color[i+1].set(1.22*k,.17*k,.87*k);
      else color[i+1].set(.06*k,.83*k,1.2*k);
    }
    if(shadows)shadow(renderer,scene,make);
  }
  // Reuse the spare slots in the diver, fish, snow and haze shaders.
  function append(U,n){
    if(u.bioOn.value)for(let i=0;i<pos.length&&n<U.uLP.value.length;i++,n++){
      U.uLP.value[n].copy(pos[i]);
      const c=color[i];
      U.uLC.value[n].set(.33*c.x,.33*c.y,.33*c.z,-2);
    }
    return n;
  }
  return {u,surface,volume,update,append};
}
