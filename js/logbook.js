// Coordinates are identical to DiveSim's grid. A visit is a bit, not a segment
// between samples. In particular, a teleport never charts the water in between.
(function(G){
'use strict';
const places=[
  ['浅瀬','Sunlit shelf','#7defdd','波のすぐ下、銀色の群れが泳ぐ。岩棚の左手から縦穴へ潜れる。'],
  ['薄明層','Twilight rift','#8ac9ff','細い縦穴の向こうに外海がのぞく。頭上を横切る大きな翼を探そう。'],
  ['無光層','Midnight sea','#b0a3ff','青紫の光が漂う広間。東の岩棚は上下どちらからでも抜けられる。'],
  ['星灯洞','Starfall grotto','#ffc087','岩棚を越えると金色の枝が広がる。水深215 m付近を東へ泳ぐと大空洞へ。'],
  ['星鯨の大空洞','Starwhale vault','#7beaff','星鯨の下を光の帯が流れる。「群泳」で魚を、「海底」で岩棚を観察できる。'],
  ['黒煙の庭','Black smokers','#ff9969','赤熱した煙突が立ち並ぶ東の海。熱水と冷たい海水の境目に生き物が集まる。'],
  ['月虹の晶洞','Moonbow geode','#91f6be','熱水域の東に広がる結晶の洞窟。大きな渦巻きのそばで光波を送ると、結晶が呼び交わす。'],
  ['沈没船の墓場','Wreck graveyard','#ffb176','晶洞の東、錆びた船が眠る。甲板の間を泳ぎ、船体の裂け目から上へ抜けてみよう。'],
  ['星環の淵','Astral chasm','#92c7ff','沈没船の東。黒い岩柱を越えると、青い光の中に大きな金色の瞳が浮かぶ。']
];
const kinds=[
  ['shoal',0,'銀鱗の群れ','Silver shoal','波の下で、小さな魚の群れを探そう。','進行方向に合わせて銀色の体がきらめく。群れの中を泳ぐと近くの魚から身を翻し、やがてまた一つにまとまる。'],
  ['manta',1,'薄明のマンタ','Twilight ray','水深95 mあたりで縦穴の奥を見上げよう。','大きな胸びれを波打たせて裂け目を横切る。光波が届くと、泳いでいる位置から小さな光の輪と三つの音が返る。'],
  ['jelly',2,'巨大クラゲ','Glass medusa','深部の青い傘を「観察」で追ってみよう。','傘の収縮に少し遅れて触手がほどける。光波を送ると傘から口腕へ光が走り、膜を透かした水の揺れが見える。'],
  ['fan',3,'金色の扇サンゴ','Star fan','星灯洞で、天井光の下にある枝を探そう。','何度も分かれた枝の先に金色の点が並ぶ。光波に近い枝から順に灯り、ひと呼吸おいて和音が響く。'],
  ['whale',4,'星鯨','Starwhale','大空洞の中央で、ゆっくり回遊する影を追おう。','光波に応えて目から尾へ金色の光が伝わる。尾びれが切り返すたびに渦が生まれ、小魚が進路を変える。'],
  ['polyp',4,'発光ポリプ','Ember polyps','大空洞で「海底」を選び、花のような光に近づこう。','尾びれの流れが岩棚に届くと、砂が浮き、細い枝の先が琥珀色に光る。すぐ上の水をかき混ぜても反応する。'],
  ['worm',5,'チューブワーム','Tube worms','赤い煙突の足元を「観察」でのぞいてみよう。','白い管から赤い鰓を広げる。光波が近くの噴出口に届くとさっと引っ込み、少しずつ開き直す。'],
  ['shrimp',5,'熱水エビ','Vent shrimp','黒煙の脇を泳ぐ、小さな白い影を探そう。','煙突の周りを泳ぐ半透明のエビ。噴出口から光の輪が返ると、腹を曲げて一斉に後ろへ跳ねる。'],
  ['nautilus',6,'月虹オウムガイ','Moonbow nautilus','晶洞に入ったら、中央の大きな渦巻きを観察しよう。','光波に応えて殻の奥へ金色の光が走る。水を噴き出して後ずさると、周りの結晶が次々に明るくなる。'],
  ['weaver',4,'星織イワシ','Starlace shoal','星鯨の大空洞で「群泳」を選んでみよう。','星鯨の腹の下を、青緑の帯になって泳ぐ。光波を送ると金と紅の二手に分かれ、やがて隣の魚と向きをそろえる。'],
  ['lantern',7,'灯籠ダコ','Lantern octopus','船の裂け目を観察し、琥珀色の目を探そう。','朽ちた客船の住人。光波が届くと体を膨らませて浮き上がり、八本の腕の付け根から先端へ、灯りが走る。'],
  ['astral',8,'星環竜','Astral oarfish','金色の瞳の近くで、光波を一度送ってみよう。','長い体を環のように巡らせる。瞳が光を捉えると鱗の列に沿って光が走り、遠い尾から低い歌が返る。'],
  ['hunter',2,'夜渡り','Night voyager','無光層で時計の「生態」を開き、灯りが消えたらその場で待とう。','群れが二手に割れ、クラゲが光をしまう。暗がりを渡る銅色の瞳。長い尾が消えてから、ようやく小さな灯が戻り始める。']
];
const region=(Z,p)=>Z.inAbyss(p)?8:Z.inWreck(p)?7:Z.inGeode(p)?6:Z.inVents(p)?5:Z.inBasin(p)?4:Z.inCave(p)?3:Z.zoneAt(p.y);
const key='lumen-drift.log.v1';
function survey(Z,storage,notify){
  const cols=Z.WORLD/Z.STEP,rows=-Z.SEABED/Z.STEP;
  const visited=new Uint8Array(Math.ceil(cols*rows/8)),found={};
  const log={visited,found,cols,rows,regions:0,saved:true,revision:0,visit,record,flush,merge};
  let dirty=false,cell=-1;
  function merge(raw){
    if(!raw)return;
    let data,bytes;
    try{
      data=JSON.parse(raw);
      if(!Number.isInteger(data.cols)||!Number.isInteger(data.rows)||
        data.cols<=0||data.rows<=0||typeof data.track!=='string')return;
      bytes=atob(data.track);
      if(bytes.length!==Math.ceil(data.cols*data.rows/8))return;
    }catch(_){return;}
    // Origin and cell size are fixed in v1. An old tab must not truncate a
    // larger chart written by a newer build. Remap each row on expansion.
    if(data.cols>cols||data.rows>rows){log.saved=false;return false;}
    if(data.cols===cols&&data.rows===rows){
      for(let j=0;j<bytes.length;j++)visited[j]|=bytes.charCodeAt(j);
    }else{
      for(let i=0;i<data.cols*data.rows;i++){
        if(!(bytes.charCodeAt(i>>3)&(1<<(i&7))))continue;
        const k=i%data.cols+Math.floor(i/data.cols)*cols;
        visited[k>>3]|=1<<(k&7);
      }
      dirty=true;
    }
    log.regions|=data.regions&((1<<places.length)-1);
    for(const [id] of kinds){
      const d=data.found?.[id];
      if(found[id]===undefined&&Number.isFinite(d)&&d>=0&&d<=-Z.SEABED*Z.M_PER_UNIT)found[id]=d;
    }
    log.revision++;
  }
  function load(){
    try{return merge(storage.getItem(key));}catch(_){log.saved=false;return false;}
  }
  function flush(){
    if(!dirty||load()===false)return;
    let track='';
    for(let j=0;j<visited.length;j+=4096)
      track+=String.fromCharCode(...visited.subarray(j,j+4096));
    try{
      storage.setItem(key,JSON.stringify({cols,rows,regions:log.regions,found,track:btoa(track)}));
      log.saved=true;dirty=false;
    }catch(_){log.saved=false;}
  }
  function visit(p){
    const x=Math.floor(p.x/Z.STEP),y=Math.floor(-p.y/Z.STEP);
    if(x<0||x>=cols||y<0||y>=rows)return;
    const i=x+y*cols,bit=1<<(i&7),r=1<<region(Z,p);
    if(i===cell&&(log.regions&r))return;
    cell=i;
    if((visited[i>>3]&bit)&&(log.regions&r))return;
    visited[i>>3]|=bit;
    log.regions|=r;log.revision++;dirty=true;
  }
  function record(i,p){
    const [id,r]=kinds[i];
    // The visitor roams all deep sites. Its home plate links back to the shaft.
    if(found[id]!==undefined||(id==='hunter'?Z.zoneAt(p.y)!==2:region(Z,p)!==r))return;
    found[id]=Math.round(-p.y*Z.M_PER_UNIT*10)/10;
    dirty=true;
    if(notify)notify(i);
  }
  load();return log;
}
G.DiveLog={places,kinds,region,survey,key};
})(globalThis);
