// 夜渡り. Mesh coordinates face left, with the eye 42 units behind the nose.
// A separate far caustic lights the contour. Rocks still occlude both layers.
function createNocturne(T,S,Z,life){
  const slot=value=>({value});
  const uniforms={
    origin:slot(new T.Vector3()),time:slot(0),fade:slot(0),silence:slot(0),
    tNoise:S.SU.tNoise,rangeZ:slot(1),home:slot(new T.Vector2())
  };
  const shared=`
    uniform float time,fade,silence,rangeZ;
    uniform vec3 origin;
    uniform vec2 home;
    uniform sampler2D tNoise;
    float gauss(float d){return exp(-d*d);}
    float noiseAt(vec2 p){return texture2D(tNoise,p).r;}
    vec4 place(vec3 p){
      float z=p.z*rangeZ;
      vec3 world=vec3(home+(origin.xy-home+p.xy*origin.z)*(1.-z/250.),z);
      return projectionMatrix*viewMatrix*vec4(world,1.);
    }
  `;
  let root;
  function add(g,vert,frag,order,blend){
    const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
      side:T.DoubleSide,blending:blend?T.AdditiveBlending:T.NormalBlending,
      vertexShader:shared+vert,fragmentShader:frag});
    mat.forceSinglePass=true;
    const m=new T.Mesh(g,mat);m.renderOrder=order;m.frustumCulled=false;
    root.add(m);
  }
  function build(){
    root=new T.Group();S.scene.add(root);
    add(new T.PlaneGeometry(1,1),`
      varying vec2 p;
      void main(){p=position.xy*vec2(1020.,560.)+vec2(142.,0.);
        gl_Position=place(vec3(p,-184.));}`,`
      varying vec2 p;
      uniform float time,fade;
      uniform sampler2D tNoise;
      void main(){
        vec2 q=p-vec2(123.,6.);
        float light=exp(-dot(q*vec2(.0049,.013),q*vec2(.0049,.013)));
        float n=texture2D(tNoise,p*.003+vec2(.03*time,.01*time)).r;
        float x=p.x-p.y*.38+21.*n;
        float key=texture2D(tNoise,vec2(.006*x,.029*time)).r;
        float ray=texture2D(tNoise,vec2(.019*x,.011*time)).r;
        vec3 cold=mix(vec3(.065,.061,.36),vec3(.013,.31,.54),n);
        cold*=.36+key*.84+.55*ray;
        gl_FragColor=vec4(cold*light*fade,1.);
      }`,-.86,true);
    // Tessellate the mantle, dorsal rays, jaw, fins and barbels together.
    const pos=[],tri=[];
    function strip(id,n,m){
      const base=pos.length/3;
      for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
        pos.push(i/n,j/m,id);
        const k=base+i*(m+1)+j,l=k+m+1;
        if(i<n&&j<m)tri.push(k,l,k+1,l,l+1,k+1);
      }
    }
    strip(1,148,9);strip(2,98,7);
    for(let k=4;k<9;k++)strip(k,59,2);
    strip(0,184,42);strip(3,48,16);
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setIndex(tri);
    add(geo,`
      varying vec3 v;
      varying vec2 mark;
      float girth(float x){
        float s=clamp(x/402.,0.,1.);
        return (1.-pow(s,.96))*(8.+31.*sqrt(max(0.,1.-exp(-x*.07))))*
          (1.-.12*cos(x*.041)*exp(-x*.009));
      }
      void main(){
        float a=position.x,b=position.y,id=position.z,l=2.*b-1.;
        float x=a*402.,y=0.,z=0.;
        if(id==0.){
          float w=girth(x),angle=1.570796*l;
          y=sin(angle)*w;z=cos(angle)*w*.91;
          x+=5.*(1.-smoothstep(0.,7.,x))*l*l;
        }else if(id<2.5){
          x=55.+a*339.;
          float height=pow(max(0.,sin(a*3.14159)),.6)*(1.28-a);
          float spikes=pow(.5+.5*cos(a*157.),2.);
          float sweep=sin(a*17.-time*.78);
          float h=(id==1.?32.:15.)*height*(.88+.24*sweep+.15*spikes);
          y=(id==1.?1.:-1.)*(girth(x)-2.+b*h);
          x+=b*(22.+h*.43);z=-7.+b*11.*sweep;
        }else if(id==3.){
          x=79.+132.*a+26.*b*(1.-a);
          y=-7.-(40.+sin(time*.72-a*1.8)*17.)*sin(a*2.1)-27.*b*pow(1.-a,.8);
          z=20.+a*(17.+17.*cos(time*.72-a*1.8));
        }else{
          float k=id-6.;
          x=17.+a*(258.+k*26.);
          y=-17.-(53.+k*8.)*sin(a*2.24)+9.*a*sin(a*13.-time*1.18+k*.73);
          y+=l*(1.-a)*(1.9-.35*abs(k));z=-7.+k*4.;
        }
        v=position;mark=vec2(x,y);
        float tail=x/402.;
        y+=tail*(37.*sin(time*.81-x*.029)+13.*sin(time*.52-x*.048));
        z+=tail*17.*sin(time*.81-x*.029);
        gl_Position=place(vec3(x,y,z-133.));
      }`,`
      uniform sampler2D tNoise;
      uniform float fade,time;
      varying vec3 v;
      varying vec2 mark;
      float g(float a){return exp(-a*a);}
      void main(){
        float a=v.x,b=v.y,id=v.z;
        float x=mark.x,y=mark.y;
        float grain=texture2D(tNoise,mark*.024).r;
        vec3 c=vec3(.001,.004,.021);
        float opacity=1.;
        if(id==0.){
          float l=abs(b*2.-1.);
          float slant=x-y*.45;
          float scale=.5+.5*cos(slant*1.14+3.*sin(y*.38+x*.04));
          c+=vec3(.005,.026,.064)*(.34+.66*grain)*(.28+.72*scale)*smoothstep(.36,1.,b);
          c+=vec3(.06,.34,.61)*pow(b,8.)*(.34+grain);
          c+=vec3(.07,.054,.12)*pow(l,8.);
          float stripe=y-7.+5.*sin(x*.043)-4.*sin(x*.08);
          float sparks=g((fract(.088*x)-.5)*6.);
          float lit=.36+.64*g((x-168.-75.*sin(time*.84))*.018);
          c+=vec3(.07,.64,.78)*g(stripe*.72)*smoothstep(112.,150.,x)*lit*(.31+sparks);
          float arc=x+.018*(y-5.)*(y-5.);
          float rib=g((fract(arc*.096)-.5)*5.3);
          c+=vec3(.88,.23,.063)*rib*g((y+2.)*.064)*smoothstep(58.,72.,arc)*
            (1.-smoothstep(108.,124.,arc))*(.57+.31*cos(3.*time+arc*.1));
          float lip=y+7.-.17*(x-14.)+.008*(x-14.)*(x-14.);
          c+=vec3(.19,.47,.72)*g(lip*1.32)*(1.-smoothstep(32.,54.,x));
          // A hooded, copper iris. The pupil stays dark through the bloom.
          vec2 eye=(mark-vec2(42.,6.))*vec2(.69,1.04);
          float d=length(eye);
          c*=smoothstep(6.,12.,d);
          c+=vec3(.58,.14,.023)*g(d*.085);
          float pupil=length(eye*vec2(2.6,1.));
          float rays=cos(atan(eye.y,eye.x)*23.+d*.61);
          c+=vec3(2.28,1.,.19)*(.79+.17*rays)*smoothstep(3.6,5.,pupil)*(1.-smoothstep(5.,6.5,d));
          c*=.1+.9*smoothstep(3.1,4.,pupil);
          c+=vec3(2.1,1.84,.91)*g(length(eye-vec2(-2.,2.8))*.81);
        }else if(id<3.){
          float rib=pow(.5+.5*cos(157.*a),5.);
          c+=vec3(.045,.12,.21)*b*(.23+rib);
          c+=vec3(.06,.68,.94)*pow(b,9.)*(.3+.69*grain);
          opacity=.92-.38*b+.31*rib;
        }else if(id==3.){
          c+=vec3(.04,.13,.2)*a*(.22+pow(.5+.5*sin(37.*b),4.));
          c+=vec3(.12,.36,.52)*pow(abs(2.*b-1.),9.)*a;
        }else{
          c+=vec3(.05,.4,.72)*(.24+.6*a)*(grain+.3);
          c+=vec3(.94,.38,.08)*g((fract(a*21.)-.5)*6.)*a;
          opacity=1.-smoothstep(.78,1.,a);
        }
        gl_FragColor=vec4(c,min(1.,opacity)*fade);
      }`,-.77,false);
  }
  const eye={x:0,y:0,z:0};
  function update(){
    if(root)root.visible=false;
    if(!life.hunt||life.shade===0)return;
    if(!root)build();
    root.visible=true;
    const o=life.origin,h=life.head;
    uniforms.home.value.set(o.x,o.y);
    uniforms.origin.value.set(h.x,h.y,o.k);
    uniforms.rangeZ.value=o.y> -610?.29:1;
    uniforms.time.value=life.age;
    uniforms.fade.value=life.shade;
    // Project the iris through the same depth transform as the mantle.
    const ratio=42/402,t=life.age;
    eye.z=(-133+ratio*17*Math.sin(t*.81-42*.029)+31)*uniforms.rangeZ.value;
    eye.x=o.x+(h.x-o.x+42*o.k)*(1-eye.z/250);
    const flex=ratio*(37*Math.sin(t*.81-42*.029)+13*Math.sin(t*.52-42*.048));
    eye.y=o.y+(h.y-o.y+(6+flex)*o.k)*(1-eye.z/250);
    if(life.shade>.74)return eye;
  }
  return {update};
}

// Schools around the bell and the distant answering colonies use the same
// instanced geometry. All steering is evaluated at simulation time, including
// when the clock selects a frozen instant in the photography studio.
function createLanterns(T,S,Z,life,flowRect){
  const rand=Z.mulberry(202013),slot=value=>({value});
  const u={flowRect,t:S.SU.uTime,clock:slot(0),moving:slot(false),velocity:slot(null),
    bell:slot(new T.Vector4()),source:slot(new T.Vector3()),anchor:slot(new T.Vector3()),
    threat:slot(new T.Vector4()),ping:slot(new T.Vector3()),danger:slot(0),school:slot(0)};
  const points=[];
  function cohort(kind,n){
    for(let i=0;i<n;i++)points.push(kind+(i+rand())/n,rand(),rand(),rand());
  }
  cohort(0,216); // small commensals
  cohort(1,324); // sentries ahead of the visitor
  cohort(2,68);cohort(3,64);cohort(4,78);
  const quad=new T.PlaneGeometry(2,2),g=new T.InstancedBufferGeometry();
  g.index=quad.index;g.setAttribute('position',quad.attributes.position);
  g.setAttribute('seed',new T.InstancedBufferAttribute(new Float32Array(points),4));
  g.instanceCount=points.length/4;
  const mat=new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:Z.fieldUV+`
    attribute vec4 seed;
    uniform vec3 source,anchor,ping;
    uniform vec4 bell,threat;
    uniform float t,clock,danger,school;
    uniform bool moving;
    uniform sampler2D velocity;
    varying vec2 loc;
    varying vec3 tint;
    float g(float x){return exp(-x*x);}
    void main(){
      float group=floor(seed.x),a=fract(seed.x),b=seed.y,c=seed.z,d=seed.w;
      bool visitor=group==1.;
      bool choir=group>=2.;
      if((visitor&&school==0.)||(!choir&&!visitor&&bell.w==0.)||(choir&&source.z>10.)){
        gl_Position=vec4(-3.,-3.,0.,1.);return;
      }
      float phi=a*6.283185;
      float phase=phi+t*.59+.17*sin(t*.84+b*4.);
      vec2 p,dir;
      float z,heat=0.,power=1.;
      float side=b<.5?-1.:1.;
      if(choir){
        // After the song reaches a shoal its response spreads from within.
        float k=group-2.;
        vec2 center=k==0.?vec2(1370.,-820.):k==1.?vec2(1597.,-775.):vec2(1744.,-866.);
        float x=(a-.5)*93.;
        float y=10.*sin(x*.059-t*1.2+2.*k)+(b-.5)*19.;
        p=center+vec2(x+9.*sin(t*.72+c),y);
        dir=vec2(1.,.59*cos(x*.059-t*1.2+2.*k));
        float signal=source.z-.43-distance(p,source.xy)/87.;
        heat=g(signal*2.65)+.58*g((signal-1.18)*3.7);
        power=heat*(1.45+.86*d);
        z=-116.-c*49.;
      }else if(visitor){
        float x=(a-.5)*335.;
        float y=10.+21.*sin(phi*1.34-t*.75)+(b-.5)*42.;
        float scatter=smoothstep(2.53,5.36,clock+x*.006+c*.52)*
          (1.-smoothstep(20.,26.,clock+x*.006));
        float bank=sign(x+38.*(c-.5));
        x+=bank*scatter*(58.+103.*d);
        y+=side*scatter*(14.+55.*c);
        vec2 q=vec2(x+13.*sin(t*.93+c*2.),y+4.*sin(t*2.1+c*7.));
        p=anchor.xy+q*anchor.z;
        z=-52.-c*55.;
        float k=1.-smoothstep(164.,250.,abs(x));
        power=k*school*(.94+.72*scatter);
        dir=vec2(mix(1.,bank,scatter),.55*cos(phi*1.34-t*.75)+side*.36*scatter);
      }else{
        // A moving orbit follows the actual bell centre. The closest lights
        // rise on the contraction, then drift down around its trailing edge.
        float radius=(51.+29.*b)+5.*sin(t*.61+phi*3.)+4.*bell.z;
        z=-65.+39.*sin(phase)+(d-.5)*23.;
        float rise=21.*sin(2.*phase+t*.36)+22.*(c-.5)+5.*bell.z;
        p=bell.xy+vec2(radius*cos(phase),rise+10.*sin(phase)-9.);
        dir=vec2(-radius*sin(phase),42.*cos(phase*2.+t*.36)+10.*cos(phase));
        power=(.72+.55*bell.z)*(.62+.57*d);
      }
      vec2 delta=p-ping.xy;
      float dist=length(delta);
      float ripple=g((dist-ping.z*125.)*.049)*(1.-smoothstep(1.25,3.,ping.z));
      p+=delta/max(1.,dist)*ripple*15.;
      if(moving){
        vec2 q=swimUV(p);
        if(max(abs(q.x-.5),abs(q.y-.5))<.49)
          p+=.17*clamp(texture2D(velocity,q).xy,vec2(-34.),vec2(34.));
      }
      vec2 rel=(p-threat.xy)/anchor.z;
      float flee=threat.w*(1.-smoothstep(25.,128.,abs(rel.y)))*
        (1.-smoothstep(45.,147.,abs(rel.x-37.*threat.z)));
      float alarm=danger*(1.-smoothstep(203.,345.,distance(p,anchor.xy)/anchor.z));
      float panic=max(flee,alarm);
      if(!visitor){
        p+=panic*vec2(side*(49.+38.*d),sign(rel.y)*(18.+43.*b))*anchor.z;
        dir=mix(normalize(dir+vec2(.01)),vec2(side,sign(rel.y)*.6),panic);
      }
      float reply=clock-23.-length((p-anchor.xy)/anchor.z-vec2(90.,-30.))/77.;
      float wake=g(reply*1.63)*school;
      float wink=pow(.5+.5*cos(t*2.95+18.*b+31.*a),4.);
      vec3 blue=mix(vec3(.052,.51,1.28),vec3(.11,1.55,1.1),c);
      vec3 gold=mix(vec3(1.76,.42,.13),vec3(1.97,1.39,.51),d);
      tint=mix(blue,gold,choir?mod(group,2.):visitor?step(.85,c):step(.23,b));
      tint=mix(tint,vec3(1.4,1.04,.58),max(ripple,wake));
      tint*=power*(.58+.83*wink+1.36*wake+.75*ripple)*(1.-.987*alarm);
      tint*=1.-smoothstep(-36.,-5.,p.y);
      float radius=(visitor?4.3:4.8)*(.73+.74*c)*(1.+.3*heat);
      dir=normalize(dir+vec2(.0001));
      loc=position.xy;
      vec2 offset=radius*(loc.x*dir+loc.y*vec2(-dir.y,dir.x));
      gl_Position=projectionMatrix*viewMatrix*vec4(p+offset,z,1.);
    }`,
    fragmentShader:`
    varying vec2 loc;
    varying vec3 tint;
    void main(){
      vec2 q=loc-vec2(.11,0.);
      float head=exp(-dot(q,q)*57.);
      float tail=exp(-abs(loc.y)*18.-abs(loc.x+.23)*4.);
      float aura=exp(-dot(loc,loc)*4.8);
      gl_FragColor=vec4(tint*(head*1.46+.37*tail+.079*aura),1.);
    }`});
  const m=new T.Mesh(g,mat);
  m.frustumCulled=false;m.renderOrder=2;S.scene.add(m);
  function update(cam,w,h,jelly,flow,center,age){
    const o=life.origin,v=life.head,e=life.echo;
    const nearJelly=jelly&&Math.abs(cam.x-jelly.x)<w*.6+196&&Math.abs(cam.y-jelly.y)<h*.6+140;
    const chorus=e.age<10&&Math.abs(cam.x-1550)<w*.6+260;
    m.visible=life.enabled&&(!!nearJelly||life.hunt||chorus);
    if(!m.visible)return;
    u.moving.value=!!flow;u.velocity.value=flow;
    u.bell.value.set(jelly?.x||0,jelly?.y||0,jelly?.stroke||0,nearJelly?1:0);
    u.source.value.set(e.x,e.y,e.age);
    u.clock.value=life.age;
    u.anchor.value.set(o.x,o.y,o.k);
    u.threat.value.set(v.x,v.y,v.dir,life.shade);
    u.ping.value.set(center.x,center.y,age);
    u.danger.value=life.quiet;
    u.school.value=life.hunt?Math.min(1,life.age*.85,(38-life.age)*.19):0;
  }
  return {update};
}
