// Black Smokers. One set of mouths drives the updraft, refraction, lights,
// animal reactions and sound. Positions are in world units on the swim plane.
function createVents(T,S,Z,flowRect){
  const group=new T.Group(), clouds=new T.Group(), rand=Z.mulberry(101024);
  const mouths=[[2156,-898,11],[2354,-873,15],[2493,-889,10]];
  const jets=mouths.map(([x,y])=>new T.Vector4(x,y,0,0));
  const slot=value=>({value});
  const lens={hotWater:slot(false),outlet:slot(jets)};
  const u={...lens,storm:S.SU.storm,seaLife:S.SU.seaLife,seaRay:S.SU.seaRay,clock:S.SU.uTime,cam:S.SU.uCam,noise:S.SU.tNoise,flowRect,
    tide:slot(null),moving:slot(false),heat:slot(new T.Vector3()),height:slot(216),
    arrival:slot(new T.Vector3(-10,-10,-10))};
  S.scene.add(group);group.add(clouds);
  const optics=`
    uniform bool hotWater;
    uniform vec4 outlet[3];
    vec2 heatShift(vec2 p,vec2 cameraXY,float t,sampler2D field){
      vec2 offset=vec2(0.);
      for(int i=0;i<3;i++){
        vec4 jet=outlet[i];
        vec2 d=p-(jet.xy-cameraXY)*.94-cameraXY;
        if(d.y> -12. && d.y<108. && abs(d.x)<54.){
          d.x+=.12*d.y*sin(t*1.7-d.y*.053);
          float f=exp(-abs(d.x)/(.99+.19*max(d.y,0.)+9.)-abs(d.y)*.017);
          vec2 n=texture2D(field,vec2(.009*d.x,.012*d.y-t*.57)).rb;
          offset+=smoothstep(-12.,0.,d.y)*(1.-smoothstep(80.,108.,d.y))
            *f*(n-.5)*min(17.,6.+jet.w*.05);
        }
      }
      return offset;
    }`;
  const common=`
    ${deepSkyGLSL}
    uniform sampler2D noise;
    uniform float clock;
    uniform vec3 cam,heat,arrival;
    uniform vec4 outlet[3];
    float n(vec2 q){return texture2D(noise,q).r;}
  `;
  const motion=Z.fieldUV+`
    uniform sampler2D tide;
    uniform bool moving;
    vec2 velocity(vec2 p){
      if(!moving)return vec2(0.);
      vec2 q=swimUV(p);
      if(max(abs(q.x-.5),abs(q.y-.5))>.5)return vec2(0.);
      return clamp(texture2D(tide,q).xy,-27.,27.);
    }
  `;
  function geometry(pos,attributes,idx){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    for(const [k,[a,b]] of Object.entries(attributes))
      g.setAttribute(k,new T.Float32BufferAttribute(a,b));
    if(idx)g.setIndex(idx);
    return g;
  }
  function draw(g,vs,fs,order=0,parent=group,kind=T.Mesh){
    const m=new kind(g,new T.ShaderMaterial({uniforms:u,vertexShader:common+vs,
      fragmentShader:common+fs,side:T.DoubleSide,transparent:!!order,
      depthWrite:!order,blending:order>=4?T.AdditiveBlending:T.NormalBlending}));
    m.frustumCulled=false;m.renderOrder=order;m.material.forceSinglePass=true;
    parent.add(m);return m;
  }
  // Project the edge of the background to the same plane as the tunnel,
  // but leave the lighting and the three distant ridges at different depths.
  const backdrop=draw(new T.PlaneGeometry(2700,1500),`
    varying vec2 p;
    void main(){
      vec3 a=position+vec3(2320.,-850.,-370.);
      p=a.xy;
      gl_Position=projectionMatrix*viewMatrix*vec4(a,1.);
    }`,`
    varying vec2 p;
    void main(){
      float mapX=mix(cam.x,p.x,250./620.);
      if(mapX<=1810.)discard;
      vec2 q=p-vec2(2260.,-865.);
      float nebula=n(.0014*q+vec2(.006*clock,.0));
      float mist=n(.004*q+vec2(.002*clock,-.018*clock));
      float l=q.x+slant(.61)*q.y-22.+nebula*25.;
      float beam=exp(-abs(l)*.0065)*smoothstep(-280.,260.,q.y);
      float shafts=n(vec2(.006*l,.06+.012*clock))+.29*n(vec2(.033*l,.008*clock));
      float glow=exp(-length(q*vec2(.0028,.004)));
      vec3 c=mix(vec3(.018,.013,.063),vec3(.08,.17,.28),nebula);
      c+=vec3(.003,.42,.49)*glow*(.8+mist);
      c*=1.-seaLife.z*.46;
      c+=deepRay(vec3(.085,.91,.83))*beam*(.06+shafts*shafts*1.12);
      c+=vec3(.19,.026,.13)*exp(-abs(q.x-371.)*.006)*mist;
      for(int i=0;i<3;i++){
        float j=float(i);
        float k=q.x+(cam.x-2260.)*(.12+j*.21)+103.*j;
        float column=floor((k+.046*q.y)/33.);
        float r=n(vec2(column*.17,.23*j+.19));
        float y= -234.-54.*j+.24*abs(q.x)+128.*n(vec2(k*.002,.51));
        y+=150.*smoothstep(.48,.89,r)+28.*mist+39.*n(vec2(k*.012,.53));
        vec3 shade=vec3(.025,.125,.164)*(.64-.18*j+.67*r);
        shade+=vec3(.066,.22,.22)*beam*(.48-.19*j)+vec3(.15,.022,.041)*mist;
        c=mix(c,shade,1.-smoothstep(y-4.,y+6.,q.y));
        c+=vec3(.28,.06,.023)*exp(-abs(q.y-y)*.052)*r*r;
      }
      c+=vec3(.91,.099,.016)*exp(-abs(q.y+228.)*.011)*(.86+mist)*(.46+nebula);
      c=mix(vec3(.04,.176,.23),c,smoothstep(1810.,2070.,mapX));
      gl_FragColor=vec4(c,smoothstep(1810.,1970.,mapX));
    }`,-2);
  backdrop.material.depthWrite=true;
  // Tapered mineral chimneys. Adjacent rings share a distorted silhouette.
  const verts=[],meta=[],tri=[];
  const tau=2*Math.PI;
  function chimney(x,y,z,r,h,lean,id){
    // Thin out the buried rings but keep the same seeded contour at the lip.
    const sides=12,count=Math.ceil(h/4);
    const stride=id<0?6:h<100?3:1;
    const step=id<0?2:1,ring=sides/step;
    const lobes=Array.from({length:sides},()=>rand()-.5);
    const base=rand()*6.28;
    for(let j=0;j<=count+2;j++){
      const t=Math.min(1,j/count),k=verts.length/3;
      const keep=j%stride===0 || j>=count-2;
      const bulge=1+.09*Math.sin(j*1.17+base)+.1*rand();
      const lip=j===count+1?.54:j===count+2?.19:1;
      for(let i=0;i<sides;i++){
        const a=i*tau/sides;
        const rad=r*lip*(.62+1.44*(1-t)**1.74)*bulge*(1+lobes[i]*.48+.21*(rand()-.5));
        const px=x+Math.cos(a)*rad+lean*(1-t)+.17*r*Math.sin(t*8.+base)*(1-t);
        const py=y-h*(1-t)+Math.min(h*.053,r*.36)*(rand()-.55)-(j>count+1?3:0);
        const pz=Math.min(-3,z+rad*Math.sin(a));
        const grain=rand();
        if(!keep || i%step)continue;
        verts.push(px,py,pz);
        meta.push(t,id,j>count?1:j===count?.58:0,grain);
        if(j){
          const b=k+i/step,c=k+(i/step+1)%ring;
          tri.push(b-ring,c-ring,b,b,c-ring,c);
        }
      }
    }
  }
  for(let i=0;i<3;i++){
    const [x,y,r]=mouths[i];
    chimney(x,y,-17,r,132,4,i);
    for(let k=0;k<20;k++){
      const side=k%2?1:-1,dx=side*r*(.41+rand()*2.34);
      chimney(x+dx,y-8-Math.abs(dx)*1.07-rand()*41,-10-rand()*21,
        r*(.14+rand()*.42),94,side*rand()*13,i);
    }
  }
  for(let i=0;i<85;i++){
    const x=1918+rand()*725,z=45+rand()*229;
    const valley=Math.exp(-(((x-2237)*.009)**2));
    const top=-975+rand()**1.65*(153-105*valley);
    chimney(x,top,-z,3+rand()*18,222,(rand()-.5)*39,-1);
  }
  const rock=geometry(verts,{info:[meta,4]},tri);
  rock.computeVertexNormals();
  draw(rock,`
    attribute vec4 info;
    varying vec4 tag;
    varying vec3 p,N;
    void main(){
      tag=info;p=position;N=normal;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,`
    varying vec4 tag;
    varying vec3 p,N;
    void main(){
      vec3 normal=normalize(N);
      vec2 q=p.xy+vec2(.63,.29)*p.z;
      float co=n(q*.004),grain=texture2D(noise,q*.015).g,rock=n(q*.024);
      float drip=texture2D(noise,q*vec2(.022,.004)).b;
      float layer=fract(.17*q.y+co*1.9+drip*.46);
      float sky=max(0.,dot(normal,normalize(vec3(-.63,.9,.12))));
      float edge=pow(1.-min(1.,abs(normal.z)),2.);
      float distant=smoothstep(46.,274.,-p.z);
      float hot=tag.y<0.?0.:heat[int(max(0.,tag.y+.5))];
      float crust=smoothstep(.51,.87,drip+rock*.19);
      float light=(.39+.91*co+.41*grain)*(.75+.48*layer);
      vec3 c=vec3(.037,.024,.062)*light;
      c+=vec3(.053,.26,.31)*(sky*.91+edge*.27)*light;
      c+=vec3(.75,.148,.032)*(1.-tag.x)*(.21+.54*drip)*light;
      c+=vec3(.71,.39,.17)*crust*tag.x*sky;
      if(tag.y>-.5){
        float fissure=abs(sin(q.x*.37+q.y*.093+drip*2.65+rock*2.6));
        float cracks=(1.-smoothstep(.015,.23,fissure))*smoothstep(.51,.76,co+.28*rock);
        float red=tag.z+.27*pow(tag.x,7.)*(.5+drip)+cracks;
        c+=vec3(1.69,.153,.012)*red*(.87+.48*drip+hot);
        c+=vec3(2.4,.99,.12)*tag.z*tag.z*(1.+hot);
      }
      c=mix(c,vec3(.048,.22,.28)*(.57+co)+vec3(.37,.052,.027)*(1.-tag.x),distant*.81);
      gl_FragColor=vec4(c,1.);
    }`);
  // Individual rolling lobes. The stable rising column is modulated by
  // velocity sampled at two heights; no readback or CPU particle update.
  const puff=[],corners=[],faces=[];
  for(let i=0;i<3;i++){
    for(let k=0;k<52;k++){
      const a=puff.length/3,f=rand(),s=rand();
      for(const x of [-1,1])for(const y of [-1,1]){
        puff.push((k+.65*f)/52,s,i);
        corners.push(x,y,f,k%3===0?1:0);
      }
      faces.push(a,a+2,a+1,a+1,a+2,a+3);
    }
  }

  draw(geometry(puff,{corner:[corners,4]},faces),motion+`
    attribute vec4 corner;
    varying vec2 uvp;
    varying vec4 bill;
    varying float turn;
    void main(){
      int i=int(position.z);
      vec2 mouth=outlet[i].xy;
      float f=corner.z,s=position.y;
      float age=fract(position.x+clock*(i==1?.275:.238));
      float rise=(i==1?192.:146.)*age;
      vec2 a=mouth+vec2(0.,rise);
      vec2 v=velocity(a)*.48+.52*velocity(a-vec2(0.,rise*.43));
      float eddy=sin(age*17.-clock*2.1+mouth.x)+.79*sin(age*24.-clock*3.3);
      float wide=1.+age*4.;
      float x=(s-.5)*(corner.w>.5?16.:7.)*wide+(.92+age*7.)*eddy;
      float r=(7.3+age*32.)*(.78+.51*f)*(i==1?1.13:.92)*(1.-corner.w*.33);
      float surge=heat[i];
      vec2 center=a+vec2(x-26.*age*age,0.);
      center+=min(1.,age*3.5)*v*vec2(.61,.26);
      r*=1.+surge*.25;
      vec3 p=vec3(center+corner.xy*r,-18.+s*4.);
      turn=f*6.28+clock*(s-.5)*1.21;
      uvp=corner.xy;
      bill=vec4(age,f,corner.w,surge);
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,`
    varying vec2 uvp;
    varying vec4 bill;
    varying float turn;
    void main(){
      float age=bill.x;
      vec2 q=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*uvp;
      float a=n(q*.153+vec2(bill.y,.037*clock));
      float detail=n(q*.41+a*.27);
      float d=length(uvp)+.97*(a-.5)+.54*(detail-.5);
      float opacity=smoothstep(0.,.027,age)*(1.-smoothstep(.37,.91,d))*(1.-smoothstep(.32,.99,age))*(.64-bill.z*.16);
      float rim=smoothstep(.18,.69,d)*(.51-.43*uvp.x+.17*uvp.y);
      float folds=n(.31*q+vec2(a*.37,detail*.41));
      float lit=smoothstep(.26,.68,folds)*(.46-.38*uvp.x+.2*uvp.y);
      vec3 c=vec3(.008,.006,.021)+vec3(.11,.134,.22)*a*a+vec3(.033,.085,.114)*detail*detail;
      c+=vec3(.11,.33,.41)*(rim*(.5+detail)+.65*lit);
      c+=vec3(.29,.085,.041)*lit*exp(-age*3.);
      c+=vec3(.68,.093,.032)*exp(-age*15.)*(.22+.79*detail+.48*rim)*(1.+2.3*bill.w);
      gl_FragColor=vec4(c,opacity);
    }`,2,clouds);
  // Faint mineral snow, a backlit aureole and sparks from each throat.
  const sparks=[];
  for(let i=0;i<3;i++){
    sparks.push(-1,0,i);
    for(let j=0;j<154;j++)sparks.push(rand(),rand(),i);
  }
  draw(geometry(sparks,{}),motion+`
    uniform float height;
    varying vec4 tint;
    varying float aura;
    void main(){
      int i=int(position.z);
      float f=position.x,s=position.y;
      vec2 m=outlet[i].xy;
      float h=heat[i];
      float t=fract(f+clock*(.18+.27*s));
      float phase=f*126.+clock*.72;
      vec2 p=m+vec2((5.+58.*t)*sin(phase+t*3.3),t*(82.+78.*s));
      p+=velocity(p)*t*.43;
      aura=f<0.?1.:0.;
      if(aura>.5)p=m;
      float w=.66+.34*sin(phase*3.7);
      tint=vec4(mix(vec3(1.41,.39,.035),vec3(.71,1.,.94),s*s),w*(1.-t)*(1.+h));
      if(aura>.5)tint=vec4(1.42,.184,.012,.7+h*.65);
      vec4 view=viewMatrix*vec4(p,aura>.5?-4.:-6.-f*4.,1.);
      gl_Position=projectionMatrix*view;
      gl_PointSize=clamp((aura>.5?128.:1.4+s*2.)*height*.5*projectionMatrix[1][1]/-view.z,1.,200.);
    }`,`
    varying vec4 tint;
    varying float aura;
    void main(){
      vec2 q=gl_PointCoord-.5;
      float f=exp(-dot(q,q)*17.);
      if(aura>.5)f=.79*exp(-length(q)*10.)+.63*exp(-abs(q.y)*92.-abs(q.x)*9.);
      gl_FragColor=vec4(tint.rgb,tint.a*f);
    }`,5,clouds,T.Points);
  // A soft orange reflection along the narrow sill leads to the first colony.
  const guide=[];
  for(let j=0;j<53;j++)guide.push(j/53,Z.hash(j,310),Z.hash(j,329));
  draw(geometry(guide,{}),`
    uniform float height;
    varying float sheen;
    void main(){
      float t=fract(position.x+.058*clock);
      vec2 p=vec2(1815.+t*253.,-866.+17.*sin(t*7.8)+23.*(position.z-.5));
      p.y+=2.3*sin(3.5*clock+position.x*58.);
      vec4 view=viewMatrix*vec4(p,-10.-31.*position.y,1.);
      gl_Position=projectionMatrix*view;
      sheen=sin(t*3.14159)*(.45+.26*sin(3.*clock+position.z*14.));
      gl_PointSize=clamp((2.+5.*position.y)*height*.5*projectionMatrix[1][1]/-view.z,1.,18.);
    }`,`
    varying float sheen;
    void main(){
      vec2 q=gl_PointCoord-.5;
      gl_FragColor=vec4(1.37,.59,.14,sheen*exp(-dot(q,q)*19.));
    }`,5,group,T.Points);
  // Tube worms. Each crown folds back into its own ivory tube. The phase
  // is keyed to the arrival of the wave at the corresponding vent.
  const arms=[],traits=[],bases=[],shells=[];
  function worm(x,y,z,h,lean,phase,source){
    const width=.48+rand()*.64;
    function strip(length,ribbon){
      for(let k=0;k<=length;k++){
        const t=k/length,base=arms.length/3;
        const [u,v,w]=ribbon(t);
        for(const side of [-1,1]){
          arms.push(u+side*w,v,z);
          traits.push(side,t,phase,source);
          bases.push(x+lean,y+h,h);
        }
        if(k)shells.push(base-2,base-1,base,base,base-1,base+1);
      }
    }
    strip(8,t=>[x+lean*t*t,y+h*t,width*(.68+.32*Math.sin(t*2.7))]);
    for(let n=0;n<4;n++){
      const a=(n-1.5)*.52;
      const size=h*(.23+rand()*.17);
      strip(6,t=>[x+lean+(lean*.34+a*size*.51)*t+Math.sin(t*4.+phase)*t*.61,
        y+h+.03+size*t*(1.-a*a*.43),width*(.11+.74*Math.sin(t*3.14))]);
    }
  }
  for(const [x,y,size,count,source] of [
    [1954,-918,22,8,0],[2036,-912,19,6,0],[2117,-959,24,9,0],[2178,-936,23,8,0],
    [2193,-952,31,11,0],[2230,-990,22,8,0],[2289,-991,28,9,1],[2305,-969,39,13,1],
    [2325,-947,26,9,1],[2389,-949,34,11,1],[2405,-973,25,7,1],[2464,-968,26,8,2],
    [2510,-937,24,7,2],[2547,-948,26,8,2]]){
    for(let k=0;k<count;k++){
      const d=k/(count-1)-.5;
      const px=x+d*size*.76;
      const py=Math.max(-Z.basinFloor(px)-2,y-.18*size*rand());
      worm(px,py,-2.1-rand()*1.6,size*(.54+rand()*.55),d*size*.6+3*rand(),rand()*tau,source);
    }
  }
  draw(geometry(arms,{trait:[traits,4],base:[bases,3]},shells),motion+`
    attribute vec4 trait;
    attribute vec3 base;
    varying vec3 color;
    varying float side;
    void main(){
      vec3 p=position;
      float f=trait.z;
      int i=int(trait.w);
      float t=trait.y;
      float age=clock-arrival[i]-.08*sin(f);
      float retract=smoothstep(0.,.12,age)*(1.-smoothstep(.27,1.17,age));
      float tip=p.y-base.y;
      float w=clamp(1.+tip/base.z,0.,1.3);
      float dir=sin(f+clock*.93+tip*.062);
      float pressure=velocity(vec2(base.x,base.y)).x;
      p.x+=w*w*(dir*.97+pressure*.094);
      float warm=.5+.5*cos(f);
      vec3 shell=mix(vec3(.21,.41,.55),vec3(.84,.81,.56),w);
      color=shell*(.55+.32*w+.24*warm+.11*sin(3.8*tip+f));
      color+=vec3(.59,.124,.021)*w*(.32+heat[i]);
      if(tip>0.){
        p.x+=dir*t*2.-retract*(position.x-base.x);
        p.y-=tip*retract;
        color=mix(vec3(1.54,.055,.092),vec3(1.5,.48,.31),t*t);
        color+=vec3(.64,.16,.32)*seaLife.z*warm+vec3(.13,.048,.17)*warm+.46*heat[i];
      }
      side=trait.x;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,`
    varying vec3 color;
    varying float side;
    void main(){gl_FragColor=vec4(color*(.93-.22*side-.31*side*side),1.);}
  `);
  // Pale vent shrimp. Segmented abdomens sweep into a tail fan, a pair of
  // long antennae leads each animal. A pulse makes the shoal flick backwards.
  const body=[],fish=[],part=[];
  function vertex(x,y,k){body.push(x,y,0);part.push(k);fish.push(...animal);}
  function line(x,y,a,b,w,k){
    vertex(x,y-w,k);vertex(x,y+w,k);vertex(a,b,k);
  }
  let animal;
  for(let i=0;i<36;i++){
    const k=i<9?0:i<30?1:2;
    animal=[k,rand()*tau,rand(),rand()];
    for(let j=0;j<6;j++){
      const x=2.1-j*.86,y=.46-.079*j*j,r=1.-.114*j;
      line(x,y,x-1.04,y-.15*j,r,j);
      line(x-.84,y-.15*j,x+.02,y,r*.84,j);
      if(j<4)line(x,y-.46,x-.72,y-1.61,.23,6);
    }
    line(-2.46,-1.46,-4.05,-1.52,.49,3);
    line(-2.46,-1.46,-3.27,-2.89,.47,3);
    line(1.67,.62,3.,.76,.71,0);
    line(2.45,.82,6.5,2.46,.24,6);line(2.45,.82,7.3,1.29,.24,6);
  }
  draw(geometry(body,{animal:[fish,4],section:[part,1]}),motion+`
    attribute vec4 animal;
    attribute float section;
    varying vec3 tint;
    void main(){
      int i=int(animal.x);
      float f=animal.y,t=clock*(.51+.21*animal.z)+f;
      float age=max(0.,clock-arrival[i]-.13*animal.z);
      float jump=age*exp(-age*3.7)*9.5;
      float facing=cos(f)>0.?1.:-1.;
      float side=animal.w>.74?1.:-1.;
      vec2 p=outlet[i].xy+vec2(side*(35.+animal.z*52.)+8.*sin(t),
           -30.+animal.w*61.+8.*sin(t*1.86+f));
      p+=velocity(p)*.32+vec2(-facing*21.,13.)*jump;
      vec2 point=position.xy;
      point.y+=sin(t*14.+point.x*.79)*.4*max(0.,-point.x*.43);
      point.x*=facing;
      p+=point*(.55+.45*animal.w);
      tint=mix(vec3(1.2,.89,.59),vec3(.29,.66,.86),section/6.)*(.73+.3*cos(f)+.62*jump);
      if(section>5.5)tint*=.68;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,-4.-animal.z*14.,1.);
    }`,`
    varying vec3 tint;
    void main(){gl_FragColor=vec4(tint,1.);}
  `);

  // The return wave starts at the mouth after contact. Draw only a thin
  // annulus with uneven edges and holes so it breaks up in the rising water.
  const arcs=[],rings=[];
  for(let i=0;i<3;i++)for(let j=0;j<=96;j++){
    const a=tau*j/96,k=arcs.length/3;
    arcs.push(a,-1,i,a,1,i);
    if(j)rings.push(k-2,k-1,k,k,k-1,k+1);
  }
  draw(geometry(arcs,{},rings),`
    varying vec2 v;
    varying float shine;
    void main(){
      int i=int(position.z);
      float age=clock-arrival[i]-.13;
      float t=clamp(age,0.,1.32);
      float a=position.x;
      float radius=t*62.+sin(a*5.+t*4.7)*t*2.;
      vec2 dir=vec2(cos(a),sin(a));
      vec2 p=outlet[i].xy+vec2(0.,t*15.)+(radius+position.y*3.)*dir;
      v=vec2(position.y,a);
      shine=smoothstep(0.,.12,t)*(1.-smoothstep(.2,1.32,t));
      gl_Position=projectionMatrix*viewMatrix*vec4(p,-7.,1.);
    }`,`
    varying vec2 v;
    varying float shine;
    void main(){
      float bands=n(.35*vec2(sin(v.y),cos(v.y))-.018*clock);
      gl_FragColor=vec4(1.53,.59,.18,shine*exp(-abs(v.x)*4.)*smoothstep(.25,.68,bands));
    }`,5,clouds);
  let soundAt=Infinity,last=-10;
  function reset(){
    soundAt=Infinity;
    u.arrival.value.set(-10,-10,-10);
  }
  function pulse(t,x,y){
    const times=mouths.map(([a,b])=>Math.hypot(x-a,y-b)/125);
    u.arrival.value.fromArray(times.map(d=>d<1.76?t+d:-10));
    const nearest=Math.min(...times);
    soundAt=nearest<1.76?t+nearest+.06:Infinity;
  }
  function tick(t,active,audio){
    if(t<soundAt)return;
    soundAt=Infinity;
    if(active && t-last>1.25){last=t;audio?.event({t:'vent'});}
  }
  function update(t,h,w,enabled,lighting){
    const eye=S.SU.uCam.value;
    group.visible=eye.x+w*.5>1800 && eye.x-w*.5<2740 && eye.y< -440;
    lens.hotWater.value=clouds.visible=group.visible&&enabled;
    if(!group.visible)return null;
    u.height.value=h;
    for(let i=0;i<3;i++){
      const jet=jets[i],age=t-u.arrival.value.getComponent(i);
      const burst=age<0?0:Math.min(1,age*7)*Math.exp(-1.75*age);
      const k=.12+.064*Math.sin(2.7*t+jet.x)+1.8*burst;
      u.heat.value.setComponent(i,enabled?k:0);
      jet.z=.22*Math.sin(2.03*t+jet.x)+.09*Math.cos(t*3.8);
      jet.w=(i===1?154:99)*(.67+1.26*k);
    }
    // Reuse the grotto/whale pair. Their positions are restored by
    // whale.update on the following frame, before these are reassigned.
    if(eye.x>1920 && lighting){
      const fade=Math.min(1,(eye.x-1920)/200);
      const left=eye.x<2328?0:2;
      for(const [i,l] of [[1,S.fanLight.l],[left,S.spurLight.l]]){
        l.position.set(jets[i].x,jets[i].y+6,3);
        l.color.setRGB(1,.207,.053);
        l.intensity=(1.45+1.7*u.heat.value.getComponent(i))*fade;
      }
    }
    return enabled?jets:null;
  }
  function flow(v){u.tide.value=v;u.moving.value=!!v;}
  return {group,clouds,lens,optics,update,flow,pulse,tick,reset,heat:u.heat.value,arrival:u.arrival.value};
}
