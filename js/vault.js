// Three depths. A high shaft behind the orbit, stepped basalt at the
// sides and small drifting animals silhouetted in front of the whale.
function buildVault(T,root,u,Z){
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
    uniform float clock,song;
    uniform sampler2D noise;
    float n(vec2 q){return texture2D(noise,q).r;}
    void main(){
      vec2 q=p.xy-vec2(1550.,-800.);
      float mist=n(q*.0018+vec2(.004*clock,0.));
      float fog=n(q*.0043);
      float x=(q.x-.57*q.y-36.)/(1.-clamp(q.y*.0011,-.5,.54));
      float sun=exp(-abs(x)*.006)*smoothstep(-376.,325.,q.y);
      float dust=n(vec2(x*.005,.03*clock));
      float ray=n(vec2(.021*x+mist*.14,.012*clock));
      vec3 c=mix(vec3(.014,.017,.094),vec3(.066,.091,.29),mist);
      c+=vec3(.008,.19,.42)*exp(-length(q*vec2(.81,1.))*.003)*(mist+fog+.6);
      c+=vec3(.018,.54,.72)*sun*(.05+dust*.76+ray*ray*1.05);
      c+=vec3(.25,.033,.22)*(1.+1.4*song)*exp(-length(q-vec2(-241.,-85.))*.006)*fog;
      for(int i=0;i<3;i++){
        float j=float(i),k=q.x-q.y*.09+j*86.;
        float r=n(vec2(floor(k*.033)*.041,.26*j));
        float h=-346.+j*32.+(r-.5)*116.+abs(q.x+40.)*(.49-j*.12)+fog*47.;
        float f=1.-smoothstep(h-4.,h+1.,q.y);
        vec3 rock=vec3(.014,.077,.178)*(.47+r+.37*mist)*(1.1-j*.31);
        c=mix(c,rock+vec3(.11,.047,.2)*sun,f);
        c+=vec3(.03,.17,.29)*exp(-abs(q.y-h)*.19)*r;
      }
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
      vec3 N=normalize(cross(dFdx(p),dFdy(p)));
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
  // The school moves as one ribbon. Separate phases and depths preserve
  // parallax, with a brief kick along the body in response to its call.
  for(let i=0;i<172;i++){
    const t=rand()*tau,d=rand()**2;
    seeds.push(1540+223*Math.cos(t)+23*d,-883+27*Math.sin(t*2.1)+d*(rand()-.5)*42,-90+80*Math.sin(t));
    bulbs.push(-1,rand(),t);
  }
  const points=new T.BufferGeometry();
  points.setAttribute('position',new T.Float32BufferAttribute(seeds,3));
  points.setAttribute('params',new T.Float32BufferAttribute(bulbs,3));
  const polyps=new T.Points(points,new T.ShaderMaterial({uniforms:u,
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec3 params;
      uniform float clock,height,song;
      varying vec3 v;
      void main(){
        vec3 p=position;
        float b=params.y,a=params.z,phase=a+clock;
        float tw=.5+.5*sin(phase*1.67+b*2.);
        float r;
        if(params.x<0.){
          float t=a+clock*.23;
          p.x+=223.*(cos(t)-cos(a));
          p.z+=80.*(sin(t)-sin(a));
          p.y+=6.*sin(t*3.+b)+3.*sin(clock*2.+b*8.)+song*(11.+b*17.);
          r=5.+b*6.;
          v=vec3(.57+tw+song,1.,b);
        }else{
          p.y+=params.x*b;p.x+=b*(sin(phase+b*1.3)*4.+params.x*cos(a)*.27);
          r=b>.99?11.:4.;
          v=vec3(b>.99?.73+tw+song:.13+b*.25,0.,b);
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
}
