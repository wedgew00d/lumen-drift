// 星鯨の航跡. Draw and update the school from the same undisturbed positions.
// The last 20 swimmers have individual tail beats and turn into the current.
const vaultSchoolGLSL=`
  float pick(float i){return fract(sin(i*91.371+51.21)*1742.135);}
  vec3 schoolAt(float i,float t,float song){
    float f=pick(i),g=pick(i+71.);
    float a=f*6.2831853;
    if(i<172.){
      float b=a+t*.23;
      float y=-883.+27.*sin(a*2.1)+g*g*(pick(i+188.)-.5)*42.;
      y+=6.*sin(b*3.+g)+3.*sin(t*2.+g*8.)+song*(11.+g*17.);
      return vec3(1540.+223.*cos(b)+23.*g*g,y,-90.+80.*sin(b));
    }
    float j=i-172.,group=floor(j/10.);
    float b=t*(.21+group*.03)-.22-group*1.66+.021*mod(j,10.);
    float x=1545.+160.*cos(b)+(f-.5)*57.;
    float y=-808.-10.*group+(17.+30.*group)*sin(b*1.1);
    y+=(g-.5)*30.+sin(t*2.1+a)*2.+song*(3.+7.*g);
    return vec3(x,y,-13.-g*26.);
  }
  vec2 swimmerUV(float id){
    return (vec2(mod(id,48.),68.+floor(id/48.))+.5)/vec2(48.,72.);
  }
`;

// A single 48×72 RGBA32F ping-pong stores 32 filaments, 1728 sparks
// and 192 swimmers. All advection is in world units on the z=0 plane.
function createWake(T,S,Z,flowRect,pmat,pass){
  const slot=value=>({value});
  const uniforms={history:slot(null),field:slot(null),walls:slot(null),
    leftFin:slot(new T.Vector4()),rightFin:slot(new T.Vector4()),
    clock:slot(0),advance:slot(0),dt:slot(0),fresh:slot(true),live:slot(false),height:slot(1),
    gold:slot(0),intensity:slot(0),song:slot(0),eye:S.SU.uCam};
  const make=()=>new T.WebGLRenderTarget(48,72,{type:T.FloatType,
    minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthBuffer:false,stencilBuffer:false});
  let read=make(),write=make(),last=null,acc=0;
  const state=`
    uniform sampler2D history;
    uniform float clock;
    vec4 at(vec2 id){return texture2D(history,(id+.5)/vec2(48.,72.));}
  `;
  const updateState=pmat(state+Z.fieldUV+vaultSchoolGLSL+`
    uniform sampler2D field,walls;
    uniform vec4 leftFin,rightFin;
    uniform vec3 eye;
    uniform float dt,gold,intensity,song,advance;
    uniform bool fresh;
    vec2 velocity(vec2 p){
      vec2 uv=swimUV(p);
      vec2 speed=texture2D(field,uv).xy*vec2(${Z.WORLD/Z.FLOW_W},${-Z.SEABED/Z.FLOW_H});
      return speed*step(max(abs(uv.x-.5),abs(uv.y-.5)),.5);
    }
    float dry(vec2 p){
      return texture2D(walls,p/vec2(${Z.WORLD}.0,${-Z.SEABED}.0)+vec2(0.,1.)).r;
    }
    void main(){
      vec2 id=floor(gl_FragCoord.xy);
      float row=id.y;
      float k=id.x+row*48.;
      vec4 s=fresh?vec4(0.):at(id);
      if(row>=68.){
        // Critically damped return to the shoal after the eddy passes.
        vec3 home=schoolAt(k-3264.,clock,song);
        float proj=eye.z/(eye.z-home.z);
        vec2 p=eye.xy+(home.xy+s.xy-eye.xy)*proj;
        vec2 v=velocity(p)/proj;
        v*=min(1.,155./max(length(v),.001));
        s.zw+=dt*(v*6.5-7.*s.zw-12.*s.xy);
        s.xy+=s.zw*dt;
        if(dry(p)>.5)s*=exp(-9.*dt);
      }else if(row<32.){
        // One new sample per 1/20 s, independent of frame cadence. Move
        // old samples with the actual velocity, keeping different birth times.
        float seed=pick(row+43.),offset=seed-.5;
        vec4 fin=row<16.?leftFin:rightFin;
        vec2 start=fin.xy+vec2(4.*offset,offset*16.+2.2*sin(clock*4.+row));
        if(id.x==0.){
          s=vec4(start,intensity,gold);
        }else{
          if(advance>.5&&!fresh)s=at(id-vec2(1.,0.));
          if(s.z>0.){
            vec2 v=velocity(s.xy);
            s.xy+=dt*(velocity(s.xy+v*dt*.5)+vec2(2.*offset,2.8*offset));
            if(dry(s.xy)>.5)s.z=0.;
          }
        }
      }else{
        float seed=pick(k);
        s.z-=dt*(.27+.39*seed);
        if(s.z<=0.){
          float h=floor(clock*13.);
          vec2 r=vec2(pick(k+13.+h),pick(k+141.+h))-.5;
          vec4 fin=seed<.5?leftFin:rightFin;
          s.xy=fin.xy+r*vec2(17.,22.);
          s.z=.14+.86*pick(k+37.+h);
          s.w=gold;
        }
        vec2 v=velocity(s.xy);
        s.xy+=dt*(v+vec2(6.*sin(seed*63.),5.*cos(seed*53.)+1.));
        if(dry(s.xy)>.5)s.z=0.;
      }
      gl_FragColor=s;
    }`,uniforms);
  const group=new T.Group();
  S.scene.add(group);
  function geometry(positions,indices){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    if(indices)g.setIndex(indices);
    return g;
  }
  function draw(ctor,g,vs,fs){
    const item=new ctor(g,new T.ShaderMaterial({uniforms,
      vertexShader:state+vs,fragmentShader:fs,side:T.DoubleSide,
      transparent:true,depthWrite:false,blending:T.AdditiveBlending
    }));
    item.frustumCulled=false;item.renderOrder=6;
    group.add(item);
  }
  const lines=[],indices=[];
  for(let y=0;y<32;y++)for(let x=0;x<48;x++){
    const a=lines.length/3;
    lines.push(x,y,-1,x,y,1);
    if(x)indices.push(a-2,a-1,a,a,a-1,a+1);
  }
  draw(T.Mesh,geometry(lines,indices),`
    varying vec3 tint;
    varying float side;
    void main(){
      vec2 id=position.xy;
      float u=id.x/47.;
      vec4 s=at(id);
      vec4 prev=at(vec2(max(0.,id.x-1.),id.y));
      vec4 next=at(vec2(min(47.,id.x+1.),id.y));
      vec2 direction=next.xy-prev.xy;
      float len=length(direction);
      vec2 across=vec2(direction.y,-direction.x)/max(.01,len);
      float width=.59+.53*fract(id.y*.791);
      side=position.z;
      vec2 p=s.xy+across*side*width;
      float fade=smoothstep(0.,.10,u)*(1.-smoothstep(.51,1.,u));
      fade*=1.-smoothstep(12.,27.,len);
      fade*=step(.001,min(prev.z,next.z));
      vec3 c=mix(vec3(.055,1.18,1.41),vec3(.34,.16,1.1),fract(id.y*.712));
      c=mix(c,vec3(1.8,.73,.19),s.w);
      tint=c*fade*s.z*.35;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,-1.,1.);
    }`,`
    varying vec3 tint;
    varying float side;
    void main(){gl_FragColor=vec4(tint*(1.-abs(side)),1.);}
  `);
  const sparks=[];
  for(let y=32;y<68;y++)for(let x=0;x<48;x++)sparks.push(x,y,0);
  draw(T.Points,geometry(sparks),`
    uniform float height;
    uniform sampler2D field;
    ${Z.fieldUV}
    varying vec3 tint;
    void main(){
      vec4 s=at(position.xy);
      float a=fract(dot(position.xy,vec2(.7924,.3769)));
      vec2 v=texture2D(field,swimUV(s.xy)).xy;
      float charge=.15+smoothstep(1.,18.,length(v))*.85;
      float sparkle=.47+.53*sin(clock*3.9+212.*a);
      vec3 c=mix(vec3(.12,.78,1.52),vec3(.91,.65,1.42),a);
      tint=mix(c,vec3(2.1,.97,.27),s.w)*smoothstep(0.,.5,s.z)*charge*(.17+sparkle*.56+step(.926,a)*sparkle*1.75);
      vec4 eye=viewMatrix*vec4(s.xy,-1.,1.);
      gl_Position=projectionMatrix*eye;
      gl_PointSize=clamp(height*.5*projectionMatrix[1][1]*(1.35+2.5*a*a*a)/(-eye.z),1.,8.);
    }`,`
    varying vec3 tint;
    void main(){
      vec2 r=gl_PointCoord-.5;
      gl_FragColor=vec4(tint*exp(-dot(r,r)*17.),1.);
    }`);
  function update(time,t,h,current,jets,song){
    group.visible=uniforms.live.value=!!jets;
    if(!jets){
      if(last!==time){uniforms.fresh.value=true;acc=0;}
      last=time;return;
    }
    const dt=last===null?.016:Math.min(.05,time-last);
    uniforms.height.value=h;
    if(dt<=0)return;
    last=time;
    // Whole-sample shifts avoid interpolating different ages at 60/120 Hz.
    acc+=dt*20;
    uniforms.advance.value=Math.floor(acc+1e-6);
    acc-=uniforms.advance.value;
    uniforms.leftFin.value.copy(jets.a);uniforms.rightFin.value.copy(jets.b);
    uniforms.clock.value=t;uniforms.dt.value=dt;
    uniforms.intensity.value=Math.max(.02,jets.weight);
    uniforms.gold.value=jets.gold;uniforms.song.value=song;
    uniforms.walls.value=current.mask;
    uniforms.field.value=current.flow.vel;
    uniforms.history.value=read.texture;
    pass(updateState,write);
    [read,write]=[write,read];
    uniforms.history.value=read.texture;
    uniforms.fresh.value=false;
  }
  return {uniforms,update,reset(){uniforms.fresh.value=true;acc=0;last=null;}};
}
