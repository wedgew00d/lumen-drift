// Field illustrations use local anatomical coordinates. The same functions
// draw the large living plate and the small index silhouettes.
function specimen(c,id,x,y,size,t,mini=false){
  c.save();c.translate(x,y);c.scale(size/500,size/500);
  const rand=DiveSim.mulberry(7311),tau=2*Math.PI;
  const wave=Math.sin(t*1.35);
  c.lineJoin=c.lineCap='round';
  function shape(path,fill,edge,w=1){
    const p=new Path2D(path);
    if(fill){c.fillStyle=fill;c.fill(p);}
    if(edge){c.strokeStyle=edge;c.lineWidth=w;c.stroke(p);}
    return p;
  }
  function dot(x,y,r,f,ry=r){
    c.fillStyle=f;c.beginPath();c.ellipse(x,y,r,ry,0,0,tau);c.fill();
  }
  function grad(x0,y0,x1,y1,...colors){
    const g=c.createLinearGradient(x0,y0,x1,y1);
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));return g;
  }
  function glow(x,y,r,color){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');dot(x,y,r,g);
  }
  function pearl(x,y,r,f='#9efaff'){
    if(!mini)glow(x,y,r*4,f+'66');dot(x,y,r,f);
  }
  function fin(path,...colors){shape(path,grad(-5,-16,23,64,...colors),'#80effca8',1.1);}
  if(id==='whale'){
    c.translate(1,-5+wave*4);
    const tip=-31-17*Math.sin(t*1.44-.72);
    fin('M-76 0 Q-55 63 51 56 Q-8 26 -19 1Z','#2b9dca','#0c2c62','#3c80a0');
    const mantle=shape(`M-211 2 C-221 -18 -189 -47 -133 -54 C-75 -68 -42 -53 12 -48
      Q34 -46 57 -81 Q62 -54 39 -40 C80 -33 111 8 156 ${tip+26}
      Q180 ${tip+8} 195 ${tip} Q217 ${tip-7} 229 ${tip-35}
      Q236 ${tip-9} 215 ${tip+8} Q238 ${tip+24} 241 ${tip+40}
      Q211 ${tip+28} 194 ${tip+23} C158 ${tip+21} 116 48 44 41
      C-49 28 -89 80 -189 36 Q-208 28 -211 2Z`,
      grad(0,-61,0,55,'#39c4ed','#10639c','#082346','#051934','#205982','#a3e4dc'),'#6ce8ff',1.6);
    c.save();c.clip(mantle);
    shape('M-227 13 Q-140 50 -49 17 T138 18 Q182 -2 247 -24 L258 96 H-240Z',
      grad(0,15,0,54,'#3384a4','#95d6d2','#3c79a2'));
    for(let k=0;k<19;k++){
      const a=k*8-216;
      shape(`M${a} 12 q14 37 97 55`,null,'#0124497a',2.4);
    }
    for(let k=0;k<59;k++){
      const a=k*8-220;
      shape(`M${a} -70 q-36 23 9 49`,null,'#6ce9ff21',.6+rand()*2);
    }
    if(!mini)for(let j=0;j<1160;j++){
      const x=rand()*465-221,y=rand()*96-75;
      dot(x,y,rand()*1.1,rand()>.25?'#94e7ff52':'#020d2a72');
    }
    for(let j=0;j<224;j++){
      const x=rand()*443-207,y=-rand()*50-6+11*Math.sin(x*.02);
      const b=.35+.65*(.5+.5*Math.cos(x*.03-t*2.8));
      pearl(x,y,(rand()*1.9+.4)*b,'#88efff');
    }
    for(let i=0;i<62;i++){
      const x=-167+6.57*i,y=3+12*Math.sin(.027*x-1)+.01*x;
      const b=Math.exp(-(((x+193-(t*.28%1)*489)/47)**2));
      pearl(x,y,1.05+1.36*b,b>.28?'#fff1b6':'#56e9ff');
    }
    c.restore();
    shape('M-211 10 Q-179 30 -116 15',null,'#062240',3);
    shape('M-211 11 Q-173 32 -126 17',null,'#72e5fb',.9);
    dot(-147,4,6,'#011123',5);pearl(-147,4,2.7,'#ffd269');
    c.translate(-95,20);c.rotate(.06*wave);
    fin('M0 0 Q31 74 143 79 Q75 51 55 4 Q28 -15 0 0','#0f678e','#0c325b','#236487');
    shape('M2 4 Q45 71 140 78',null,'#a2ffff',1.8);
    for(let k=0;k<14;k++)pearl(k*6+25,18+k*3.25,1.36);
  }else if(id==='jelly'){
    const beat=.5+.5*Math.sin(2.3*t);
    c.translate(0,-38-beat*13);c.scale(1.23,1.18);
    const w=97-beat*12;
    for(let i=0;i<52;i++){
      const a=(i/51-.5)*w*1.87,len=63+rand()*102,phase=i*5.1;
      let path='M'+a+' 7';
      for(let j=1;j<28;j++){
        const f=j/27;
        const dx=a*(1.-.44*f)+f*(Math.sin(f*5.-t*1.1)*18+10*Math.sin(f*10.-t*1.7+phase));
        path+=' L'+dx+' '+(f*len);
        if(!mini&&j%5===0&&i%4===0)pearl(dx,f*len,.9);
      }
      shape(path,null,grad(0,0,0,len,'#a5f9fca6','#80bff28e','#7198ff08'),.65+rand()*.63);
    }
    for(let i=0;i<8;i++){
      const a=i*10-36;
      for(let j=0;j<47;j++){
        const f=j/47,dx=a+Math.sin(i*1.7+f*9.-t)*8+f*(13*Math.sin(f*6.-t)+4*Math.cos(j*2.1)),
          y=j*(2.1+.6*Math.cos(i));
        dot(dx,y,6.4-3*f,'#bda7ff30',3);
        if(j%2===0)dot(dx+3,y,2,'#bdfdff91');
      }
    }
    c.scale(w/95,1+.09*beat);
    const bell=shape('M-95 12 C-99 -103 89 -113 95 12 Q87 27 0 28 Q-79 28 -95 12Z',
      grad(0,-80,0,26,'#8ef8ffbf','#2d92c3d6','#826af9a6','#6bfaff8f'),'#92fcff',2);
    c.save();c.clip(bell);
    glow(-12,-18,58,'#f6e5ffee');
    for(let i=0;i<4;i++){
      c.save();c.translate(0,-21);c.rotate(i*Math.PI/2+t*.08);c.scale(1,.6);
      shape('M0 0 C-42 -9 -22 -58 -4 -42 C14 -56 39 -22 0 0', '#ffbbfa73','#fff0eb',1.3);
      c.restore();
    }
    for(let i=0;i<29;i++){
      const x=(i-14)*6.9;
      shape(`M0 -77 Q${x*.86} -56 ${x} 22`,null,i%4?'#b5faff4a':'#ecfaffb0',i%4?1:1.6);
    }
    if(!mini)for(let i=0;i<260;i++)dot(rand()*190-95,rand()*95-77,rand()*1.3,'#aeffff87');
    c.restore();
    shape('M-94 9 C-49 -9 56 -9 94 9 Q42 41 -94 9Z','#8caaf640','#99fafb',1.4);
    for(let i=0;i<53;i++){
      const a=i*1.434;
      pearl(94*Math.cos(a),11+11*Math.sin(a),1.3+rand()*1.2,'#e2feff');
    }
    shape('M-85 -16 Q-61 -62 -21 -65',null,'#f1ffffc2',3.7);
  }else if(id==='manta'){
    c.translate(-15,6);c.rotate(-.26);
    shape('M82 8 Q161 18 244 '+(wave*29-19),null,'#83c2ff',2.3);
    for(const s of [-1,1]){
      c.save();c.scale(1,s*(.9+.11*wave));
      const wing=shape('M-75 0 Q-96 29 -128 18 Q-118 43 -99 38 C-39 43 -3 139 81 161 C48 117 79 57 99 7 L83 -6 H-77Z',
        grad(-48,0,60,143,'#42d8e7','#155b98','#062d65','#1884b3'),'#9af2ff',1.6);
      c.save();c.clip(wing);
      for(let i=0;i<80;i++){
        const x=rand()*178-82,y=16+rand()*122;
        pearl(x,y,rand()*1.16+.55,'#88f6ff');
      }
      for(let j=0;j<11;j++)shape('M-41 '+(j*4)+' Q3 20 '+(49+j*3)+' 158',null,'#a5efff29',2);
      c.restore();pearl(-81,22,3,'#ffe298');c.restore();
    }
    shape('M-90 -15 Q-57 -2 85 0 Q-54 16 -90 15Z','#449fcd');
    for(let j=0;j<28;j++)pearl(j*5-77,0,1.04,'#dcfaff');
  }else if(id==='fan'||id==='polyp'){
    const fan=id==='fan';
    function branch(x,y,a,d,n){
      const u=x+Math.sin(a)*d,v=y-Math.cos(a)*d;
      shape(`M${x} ${y} Q${x} ${y-5} ${u} ${v}`,null,n>3?'#d3784f':'#ffaf63',1+n*.87);
      if(n>0){
        for(const k of [-1,1])branch(u,v,a*.79+k*(.34+rand()*.51),d*(.69+.23*rand()),n-1);
      }else pearl(u,v,1.4+rand()*1.52,rand()>.58?'#fff3a9':'#ff9e5d');
    }
    if(fan){
      for(let i=-3;i<=3;i++)branch(0,121,i*.36,52+rand()*10,mini?4:6);
    }else{
      for(let i=0;i<11;i++){
        const x=i*26-130,y=124,dx=x*1.18+9*wave,dy=6-77*rand(),r=23+23*rand();
        shape(`M${x} ${y} Q${x-21} ${dy+22} ${dx} ${dy}`,null,grad(0,0,0,120,'#ffa568','#ec5878','#215b84'),5);
        for(let j=0;j<7;j++){
          const a=tau*j/7,u=dx+r*Math.cos(a),v=dy-r*(1+.57*Math.sin(a)+.14*wave);
          shape(`M${dx} ${dy} Q${dx} ${v+4} ${u} ${v}`,null,j%2?'#ff80ab':'#ffac62',3.5);
          pearl(u,v,3.4,'#ffe4a3');
        }
        glow(dx,dy,35,'#ffad6ccf');pearl(dx,dy,5,'#fff4be');
      }
    }
  }else if(id==='worm'){
    c.translate(0,132);
    for(let k=0;k<15;k++){
      const x=k%2?rand()*107:-rand()*117,h=99+rand()*105;
      const y=-h,dx=1.5*x+17*wave+rand()*21,w=10+rand()*8;
      const stem=`M${x} 0 Q${x} ${y*.6} ${dx} ${y}`;
      shape(stem,null,grad(0,0,0,y,'#155474','#758eab','#ffe8c2'),w);
      shape(stem,null,'#c8ffff68',w*.34);
      c.save();c.translate(dx,y);c.rotate(.0025*x);
      c.scale(1,.75+.22*Math.sin(2.6*t+k*.13));
      for(let j=0;j<19;j++){
        const tip=(j-9)*2.5,len=55+rand()*32-.66*Math.abs(tip);
        shape(`M0 1 Q${tip*.55} -49 ${tip} ${-len}`,null,grad(0,0,0,-len,'#d9212c','#fd4354','#ff9874'),2.7);
      }
      dot(0,1,w*.54,'#ffebc3',3.2);c.restore();
    }
  }else if(id==='shrimp'){
    c.rotate(-.08);
    for(let i=0;i<6;i++){
      const a=i*23-84;
      shape(`M${a} 6 q-11 52 ${i*4-59} ${73-3*i+9*wave}`,null,'#ffbd89',2.6);
      shape(`M${a+1} 12 Q${a+44} 38 ${a+25} 63`,null,'#84bbce',2);
    }
    for(let i=0;i<7;i++){
      c.save();c.translate(-13+i*24,-18+i*i*1.87);c.rotate(i*.167);
      c.scale(1-i*.052,1-i*.063);
      shape('M-22 -28 Q0 -44 22 -30 Q37 1 22 34 Q5 42 -13 29Z',
       grad(0,-30,0,32,'#fff2d2','#d99e81','#78a6b2','#105588'),'#fbe0ab',2);
      c.restore();
    }
    for(let k=-1;k<2;k++)shape(`M133 53 Q${160+k*35} 80 ${181+k*50} 109 Q${132+k*50} 104 133 53`,'#ee9f7a9e','#ffd9b4',2);
    shape('M-181 -30 L-122 -31 Q-74 -67 -18 -49 Q6 -35 -14 15 Q-74 23 -125 -17Z',grad(0,-55,0,24,'#ffe7b6','#e77951','#ae604e','#5c9ab7'),'#ffe1b5',2);
    dot(-104,-32,10,'#04233c');pearl(-106,-35,3,'#fff8bb');
    for(let i=0;i<3;i++)shape(`M-131 -21 Q-214 ${-81+i*57} -239 ${-111+wave*11+i*90}`,null,'#ffcda4',1.73);
    for(let j=0;j<26;j++)dot(rand()*71-94,rand()*34-44,1.26,'#ffebb1');
  }else{
    for(let i=0;i<15;i++){
      c.save();c.translate(rand()*289-145,rand()*180-90+Math.sin(i+t)*9);
      const b=.54+rand()*.57;c.scale(b,b);
      shape('M-63 0 Q-28 -31 29 -4 L54 -21 L47 -1 L55 18 L28 4 Q-17 27 -63 0Z',
        grad(0,-19,0,19,'#309ac3','#76e7e4','#fff9d3','#46a1ad'),'#7be1f9');
      dot(-41,-3,3,'#001f32');c.restore();
    }
  }
  c.restore();
}
