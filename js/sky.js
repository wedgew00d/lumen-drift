// These uniforms are shared by the wave sheet, the lit materials, the
// scattering integrator and the animals. No extra full-screen pass.
function createOceanSky(T,S,U,Z){
  const {SU}=S,life=SU.seaLife.value,ray=SU.seaRay.value;
  const drift=noctiluca();
  function set(light,base,y){
    const k=Math.max(0,Math.min(1,1+(y+300)/535)),c=light.water;
    const fog=base.fog.map((v,i)=>v*(1+k*(c[i]-1)));
    const sunC=base.sunC.map((v,i)=>v*(1+k*(light.sun[i]-1)));
    const ember=light.dusk,blue=light.night;
    life.set(light.dawn,ember,blue,+light.enabled);
    ray.set(...light.beam,light.slope);
    SU.seaColor.value.set(...c);
    const {x:cloud,y:rain,z:wind,w:flash}=SU.storm.value;
    if(cloud>0){
      // Preserve the warm edge at sunset, open the blue shadows below clouds.
      const f=k*cloud;
      fog[0]*=1-.21*f;fog[1]*=1-.46*f;fog[2]*=1-.22*f;
      fog[0]+=.031*flash*k;fog[1]+=.105*flash*k;fog[2]+=.162*flash*k;
      sunC[0]*=1-.67*f;sunC[1]*=1-.55*f;sunC[2]*=1-.43*f;
      sunC[0]+=.44*flash;sunC[1]+=.75*flash;sunC[2]+=1.24*flash;
      const dim=1-.71*cloud;
      ray.x*=dim;ray.y*=dim;ray.z*=dim+.16*rain;
      SU.seaColor.value.multiplyScalar(1-.31*cloud-.12*wind);
    }
    S.sun.position.set(light.enabled?-light.slope:-.35,1,.55);
    S.sun.color.setRGB(...sunC);
    S.sun.intensity=base.sun*.85;
    SU.uSun.value.set(...sunC).multiplyScalar(base.sun*.5);
    S.scene.fog.color.setRGB(...fog);
    SU.uFogC.value.set(...fog);
    U.uAmbW.value.copy(SU.uFogC.value);
    const sky=[1.6,1,1].map((limit,i)=>Math.min(limit,fog[i]*[2.4,2.5,2][i]+[.09,.07,.04][i]));
    S.hemi.color.setRGB(...sky);
    S.hemi.groundColor.setRGB(fog[0]*.7+.01,fog[1]*.7+.02,fog[2]*.7+.04);
    S.hemi.intensity=Math.max(.5,base.hemi)*(1-k*(.21*blue+.12*ember));
    S.ambient.set(...sky).multiplyScalar(Math.max(.1,S.hemi.intensity)*.46);
    const halo=S.sunHalo;
    halo.mesh.position.x=light.enabled?300-146*light.slope:250;
    halo.mesh.material.uniforms.uC.value.set(.75,1,.92);
    if(light.enabled)halo.mesh.material.uniforms.uC.value.set(ray.x,ray.y,ray.z);
    for(const s of S.shafts){
      const m=s.mesh,u=m.material.uniforms;
      // Shear both the geometry and its world-space density function.
      const dx=light.slope-.34;
      m.matrixAutoUpdate=false;
      m.matrix.makeTranslation(0,0,-s.D);
      m.matrix.elements[4]=-dx;
      m.matrix.elements[12]=dx*s.y;
      m.matrixWorldNeedsUpdate=true;
      m.frustumCulled=false;
      u.uG.value.y=s.bx+dx*s.h;
      u.uC.value.set(...s.c);
      if(light.enabled)u.uC.value.set(ray.x,ray.y,ray.z).multiplyScalar(.87);
    }
    return fog;
  }
  function noctiluca(){
    // A bank of luminous plankton under the waves. Render true world-space
    // points in the scene so rock and fish can occlude the wakes.
    const rnd=Z.mulberry(99013),p=[],a=[];
    for(let i=0;i<2100;i++){
      const x=680*rnd(),z=120-365*rnd();
      const ribbon=-48+16*Math.sin(.027*x+.009*z)+7*Math.sin(.043*x);
      p.push(x,i%3?ribbon+(rnd()+rnd()-1)*35:-4-166*rnd(),z);
      a.push(rnd(),rnd());
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('phase',new T.Float32BufferAttribute(a,2));
    const u={...SU,crest:{value:new T.Vector3()},wake:{value:new T.Vector3()},pixels:{value:0}};
    const mesh=new T.Points(g,new T.ShaderMaterial({
      uniforms:u,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      vertexShader:`
        attribute vec2 phase;
        uniform float uTime,pixels;
        uniform vec4 seaLife;
        uniform vec3 crest,wake;
        varying vec3 tint;
        void main(){
          vec3 p=position;float t=uTime,f=phase.x*6.283;
          p.x+=sin(.43*t+f+p.y*.057)*9.+cos(.57*t+p.z*.04)*6.;
          p.y+=sin(.81*t+f+p.x*.05)*4.;
          float a=length(p.xy-crest.xy)-125.*crest.z;
          float ring=exp(-abs(a)*.086-abs(p.z)*.012)*max(0.,1.-crest.z*.51);
          float stroke=exp(-.001*dot(p.xy-wake.xy,p.xy-wake.xy)-.014*abs(p.z))*wake.z;
          float pulse=pow(.5+.5*sin(.047*p.x+.021*p.z+f*.72-1.51*t),7.);
          float k=seaLife.z*(pulse*(.14+.72*phase.y)+ring*2.4+stroke*1.7);
          vec4 v=modelViewMatrix*vec4(p,1.);
          gl_Position=projectionMatrix*v;
          gl_PointSize=clamp(pixels*projectionMatrix[1][1]*(1.23+phase.y+k)/max(1.,-v.z),1.4,26.);
          tint=mix(vec3(.1,.46,1.4),vec3(.08,1.53,1.06),phase.x)*k*2.;
        }`,
      fragmentShader:`varying vec3 tint;
        void main(){
          vec2 q=gl_PointCoord-.5;
          float d=dot(q,q);
          gl_FragColor=vec4(tint,exp(-d*47.)+.12*exp(-d*12.));
        }`
    }));
    mesh.frustumCulled=false;mesh.renderOrder=6;S.scene.add(mesh);
    return (camera,h,p,center,age)=>{
      mesh.visible=life.z>.005&&camera.y>-420&&camera.x<970;
      if(!mesh.visible)return;
      u.crest.value.set(center.x,center.y,age);
      u.wake.value.set(p.x,p.y,Math.min(1,p.spd*.8));
      u.pixels.value=h;
    };
  }
  return {set,drift};
}
