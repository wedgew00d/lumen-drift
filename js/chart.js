// Lazy, deterministic survey chart. Sample the actual cliffs once. A chamfer
// distance transform gives contour lines on land, independent of map zoom.
function createChart(Z,log,stations){
  const w=Z.WORLD/3,h=-Z.SEABED/3;
  function layer(){
    const c=document.createElement('canvas');
    c.width=w;c.height=h;
    return c.getContext('2d');
  }
  const base=layer(),water=layer(),mask=layer(),lit=layer();
  const dist=new Int16Array(w*h).fill(32000),img=base.createImageData(w,h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    if(!Z.solid(x*3+1.5,-y*3-1.5))dist[x+y*w]=0;
  }
  for(const s of [1,-1]){
    for(let i=s===1?0:dist.length-1;i>=0&&i<dist.length;i+=s){
      const x=i%w;
      if(x>0&&x<w-1&&i>=w&&i<dist.length-w)
        dist[i]=Math.min(dist[i],dist[i-s]+3,dist[i-s*w]+3,dist[i-s*w-s]+4,dist[i-s*w+s]+4);
    }
  }
  const sea=water.createImageData(w,h);
  for(let i=0;i<dist.length;i++){
    const d=dist[i],x=i%w,y=i/w|0;
    const n=Z.hash(i,119),g=Z.vn(x*.017+y*.03,101);
    const band=1.3*Math.exp(-d*.043)+.43*Math.exp(-d*.006);
    const edge=(d<=4?1.6:0)+(d%27<3?.29:0);
    const a=band+edge;
    img.data.set(d?[4+4*a+3*n,15+17*a+4*n+3*g,28+21*a+6*n+3*g,255]:
      [11,41+8*g,58+14*g,255],4*i);
    if(!d){
      const t=DiveLog.region(Z,{x:x*3,y:-y*3});
      const hue=parseInt(DiveLog.places[t][2].slice(1),16),k=.45+.07*n+.19*g+.12*Math.sin(y*.014);
      sea.data.set([(hue>>16)*k,(hue>>8&255)*k,(hue&255)*k,255],4*i);
    }
  }
  base.putImageData(img,0,0);water.putImageData(sea,0,0);
  const daub=document.createElement('canvas');
  daub.width=daub.height=91;
  const a=daub.getContext('2d'),grad=a.createRadialGradient(45,45,0,45,45,45);
  grad.addColorStop(0,'#fff');grad.addColorStop(.49,'#ffffff82');grad.addColorStop(1,'#ffffff00');
  a.fillStyle=grad;a.fillRect(0,0,91,91);
  let revision=-1;
  function reveal(){
    if(revision===log.revision)return;
    revision=log.revision;
    mask.clearRect(0,0,w,h);
    const trace=[];
    for(let k=0;k<log.visited.length;k++){
      const bits=log.visited[k];
      if(!bits)continue;
      for(let j=0;j<8;j++)if(bits&(1<<j)){
        const i=k*8+j,x=((i%log.cols)+.5)*Z.STEP/3,y=((i/log.cols|0)+.5)*Z.STEP/3;
        mask.drawImage(daub,x-45,y-45);
        trace.push(x,y);
      }
    }
    lit.globalCompositeOperation='copy';lit.drawImage(water.canvas,0,0);
    lit.globalCompositeOperation='destination-in';lit.drawImage(mask.canvas,0,0);
    lit.globalCompositeOperation='source-over';
    for(const [color,r] of [['#00303d77',2.6],['#ffda8b',1.3],['#fff5d0',.66]]){
      lit.fillStyle=color;
      for(let i=0;i<trace.length;i+=2)lit.fillRect(trace[i]-r,trace[i+1]-r,2*r,2*r);
    }
  }
  const labels=['浅瀬','薄明層','無光層','星灯洞','大空洞','黒煙の庭','晶洞','沈没船','星環の淵'];
  const aim=[[490,88],[542,370],[201,649],[859,581],[1460,447],[2198,461],[2982,458],[3890,396],[5040,434]];
  // Place recovered plates in the negative space above the caves. Coordinates
  // are in the cross section, not the live positions of the animals.
  const plates=[[850,88,235],[833,310,251],[476,634,244],[1125,383,224],
    [1486,194,480],[1730,372,166],[2114,227,278],[2389,285,301],[2982,194,400],[1850,126,258],[3820,167,345],[5050,184,698],[424,261,372]];
  let mag=1,cx=Z.WORLD/2,cy=522,scale=1,boxes=[],icons=[];
  function focus(i){
    cx=mag===1?Z.WORLD/2:stations[i][0];
    cy=mag===1?522:-stations[i][1];
  }
  function pan(dx,dy){cx-=dx/scale;cy-=dy/scale;}
  function zoom(v,i){mag=v;focus(i);}
  function paint(c,W,H,selected,p){
    reveal();
    const tiny=W<500;
    const extra=mag===1&&H-W*.4>206?Math.min(170,(H-W*.4-70)*.7):0;
    scale=Math.max(.03,Math.min((W-18)/Z.WORLD,(H-55-extra)/-Z.SEABED))*mag;
    const compact=mag===1&&scale<=.118;
    if(compact)scale=Math.min(scale,(W-50)/Z.WORLD);
    const sw=W/scale,sh=H/scale;
    cx=sw>=Z.WORLD?Z.WORLD/2:Math.max(sw*.42,Math.min(Z.WORLD-sw*.42,cx));
    cy=sh>=-Z.SEABED?522:Math.max(sh*.4,Math.min(-Z.SEABED-sh*.4,cy));
    const X=x=>W*.5+(compact?16:0)+(x-cx)*scale,Y=y=>(H+extra)*.5+(y-cy)*scale;
    c.fillStyle='#061420';c.fillRect(0,0,W,H);
    c.drawImage(base.canvas,X(0),Y(0),Z.WORLD*scale,-Z.SEABED*scale);
    c.drawImage(lit.canvas,X(0),Y(0),Z.WORLD*scale,-Z.SEABED*scale);
    c.lineWidth=.65;
    c.font='10px monospace';c.fillStyle='#789dad';c.textAlign='left';
    c.beginPath();
    const grid=mag>1?100:200;
    for(let y=0;y<=1044;y+=grid){
      c.moveTo(0,Y(y));c.lineTo(W,Y(y));
      if(!tiny&&!compact&&Y(y)>42&&Y(y)<H-25)c.fillText((y/4)+' m',9,Y(y)-4);
    }
    for(let x=0;x<=Z.WORLD;x+=grid){c.moveTo(X(x),0);c.lineTo(X(x),H);}
    c.strokeStyle='#91c5d828';c.stroke();
    const ring=(x,y,r,color,fill=false)=>{
      c.beginPath();c.arc(x,y,r,0,Math.PI*2);
      if(fill){c.fillStyle=color;c.fill();}else{c.strokeStyle=color;c.stroke();}
    };
    icons=[];
    function mark(j,x,y,s,opacity){
      c.globalAlpha=opacity;
      specimen(c,DiveLog.kinds[j][0],x,y,s,0,true);
      c.globalAlpha=1;
      icons.push({entry:j,x,y,w:Math.max(16,s*.46),h:Math.max(14,s*(j===4?.2:.32))});
    }
    // Portrait screens have room for a closer view of the selected fauna.
    if(extra){
      const list=DiveLog.kinds.filter(([id,r])=>r===selected&&log.found[id]!==undefined);
      const y=Y(0)*.5+15;
      if(list.length){
        const gap=W/(list.length+1);
        list.forEach((k,i)=>mark(DiveLog.kinds.indexOf(k),gap*(i+1),y,Math.min(gap*1.1,extra*1.19),1));
      }else{
        c.font='13px system-ui';c.textAlign='center';c.fillStyle='#85a8b6';
        c.fillText('この水域の生物は未発見',W*.5,y);
      }
    }
    if(mag===1&&!extra&&scale>.118){
      for(const [j,[id,r]] of DiveLog.kinds.entries()){
        if(log.found[id]===undefined)continue;
        const [x,y,size]=plates[j];
        mark(j,X(x),Y(y),size*scale,selected===r ? .97 : .7);
      }
    }
    // Route labels are in CSS pixels so they stay readable on a phone.
    boxes=[];
    // The western three stations are almost vertical. Use CSS-pixel lanes,
    // independent of the number of metres per pixel in the wider atlas.
    const baseline=Y(854);
    const spacing=Math.max(22,Math.min(30,(baseline-51)/2.4));
    c.textAlign='center';c.textBaseline='middle';
    for(let i=0;i<stations.length;i++){
      const [x0,y0]=stations[i],x=X(x0),y=Y(-y0);
      if(x<-10||x>W+10||y<-10||y>H+10)continue;
      const unlocked=log.regions&(1<<i),active=i===selected;
      const color=unlocked?DiveLog.places[i][2]:'#87a6ba';
      const size=tiny?10:W>700?13:11;
      c.font='500 '+size+'px system-ui';
      const label=labels[i],tw=c.measureText(label).width+(compact?8:16);
      let tx=Math.min(W-tw/2-5,Math.max(tw/2+5,mag===1?X(aim[i][0]):x));
      let ty=Math.min(H-34,Math.max(tx<120?32:tx>W-131?53:16,mag===1?Y(aim[i][1]):y-42));
      if(compact){
        tx=i<3?23:88+(i-3)*(W-122)/5;
        ty=baseline-31-(i<3?2-i:1-i%2)*spacing;
      }
      c.lineWidth=1;c.strokeStyle=color+'ab';c.beginPath();c.moveTo(x,y);c.lineTo(tx,ty);c.stroke();
      ring(x,y,active?8:5,color);
      ring(x,y,3,unlocked?color:'#061420',true);
      if(active)ring(x,y,13,color+'7a');
      c.fillStyle=active?color:'#061420eb';c.fillRect(tx-tw/2,ty-11,tw,22);
      c.fillStyle=active?'#041623':color;c.fillText(label,tx,ty);
      boxes.push({x,y,tx,ty,tw,area:i});
    }
    const x=X(p.x),y=Y(-p.y);
    c.lineWidth=1.3;ring(x,y,11,'#ffce7088');ring(x,y,7,'#271f13',true);
    c.fillStyle='#ffdc87';c.beginPath();
    c.moveTo(x+6*p.face,y);c.lineTo(x-4*p.face,y-4.7);c.lineTo(x-2*p.face,y);
    c.lineTo(x-4*p.face,y+4.7);c.fill();
    const unit=mag>1?10:25,bar=scale*unit*4;
    c.strokeStyle='#9cbdce';c.beginPath();c.moveTo(W-17-bar,H-19);
    c.lineTo(W-17-bar,H-15);c.lineTo(W-17,H-15);c.lineTo(W-17,H-19);c.stroke();
    c.fillStyle='#9cbdce';c.textAlign='right';c.font='10px monospace';
    c.fillText(unit+' m',W-bar-22,H-15);
  }
  function hit(x,y){
    const near=(a,b)=>Math.hypot(x-a.x,y-a.y)-Math.hypot(x-b.x,y-b.y);
    return boxes.find(b=>Math.abs(x-b.tx)<b.tw/2+2&&Math.abs(y-b.ty)<12)
      ??boxes.filter(b=>Math.hypot(x-b.x,y-b.y)<15).sort(near)[0]
      ??icons.find(b=>Math.abs(x-b.x)<b.w&&Math.abs(y-b.y)<b.h);
  }
  return {paint,pan,focus,zoom,hit,get mag(){return mag;}};
}
