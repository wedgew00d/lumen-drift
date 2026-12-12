// Three depths. A high shaft behind the orbit, stepped basalt at the
// sides and small drifting animals silhouetted in front of the whale.
function buildVault(T,root,u,Z,wake,garden){
  const rand=Z.mulberry(70834),tau=2*Math.PI;
  const vs=`
    varying vec3 p;
    void main(){
      p=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`;
  function mesh(g,fs,vertexShader=vs){
    const m=new T.Mesh(g,new T.ShaderMaterial({
      vertexShader,fragmentShader:fs,uniforms:u,side:T.DoubleSide
    }));
    root.add(m);return m;
  }
  mesh(new T.PlaneGeometry(1970,1400),`
    varying vec3 p;
    ${deepSkyGLSL}
    uniform float clock,song,dim;
    uniform sampler2D noise;
    float n(vec2 q){return texture2D(noise,q).r;}
    void main(){
      vec2 q=p.xy-vec2(1550.,-800.);
      float mist=n(q*.0018+vec2(.004*clock,0.));
      float fog=n(q*.0043);
      float x=(q.x-slant(.57)*q.y-36.)/(1.-clamp(q.y*.0011,-.5,.54));
      float sun=exp(-abs(x)*.006)*smoothstep(-376.,325.,q.y);
      float dust=n(vec2(x*.005,.03*clock));
      float ray=n(vec2(.021*x+mist*.14,.012*clock));
      vec3 c=mix(vec3(.014,.017,.094),vec3(.066,.091,.29),mist);
      c+=vec3(.008,.19,.42)*exp(-length(q*vec2(.81,1.))*.003)*(mist+fog+.6);
      c*=1.-seaLife.z*.49;
      c+=deepRay(vec3(.018,.54,.72))*sun*(.05+dust*.76+ray*ray*1.05);
      c+=vec3(.25,.033,.22)*(1.+1.4*song)*exp(-length(q-vec2(-241.,-85.))*.006)*fog;
      if(storm.x>0.){
        float shade=n(vec2(x*.0016-clock*.012,.21));
        c*=1.-storm.x*(.56-.57*shade);
        c+=vec3(.075,.024,.17)*storm.y*fog;
        // Fan of refracted light behind the animal, occluded by basalt and skin.
        float blade=(q.x-.39*q.y+92.)/(1.-clamp(q.y*.00107,-.65,.59));
        float field=n(vec2(.014*blade+.27*mist,clock*.022));
        float streak=pow(field,3.)+exp(-abs(blade)*.044)+.49*exp(-abs(blade+71.)*.082);
        float glow=exp(-abs(blade)*.0039)*smoothstep(-418.,264.,q.y);
        c+=vec3(.54,1.18,2.47)*storm.w*glow*(.33+.6*fog+field+streak*2.5);
      }
      for(int i=0;i<3;i++){
        float j=float(i),k=q.x-q.y*.09+j*86.;
        float r=n(vec2(floor(k*.033)*.041,.26*j));
        float h=-346.+j*32.+(r-.5)*116.+abs(q.x+40.)*(.49-j*.12)+fog*47.;
        float f=1.-smoothstep(h-4.,h+1.,q.y);
        vec3 rock=vec3(.014,.077,.178)*(.47+r+.37*mist)*(1.1-j*.31);
        c=mix(c,rock+vec3(.11,.047,.2)*sun,f);
        c+=vec3(.03,.17,.29)*exp(-abs(q.y-h)*.19)*r;
      }
      // Frame the shoal against a darker band while keeping the blue shaft above.
      c*=mix(vec3(1.),vec3(.41,.21,.48),dim*(1.-smoothstep(-90.,180.,q.y)));
      c=mix(vec3(.007,.021,.067),c,smoothstep(1090.,1300.,p.x));
      gl_FragColor=vec4(c,1.);
    }`).position.set(1690,-800,-460);

  const geo=new T.BufferGeometry(),pos=[],index=[],seeds=[],bulbs=[];
  // Each column narrows in uneven steps. Scatter polyps on the top lip.
  function tower(x,y,z,r){
    const tilt=(rand()-.5)*.4,phase=rand()*tau;
    for(let j=0;j<10;j++){
      const v=j/9,d=j===9?0:(1-v)*r*4+(j%2?.6:0);
      const w=j===9?0:r*(1.29-.61*v)*(j%2?1:.91);
      for(let i=0;i<8;i++){
        const a=tau*i/8+phase,b=w*(.76+.36*rand());
        const k=pos.length/3,pt=[x+b*Math.cos(a)+tilt*d,y-d-3*rand(),z+b*Math.sin(a)];
        pos.push(...pt);
        const l=i===7?k-7:k+1;
        if(j>0)index.push(k-8,l-8,k,k,l-8,l);
        if(j===8&&rand()<.48){
          const h=4+rand()**2*26,s=rand()*tau;
          for(let a=0;a<=9;a++){
            seeds.push(...pt);bulbs.push(h,a/9,s);
          }
        }
      }
    }
  }
  for(const side of [-1,1]){
    for(let i=0;i<58;i++){
      const d=rand(),z=-48-96*rand();
      tower(1550+side*(125+d*241),-984+d*d*185+rand()*47,z,9+rand()*44);
    }
    for(let i=0;i<23;i++){
      const d=rand();
      tower(1550+side*(110+141*d),-935+d*d*64+rand()*29,-17-rand()*12,9+rand()*24);
    }
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setIndex(index);
  mesh(geo,`
    varying vec3 p;
    uniform vec3 light;
    uniform float song;
    uniform sampler2D noise;
    void main(){
      // Edge-on facets can produce a zero derivative. A single NaN here
      // spreads to a black rectangle in both passes of the depth blur.
      vec3 face=cross(dFdx(p),dFdy(p));
      float area2=dot(face,face);
      vec3 N=area2>1e-7?face*inversesqrt(area2):vec3(0.,0.,1.);
      vec2 uv=vec2(p.x+p.z,p.y);
      float k=texture2D(noise,uv*.016).r;
      float n=texture2D(noise,uv*.042).b;
      float edge=max(0.,dot(N,normalize(vec3(sign(1550.-p.x)*.4,.91,-.21))));
      float f=edge*edge*(.12+.71*k+.21*n);
      float farK=smoothstep(0.,168.,-p.z);
      vec3 c=vec3(.005,.009,.036)+vec3(.014,.065,.138)*farK;
      c+=vec3(.044,.21,.29)*f*(.5+.6*farK);
      c+=vec3(.31,.078,.036)*(1.+song)*f*exp(-length(p-light)*.007);
      gl_FragColor=vec4(c,1.);
    }`);
  // Share the GPU displacement with the fish. No float target is needed
  // on devices with the procedural fallback.
  Object.assign(u,garden.shared);
  u.live=wake?wake.uniforms.live:{value:false};
  u.history=wake?wake.uniforms.history:{value:null};
  for(let i=0;i<172;i++){
    seeds.push(1540,-883,-90);
    bulbs.push(-1-i,rand(),rand()*tau);
  }
  const points=new T.BufferGeometry();
  points.setAttribute('position',new T.Float32BufferAttribute(seeds,3));
  points.setAttribute('params',new T.Float32BufferAttribute(bulbs,3));
  const polyps=new T.Points(points,new T.ShaderMaterial({uniforms:u,
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      ${vaultSchoolGLSL}
      uniform bool live;
      uniform sampler2D history;
      ${gardenMotion}
      attribute vec3 params;
      uniform float clock,height,song;
      varying vec3 v;
      void main(){
        vec3 p=position;
        float b=params.y,a=params.z,phase=a+clock;
        float tw=.5+.5*sin(phase*1.67+b*2.);
        float r;
        if(params.x<0.){
          float id=-params.x-1.;
          p=schoolAt(id,clock,song);
          vec4 offset=live?texture2D(history,swimmerUV(id)):vec4(0.);
          p.xy+=offset.xy;
          float speed=min(1.,length(offset.zw)*.022);
          r=5.+b*6.+speed*2.;
          v=vec3(.57+tw+song+speed,1.,b);
        }else{
          p.y+=params.x*b;p.x+=b*(sin(phase+b*1.3)*4.+params.x*cos(a)*.27);
          vec4 ripple=bedState(position.x);
          p.x+=ripple.x*params.x*b*b*.8;
          p.y-=abs(ripple.x)*params.x*b*b*.26;
          r=b>.99?11.+ripple.w*6.:4.;
          v=vec3(b>.99?.73+tw+song+ripple.w*1.12:.13+b*.25,0.,b);
        }
        vec4 view=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*view;
        gl_PointSize=clamp(r*height*.5*projectionMatrix[1][1]/(-view.z),1.5,25.);
      }`,
    fragmentShader:`
      varying vec3 v;
      void main(){
        vec2 q=gl_PointCoord-.5;
        q.y*=1.+.84*v.y;
        float d=dot(q,q);
        vec3 c=mix(vec3(1.,.11,.096),vec3(1.,.59,.12),v.z);
        gl_FragColor=vec4(c,(.32*exp(-d*21.)+1.75*exp(-d*103.))*v.x);
      }`
  }));
  root.add(polyps);

  // Two shoals of small silver fish. Use the sum of swimming and water
  // velocities as heading. A curved tail and a dark belly frame the flash.
  const bodies=[],faces=[];
  for(let i=172;i<192;i++){
    const first=bodies.length/3;
    for(const [x,y] of [[4.6,0],[1.3,1.34],[.1,0],[-3.4,.15],[.6,-1.12],
        [-5.4,1.65],[-4.82,0],[-5.6,-1.45]])bodies.push(x,y,i);
    for(const j of [0,1,2,2,1,3,0,2,4,2,3,4,3,5,6,3,6,7])faces.push(first+j);
  }
  const shoal=new T.BufferGeometry();
  shoal.setAttribute('position',new T.Float32BufferAttribute(bodies,3));
  shoal.setIndex(faces);
  const fish=mesh(shoal,`
    varying vec3 color;
    void main(){gl_FragColor=vec4(color,1.);}
  `,`
    ${vaultSchoolGLSL}
    uniform bool live;
    uniform sampler2D history;
    uniform float clock,song;
    varying vec3 color;
    void main(){
      float i=position.z,a=pick(i)*6.283;
      vec4 state=live?texture2D(history,swimmerUV(i)):vec4(0.);
      vec3 p=schoolAt(i,clock,song);
      vec2 motion=(schoolAt(i,clock+.04,song).xy-p.xy)*25.+state.zw;
      float speed=min(1.,length(state.zw)*.024);
      vec2 f=normalize(motion+vec2(.01,0.));
      float flap=sin(10.*clock+a);
      vec2 local=position.xy;
      local.y+=smoothstep(2.,6.,-local.x)*flap*(.85+speed*.67);
      p.xy+=state.xy+mat2(f,vec2(-f.y,f.x)*(f.x<0.?-1.:1.))*local*(.78+.42*pick(i+10.));
      float back=smoothstep(-.5,1.2,position.y);
      float flash=pow(max(.0,sin(clock*2.+a*.63)),5.);
      color=mix(vec3(.017,.046,.17),vec3(.32,.92,1.52),back);
      color+=vec3(1.52,.74,.19)*(.22+back*.85)*(flash+.91*speed+.66*song);
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`);
  fish.frustumCulled=false;
}
