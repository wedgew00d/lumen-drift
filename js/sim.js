// 深海ルック試作：ルール側（地形の当たり判定、遊泳、泡、魚の群れ）。画面を触らない。
// 単位は night-street と同じ（1 = 遊ぶ面での 1 画素）。x=横、y=上が正。水面が y=0、下へ行くほど負。
(function (G) {
'use strict';
const ROW = 12, ROWS = 87, SEABED = -ROWS * ROW, TOP = -10, M_PER_UNIT = 0.25;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
function hash(n, s) { let h = Math.imul(n | 0, 374761393) + Math.imul(s | 0, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; }
function vn(x, s) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return hash(i, s) * (1 - u) + hash(i + 1, s) * u; }
function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// 縦穴の形：深さごとの左右の壁（y, 左, 右）。浅瀬の入り江 → 右に棚 → 細い縦穴 → 広い洞
const KEYS = [[0, 60, 600], [-120, 80, 590], [-203, 90, 566], [-205, 92, 330], [-330, 120, 310], [-420, 168, 300], [-520, 150, 330], [-566, 76, 430], [-700, 40, 600], [-900, 52, 612], [-1010, 72, 600], [-1100, 72, 600]];
function prof(y) { for (let i = 1; i < KEYS.length; i++) if (y >= KEYS[i][0]) { const a = KEYS[i - 1], b = KEYS[i], t = (y - a[0]) / (b[0] - a[0]); return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; } return [72, 600]; }
const L = new Int16Array(ROWS), R = new Int16Array(ROWS);
for (let r = 0; r < ROWS; r++) { const q = prof(-(r + 0.5) * ROW);
  L[r] = Math.round((q[0] + (vn(r * 0.33, 1) - 0.5) * 34 + (hash(r, 5) - 0.5) * 12) / 4) * 4;
  R[r] = Math.round((q[1] + (vn(r * 0.29, 2) - 0.5) * 34 + (hash(r, 6) - 0.5) * 12) / 4) * 4;
  if (R[r] - L[r] < 116) { const m = (L[r] + R[r]) / 2; L[r] = Math.round((m - 58) / 4) * 4; R[r] = L[r] + 116; } }
// Positive samples are rock. The grid diagonal and interpolation here also
// define the zero crossings used by the cliff mesh and the fluid mask.
const WORLD=5820, DEEP=47*ROW, STEP=4, COLS=WORLD/STEP+1;
const FLOW_W=Math.round(WORLD/3.75), FLOW_H=Math.round(-SEABED/3.75);
const field=new Float32Array(COLS*((-SEABED-DEEP)/STEP+1));
const caveX=618;
const ceiling=[[550,777],[591,788],[637,829],[673,810],[716,831],[775,806],[803,778],
 [834,797],[880,769],[920,754],[959,694],[1000,739],[1044,722],[1100,757],[1154,814]];
const bed=[[550,968],[595,992],[645,970],[703,987],[740,996],[814,974],[846,938],
 [899,963],[930,954],[964,947],[998,929],[1027,943],[1063,966],[1117,941],[1162,887]];
function along(keys,x){
  for(let i=1;i<keys.length;i++)if(x<=keys[i][0]){
    const [a,b]=keys[i-1],[c,d]=keys[i];
    return b+(d-b)*clamp((x-a)/(c-a),0,1);
  }
  return keys[keys.length-1][1];
}
const ridges=(x,k)=>17*(vn(x/31,k)-.5)+9*(vn(x/11,k+1)-.5)+5*(vn(x/4,k+2)-.5);
const roof=x=>along(ceiling,x)+ridges(x,111)+16*Math.pow(vn(x/15,80),6);
const floorAt=x=>along(bed,x)+ridges(x,71)*.6;
function floorDepth(x){
  const delta=clamp((Math.abs(x-340)-19)/40,0,1);
  return 1044-delta*(3+17*vn(x/44,34)+5*vn(x/8,31));
}
// The eastern passage shares a single contour with the grotto and basin.
const vault=[[1076,832],[1140,807],[1206,838],[1240,797],[1285,821],
 [1330,711],[1372,663],[1480,606],[1516,640],[1590,586],[1678,618],
 [1714,650],[1765,624],[1868,718],[1900,795],
 [1942,819],[1985,778],[2013,811],[2042,786],[2084,750],[2140,695],
 [2182,722],[2263,626],[2317,648],[2356,600],[2414,663],[2472,652],
 [2505,722],[2568,761],[2626,811],[2670,788],[2706,821],[2741,794],[2792,722],
 [2834,747],[2894,658],[2951,608],[2992,633],[3056,582],[3113,616],
 [3163,599],[3210,666],[3248,645],[3310,744],[3385,778],[3455,804],
 [3507,767],[3580,652],[3664,606],[3718,641],[3813,588],[3896,622],
 [3967,578],[4057,609],[4122,587],[4200,687],[4266,698],[4340,790],[4394,802],
 [4456,738],[4504,768],[4570,681],[4644,617],[4708,594],[4748,622],
 [4807,586],[4916,600],[4978,580],[5080,591],[5192,575],[5284,605],
 [5345,584],[5422,628],[5510,651],[5572,729],[5670,692],[5776,759]];
const shelfBed=[[1076,900],[1140,922],[1192,896],[1250,926],[1290,902],
 [1332,947],[1386,918],[1450,993],[1515,1014],[1600,996],[1678,963],
 [1714,918],[1772,964],[1870,915],[1911,887],[1963,916],[2007,889],[2061,924],
 [2112,961],[2163,936],[2214,967],[2263,1008],[2293,996],[2332,958],
 [2353,938],[2391,963],[2433,1004],[2470,969],[2504,928],[2555,956],[2626,899],[2661,883],[2718,908],[2762,892],[2798,931],
 [2868,973],[2908,942],[2974,1004],[3052,982],[3121,1014],[3190,964],
 [3247,978],[3310,943],[3346,908],[3399,925],[3455,910],
 [3520,944],[3608,989],[3685,1016],[3806,1018],[3880,999],
 [3955,1007],[4045,977],[4125,966],[4193,913],[4250,943],[4338,897],
 [4390,906],[4461,961],[4512,940],[4570,990],[4630,974],[4715,1024],
 [4818,1008],[4950,1032],[5120,1025],[5250,1011],[5338,1031],[5420,998],
 [5472,969],[5540,985],[5601,913],[5697,969],[5776,897]];
const basinFloor=x=>along(shelfBed,x)+ridges(x,291)*.95;
const basinRoof=x=>along(vault,x)+ridges(x,301)+12*vn(x/8,266)**5;
function shape(x,d){
  const blend=clamp((d-DEEP)/44,0,1);
  const [a,b]=prof(-d);
  const left=L[46]+blend*(a+ridges(d,20)-L[46]);
  const right=R[46]+blend*(b+ridges(d,25)-R[46]);
  const shaft=Math.max(left-x,x-right,d-floorDepth(x));
  if(x<500)return shaft;
  const basin=x<1076?Infinity:Math.max(1076-x,
    x-5774+((d-852)/14)**2+ridges(d,94),basinRoof(x)-d,d-basinFloor(x));
  if(x>=1180||d<665)return Math.min(shaft,basin);
  const end=1158-((d-852)/15)**2+ridges(d,62);
  const hall=Math.max(545-x,x-end,roof(x)-d,d-floorAt(x));
  // A long spur separates the two routes. Both ends are open.
  const spine=912+7*Math.sin(x*.046)+4*vn(x/9,14);
  const shelf=1-Math.hypot((x-734)/81,(d-spine)/(21+9*vn(x/24,17)));
  return Math.min(basin,Math.max(Math.min(shaft,hall),shelf*28));
}
for(let d=DEEP;d<=-SEABED;d+=STEP)for(let x=0;x<=WORLD;x+=STEP)
  field[(d-DEEP)/STEP*COLS+x/STEP]=shape(x,d);
function terrain(x,d){
  const gx=clamp(x,0,WORLD)/STEP,gy=(clamp(d,DEEP,-SEABED)-DEEP)/STEP;
  const ix=Math.min(COLS-2,Math.floor(gx)),iy=Math.min((-SEABED-DEEP)/STEP-1,Math.floor(gy));
  const a=ix+iy*COLS,fx=gx-ix,fy=gy-iy;
  const p=field[a],q=field[a+1],r=field[a+COLS],s=field[a+COLS+1];
  const value=fx+fy<=1?p+(q-p)*fx+(r-p)*fy:s+(r-s)*(1-fx)+(q-s)*(1-fy);
  return value+Math.max(0,d+SEABED,-x,x-WORLD);
}
// Each beam is [start x, end x, top y at the start, slope, thickness].
// The same four deck sections drive the metal mesh, flow boundary and chart.
const decks=[
  [3595,3816,-753,-.22,10],[3626,3810,-887,-.22,11],
  [3930,4154,-797,.32,10],[3937,4097,-926,.32,11]
];
function steel(x,y){
  if(x<3595||x>4154)return false;
  for(const deck of decks){
    if(x<deck[0]||x>deck[1])continue;
    const d=deck[2]+(x-deck[0])*deck[3]-y;
    if(d>=0&&d<=deck[4])return true;
  }
  return false;
}
function solid(x,y){
  if(y<=SEABED)return true;
  if(y>=0)return false;
  if(-y>=DEEP)return terrain(x,-y)>=0||steel(x,y);
  const row=Math.floor(-y/ROW);
  return x<L[row]||x>R[row];
}
const inBasin=p=>p.x>=1248 && p.x<1940 && -p.y>=DEEP;
const inVents=p=>p.x>=1940 && p.x<2680 && -p.y>=DEEP;
const inAbyss=p=>p.x>=4360 && -p.y>=DEEP;
const inWreck=p=>p.x>=3410 && p.x<4360 && -p.y>=DEEP;
const inGeode=p=>p.x>=2680 && p.x<3410 && -p.y>=DEEP;
const inCave=p=>p.x>=caveX && p.x<1248 && -p.y>=DEEP;
// Dimensions are in cells of the full mask. Shifts are always integral.
function flowWindow(x,y,full=false){
  const w=full?FLOW_W:240,h=full?FLOW_H:144;
  const offset=(v,span,world)=>clamp(Math.round((v-span/2)/16)*16,0,world-span);
  return {x:offset(x*FLOW_W/WORLD,w,FLOW_W),y:offset((1+y/-SEABED)*FLOW_H,h,FLOW_H),w,h};
}
const fieldUV=`uniform vec4 flowRect;
vec2 swimUV(vec2 p){
  vec2 globalUV=p/vec2(${WORLD}.0,${-SEABED}.0)+vec2(0.,1.);
  return (globalUV-flowRect.xy)/flowRect.zw;
}`;
const ZONES = [{ y: 0, name: '有光層', en: 'SUNLIGHT ZONE' }, { y: -215, name: '薄明層', en: 'TWILIGHT ZONE' }, { y: -566, name: '無光層', en: 'MIDNIGHT ZONE' }];
const zoneAt = y => y > ZONES[1].y ? 0 : y > ZONES[2].y ? 1 : 2;

// 魚の群れ（1種を3か所）。箱は [x0, x1, y0, y1, D0, D1]
const SCHOOLS = [{ n: 46, box: [120, 540, -186, -52, -8, 170] }, { n: 34, box: [100, 570, -960, -650, 0, 170] }, { n: 17, box: [837, 1060, -875, -789, 36, 102] }];

function create() {
  const rnd = mulberry(20261209), s = { p: { x: 300, y: -48, vx: 0, vy: 0, face: 1, lean: 0.3, aim: -0.1, ph: 0, spd: 0, boost: false, lamp: true, t: 0, breath: 50, exh: 0, lampWas: false },
    bubbles: [], fish: [], events: [], rnd, frame: 0 };
  SCHOOLS.forEach((sc, k) => { const b = sc.box; for (let i = 0; i < sc.n; i++) { const a = rnd() * 6.283;
    s.fish.push({ k, x: b[0] + (b[1] - b[0]) * (0.3 + rnd() * 0.4), y: b[2] + (b[3] - b[2]) * (0.3 + rnd() * 0.4), d: b[4] + (b[5] - b[4]) * rnd(), vx: Math.cos(a), vy: Math.sin(a) * 0.3, vd: 0, ph: rnd() * 6.283, sz: 0.85 + rnd() * 0.4, fear: 0 }); } });
  return s;
}
function hitBody(x,y){
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)if(solid(x+6*i,y+7*j))return true;
  return false;
}
function bubble(s, x, y, big) { if (s.bubbles.length > 110) return; const r = s.rnd; s.bubbles.push({ x: x + (r() - 0.5) * 3, y, vx: (r() - 0.5) * 0.4, vy: 0.25 + r() * 0.2, r: big ? (r() < 0.3 ? 3 : 2) : (r() < 0.25 ? 2 : 1), w: r() * 6.283, life: 520 }); }

function step(s, inp, night=0, life=null) {
  const p = s.p; p.t++; s.frame++;
  let ax = inp.ax !== undefined ? inp.ax : (inp.right ? 1 : 0) - (inp.left ? 1 : 0), ay = inp.ay !== undefined ? inp.ay : (inp.up ? 1 : 0) - (inp.down ? 1 : 0);
  const m = Math.hypot(ax, ay); if (m > 1) { ax /= m; ay /= m; }
  p.boost = !!inp.boost && m > 0.15;
  const acc = p.boost ? 0.17 : 0.1;                       // 慣性：加速して、水の抵抗で減速する（終速は 約1.6、ブーストで 約2.7）
  p.vx = (p.vx + ax * acc) * 0.94; p.vy = (p.vy + ay * acc) * 0.94;
  if (Math.abs(ax) > 0.2) p.face = ax > 0 ? 1 : -1;
  const nx = p.x + p.vx; if (hitBody(nx, p.y)) p.vx = 0; else p.x = nx;
  let ny = p.y + p.vy; if (ny > TOP) { ny = TOP; p.vy = Math.min(p.vy, 0); } if (hitBody(p.x, ny)) p.vy = 0; else p.y = ny;
  if (inp.lamp && !p.lampWas) { p.lamp = !p.lamp; s.events.push({ t: 'lamp', on: p.lamp }); } p.lampWas = !!inp.lamp;
  p.spd = Math.hypot(p.vx, p.vy);
  // 体の傾き（0 = 立ち泳ぎ、π/2 = 水平、それ以上 = 頭が下）と、ライトの向き（進む向きへ遅れて付いていく）
  let tl = 0.3, ta = -0.14;
  if (p.spd > 0.25) { const el = Math.atan2(p.vy, Math.abs(p.vx)); tl = clamp((Math.PI / 2 - el) * 0.9, 0.06, 2.45); ta = el * 0.8; }
  p.lean += (tl - p.lean) * 0.1; p.aim += (ta - p.aim) * 0.08; p.ph += 0.05 + p.spd * 0.2;
  // 息の泡（一定の間隔でまとめて吐く）と、ブースト中のフィンの泡
  const hx = p.x + p.face * Math.sin(p.lean) * 15, hy = p.y + Math.cos(p.lean) * 15;
  if (--p.breath <= 0) { p.breath = 150 + (s.rnd() * 70 | 0); p.exh = 20; s.events.push({ t: 'exhale' }); }
  if (p.exh > 0) { p.exh--; if (p.exh % 3 === 0) bubble(s, hx + p.face * 3, hy - 1, true); }
  if (p.boost && p.t % 4 === 0) bubble(s, p.x - p.face * Math.sin(p.lean) * 14, p.y - Math.cos(p.lean) * 14, false);
  for (let i = s.bubbles.length - 1; i >= 0; i--) { const b = s.bubbles[i]; b.vy = Math.min(b.vy + 0.02, 0.65 + b.r * 0.22); b.vx *= 0.95; b.x += b.vx + Math.sin(p.t * 0.16 + b.w) * 0.22; b.y += b.vy;
    if (--b.life <= 0 || b.y > -1.5 || solid(b.x, b.y + 1)) s.bubbles.splice(i, 1); }
  // 魚の群れ：近くの仲間に寄る・向きを合わせる・ぶつからない。箱から出たら戻る。ダイバーから逃げる
  const F = s.fish;
  for (const sc of SCHOOLS) sc.cx = sc.cy = sc.cd = sc.ax = sc.ay = sc.c = 0;
  for (const f of F) { const sc = SCHOOLS[f.k]; sc.cx += f.x; sc.cy += f.y; sc.cd += f.d; sc.ax += f.vx; sc.ay += f.vy; sc.c++; }
  for (const sc of SCHOOLS) { sc.cx /= sc.c; sc.cy /= sc.c; sc.cd /= sc.c; sc.ax /= sc.c; sc.ay /= sc.c;
    sc.wx = (sc.box[0] + sc.box[1]) / 2 + Math.sin(p.t * 0.0041 + sc.n) * (sc.box[1] - sc.box[0]) * 0.36; sc.wy = (sc.box[2] + sc.box[3]) / 2 + Math.sin(p.t * 0.0067 + sc.n * 2) * (sc.box[3] - sc.box[2]) * 0.3; }
  for (let i = 0; i < F.length; i++) { const f = F[i], sc = SCHOOLS[f.k], b = sc.box;
    // Rise to feed in the nocturnal plankton layer. Steering and the
    // diver response remain active rather than teleporting the school.
    const targetY=sc.wy+night*(f.k===0?42:18);
    let fx = (sc.cx - f.x) * 0.0016 + (sc.ax - f.vx) * 0.04 + (sc.wx - f.x) * 0.0012, fy = (sc.cy - f.y) * 0.0022 + (sc.ay - f.vy) * 0.04 + (targetY - f.y) * 0.0014, fd = (sc.cd - f.d) * 0.001;
    for (let j = (i * 7) % 3; j < F.length; j += 3) { const g = F[j]; if (g === f || g.k !== f.k) continue; const dx = f.x - g.x, dy = f.y - g.y, dd = (f.d - g.d) * 0.5, q = dx * dx + dy * dy + dd * dd; if (q < 110 && q > 0.01) { const k = 0.5 / q; fx += dx * k; fy += dy * k; fd += dd * k; } }
    if (f.x < b[0]) fx += 0.05; if (f.x > b[1]) fx -= 0.05; if (f.y < b[2]) fy += 0.05; if (f.y > b[3]) fy -= 0.05; if (f.d < b[4]) fd += 0.03; if (f.d > b[5]) fd -= 0.03;
    const px = f.x - p.x, py = f.y - p.y, pq = px * px + py * py + f.d * f.d * 0.6;
    if (pq < 3600) { const k = (1 - pq / 3600) * 0.34 / (Math.sqrt(pq) + 1); fx += px * k * 6; fy += py * k * 6; fd += (f.d >= 0 ? 1 : -1) * k * 2; f.fear = 1; } else f.fear *= 0.97;
    if(life){
      const push=life.danger(f.x,f.y);
      if(push>0){
        fx+=push*(f.x<life.origin.x?-.16:.16);
        fy+=push*(f.y<life.head.y?-.13:.13);
        f.fear=Math.max(f.fear,push);
      }
    }
    f.vx += fx; f.vy += fy; f.vd = (f.vd + fd) * 0.93;
    const sp = Math.hypot(f.vx, f.vy), lo = 0.55, hi = 1.15 + f.fear * 1.5; if (sp > hi) { f.vx *= hi / sp; f.vy *= hi / sp; } else if (sp < lo) { f.vx *= lo / (sp + 0.001); f.vy *= lo / (sp + 0.001); if (sp < 0.01) f.vx = lo; }
    f.vy *= 0.985;
    if (f.d < 26 && solid(f.x + f.vx * 8, f.y)) f.vx = -f.vx * 0.7; if (f.d < 26 && solid(f.x, f.y + f.vy * 8)) f.vy = -f.vy * 0.7;
    f.x += f.vx; f.y += f.vy; f.d += f.vd; if (f.y > -8) { f.y = -8; f.vy = -Math.abs(f.vy); }
    f.ph += 0.2 + sp * 0.35; }
}
G.DiveSim = { create, step, fieldUV, solid, hitBody, terrain, inCave, inBasin, inVents, inGeode, inWreck, inAbyss, decks, steel, basinFloor, basinRoof, flowWindow, floorDepth, roof, floorAt, WORLD, DEEP, STEP, FLOW_W, FLOW_H, L, R, ROW, ROWS, SEABED, TOP, ZONES, zoneAt, SCHOOLS, M_PER_UNIT, hash, vn, mulberry };
})(typeof globalThis !== 'undefined' ? globalThis : this);
