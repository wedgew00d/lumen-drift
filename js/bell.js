// Hand-shaped bell, radial canals, oral arms and filaments. Texture generated at launch.
function medusae(T,scene,flowRect){
 const c=document.createElement('canvas');c.width=768;c.height=1080;const a=c.getContext('2d');
 a.translate(384,330);
 let seed=221;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 function halo(x,y,r,rgb,k){let g=a.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba('+rgb+','+k+')');g.addColorStop(1,'rgba('+rgb+',0)');a.fillStyle=g;a.fillRect(x-r,y-r,r*2,r*2)}
 function line(points,col,width){a.beginPath();points.forEach(([x,y])=>a.lineTo(x,y));a.strokeStyle=col;a.lineWidth=width;a.stroke()}
 a.globalCompositeOperation="lighter";
 halo(0,-30,325,'33,130,255',.37);
 for(let i=0;i<70;i++){
 const x=(rand()-.5)*395,len=145+rand()*557,ph=rand()*6.28,pts=[];
 for(let j=0;j<100;j++){let t=j/99;pts.push([x*(1-.41*Math.sin(t*3))+Math.sin(ph+t*10)*t*34+40*t*t,t*len-22])}
 let grad=a.createLinearGradient(0,0,0,len);grad.addColorStop(0,i%4?'#60fafa9c':'#ffbb7599');grad.addColorStop(.58,i%4?'#5088ff66':'#fe958c77');grad.addColorStop(1,'#123d7800');line(pts,grad,.7+rand()*2.3);
 for(let j=0;j<7;j++){let p=pts[Math.floor(rand()*83)];halo(...p,2+rand()*4,'112,255,249',.65)}
 }
 for(let i=-2;i<3;i++)for(let h=0;h<24;h++){
 const pts=[];for(let j=0;j<200;j++){let t=j/200;pts.push([i*39+Math.sin(t*12+i*2)*25+(h-12)*1.65*Math.sin(t*42+i)+Math.sin(t*66+h*.09)*11,t*(460-51*Math.abs(i))-20])}
 line(pts,i%2?'#ff9a6c21':'#78bfff22',1.8)}
 function bell(t,z){let r=Math.sin(t*1.57),sc=Math.cos(z*18);return [208*r*Math.cos(z)*(1+.028*sc),-175*Math.cos(t*1.57)+r*(39*Math.sin(z)+sc*9*r*r*r)]}
 for(let j=0;j<120;j++){let pts=[];for(let i=0;i<=300;i++)pts.push(bell(j/119,i*Math.PI/150));line(pts,j>109?'#40faff30':'#258dff12',2)}
 for(let i=0;i<72;i++){let pts=[];for(let j=0;j<=80;j++)pts.push(bell(j/80,i*Math.PI/36));line(pts,i%4?'#4ce8ff50':'#89fffaac',i%4?1.3:3.4)}
 for(let i=0;i<1800;i++){let t=rand()**.55,z=rand()*6.28;let p=bell(t,z);halo(...p,rand()*5+1,'108,249,255',.68)}
 for(let i=0;i<36;i++){let p=bell(1,i*Math.PI/18);halo(...p,19,'56,181,255',.8);halo(...p,6,'255,255,238',1)}
 halo(0,-57,132,'255,54,12',.85);
 for(let i=0;i<7;i++)halo(Math.cos(i*.89)*61,-55+Math.sin(i*.89)*16,35,'255,136,46',1);
 const tex=new T.CanvasTexture(c),list=[];
 for(const [x,y,size,z,hue] of [[420,-832,1,-32,0],[199,-890,.35,-68,1],[494,-941,.22,-13,0],[260,-368,.42,-12,1],[372,-74,.45,-10,0],[164,-625,.6,-25,1]]){
 const u={flowRect,pic:{value:tex},clock:{value:0},strength:{value:0},hue:{value:hue},field:{value:null},live:{value:0}};
 const m=new T.Mesh(new T.PlaneGeometry(196*size,276*size,60,90),new T.ShaderMaterial({uniforms:u,transparent:true,blending:T.AdditiveBlending,depthWrite:false,vertexShader:`
 ${DiveSim.fieldUV}
 varying vec2 v;uniform float clock,live;uniform sampler2D field;
 void main(){v=uv;vec3 p=position;float tail=max(.695-uv.y,0.)*1.44;
 p.x*=1.+.072*sin(clock*2.8-tail*4.)*(1.-tail);
 p.y+=cos(clock*2.8)*3.*(uv.y-.3);
 vec4 w=modelMatrix*vec4(p,1.);
 w.x+=tail*(13.*sin(clock*1.7+uv.y*10.+uv.x*4.)+6.*cos(clock*2.6+uv.y*21.));
 vec2 vel=texture2D(field,swimUV(w.xy)).xy;
 w.xy+=clamp(vel*.13,vec2(-7.),vec2(7.))*tail*live;
 gl_Position=projectionMatrix*viewMatrix*w;}`,fragmentShader:`
 varying vec2 v;uniform sampler2D pic;uniform float strength,hue;
 void main(){vec4 c=texture2D(pic,v);vec3 b=c.rgb*c.a;
 gl_FragColor=vec4(mix(b,b.brg,hue)*max(0.,.68+strength*.45),1.);}`}));
 m.renderOrder=4;scene.add(m);list.push({x,y,size,z,m,u})
 }
 const sources=list.map(()=>new T.Vector4()),emission=new Float32Array(list.length);
 return (t,p,flow,boost,giant,relay,life)=>{let near,d=1e9,i=0;for(let o of list){
 let time=t+o.x,x=o.x+9*Math.sin(time*.42),y=o.y+6*Math.sin(time*.74);
 o.m.position.set(x,y-54*o.size,o.z);o.m.rotation.z=-.17+.1*Math.sin(time*.5);
 o.u.clock.value=time;o.u.strength.value=boost+2.25*relay(x,y)+.16*Math.sin(time*2.8)-1.42*life.hush(x,y);o.u.field.value=flow?.vel||null;o.u.live.value=flow?1:0;
 o.m.visible=i!==0||!giant;
 if(i===0 && giant){ x=giant.x; y=giant.y; }
 emission[i]=Math.max(0,.68+.45*o.u.strength.value);
 sources[i].set(x,y+14*o.size,i===0&&giant?giant.z:o.z,o.size);
 i++;
 if(Math.hypot(p.y-y,p.x-x)<d){d=Math.hypot(p.y-y,p.x-x);near={x,y,sources,emission}}}return near}
}
