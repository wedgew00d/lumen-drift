// 星織イワシ. Fixed-step swimmers and a slowly travelling feeding circuit.
// The circuit keeps the procession in the shaft of light. Local steering,
// individual response times and the whale's actual pose determine the paths.
(function(G){
'use strict';
const count=384, tau=2*Math.PI, dt=1/60, cell=16;
const clamp=(x,a,b)=>x<a?a:x>b?b:x;
function shoalModel(Z){
  const random=Z.mulberry(28151),fish=[];
  const buckets=new Int16Array(40*32*20),next=new Int16Array(count);
  const neighbours=[];
  for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++)
    neighbours.push(x+40*(y+32*z));
  const slot=f=>clamp(Math.floor((f.x-1232)/cell),1,38)+40*(
    clamp(Math.floor((f.y+1080)/cell),1,30)+32*clamp(Math.floor((f.z+208)/cell),1,18));
  for(let i=0;i<count;i++){
    const u=random()*tau,r=Math.sqrt(random());
    fish.push({a:tau*(i+random())/count,phase:random()*tau,
      lane:r*Math.cos(u),depth:r*Math.sin(u),scale:.72+random()**2*.76,
      x:0,y:0,z:0,vx:0,vy:0,vz:0,ax:0,ay:0,az:0,home:0,
      side:0,age:8,flash:0,split:0,alert:0,pending:false});
  }
  let lift=0;
  let time=0,ping=-10,reached=0,played=0,lastNote=-10,sourceX=0,sourceY=0,cx=0,cy=0;
  function pulse(x,y,camera){
    sourceX=x;sourceY=y;cx=camera.x;cy=camera.y;ping=time;reached=played=0;
    for(const f of fish)f.pending=true;
  }
  function start(){
    time=0;lift=0;ping=lastNote=-10;reached=played=0;
    for(const f of fish){
      f.pending=false;f.age=8;f.flash=f.alert=f.split=f.side=0;
      guide(f,true);
    }
  }
  function guide(f,first){
    // Uneven spacing creates long stretches of light and quiet gaps.
    const a=f.a-time*.195;
    const angle=a+.166*Math.sin(3*f.a+.38*time+3.14)+.037*Math.sin(f.phase+.73*time);
    const s=Math.sin(angle),c=Math.cos(angle);
    const x=1551+191*s+15*f.depth*s;
    const z=-62+81*c+19*f.depth*c;
    const wave=(x-1550)*.022+time*.67;
    const h=-846+lift*(17+5*Math.sin(wave))-8*c+16*Math.sin(wave)+7*Math.sin(angle*2-time*.37);
    const y=h+f.lane*(9+4*Math.cos(angle*3-time*.51))+2.5*Math.sin(f.phase+2.3*time);
    f.home=h;
    if(first){
      f.x=x;f.y=y;f.z=z;
      f.vx=-39*c;f.vy=-6*c;f.vz=15*s;
      f.tx=x;f.ty=y;f.tz=z;
      return;
    }
    // Feed forward the guide velocity to avoid a lag in the whole school.
    f.ax=(x-f.x)*5+((x-f.tx)*60-f.vx)*4.3;
    f.ay=(y-f.y)*7+((y-f.ty)*60-f.vy)*4.6;
    f.az=(z-f.z)*6+((z-f.tz)*60-f.vz)*4.3;
    f.tx=x;f.ty=y;f.tz=z;
  }
  function flock(f){
    let wx=0,wy=0,wz=0,n=0;
    const k=slot(f);
    for(const offset of neighbours){
      for(let j=buckets[k+offset];j>=0;j=next[j]){
        const b=fish[j];
        if(f===b)continue;
        const x=f.x-b.x,y=f.y-b.y,z=f.z-b.z,d=x*x+y*y+z*z;
        if(d>cell*cell)continue;
        const repel=d<64?Math.min(64,130/(d+1)-2):0;
        f.ax+=x*repel;f.ay+=y*repel;f.az+=z*repel;
        // Keep alignment within a branch while the light wave opens it.
        if(f.split>.15&&f.side!==b.side)continue;
        wx+=b.vx-f.vx-x*.55;wy+=b.vy-f.vy-y*.55;wz+=b.vz-f.vz-z*.55;n++;
      }
    }
    if(n){const k=2.4/n;f.ax+=wx*k;f.ay+=wy*k;f.az+=wz*k;}
  }
  function step(p,body,audio,night=0,life=null){
    lift+=(night-lift)*(1-Math.exp(-dt*.83));
    time+=dt;
    buckets.fill(-1);
    for(let i=0;i<count;i++){
      const k=slot(fish[i]);next[i]=buckets[k];buckets[k]=i;
    }
    for(const f of fish){
      guide(f,false);
      const t=time-ping;
      if(f.pending){
        const k=250/(250-f.z);
        const x=(f.x-cx)*k+cx-sourceX,y=(f.y-cy)*k+cy-sourceY;
        if(t>1.8)f.pending=false;
        else if(x*x+y*y<=(125*t)**2){
          f.pending=false;f.age=0;reached++;
          f.side=f.lane+.18*Math.sin(f.phase)>=0?1:-1;
        }
      }
      f.age+=dt;
      const q=f.age;
      f.split=q>=2.85?0:Math.min(1,q*4.5)*clamp((2.85-q)/1.43,0,1);
      f.flash=q>3?0:Math.exp(-q*2.15)+.56*f.split;
      flock(f);
      // The pulse first pushes both banks apart, then lifts the constraint.
      f.ay+=f.side*f.split*(190+45*Math.abs(f.lane)+(q<.34?300:0));
      f.az+=f.split*f.depth*96;
      const dx=f.x-p.x,dy=f.y-p.y,dz=f.z;
      const d=dx*dx+dy*dy+dz*dz;
      if(d<37*37){
        const k=18*(1-d/(37*37));
        f.ax+=dx*k;f.ay+=dy*k;f.az+=dz*k;
      }
      f.alert*=.944;
      if(body){
        // Test a little ahead, then turn outwards along the closest normal.
        let best=0,rx=0,ry=0,rz=0;
        for(const b of body){
          const x=f.x+.28*f.vx-b.x,y=f.y+.28*f.vy-b.y,z=f.z+.28*f.vz-b.z;
          const r=b.r+29;
          const v=1-(x*x+y*y+z*z)/(r*r);
          if(v>best){best=v;rx=x;ry=y;rz=z;}
        }
        if(best>0){
          f.alert=Math.max(f.alert,best);
          const k=22*best;
          f.ax+=rx*k;f.ay+=ry*k;f.az+=rz*k;
        }
      }
    }
    // Only one pair of notes per wave, however many fish are reached.
    if(reached>=12 && played===0){
      played=1;
      if(audio && time-lastNote>1.5){
        audio.event({t:'weave',closing:false});lastNote=time;played=2;
      }
    }
    if(played===2 && time-ping>=3.6){
      played=3;
      if(audio)audio.event({t:'weave',closing:true});
    }
    for(const f of fish){
      if(life){
        const push=life.danger(f.x,f.y);
        f.ax+=(f.x<life.origin.x?-210:210)*push;
        f.ay+=(f.y<life.head.y?-185:185)*push;
      }
      f.vx=clamp(f.vx+f.ax*dt,-85,85);
      f.vy=clamp(f.vy+f.ay*dt,-106,106);
      f.vz=clamp(f.vz+f.az*dt,-68,68);
      f.x+=f.vx*dt;f.y+=f.vy*dt;f.z+=f.vz*dt;
      // Physical clearance from the hull even during a close fly-by.
      if(body)for(const b of body){
        const x=f.x-b.x,y=f.y-b.y,z=f.z-b.z,r=b.r+4,d=x*x+y*y+z*z;
        if(d>=r*r)continue;
        const k=r/Math.sqrt(Math.max(d,.00001))-1;
        f.x+=x*k;f.y+=y*k;f.z+=z*k;
      }
      const bed=-Z.basinFloor(f.x)+14,roof=-Z.basinRoof(f.x)-14;
      if(f.y<bed){f.y=bed;f.vy=Math.abs(f.vy)*.4;}
      if(f.y>roof){f.y=roof;f.vy=-Math.abs(f.vy)*.4;}
      f.z=clamp(f.z,-179,53);
    }
  }
  start();
  return {fish,start,step,pulse,get time(){return time;},get reached(){return reached;}};
}
G.shoalModel=shoalModel;
})(typeof globalThis!=='undefined'?globalThis:this);

// Two instanced draws. The core is depth-tested with the diver and whale.
// A dim, wider skirt of light fills the gaps between nearby lanterns.
function createShoal(T,S,Z,flowRect){
  const model=shoalModel(Z),{fish}=model,root=new T.Group();
  S.scene.add(root);
  const positions=[],parts=[];
  function vertex(p,k){
    positions.push(...p);parts.push(k);
  }
  function triangle(a,b,c,k){vertex(a,k);vertex(b,k);vertex(c,k);}
  // A keel, two flank plates, a luminous lateral line and forked fins.
  const tip=[4.9,.24,0],tail=[-3.2,-.11,0],top=[.86,1.45,0],belly=[1,-1.17,0];
  for(const s of [-1,1]){
    const side=[1.3,.04,.84*s],mid=[-1.5,.05,.48*s];
    triangle(side,tip,top,0);triangle(side,top,mid,1);triangle(top,tail,mid,1);
    triangle(side,mid,belly,2);triangle(belly,mid,tail,2);triangle(side,belly,tip,2);
    triangle([4.35,.25,.17*s],[1.25,.45,.85*s],[1.25,-.29,.87*s],3);
    triangle([1.25,.45,.85*s],[1.25,-.29,.87*s],[-3.2,-.1,.015*s],3);
    triangle([2.9,.57,.57*s],[2.6,.05,.65*s],[3.46,.22,.53*s],4);
    triangle([.89,-.18,.8*s],[-1.65,-.83,1.96*s],[-.23,-.62,.74*s],5);
  }
  triangle([.71,1.17,0],[-1.35,2,0],[-.81,.65,0],5);
  triangle([-2.5,.24,0],[-5.6,1.9,0],[-4.45,0,0],6);
  triangle([-2.5,-.32,0],[-5.4,-1.81,0],[-4.45,0,0],6);
  const attrs={};
  for(const key of ['loc','speed','light']){
    attrs[key]=new T.InstancedBufferAttribute(new Float32Array(fish.length*4),4);
    attrs[key].setUsage(T.DynamicDrawUsage);
  }
  const shared={seaLife:S.SU.seaLife,clock:{value:0},flowRect,tide:{value:null},moving:{value:false},intensity:{value:1}};
  const common=Z.fieldUV+`
    attribute vec4 loc,speed,light;
    uniform float clock,intensity;
    uniform vec4 seaLife;
    uniform bool moving;
    uniform sampler2D tide;
    varying vec3 color;
    void main(){
      vec3 p=loc.xyz;
      float scale=loc.w,phase=speed.w,nearby=smoothstep(-169.,21.,p.z);
      vec2 q=swimUV(cameraPosition.xy+(p.xy-cameraPosition.xy)*250./(250.-p.z));
      vec2 current=vec2(0.);
      if(moving && max(abs(q.x-.5),abs(q.y-.5))<.5){
        current=clamp(texture2D(tide,q).xy,vec2(-14.),vec2(14.));
        p.xy+=current*.34;
      }
      vec3 velocity=speed.xyz+vec3(current*.88,0.);
      vec3 dir=velocity/max(1.,length(velocity));
      vec3 axis=normalize(vec3(dir.xy+vec2(.001),dir.z*.69));
      vec3 up=normalize(vec3(-axis.y,axis.x,0.));
      vec3 flank=cross(axis,up);
      float gleam=pow(.5+.5*cos(p.x*.051-clock*1.65+p.y*.029+phase*.38),5.);
      float glint=pow(.5+.5*sin(clock*2.8+phase*5.),6.);
      float flash=light.x;
      float bank=light.y;
      float surge=light.z,merge=light.w;
      vec3 emerald=mix(vec3(.044,.76,1.32),vec3(.11,1.48,.88),
        .5+.5*cos(.022*p.x+.85*clock+phase*.33));
      vec3 reply=mix(vec3(1.27,.32,.75),vec3(1.68,.81,.16),step(0.,bank));
      float strength=(.34+.66*nearby)*(.9+.39*gleam+.36*glint+.34*flash);
      float chase=pow(.5+.5*sin(.048*p.x+.026*p.z-clock*2.2+phase*.28),5.);
      emerald=mix(emerald,vec3(.92,.57,1.7),seaLife.x*.48);
      emerald=mix(emerald,mix(vec3(1.12,.23,.65),vec3(1.58,.81,.21),gleam),seaLife.y*.84);
      emerald=mix(emerald,mix(vec3(.15,.27,1.42),vec3(.23,1.72,1.39),chase),seaLife.z*(1.-seaLife.y));
      strength*=1.+seaLife.z*(chase*.42-.13)*(1.-min(1.,flash));
      vec3 hue=mix(emerald,reply,min(1.,flash*1.62));
      hue=mix(hue,vec3(.78,.94,1.19),max(surge*.59,merge*.82));
      vec3 glow=hue*strength*intensity;
  `;
  function instanced(pos,code,frag,soft){
    const geo=new T.InstancedBufferGeometry();
    geo.instanceCount=fish.length;
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    for(const [key,a] of Object.entries(attrs))geo.setAttribute(key,a);
    if(!soft)geo.setAttribute('part',new T.Float32BufferAttribute(parts,1));
    const mat=new T.ShaderMaterial({
      uniforms:shared,side:T.DoubleSide,depthWrite:!soft,transparent:soft,
      blending:soft?T.AdditiveBlending:T.NormalBlending,
      vertexShader:(soft?'varying vec2 uvGlow;':'attribute float part;')+common+code,
      fragmentShader:'varying vec3 color;'+frag
    });
    mat.forceSinglePass=true;
    const mesh=new T.Mesh(geo,mat);
    mesh.frustumCulled=false;mesh.renderOrder=soft?3:0;root.add(mesh);
  }
  instanced(positions,`
      float stroke=sin(clock*11.+phase*6.+position.x*.45);
      float fin=smoothstep(.8,5.,-position.x);
      vec3 local=position;
      local.z+=fin*stroke*1.22;
      local.y+=fin*.44*stroke;
      float roll=.41*sin(clock*2.55+phase)+.46*dir.y;
      vec3 dorsal=up*cos(roll)+flank*sin(roll);
      p+=scale*(axis*local.x+dorsal*local.y+cross(axis,dorsal)*local.z);
      vec3 silver=vec3(.58,.84,1.)*strength;
      if(part<.5)color=glow*.25+silver*.15;
      else if(part<1.5)color=glow*.51+silver*.22;
      else if(part<2.5)color=glow*.64+silver*(.54+.73*gleam);
      else if(part<3.5)color=glow*1.75+silver*.69;
      else if(part<4.5)color=vec3(.002,.022,.075);
      else if(part<5.5)color=glow*.28;
      else color=mix(vec3(.25,.29,.73)*strength,glow,fin*.48)+vec3(.42,.23,.033)*strength;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,`void main(){gl_FragColor=vec4(color,1.);}`,false);
  instanced([-1,-1,0, 1,-1,0, 1,1,0, -1,-1,0, 1,1,0, -1,1,0],`
      // Stretch the light astern. Keep the soft edge narrow enough to
      // reveal the water between the two banks during a turn.
      uvGlow=position.xy-vec2(.39,0.);
      vec2 tangent=vec2(up.y,-up.x);
      p.xy+=(tangent*uvGlow.x*21.+up.xy*uvGlow.y*11.)*scale;
      p.z+=.83;
      color=glow*(.54+.18*gleam+.23*flash);
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,`varying vec2 uvGlow;
    void main(){
      float d=dot(uvGlow,uvGlow);
      float y=uvGlow.y+.034*sin(uvGlow.x*8.);
      float streak=smoothstep(-1.35,-.15,uvGlow.x)*(1.-smoothstep(-.23,.16,uvGlow.x));
      gl_FragColor=vec4(color,.109*exp(-d*6.4)+.16*exp(-d*51.)+
        streak*(.085*exp(-y*y*12.)+.264*exp(-y*y*160.)));
    }`,true);
  function update(camera,w,h,tide,visible,lens,relay,life){
    root.visible=visible&&camera.x+w/2>1310&&camera.x-w/2<1790&&camera.y< -390;
    if(!root.visible)return false;
    shared.clock.value=model.time;
    shared.tide.value=tide;
    shared.moving.value=!!tide;
    shared.intensity.value=(.64+.36*lens)*(1-.94*life.hush(1550,-848));
    let seen=0;
    for(let i=0;i<fish.length;i++){
      const f=fish[i],k=250/(250-f.z);
      if(Math.abs(f.x-camera.x)*k<w*.5&&Math.abs(f.y-camera.y)*k<h*.5)seen++;
      attrs.loc.setXYZW(i,f.x,f.y,f.z,f.scale);
      attrs.speed.setXYZW(i,f.vx,f.vy,f.vz,f.phase);
      const merge=Math.max(0,1-Math.abs(f.age-3.15)*2.75);
      attrs.light.setXYZW(i,Math.max(f.flash,.84*relay(f.x,f.y)),f.side,f.alert,merge*merge);
    }
    for(const a of Object.values(attrs))a.needsUpdate=true;
    return seen>=12;
  }
  return {model,root,update};
}
