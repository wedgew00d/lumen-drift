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
  if(id==='hunter'){
    const tip=20*Math.sin(t*1.17),sweep=9*Math.cos(t*1.17);
    // A long, low silhouette. The sail and the barbels lag the tail.
    glow(-13,-34,213,'#155ace91');
    for(let i=0;i<5;i++){
      const n=i-2,k=20*Math.sin(t*1.28-i*.24);
      shape(`M-196 12 Q-102 ${92+n*10} -31 ${82+4*n} T${111+i*14} ${82+k+i*6}`,
        null,i===2?'#91e7ff':'#3895c8ac',1.75-i*.18);
    }
    c.save();
    const sail=shape(`M-176 -33 Q-131 -117 -50 ${-97+sweep} C27 -96 72 15 189 ${tip-15}
      L137 ${tip+5} Q32 -19 -38 -31 Z`,grad(0,-102,0,-20,'#62ddf7','#1e5694','#081732'),'#85e7ff',1.5);
    c.clip(sail);
    for(let i=0;i<33;i++){
      const x=-183+i*10;
      shape(`M${x} -6 q4 -45 ${31+sweep} -111`,null,'#05102b8c',5);
    }
    c.restore();
    shape(`M-226 1 C-236 -59 -130 -75 -48 -51 C39 -26 112 ${tip+4} 232 ${tip-5}
      Q172 ${tip+24} 39 12 C-63 13 -95 52 -196 31 Q-224 26 -226 1`,
      grad(0,-63,0,35,'#3379ae','#102948','#07132b','#142a4a'),'#69c5eb',1.7);
    shape(`M-93 8 Q-8 6 79 ${52+9*wave} Q-47 ${46+sweep} -93 8`,
      grad(0,9,0,49,'#0c2040','#215184'),'#347caa',1.8);
    for(let i=0;i<5;i++){
      const x=-135+i*12;
      shape(`M${x} -29 q10 18 -5 42 q20 -22 5 -42`,'#ff995d','#a64c47');
    }
    for(let i=0;i<23;i++){
      const k=i/22,y=-35*(1-k)*(1-k)+k*tip;
      dot(-66+i*12,y,3-k*2,'#74edff',1.7-k);
    }
    shape('M-225 9 q36 -9 61 3',null,'#7bd6f6',1.4);
    glow(-173,-14,36,'#ff641bba');
    const r=mini?17:12;
    dot(-173,-14,r+2,'#7d392b',r*.82);
    dot(-173,-14,r,'#ffb34b',r*.71);
    dot(-173,-14,r*.24,'#220e21',r*.71);
    dot(-177,-18,2,'#fff8cd');
  }else if(id==='astral'){
    c.save();c.translate(0,6*wave);
    glow(-36,7,211,'#3caaff4a');
    // Read from the distant tail towards the face, as in the game lens.
    const path=new Path2D('M 68 19 C 212 3 117 -107 -31 -103 S -262 -40 -225 47 C -193 124 -116 72 59 97 S 302 -36 117 -34 Q 54 -24 -53 -9');
    const fill=grad(0,-116,0,132,'#72e8f2','#4474b7','#154768','#66cdda');
    for(const [color,w] of [['#6ceeed55',26],['#a0fcf7',21],[fill,19],['#103863',12]]){
      c.strokeStyle=color;c.lineWidth=w;c.stroke(path);
    }
    for(let i=0;i<150;i++){
      const phase=i/150;
      const th=phase*tau;
      const k=(.5+.5*Math.cos(t*1.13-th))**8;
      if(i%2===0)dot(213*Math.cos(th),112*Math.sin(th),.68+k*.92,'#56cfed6a');
    }
    c.setLineDash([1.4,9]);c.lineDashOffset=-t*14;
    c.strokeStyle='#ffe2a5';c.lineWidth=4;c.stroke(path);c.setLineDash([]);
    fin('M-38 -18 Q-5 -104 103 -75 L31 -42 L-6 -9Z','#76faff','#346ddc','#071f47');
    fin('M-26 4 Q30 95 138 35 L66 19 L32 -21Z','#174270','#2cc5c4','#b2fffb');
    shape('M-124 8 Q-118 -5 -91 -9 Q-65 -44 -9 -41 Q28 -35 77 -31 L72 -13 Q49 2 5 22 Q-33 39 -86 17 Q-120 18 -124 8Z',
      grad(0,-48,0,29,'#b3ffff','#1c738f','#112e4e','#8ee7dc'),'#67e7ec',2);
    shape('M-120 11 Q-77 14 -62 8 M-94 -10 Q-66 -37 18 -63 M-34 -10 Q16 -17 89 -58 M-33 -4 Q28 -6 83 23 M-42 4 Q9 8 71 43',null,'#89f9f3',2.3);
    for(let i=0;i<3;i++)
      shape(`M-98 14 C-187 ${85-i*16} -233 -21 -119 ${-53-i*5+wave*6}`,null,i?'#84eded':'#ffe392',1.5);
    glow(-56,-9,36,'#ffb32d98');dot(-56,-9,18,'#002139');
    dot(-56,-9,14,'#f9ab32');dot(-57,-10,4,'#170f21',11);pearl(-62,-14,3,'#ffffdb');
    c.restore();
  }else if(id==='lantern'){
    c.save();c.translate(0,25+8*wave);
    glow(0,-14,186,'#ec661043');
    // Draw the rear pairs first, with the two shorter arms curled forward.
    for(let j=0;j<8;j++){
      const sign=j%2?1:-1,a=(j>>1),w=Math.sin(1.62*t+j*1.8);
      const x=sign*[188,149,200,98][a],y=[-13,77,34,113][a]+12*w;
      c.save();c.scale(sign,1);
      const path=new Path2D();
      const ex=sign*x;
      path.moveTo(16,6);
      path.bezierCurveTo(54,25+18*a,ex-64,y-44*w,ex-18,y);
      path.bezierCurveTo(ex+34,y+31,ex+28,y-42,ex+4,y-19);
      const samples=[];
      for(let i=0;i<=40;i++){
        const k=i/40,z=1-k;
        const at=(p,q,r,s)=>z**3*p+3*z*z*k*q+3*z*k*k*r+k**3*s;
        samples.push([at(16,54,ex-64,ex-18),at(6,25+18*a,y-44*w,y)]);
      }
      for(const [color,r] of [['#41133b',3],['#da4931',0],['#ffab5d',-7]]){
        c.strokeStyle=color;c.lineCap='round';c.lineWidth=5;c.stroke(path);
        for(let i=0;i<40;i++){
          c.lineWidth=Math.max(4,35*(1-i/40)**1.3+r);
          c.beginPath();c.moveTo(...samples[i]);c.lineTo(...samples[i+1]);c.stroke();
        }
      }
      if(!mini)for(let i=7;i<38;i+=4)
        pearl(samples[i][0],samples[i][1]+11-i*.24,4-i*.073,'#ffe193');
      c.restore();
    }
    for(const s of [-1,1])dot(s*59,-76,18,'#ea6944',23);
    shape('M-45 15 C-87 -44 -61 -137 -4 -137 C64 -139 89 -48 46 15 Q0 51 -45 15Z',
      grad(-62,-76,64,-62,'#9f2442','#ff762c','#ffaf41','#ba3233','#661c47'),'#ffab63',2);
    for(let i=-2;i<=2;i++)for(let j=1;j<9;j++){
      const d=j/9;
      pearl(i*21*Math.sin(1.1*d+.4),-128+11*j,1.45+1.3*Math.cos(j*.74-t*3),'#ffe38b');
    }
    for(const s of [-1,1]){
      const x=41*s;
      dot(x,-2,24,'#ab3046',22);dot(x,-4,18,'#401435');
      dot(x,-4,15,'#ffbd45');dot(x-2,-4,14,'#170c23',5);
      pearl(x-6,-11,4.3,'#fff6ca');
    }
    c.restore();
  }else if(id==='weaver'){
    // A broadside view of one fish, with the two banks of the shoal behind.
    function herring(x,y,k,a,phase,tint){
      const beat=Math.sin(t*5.1+phase);
      c.save();c.translate(x,y);c.rotate(a);c.scale(k,k);
      c.save();c.translate(113,1);c.rotate(beat*.18);
      shape('M-26 -5 Q11 -5 69 -48 Q60 -11 33 0 Q63 16 68 50 Q4 8 -26 6Z',
        grad(0,-48,0,50,'#9ffffe','#3487b9','#284682','#9affef'),tint,2);
      if(!mini&&k>.5){
        for(let i=0;i<6;i++)for(const s of [-1,1])
          shape('M1 0 Q30 '+(s*(i*2+3))+' '+(61-i*3)+' '+s*(41-i*5),null,'#96faff60',1.7);
      }
      c.restore();
      fin('M-48 -34 Q-8 -58 18 -81 Q10 -49 61 -28 L-39 -24Z','#43effba8','#124f93','#7effe9');
      fin('M-13 29 Q23 44 45 58 L42 25Z','#459dc9','#316ca4','#a2fffb');
      const body=shape('M-167 0 Q-157 -19 -106 -37 C-24 -69 43 -12 121 -5 L121 7 C34 12 -65 86 -167 0Z',
        grad(-41,-50,-41,45,'#84ebff','#204c87','#0e2760','#26a5b9','#e1fff0','#348fbb'),tint,1.6);
      c.save();c.clip(body);
      if(!mini&&k>.5){
        for(let j=0;j<6;j++)for(let i=0;i<17;i++){
          const x=-93+i*12+(j%2)*6,y=-38+j*10;
          c.beginPath();c.arc(x,y,7,-1.02,1.02);
          c.lineWidth=1.25;c.strokeStyle=i%3?'#91ccff43':'#78fff178';c.stroke();
        }
        shape('M-158 8 Q-51 -21 114 -3',null,'#12093888',13);
      }
      shape('M-159 3 Q-89 -21 117 0 Q-59 -9 -157 8Z',tint,tint,3);
      for(let i=0;i<14;i++){
        const q=i/14,f=.5+.5*Math.sin(q*8-t*3+phase);
        const r=(mini?4:1.8)+2.2*f*f;
        pearl(-81+q*178,6+16*(1-q)*(1-q),r,tint);
      }
      shape('M-110 -36 Q-68 -18 -99 33 Q-80 -13 -110 -36','#a1fff8','#5ccace',1);
      shape('M-167 1 L-143 5',null,'#092445',3);
      c.restore();
      dot(-129,-10,14,'#102d53');dot(-129,-10,11,'#ffdc85');
      dot(-131,-10,8.6,'#031123');dot(-135,-14,3.4,'#efffff');
      fin('M-76 6 Q-54 3 -4 20 Q-42 27 -76 6Z','#8dfefb','#1f6596ba','#61ddff');
      if(!mini&&k>.5)glow(-48,4,76,tint+'42');
      c.restore();
    }
    if(!mini){
      for(const s of [-1,1]){
        for(let j=0;j<9;j++){
          const u=(j+.2*wave)/8,phase=u*5+s+t*.91;
          const x=u*410-201,y=s*(88+38*Math.sin(Math.PI*u))+17*Math.cos(phase);
          c.globalAlpha=.41+.5*rand();
          herring(x,y,.086+.11*rand(),s*(u-.5)*1.19+.18*Math.cos(phase),j,s<0?'#ffdd8c':'#ff9fca');
        }
      }
      c.globalAlpha=1;
    }
    herring(-8,6*wave,mini?1.24:1.05,-.09+.08*wave,0,'#89fff1');
  }else if(id==='nautilus'){
    c.translate(66,7+wave*4);c.rotate(.046*wave);
    const at=(a,f=0)=>{
      const r=125*Math.exp(-.2*a)*(1+.598*f);
      return [14+r*Math.cos(a-2.03),-34-r*Math.sin(a-2.03)];
    };
    const phase=(t*.33)%1;
    for(let i=0;i<18;i++){
      const v=i/17-.5,b=rand()*.7+.4;
      const x=-175-62*b,y=47+v*223+24*Math.sin(t*2+i);
      c.lineWidth=1.8+rand()*3;
      c.strokeStyle=grad(-113,0,x,0,'#ffc26a','#da4c57','#ae73d8','#65edf7');
      c.beginPath();c.moveTo(-101,53+v*30);
      c.bezierCurveTo(-169,39+v*88,x+41,49+v*107+30*Math.cos(i+t*2),x,y);
      c.stroke();pearl(x,y,1.6);
    }
    // Strips of nacre share the game's expansion ratio and angular origin.
    function strip(a,b,f,g,color){
      c.beginPath();
      const n=Math.ceil((b-a)*25);
      for(let j=0;j<=n;j++)c.lineTo(...at(a+(b-a)*j/n,f));
      for(let j=n;j>=0;j--)c.lineTo(...at(a+(b-a)*j/n,g));
      c.closePath();c.fillStyle=color;c.fill();
    }
    strip(0,23,-1,1,grad(-40,-133,38,139,'#ffffcd','#d296ce','#535ab0','#1c204d'));
    strip(0,22,-1,.56,grad(-71,-145,52,122,'#d2ffff','#5dc1ee','#825eac','#172051'));
    strip(0,22,-1,-.27,grad(-60,-120,70,137,'#146394','#302870','#080f31'));
    for(let j=0;j<(mini?24:42);j++){
      const a=.025+j*tau/15.5;
      strip(a,a+.17,-.28,.96,'#380e459a');
      strip(a+.025,a+.061,-.26,.97,'#47143caa');
      strip(a+.18,a+.2,-.38,1,'#ffecc4a8');
      if(!mini)for(let d=0;d<3;d++)strip(a+d*.137,a+d*.137+.011,-.26,.92,'#9be6ff51');
    }
    for(let i=0;i<134;i++){
      const a=i*.078;
      const q=1-Math.exp(-.225*a);
      const hot=Math.exp(-(((phase-q)/.079)**2));
      if(!mini&&hot>.05)strip(a,a+.081,-.9,.98,'rgba(255,195,93,'+hot*.78+')');
      const [x,y]=at(a,-.49);
      pearl(x,y,(3.2+hot*2)*Math.exp(-a*.138),hot>.55?'#fffdd5':'#7afaff');
    }
    strip(0,17,-.525,-.46,'#6cfcff');strip(0,15,.51,.56,'#ffd395');
    strip(0,15,.97,1,'#ffe7ae');
    const mask=shape('M-44 9 C-51 16 -101 14 -130 33 Q-153 45 -124 91 Q-68 123 -57 102Z',
      grad(-107,14,-87,110,'#f8be8a','#dd5f3f','#561335','#1c1841'),'#ffbb84',2);
    c.save();c.clip(mask);
    for(let i=0;i<130;i++)dot(-148+rand()*114,18+rand()*94,.5+2*rand(),'#ffcd78a3');
    c.restore();
    shape('M-11 10 Q-64 -22 -151 39 Q-89 38 -69 48 Q-35 71 -11 10Z',
      grad(-55,8,-38,53,'#fff6bb','#ffb966','#8e2834'),'#ffcda2',2);
    c.save();c.translate(-49,75);c.rotate(.45);
    dot(0,0,21,'#391633',70);
    for(let i=-4;i<=4;i++)dot(0,i*14,20-i*i*.49,'#ffac52',4.9);
    c.restore();
    dot(-95,59,23,'#210f32');dot(-95,59,17,'#ffb746');dot(-97,59,12,'#0b1530');pearl(-101,53,4,'#fffed3');
  }else if(id==='whale'){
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
