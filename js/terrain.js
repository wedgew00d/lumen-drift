// Deep basin and Starfall Grotto. Split each signed grid cell on the same
// diagonal as DiveSim.terrain, then bevel the exposed edge away from z=0.
function buildTerrain(T,S,Z){
  const {add,std}=S.kit, {terrain,STEP,DEEP,WORLD,vn,hash}=Z;
  const detail={value:true}, reply={value:0};
  const material=std(null,{color:0x647993,roughness:.88,side:T.DoubleSide},{strata:true});
  const standard=material.onBeforeCompile;
  material.customProgramCacheKey=()=>'strata';
  material.onBeforeCompile=sh=>{
    standard(sh);
    Object.assign(sh.uniforms,{strata:detail,answerGlow:reply});
    sh.vertexShader='attribute vec3 relief; varying vec3 rock;\n'+sh.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nrock=relief;');
    sh.fragmentShader='varying vec3 rock;uniform bool strata;uniform float answerGlow;\n'+sh.fragmentShader
      .replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );',`
      // Warp the layers in world space so adjacent chunks share the grain.
      vec2 plane=floor(vec2(vWp.x+.43*vWp.z,vWp.y+.24*vWp.z));
      float grain=texture2D(tNoise,plane/128.).g;
      float blocks=texture2D(tNoise,plane*.0026).r;
      float drift=3.1*sin(.038*plane.x)+sin(.11*plane.x);
      float seam=(plane.y+.18*plane.x+drift+blocks*15.)*.084;
      float stratum=fract(seam);
      float crack=1.-smoothstep(.01,.14,stratum);
      float vein=smoothstep(.75,.92,stratum);
      float grit=texture2D(tNoise,plane*.0067).r;
      vec3 N=inverseTransformDirection(normal,viewMatrix);
      float rim=exp(-rock.x*.062);
      float pool=smoothstep(573.,754.,vWp.x);
      float sand=smoothstep(.35,.85,rock.y+grit*.31-.15)*rim;
      vec3 marine=mix(vec3(.028,.132,.24),vec3(.026,.40,.43),pool);
      float ledge=.24+.64*max(0.,dot(N,normalize(vec3(-.15,.8,.5))));
      float back=exp(-max(0.,-vWp.z-9.)*.022);
      vec3 azure=marine*(.09+rim*(.19+ledge))*back;
      vec3 gold=vec3(1.,.32,.052)*(.73+.85*answerGlow)*exp(-length((vWp.xy-vec2(991.,-912.))*vec2(.014,.026)));
      vec3 rimLight=azure+gold*ledge;
      if(strata){
        float worn=(.54+grit*.64+grain*.17+vein*.23)*(1.-.61*crack);
        float occlusion=clamp(1.-rock.z*.88,.20,1.);
        vec3 silt=vec3(.21,.28,.31)*(.37+grit+grain*.64);
        rimLight=mix(rimLight*worn,rimLight+silt*back,sand);
        outgoingLight*=mix(worn,1.3,sand);
        outgoingLight=(outgoingLight+rimLight)*occlusion;
        outgoingLight+=vec3(.085,.26,.26)*rim*vein*max(0.,grit-.37)*back;
      }else outgoingLight+=rimLight*.65;
      // The hot seams are restricted to the lower cliff near the chimneys.
      if(vWp.x>1820. && vWp.y< -852.){
        float hot=(1.-smoothstep(2490.,2700.,vWp.x))*smoothstep(1820.,2100.,vWp.x)*smoothstep(852.,956.,-vWp.y);
        float band=abs(sin(plane.x*.081+plane.y*.064+grit*4.+grain*.29));
        float fork=abs(sin(plane.x*.18-plane.y*.161+blocks*7.+grain*.54));
        float cut=(1.-smoothstep(.012,.17,min(band,fork+.071)))*smoothstep(.29,.69,blocks+.25*grit);
        float melt=.25+.23*sin(uTime*1.32+plane.x*.032+grit*1.8);
        vec3 crust=vec3(.033,.018,.039)*(.6+grain)*(.53+stratum);
        crust+=vec3(1.,.113,.023)*rim*(.26+grit*.33+grain*.17);
        crust+=vec3(.37,.073,.019)*exp(-band*4.)*(grit+.24);
        crust+=vec3(1.88,.314,.023)*cut*(.74+melt);
        outgoingLight=mix(outgoingLight,outgoingLight*.39+crust*back,hot);
      }
      if(vWp.x>2500.){
        float seamLight=pow(max(.0,cos(plane.x*.085+plane.y*.046+blocks*6.)),16.);
        vec3 jade=mix(vec3(.21,.066,.52),vec3(.023,.86,.68),blocks);
        vec3 shade=jade*(.042+rim*(.24+.44*seamLight)*(.4+grain));
        outgoingLight=mix(outgoingLight,.31*outgoingLight+shade*back,smoothstep(2500.,2730.,vWp.x));
      }
      if(vWp.x>3300.){
        vec3 iron=mix(vec3(.032,.11,.18),vec3(.34,.117,.064),smoothstep(.35,.8,blocks+.21*grain));
        vec3 sand=mix(iron,vec3(.144,.27,.24),smoothstep(907.,1015.,-vWp.y));
        outgoingLight=mix(outgoingLight,.25*outgoingLight+sand*(.1+rim*(.32+grit*.6))*back,
                          smoothstep(3300.,3550.,vWp.x));
      }
      if(vWp.x>4310.){
        vec3 basalt=vec3(.012,.026,.083)*(.42+blocks)+vec3(.036,.27,.44)*rim*(grain*.65+grit*.24);
        outgoingLight=mix(outgoingLight,basalt*back+.24*outgoingLight,smoothstep(4310.,4550.,vWp.x));
      }
      gl_FragColor=vec4(outgoingLight,diffuseColor.a);`);
  };
  const chunks=[];
  function build(x0,x1,start,end){
    const xyz=[],aux=[];
    function point(x,d){
      const f=terrain(x,d),e=Math.max(0,f);
      const edge=Math.min(1,e/17);
      const depth=Math.min(e*.75,43)+edge*((vn(d/17+x*.009,11)-.5)*13+6*(hash(x,d)-.5));
      return [x,d,f,Math.max(0,depth)];
    }
    function cut(a,b){
      const t=a[2]/(a[2]-b[2]);
      return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,0,0];
    }
    function sample(p){
      const x=p[0],d=p[1];
      const dx=terrain(x+4,d)-terrain(x-4,d),dy=terrain(x,d+4)-terrain(x,d-4);
      const len=Math.max(1,Math.hypot(dx,dy));
      const gx=dx/len,gy=dy/len;
      // Short horizon test on either side of a ledge. Concave folds and
      // buried points receive less skylight than the outside of a spur.
      let ao=0;
      for(const sign of [-1,1]){
        const u=x+sign*gy*13,v=d-sign*gx*13;
        ao+=Math.min(1,Math.max(0,(terrain(u,v)-p[2])/11));
      }
      p.push(gx,gy,ao*.45);
      return p;
    }
    function vertex(p,z=p[3]){
      if(p.length===4)sample(p);
      // A shallow rim at the last chamber leaves the far coil visible.
      // Keep the zero-depth contour shared by swimming and the fluid mask.
      if(z< -33)z+=(-33-z)*Math.min(1,Math.max(0,(p[0]-4390)/230))*.96;
      const recess=z<0?Math.min(8,-z*.23):0;
      xyz.push(p[0]+p[4]*recess,-p[1]-p[5]*recess,z);
      aux.push(Math.max(0,p[2])+recess,p[5],p[6]);
    }
    function face(a,b,c){
      vertex(a);vertex(c);vertex(b);
    }
    function wall(a,b){
      let front=0;
      for(const z of [-9,-33,-196]){
        vertex(a,front);vertex(b,front);vertex(a,z);
        vertex(b,front);vertex(b,z);vertex(a,z);
        front=z;
      }
    }
    function triangle(a,b,c){
      if(a[2]<0&&b[2]<0&&c[2]<0)return;
      if(a[2]>=0&&b[2]>=0&&c[2]>=0){face(a,b,c);return;}
      // Rotate until a is the only vertex with its sign.
      if((b[2]>=0)!==(c[2]>=0)){
        if((a[2]>=0)===(b[2]>=0))[a,b,c]=[c,a,b];
        else [a,b,c]=[b,c,a];
      }
      const q=cut(a,b),r=cut(a,c);
      if(a[2]>=0){face(a,q,r);wall(q,r);}
      else {face(q,b,c);face(q,c,r);wall(r,q);}
    }
    let row=[];
    for(let d=start;d<=end;d+=STEP){
      const next=[];
      for(let x=x0;x<=x1;x+=STEP){
        const p=point(x,d),i=next.length;
        if(i&&row.length){
          triangle(row[i-1],row[i],next[i-1]);
          triangle(p,next[i-1],row[i]);
        }
        next.push(p);
      }
      row=next;
    }
    if(!xyz.length)return;
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geo.setAttribute('relief',new T.Float32BufferAttribute(aux,3));
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    chunks.push(add(new T.Mesh(geo,material),{cast:true}));
  }
  for(let x=-192;x<WORLD+192;x+=192)
    for(let d=DEEP;d<-Z.SEABED+100;d+=192)build(x,x+192,d,d+192);
  // Decorative chips are inset behind the swimming plane. Draw them in
  // batches and blend their upper faces into the lighter blanket of silt.
  const stones=[],stoneData=[],rand=Z.mulberry(6017);
  const seed=new T.IcosahedronGeometry(1,0).attributes.position;
  function chip(x,y,z,rx,ry,rz,dir){
    const lean=.48*(rand()-.5),phase=rand()*6.28;
    for(let i=0;i<seed.count;i++){
      const a=seed.getX(i),b=seed.getY(i),c=seed.getZ(i);
      const v=1+.17*Math.sin(phase+a*31+b*4+c*7);
      stones.push(x+(a*v+lean*b)*rx,y+b*ry*v,Math.min(-1,z+c*rz*v));
      stoneData.push(4+8*(1-b*dir),dir>0?b*.72:-1,.21+.36*(1-dir*b));
    }
  }
  function floorAt(x){
    let d=x<591?990:862;
    while(d<-Z.SEABED&&!Z.solid(x,-d))d++;
    return d;
  }
  for(let k=0;k<420;k++){
    const x=78+rand()*1054,r=.7+3.6*rand()**3;
    if(Math.abs(x-340)<21)continue;
    chip(x,-floorAt(x)-.25,-3-rand()*8,r*1.56,r*.90,r,1);
  }
  for(const [x,dir,h] of [[637,-1,21],[696,-1,15],[795,-1,40],[879,-1,28],
    [1037,-1,24],[1105,-1,53],[836,1,52],[1085,1,72],[1132,1,58],[683,1,15]]){
    for(let i=0;i<11;i++){
      const a=x+(rand()-.5)*52,r=3+rand()*12;
      const d=dir>0?floorAt(a):Z.roof(a);
      chip(a,-d-dir*4,-35-rand()*48,r,h*(.25+.97*rand()),r,dir);
    }
  }
  for(let i=0;i<320;i++){
    const x=1150+rand()*708,ceil=i%3===1;
    const d=ceil?Z.basinRoof(x):Z.basinFloor(x),r=1+rand()**4*10;
    chip(x,-d+(ceil?1:-1)*r*.4,-6-rand()*18,r*1.32,r*(ceil?1.88:.75),r,ceil?-1:1);
  }
  const pebbles=new T.BufferGeometry();
  pebbles.setAttribute('position',new T.Float32BufferAttribute(stones,3));
  pebbles.setAttribute('relief',new T.Float32BufferAttribute(stoneData,3));
  pebbles.computeVertexNormals();
  const debris=add(new T.Mesh(pebbles,material));
  return {chunks,detail,reply,debris};
}
