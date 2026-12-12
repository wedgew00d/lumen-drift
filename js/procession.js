// 海の呼吸. One world-space shoal, one folded luminous veil, a passing
// family of filter feeders. Coordinates are in units of the dive plane.
function createProcession(T,S,Z,flowRect,tide){
  const slot=value=>({value}),rand=Z.mulberry(190413);
  const u={...S.SU,flowRect,stream:slot(null),moving:slot(false),
    rangeZ:slot(1),home:slot(new T.Vector2()),pace:slot(0),facing:slot(1),sizeK:slot(1),
    forces:slot(new T.Vector4()),ring:slot(new T.Vector3()),surge:slot(0),energy:slot(1)};
  let serial=-1,visible=false,built=false;
  const layer=new T.Group();
  S.scene.add(layer);
  const shared=`
    uniform vec2 home;
    uniform float rangeZ,pace,facing,sizeK,energy,surge;
    uniform vec3 ring;
    uniform vec4 forces;
    uniform sampler2D tNoise;
    float g(float x){return exp(-x*x);}
    vec3 sea(vec3 p){p.z*=rangeZ;return vec3(home+p.xy*sizeK*(1.-p.z/250.),p.z);}
    float depthFade(float y){return 1.-smoothstep(-38.,-4.,home.y+y*sizeK);}
    float answer(vec2 p){
      float lead=pace-29.-p.x*facing*.017-p.y*.004;
      return (g(lead*1.6)+.48*g((lead-2.95)*1.8))*forces.z;
    }
  `;
  const currents=Z.fieldUV+`
    uniform sampler2D stream;
    uniform bool moving;
    vec2 drift(vec2 xy){
      vec2 q=swimUV(xy);
      float d=max(abs(q.x-.5),abs(q.y-.5));
      if(moving&&d<.5)return clamp(texture2D(stream,q).xy,vec2(-35.),vec2(35.))*(1.-smoothstep(.41,.5,d));
      return vec2(0.);
    }
  `;
  function add(geometry,vs,fs,order,solid=false){
    const material=new T.ShaderMaterial({uniforms:u,side:T.DoubleSide,
      vertexShader:shared+vs,fragmentShader:shared+fs,transparent:true,
      depthWrite:false,blending:solid?T.NormalBlending:T.AdditiveBlending});
    // Transparent backgrounds of the vents and geode draw at -2 and -1.
    // Keep these layers between them and foreground alpha at 0 and above.
    material.forceSinglePass=true;
    const m=new T.Mesh(geometry,material);
    m.renderOrder=order*.1;m.frustumCulled=false;
    layer.add(m);return m;
  }
  function veil(){
    return add(new T.PlaneGeometry(1,1),`
      varying vec2 p;
      void main(){
        p=position.xy*vec2(840.,442.);
        gl_Position=projectionMatrix*viewMatrix*vec4(sea(vec3(p,-312.)),1.);
      }`,currents+`
      varying vec2 p;
      float n(vec2 xy){return texture2D(tNoise,xy).r;}
      void main(){
        float t=pace;
        vec2 q=vec2(p.x*facing,p.y);
        float mask=depthFade(p.y)*(1.-smoothstep(.68,1.,length(p/vec2(414.,217.))));
        vec2 d=drift(home+p*sizeK);
        q-=vec2(facing*d.x,d.y)*.31;
        float x=q.x-t*9.;
        vec2 a=vec2(x,q.y)*.005;
        float w=n(a*.56+vec2(0.,.013*t));
        float h=n(a*1.42+vec2(w*.28,t*-.011));
        float detail=n(a*3.65+vec2(h*.19,w*.5+.027*t));
        float mist=.38*w+.41*h+.21*detail;
        float r=sin(x*.019+t*.24);
        float across=q.y-24.-22.*r-13.*sin(x*.033+.14*t)-57.*(mist-.47);
        float lower=q.y+39.+35.*sin(x*.016-.23*t)+24.*(h-.4);
        float bands=.38+.62*n(vec2(x*.012+t*.024,across*.038+.19*w));
        float filaments=g(across*.029)*bands+.36*g(lower*.045);
        float hot=g(across*.113)*bands;
        float curl=across+11.*sin(x*.043+t*.35+w*3.)+6.*(detail-.5);
        float lace=g(curl*.28)+.43*g((curl-9.-7.*sin(x*.07))*.43);
        float fold=g((lower-9.*sin(x*.037+h*4.-.2*t))*.16);
        vec3 deep=mix(vec3(.108,.042,.49),vec3(.013,.68,.53),smoothstep(.16,.74,mist+.24*r));
        float cloud=forces.y;
        vec3 c=deep*(filaments*.73+g(across*.013)*.33)*mist*cloud;
        c+=mix(vec3(.32,.11,.67),vec3(.1,.91,.94),h)*hot*.25*cloud;
        c+=cloud*smoothstep(12.,21.,t)*vec3(.08,.57,.46)*lace*(.1+.41*mist);
        c+=cloud*smoothstep(12.,21.,t)*vec3(.34,.14,.54)*fold*(.18+.53*mist);
        // The backwash outlines the moving silhouette before the wings arrive.
        float back=g((q.x-(t-8.)*37.)*.006)*g((q.y-26.)*.016);
        c+=vec3(.008,.26,.47)*back*(.31+mist)*forces.x;
        float light=answer(p);
        c+=vec3(.52,.29,.085)*light*(.25+filaments)*mist;
        // At starfall a draped curtain unfolds upwards from a moving caustic.
        float height=q.y+24.+29.*sin(q.x*.025+t*.41)+17.*sin(q.x*.047+.7*t);
        float column=q.x-height*.18+12.*sin(q.x*.024+q.y*.012-t*.42);
        float folds=n(vec2(column*.008,.23+t*.023));
        float fine=n(vec2(column*.037,.05*t+height*.0011));
        float flame=exp(-abs(height)*mix(.087,.013,smoothstep(-2.,9.,height)));
        vec3 curtain=mix(vec3(1.22,.19,.72),vec3(.16,1.26,.69),.5+.5*sin(column*.035+.4*t));
        c+=.68*curtain*(.28+fine)*flame*(.14+1.5*folds*folds)*surge;
        c+=vec3(1.,.59,.27)*surge*g(height*.17)*(.23+.68*folds)*fine;
        c+=vec3(.39,.13,.46)*surge*g((height-18.-14.*sin(column*.062))*.054)*fine;
        c+=vec3(.03,.23,.29)*surge*g((height-64.)*.019)*pow(fine,3.)*2.8;
        gl_FragColor=vec4(c*mask*energy,1.);
      }`,-8);
  }
  // The wing root and the tips lag one another. Slice each surface into
  // strips, including the curved cephalic fins and three trailing streamers.
  function family(){
    const attrs=[],faces=[];
    function sheet(part,n,m){
      const base=attrs.length/3;
      for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
        attrs.push(i/n,j/m,part);
        if(i<n&&j<m){
          const k=base+i*(m+1)+j,l=k+m+1;
          faces.push(k,l,k+1,l,l+1,k+1);
        }
      }
    }
    sheet(-1,38,18);
    for(let j=2;j<=4;j++)sheet(j,44,2);
    sheet(5,25,4);sheet(6,25,4);
    sheet(0,70,28);sheet(1,38,18);
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(attrs,3));
    geo.setIndex(faces);
    const vs=`
      uniform vec4 animal;
      varying vec3 shape;
      varying float fade;
      void main(){
        float s=position.x,b=position.y,l=b*2.-1.,part=position.z;
        float t=pace+animal.w;
        float beat=t*.86;
        vec3 p;
        if(part==0.){
          float w=pow(max(0.,sin(s*3.14159)),.54)*(.3+1.35*pow(1.-s,1.8));
          float arc=l*1.57079;
          p=vec3(93.-187.*s,sin(arc)*25.*w+5.*sin(s*4.6),cos(arc)*24.*w);
        }else if(abs(part)==1.){
          float curve=cos(beat-s*2.6);
          float width=pow(max(0.,1.-s),.76)*(1.+.13*sin(s*5.));
          float span=s*(73.+19.*curve);
          float x=50.-111.*s+26.*sin(3.14*s)-94.*b*width;
          float y=span+sin(b*3.14)*7.*width;
          p=vec3(x,-part*y+12.*s*sin(beat-2.9*s),part*(9.+s*(53.-curve*36.)));
          p.x-=24.*pow(s,4.);
        }else if(part<5.){
          float k=part-3.;
          float curve=sin(t*1.19-6.2*s+k*.43);
          float width=(1.-s)*mix(2.2,6.,1.-abs(k));
          p=vec3(-63.-s*(128.-32.*abs(k)),(4.+s*14.)*curve-5.+k*(2.+16.*s)+l*width,k*4.);
        }else{
          float k=part==5.?1.:-1.;
          p=vec3(74.+s*40.,k*(10.+s*8.-9.*s*s)+s*5.+l*(1.-s)*6.,k*7.);
        }
        p.y+=sin(beat-p.x*.019)*3.7+p.x*.064;
        p*=animal.z;
        p.xy+=vec2((pace-8.)*37.+animal.x,20.+animal.y+7.*sin(t*.58));
        p.x*=facing;p.z=p.z*.54-(animal.z>.9?181.:242.);
        fade=depthFade(p.y);
        shape=position;
        gl_Position=projectionMatrix*viewMatrix*vec4(sea(p),1.);
      }`;
    const fs=`
      uniform vec4 animal;
      varying vec3 shape;
      varying float fade;
      void main(){
        float s=shape.x,b=shape.y,l=b*2.-1.,part=shape.z;
        float t=pace+animal.w;
        float ridge=pow(abs(l),6.);
        float rib=sin(b*49.+1.6*sin(s*6.));
        float gleam=g((s-.53-.41*sin(t*.81)) * 6.);
        float dots=g((fract(s*24.+.5)-.5)*6.);
        float edge=g(l*1.9);
        vec3 c=vec3(.003,.018,.061);
        if(part==0.){
          float line=g((l-.23-.22*sin(s*8.))*13.);
          c+=vec3(.003,.09,.19)*(pow(b,6.)+.36*ridge);
          c+=vec3(.16,.79,.99)*line*(.19+1.23*dots)*(.4+gleam);
          c+=vec3(.6,.53,.42)*g((s-.095)*110.)*g((l+.04)*10.)*2.3;
          c+=vec3(.09,.39,.62)*g((l+.27)*11.)*g((s-.26)*11.)*(.5+.5*sin(s*139.));
        }else if(abs(part)==1.){
          float barbs=pow(.5+.5*rib,8.);
          c+=vec3(.035,.089,.22)*(.35+barbs)*s;
          c+=vec3(.17,.32,.39)*g((b-.26-.17*sin(s*4.))*20.)*s*gleam;
          c+=vec3(.04,.54,.62)*pow(max(0.,1.-b),14.)*(.35+.65*s);
          c+=vec3(.16,.28,.68)*g((b-.82+.11*sin(s*5.))*23.)*(.3+1.9*dots)*(.33+gleam);
          c+=vec3(.37,.16,.45)*ridge*s*.56;
        }else{
          c+=vec3(.11,.49,.68)*edge*(.28+.82*dots)*(.5+gleam)*s;
        }
        float haze=animal.z>.9?1.:.62;
        gl_FragColor=vec4(c,fade*forces.x*haze);
      }`;
    return [[-171,51,.29,2],[-117,-37,.4,5],[0,0,1,0]].map((v,i)=>{
      const m=add(geo,vs,fs,-7+i,true);
      m.material.uniforms={...u,animal:slot(new T.Vector4(...v))};return m;
    });
  }
  // One indexed draw for 2,560 swimmers. Their tangent comes from the
  // streamline, the tail beats at its own frequency, and the velocity
  // texture only bends the path locally. No readback for individual fish.
  function shoal(){
    const pos=[],seeds=[],indices=[];
    for(let i=0;i<2560;i++){
      const k=i*6,a=rand(),b=rand(),c=rand(),d=rand();
      for(const [x,y] of [[1,0],[.04,.36],[-.84,0],[.04,-.36],[-1.39,.35],[-1.39,-.35]]){
        pos.push(x,y,0);seeds.push(a,b,c,d);
      }
      for(const j of [0,1,2,0,2,3,2,4,5])indices.push(k+j);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('seed',new T.Float32BufferAttribute(seeds,4));geo.setIndex(indices);
    return add(geo,currents+`
      attribute vec4 seed;
      varying vec3 glow;
      void main(){
        float a=seed.x,b=seed.y,c=seed.z,d=seed.w,t=pace;
        float group=floor(d*5.);
        float r=group*1.257;
        float speed=17.+5.*sin(r)+c*3.;
        float x=mod(a*660.+(t-15.)*speed,660.)-330.;
        float phase=x*.017-t*.45+r*.83;
        float arm=29.+17.*cos(x*.024+t*.33);
        float y=-9.+arm*sin(phase)+26.*sin(x*.017-.24*t);
        float slope=arm*.017*cos(phase)-.408*sin(x*.024+t*.33)*sin(phase)+.442*cos(x*.017-.24*t);
        // Narrow the passing front into two interlacing currents.
        float braid=smoothstep(8.,13.,t)*(1.-smoothstep(16.,21.,t));
        float lane=group<2.?-1.:1.;
        float alpha=x*.021-t*.48+.11*group;
        float beta=x*.013-t*.22;
        y=mix(y,36.*lane*sin(alpha)+28.*sin(beta)-2.,braid);
        slope=mix(slope,.756*lane*cos(alpha)+.364*cos(beta),braid);
        float spread=(b-.5)*(9.+21.*a+11.*sin(phase*.72));
        spread*=.33+1.28*abs(2.*b-1.);
        y+=spread+4.*sin(2.*phase+c*6.+t*1.4);
        x*=facing;
        float z=-115.+48.*cos(phase)+31.*(c-.5);
        float fall=step(.62,d)*step(38.,t);
        float height=fract(b-.092*t*(.63+d*.53));
        if(fall>0.){
          x=mix(x,(a-.5)*540.+11.*sin(height*6.+t+c*17.),fall);
          y=mix(y,(height-.5)*362.,fall);
        }
        // Make a lane in front of the passing ray. Do this before resolving
        // the ring so a tap can still push the two banks independently.
        float bow=x*facing-((t-8.)*37.+46.);
        float mid=20.+7.*sin(t*.58);
        float flee=forces.x*g((bow-12.)*.009)*g((y-mid)*.015);
        y+=sign(y-mid)*flee*(40.+22.*b);
        x+=facing*flee*19.;
        vec2 p=vec2(x,y),world=home+p*sizeK;
        vec2 delta=world-ring.xy;
        float dist=length(delta);
        float wake=g((dist-ring.z*111.)/18.)*(1.-smoothstep(1.,3.,ring.z));
        p+=.24*drift(world)+delta/(dist+1.)*13.*wake;
        float song=answer(p);
        float wink=pow(.5+.5*cos(a*72.+t*2.7+group+5.*c),5.);
        float scale=(1.03+c*c*1.51)*(.85+.26*cos(phase))*(1.+.35*song);
        vec2 tangent=normalize(mix(vec2(facing,slope),vec2(.26,-1.),fall));
        vec2 vertex=position.xy;
        if(vertex.x<-.9)vertex.y+=.45*sin(t*12.+a*29.);
        vertex*=mix(vec2(1.),vec2(2.8,.68),fall);
        vec2 offset=scale*(tangent*vertex.x+vec2(-tangent.y,tangent.x)*vertex.y);
        vec3 tint=mix(vec3(.06,.49,.81),vec3(.19,.98,.77),c);
        if(group==2.||group==4.)tint=mix(vec3(.38,.23,.91),vec3(1.,.54,.18),b);
        tint=mix(tint,group<2.?vec3(1.25,.51,.19):vec3(.15,.93,1.11),.65*braid);
        tint=mix(tint,vec3(1.68,.93,.26),fall);
        tint=mix(tint,vec3(1.,.91,.54),min(1.,song+wake));
        float edge=1.-smoothstep(248.,330.,abs(x));
        if(d>.62)edge*=fall>0.?surge*smoothstep(38.,41.,t)*(1.-smoothstep(142.,180.,abs(y))):1.-smoothstep(33.,38.,t);
        float k=(.68+1.56*wink+.42*fall+1.29*song+.94*wake)*(.45+.66*c);
        glow=tint*energy*edge*depthFade(p.y)*k*(.67+position.x*.45)*forces.w;
        gl_Position=projectionMatrix*viewMatrix*vec4(sea(vec3(p+offset,z)),1.);
      }`,`varying vec3 glow;
      void main(){gl_FragColor=vec4(glow,1.);}`,-2);
  }
  function ease(a,b,x){
    const k=Math.min(1,Math.max(0,(x-a)/(b-a)));
    return k*k*(3-2*k);
  }
  function relay(x,y){
    if(!visible||u.forces.value.z===0)return 0;
    const a=tide.seconds-29-((x-u.home.value.x)*tide.dir*.017+(y-u.home.value.y)*.004)/u.sizeK.value;
    return u.forces.value.z*(Math.exp(-((a*1.6)**2))+.48*Math.exp(-(((a-2.95)*1.8)**2)));
  }
  let rays,fish,busy;
  function update(enabled,cam,width,height,velocity,center,age,night,wind){
    visible=layer.visible=enabled&&tide.active&&!tide.hunt;
    if(!visible)return;
    if(!built){
      veil();rays=family();fish=shoal();built=true;
    }
    if(serial!==tide.serial){
      serial=tide.serial;
      busy=cam.x>1170;
      u.rangeZ.value=cam.x<700&&cam.y>-611?.185:.592;
      u.home.value.set(cam.x,Math.min(-75,cam.y));
      u.sizeK.value=Math.max(.48,Math.min(width/400,height/212,1.48));
    }
    const t=tide.seconds;
    const shadow=tide.alone?0:(busy?.64:1)*ease(0,3,t)*(1-ease(14,18,t));
    const star=tide.rare?ease(34,41,t)*(1-ease(47,54,t)):0;
    const mist=ease(0,6,t)*(.55+.52*ease(13,21,t))*(1-ease(26,38,t))+.51*star;
    const school=ease(3,11,t)*(1-ease(17,24,t))+.79*ease(21,26,t)*(1-ease(31,38,t))+.93*star;
    u.pace.value=t;u.facing.value=tide.dir;u.surge.value=star;
    u.energy.value=(busy?.6:1)*(tide.alone?ease(10,14,t):1)*(.82+.23*night)*(1+.07*wind);
    u.forces.value.set(shadow,mist,ease(22,24,t)*(1-ease(36,38,t)),school);
    u.ring.value.set(center.x,center.y,Math.min(10,age));
    u.stream.value=velocity;u.moving.value=!!velocity;
    for(const m of rays)m.visible=shadow>0;
    fish.visible=school>0;
  }
  return {update,relay,reanchor(){serial=-1;}};
}
