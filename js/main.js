// 深海ルック試作：描画の段取り、後処理、入力、進行。night-street の js/main.js を土台に、水の中に合わせて組み替えたもの。
// 1コマの流れ：影（ライトの1灯）→ 舞台（低解像度＋奥行き。粒と泡も一緒）→ もやと光（別の絵）→ にじみ・ぼかし → 画面の解像度で合成（ここで水のゆらぎを掛ける）。
(function () {
'use strict';
const VERSION = 'v0.20.0';
const Z = DiveSim, AU = window.DiveAudio;
const $ = id => document.getElementById(id), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const frame = $('frame'), canvas = $('c');
let sim = Z.create();
const A = Diver.mkActor(); Diver.step(A, sim.p);

// 演出の入切（保存しない）
let paused=false, redraw=true;
const FX = {old:false,prior:false,life:true,abyss:true,wreck:true,shoal:true,moon:true,vents:true,garden:true,wake:true,whale:true,strata:true,bio:true,glass:true,optics:true,diffuseBell:true,drift:true,rift:true,crest:true,swell:true,art:true,scatter:true,absorb:true,refract:true,film:true,fine:!matchMedia('(pointer:coarse)').matches, flow:true, on: true, shadow: true, rim: true, atmo: true, caus: true, snow: true, wob: true, bloom: true, dof: true, grade: true, hud: true, ok: true };
const FXKEYS = [['on', '演出ぜんぶ'],
  ['life','生き物同士の反応と夜渡り'],['abyss','星環竜と光の伝播'],['wreck','灯籠ダコと沈没船の応答'],['shoal','星織イワシの群れ（9）'],['moon','月虹オウムガイと結晶の共鳴（E）'],['vents','黒煙と熱の屈折（X）'],['garden','海底の水流反応（U）'],['whale','星鯨（K）'],['wake','尾びれの水流と航跡（Y）'],['strata','岩の地層・砂・接地陰影（N）'],['bio','生物の動的照明（I）'],['glass','巨大クラゲの立体化（J）'],['optics','傘の屈折と透過（T）'],['diffuseBell','傘の内部散乱'],['drift','触手の流体追従'],
   ['swell','波の立体化・鏡像'],['rift','薄明層の裂け目'],['crest','波頭の透過光・気泡'],['art','深海の光彩'], ['scatter','体積散乱・ライトの影'], ['fine','散乱の高精度化（12 → 28）'],
  ['absorb','水中の色吸収'],['refract','水流と光波の屈折'],['film','トーンマップと自動露出'],['flow','発光流体・遊泳粒子'], ['atmo', '光の筋・もや・光の輪'], ['caus', 'コースティクス（光の網）'], ['snow', 'マリンスノー・泡'], ['wob', '水のゆらぎ'], ['shadow','影（灯・クラゲ）'], ['rim', 'キャラの縁の光'],
  ['bloom', 'ブルーム'], ['dof', '被写界深度（遠景をぼかす）'], ['grade', '色調整・ビネット・粒'], ];
const on = k => FX.on && FX[k];
let SEE = 2;                       // 主人公の見え方（0=素のまま 〜 4）。night-street と同じつまみ
const SEENAME = ['0（素のまま）', '1', '2', '3', '4（強め）'];

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' }); } catch (e) { FX.ok = false; }
if (!FX.ok) { if (window.__bootFail) window.__bootFail('この環境では WebGL が使えないため、表示できません。'); $('bootReload').hidden = true; return; }
renderer.setPixelRatio(1); renderer.autoClear = false;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.BasicShadowMap;     // 影は硬い縁のまま（ドットに合う）
const gl = renderer.getContext();
const HALF = renderer.capabilities.isWebGL2 && !!gl.getExtension('EXT_color_buffer_float');

const bio=createBioLight(THREE);
const S = Stage.build(THREE,bio), scene = S.scene, SU = S.SU;
const F = Fx.build(THREE, S, Diver, Z), U = F.U;
const query=new URLSearchParams(location.search),hourArg=query.get('hour');
const fixedHour=hourArg!==null&&hourArg.trim()!==''&&Number.isFinite(+hourArg)&&+hourArg>=0&&+hourArg<=24;
const day=SeaTime.create(fixedHour?+hourArg*60:720,fixedHour?'fixed':'auto');
day.rate(query.get('cycle'));
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let noFlash=reduced||query.get('lightning')==='off';
try{noFlash||=localStorage.getItem('lumen-drift.lightning')==='off';}catch(_){}
const weather=SeaWeather.create(query.get('weather'),!noFlash);
const tide=LivingSea.create(query.get('tide')||(location.hash==='#life'?'hunt':location.hash==='#tide'?'voyage':null),reduced);
const life=DeepLife.create(tide);
const lifeStart=location.hash==='#life';
const vista={x:277,y:-733};
let tideView=false,tideFocus=0;
const sky=createOceanSky(THREE,S,U,Z);
function syncDay(){
  day.enable(FX.on&&!FX.prior&&!FX.old);
  weather.enable(day.light.enabled);
}
const camera = new THREE.PerspectiveCamera(46, 2, 10, 5000);
const CAMD = 250, NEAR = 10, FAR = 5000;      // 遊ぶ面までの距離
camera.matrixAutoUpdate = true;

// ---- 描画先と、後処理のシェーダー ----
let W = 0, H = 0, FS = 1, RT = null, HOR = 0;
const TYPE = HALF ? THREE.HalfFloatType : THREE.UnsignedByteType;
function mkRT(w, h, depth) { const o = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, type: TYPE, format: THREE.RGBAFormat, depthBuffer: !!depth, stencilBuffer: false };
  const t = new THREE.WebGLRenderTarget(w, h, o); if (depth === 2) { t.depthTexture = new THREE.DepthTexture(w, h); t.depthTexture.type = THREE.UnsignedIntType; t.depthTexture.minFilter = t.depthTexture.magFilter = THREE.NearestFilter; } return t; }
const quadScene = new THREE.Scene(), quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null); quad.frustumCulled = false; quadScene.add(quad);
const PVS = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const flowRect={value:new THREE.Vector4(0,0,1,1)};
const pmat = (fs, u) => new THREE.ShaderMaterial({ vertexShader: PVS, fragmentShader: fs, uniforms: Object.assign(u,{flowRect}), depthTest: false, depthWrite: false });
const mBlur = pmat('varying vec2 v; uniform sampler2D t; uniform vec2 d; void main(){ vec3 c = texture2D(t, v).rgb * 0.227; c += (texture2D(t, v + d * 1.385).rgb + texture2D(t, v - d * 1.385).rgb) * 0.316; c += (texture2D(t, v + d * 3.231).rgb + texture2D(t, v - d * 3.231).rgb) * 0.0703; gl_FragColor = vec4(c, 1.0); }',
  { t: { value: null }, d: { value: new THREE.Vector2() } });
const mBright = pmat('varying vec2 v; uniform sampler2D t, ta, jelly; uniform bool showBell; uniform float uA; void main(){ vec3 c = texture2D(t, v).rgb + texture2D(ta, v).rgb * uA * 0.5; if(showBell)c+=texture2D(jelly,v).rgb*1.24; float l = max(c.r, max(c.g, c.b)); c *= smoothstep(0.8, 1.5, l); gl_FragColor = vec4(min(c, vec3(6.0)), 1.0); }',
  { t: { value: null }, ta: { value: null }, uA: { value: 1 },jelly:{value:null},showBell:{value:false} });
const cave=createGrotto(THREE,S,Z);
let arrived=0,encounter=false,call=null,voiceAt=-10;
function visitBasin(){
  const inside=Z.inBasin(sim.p);
  if(inside!==encounter){
    encounter=inside;call=null;
    watching=bottomView=schoolView=false;schoolFocus=bottomFocus=focus=0;
  }
}
const fullFlow=query.has('fullFlow');
const current=HALF?spawnCurrent(THREE,renderer,Z,scene,flowRect,fullFlow):null;
const wake=current?createWake(THREE,S,Z,flowRect,pmat,pass):null;
const garden=S.garden=createGarden(THREE,S,Z,flowRect,pmat,pass,!!current);
const procession=createProcession(THREE,S,Z,flowRect,tide);
const nocturne=createNocturne(THREE,S,Z,life);
const lanterns=createLanterns(THREE,S,Z,life,flowRect);
const school=createShoal(THREE,S,Z,flowRect);
const whale=createWhale(THREE,S,Z,wake);
const vents=createVents(THREE,S,Z,flowRect);
const geode=createGeode(THREE,S,Z,flowRect);
const wreck=createWreck(THREE,S,Z,flowRect);
const abyss=createAbyss(THREE,S,Z);
const bells=medusae(THREE,scene,flowRect);
const glassOn=()=>on('glass')&&!FX.old&&!FX.prior;
const riftOn=()=>on('rift')&&!FX.old&&!FX.prior;
let contact=null,lastEcho=-10,coralAt=Infinity;
let pulseAt=-10, center=new THREE.Vector2(), activeStir=null;
const rift=createRift(THREE,S);
const swell=createSwell(THREE,scene,SU);
const glass=glassMedusa(THREE,pmat,mkRT,pass,SU.seaLife,SU.storm);
const water=waterLight(THREE,pmat,mkRT,pass,U.tNoise,bio,SU);
const mFinal = pmat(`varying vec2 v;
${Z.fieldUV}
uniform vec2 base,beacon,ring;
uniform vec4 visitor,footprint;
uniform float alarm;
uniform bool newWater,art,showBell;
${vents.optics}
uniform sampler2D jelly,bellMap;
uniform bool through;
uniform vec4 effects;
uniform sampler2D fogMap,meter;
vec3 filmic(vec3 x){
  x=max(vec3(0.),x);
  // Luminance shoulder above mid grey, then compress individual peaks.
  float l=dot(x,vec3(.21,.72,.07));
  x*=1.16/(1.+.56*l);
  vec3 hot=max(vec3(0.),x-.57);
  return min(x,vec3(.57))+.43*(1.-exp(-hot/.43));
}
uniform sampler2D ink,velocity;
uniform float age,fluid,zoom;
uniform vec3 answer;
uniform vec4 photo,seaLife,storm;

  uniform sampler2D tScene, tBlur, tAtmo, tB1, tB2, tDepth, tNoise; uniform vec2 uLow, uSeed; uniform vec4 uOn; uniform float uNear, uFar, uPlay, uWob, uT, uVig;
  float distAt(vec2 q){ float z = texture2D(tDepth, q).x * 2.0 - 1.0; return 2.0 * uNear * uFar / (uFar + uNear - z * (uFar - uNear)) - uPlay; }
  void main(){
    vec2 uv0 = (floor(v * uLow) + 0.5) / uLow;                    // 低解像度の絵は、画素の中心で読む（くっきり拡大）
    // 水のゆらぎ：読む位置を、行ごと・列ごとに少しずらす。遊ぶ面はほぼ動かさず、奥ほど大きくゆらす
    float wk = uWob * clamp(distAt(uv0) / 170.0 + 0.1, 0.1, 1.0);
    vec2 off = vec2(sin(uv0.y * uLow.y * 0.21 + uT * 1.7), sin(uv0.x * uLow.x * 0.11 + uT * 1.3) * 0.6) * wk * 1.25 / uLow;
    vec2 world=base+(v-.5)*uLow/zoom;
    vec2 qf=swimUV(world);
    float r=length(world-ring);
    if(newWater && effects.z>.5){
      vec2 bend=vec2(0.);
      if(fluid>.5){
        vec2 h=vec2(${.5/Z.FLOW_W},${.5/Z.FLOW_H})/flowRect.zw;
        vec2 slope=vec2(texture2D(ink,qf+vec2(h.x,0.)).r-texture2D(ink,qf-vec2(h.x,0.)).r,
                        texture2D(ink,qf+vec2(0.,h.y)).r-texture2D(ink,qf-vec2(0.,h.y)).r);
        bend=clamp(.026*texture2D(velocity,qf).xy-2.6*slope,vec2(-3.),vec2(3.));
      }
      bend+=2.6*(world-ring)/max(1.,r)*exp(-abs(r-125.*age)*.12)*max(0.,1.-age*.56);
      vec2 more=bend*smoothstep(3.,40.,distAt(uv0))/uLow;
      if(distAt(uv0+off+more)>3.)off+=more;
    }
    if(hotWater && effects.z>.5 && newWater && distAt(uv0)>6.){
      vec2 shift=heatShift(world,base,uT,tNoise)*zoom/uLow;
      if(distAt(uv0+off+shift)>6.)off+=shift;
    }
    vec2 jellyUV=v+off*.18;
    float path=0.;
    if(through){
      vec4 lens=texture2D(bellMap,jellyUV);
      // Never pull a nearer silhouette into the sampled water behind the bell.
      if(lens.a>0. && distAt(uv0+off)>60.){
        vec2 bend=clamp(lens.rg-.5*lens.a,-.3,.3)*32.*zoom/uLow;
        vec2 q=uv0+off+bend;
        if(all(greaterThan(q,vec2(0.)))&&all(lessThan(q,vec2(1.)))&&distAt(q)>60.)off+=bend;
        path=2.*lens.b;
      }
    }
    vec2 uvs = (floor((uv0 + off) * uLow) + 0.5) / uLow, vv = v + off;
    vec4 sampleScene = texture2D(tScene, uvs);
    vec3 c=sampleScene.rgb;
    float D = distAt(uvs), coc = uOn.z * clamp((D - 110.0) / 480.0, 0.0, 0.92);
    // Opaque wave sheet marks its pixels in alpha. Keep fine glints in focus.
    if(abs(sampleScene.a-.312)<.004) coc*=.36;
    if(photo.w>.5){
      // Near and far blur around the chosen plane, with a sharp central band.
      float scatter=abs(D-photo.x)/max(75.,D+uPlay)*photo.y;
      coc=smoothstep(.006,.61,scatter);
    }
    c = mix(c, texture2D(tBlur, vv).rgb, coc);
    float oc=smoothstep(-5.,5.,D);
    // Project the occluder along the light shafts. Their penumbra grows
    // with depth. Preserve the lamp and diver on the foreground plane.
    float umbra=0.,silence=0.;
    if(visitor.w>0.||alarm>0.){
      vec2 local=(world-footprint.xy)/footprint.z;
      silence=alarm*(1.-smoothstep(219.,370.,length(local)));
      float down=(visitor.y-world.y)/footprint.z;
      float x=((world.x-visitor.x)/footprint.z+down*(.38+.24*seaLife.x-.63*seaLife.y-.18*seaLife.z))*visitor.z;
      float blur=13.+max(0.,down)*.22;
      umbra=visitor.w*smoothstep(-24.,16.,down)*(1.-smoothstep(203.,365.,down))*
        smoothstep(-footprint.w-blur,-footprint.w+blur,x)*(1.-smoothstep(28.-blur,28.+blur,x));
    }
    if(newWater){
      float deep=smoothstep(140.,670.,-world.y);
      vec3 atmosphere=texture2D(tAtmo,vv).rgb*uOn.y;
      vec3 glow=(texture2D(tB1,vv).rgb*.38+texture2D(tB2,vv).rgb*.5)*uOn.x;
      atmosphere*=1.-.88*umbra;
      c+=glow+atmosphere*mix(1.,.54,effects.x);
      c*=1.+.33*deep*smoothstep(.11,.72,max(c.r,max(c.g,c.b)));
      if(effects.y>.5){
        float path=clamp((D+42.)/380.,0.,1.6);
        vec3 ext=vec3(.98,.36,.19)*path*(.75+.4*deep);
        vec3 trans=exp(-ext);
        // Let the scarlet and gold light survive the last few metres.
        trans=mix(trans,vec3(1.),(.26*seaLife.x+.45*seaLife.y)*(1.-deep));
        // Translucent emissive surfaces do not write depth. Keep them out of the far fog.
        trans=mix(trans,vec3(1.),.87*smoothstep(.24,1.1,max(c.r,max(c.g,c.b))));
        c=c*trans+(1.-trans)*mix(vec3(.012,.18,.34)*(1.-.78*seaLife.z-.25*seaLife.y),vec3(.005,.051,.13),deep);
      }
      if(effects.x>.5){
        vec2 d=.57/uLow;
        vec3 mist=texture2D(fogMap,v).rgb*.4;
        mist+=.15*(texture2D(fogMap,v+d).rgb+texture2D(fogMap,v-d).rgb+
                   texture2D(fogMap,v+vec2(-d.x,d.y)).rgb+texture2D(fogMap,v+vec2(d.x,-d.y)).rgb);
        c+=mist*mix(.34,1.,oc);
      }
    }else{
    c += texture2D(tAtmo, vv).rgb * uOn.y;                        // もやと光は、なめらかなまま重ねる
    c += (texture2D(tB1, vv).rgb * 0.5 + texture2D(tB2, vv).rgb * 0.75) * uOn.x;
    float deep=smoothstep(150.,750.,-world.y);
    c*=mix(vec3(.62,.73,.82),vec3(.87,1.,1.07),deep);
    vec2 b=world-beacon;
    float light=exp(-dot(b,b)*.00014);

    c+=vec3(.008,.14,.255)*light*deep*oc;
    float shafts=pow(.5+.5*sin((world.x-world.y*.35)*.11+sin(world.x*.018+uT*.4)+uT*.28),3.);
    c+=vec3(.012,.14,.21)*(shafts+.14)*smoothstep(.04,1.,v.y)*deep*oc;
    }
    if(fluid>.5){
      float a=texture2D(ink,qf).r;
      float sp=length(texture2D(velocity,qf).xy);
      float edge=length(vec2(dFdx(a),dFdy(a)))*10.;
      float dens=1.-exp(-a*.63);
      vec3 tint=mix(vec3(.015,.64,1.),vec3(.06,1.,.77),smoothstep(1.,38.,sp));
      c+=tint*(dens*.48+min(edge,.38)*.64+min(sp*.002,.095))*(.36+.64*oc);
      c+=vec3(1.,.39,.1)*smoothstep(.48,.98,dens)*.5;
    }
    c+=vec3(.14,.88,1.)*smoothstep(-12.,0.,D)*exp(-abs(r-125.*age)*.68)*max(0.,1.-age*.56)*.8;
    if(answer.z>0. && answer.z<1.66){
      vec2 delta=world-answer.xy;
      float speed=answer.x>2500.?159.:79.;
      float edge=length(delta)-answer.z*speed;
      float fade=smoothstep(0.,.23,answer.z)*(1.-smoothstep(.42,1.66,answer.z));
      float pattern=texture2D(tNoise,delta*.011+uT*.044).r;
      float echo=exp(-abs(edge)*.38)+.42*exp(-abs(edge+6.)*.74);
      c+=vec3(.86,.56,.18)*echo*fade*oc*(.19+.72*pattern);
    }
    // Directional accents deliberately retain colour outside the physical extinction model.
    if(art && world.y < -540.){
      float depth=smoothstep(540.,730.,-world.y);
      float x=world.x-(.38+.24*seaLife.x-.63*seaLife.y-.18*seaLife.z)*(world.y+870.)+3.*sin(world.y*.033+uT*.52);
      float tex=texture2D(tNoise,vec2(x*.0028+uT*.004,world.y*.00067)).b;
      float band=exp(-pow(abs((x-222.)/24.),2.))+.76*exp(-pow(abs((x-281.)/10.),2.))
                 +.54*exp(-pow(abs((x-376.)/16.),2.));
      float f=band*(.47+tex*.9)*smoothstep(-965.,-730.,world.y)*oc;
      vec3 raw=texture2D(tScene,uvs).rgb;
      float hot=smoothstep(.19,.95,max(raw.r,max(raw.g,raw.b)));
      c*=mix(vec3(1.),mix(vec3(.78,.91,.81),vec3(1.62,1.41,1.26),hot),depth);
      vec3 veil=mix(vec3(.036,.246,.46),vec3(.42,.14,.13),seaLife.y);
      veil=mix(veil,vec3(.14,.06,.4),seaLife.z);
      veil=veil*(1.-.52*storm.x)+vec3(.26,.58,1.3)*storm.w;
      c+=depth*(veil*f*(1.-.96*umbra)+raw*vec3(.28,.18,.2)*hot);
      vec2 lamp=world-base-(vec2(340.,-961.)-base)*(250./292.);
      float halo=exp(-length(lamp)*.072);
      float flare=exp(-abs(lamp.x)*.072-abs(lamp.y)*1.02);
      c+=vec3(1.25,.58,.11)*(halo*.74+flare*.41)*oc;
      c+=vec3(1.58,.94,.28)*exp(-dot(lamp,lamp)*.17);
      c+=vec3(.27,.026,.19)*exp(-abs(world.y+990.)*.022)*oc;
    }
    if(silence>0.||umbra>0.){
      float sceneDepth=smoothstep(2.,42.,D);
      c*=mix(vec3(1.),vec3(.17,.24,.43),silence*(1.-.81*visitor.w)*(.58+.42*sceneDepth));
      c*=1.-vec3(.41,.50,.45)*umbra*(.26+.74*sceneDepth);
    }
    if(showBell){
      vec4 creature=texture2D(jelly,jellyUV);
      // The translucent bell never writes into the opaque scene's depth.
      // Sample its premultiplied colour AND coverage, so strands can soften
      // independently of the rock behind them without dark fringes.
      if(photo.w>.5){
        float falloff=smoothstep(.006,.61,abs(66.-photo.x)*photo.y/316.);
        if(falloff>.02){
          vec2 d=max(uLow.x,uLow.y)*.0046*falloff/uLow;
          vec4 soft=creature*2.;
          for(int k=0;k<12;k++){
            float a=float(k)*2.39996323;
            soft+=texture2D(jelly,jellyUV+d*sqrt((float(k)+.5)/12.)*vec2(cos(a),sin(a)));
          }
          creature=mix(creature,soft/14.,falloff);
        }
      }
      if(path>0.)c*=exp(-vec3(.58,.26,.10)*path);
      c=c*(1.-creature.a)+creature.rgb;
    }
    if(seaLife.w>.5){
      float waterline=1.-smoothstep(190.,690.,-world.y);
      // Preserve adaptation and the warmth of the diver's lamp after dusk.
      c*=1.-(.25*seaLife.z+.115*seaLife.y)*waterline;
    }
    if(photo.w>.5)c*=photo.z;
    if(newWater && effects.w>.5){
      float exposure=texture2D(meter,vec2(.5)).r*2.;
      c=filmic(c*exposure);
    }else{
    c = max(c, vec3(0.0)); vec3 hi = 0.72 + 0.28 * (1.0 - exp(-(c - 0.72) * 2.6)); c = mix(c, hi, step(0.72, c));
    }
    if (uOn.w > 0.5) {
      float l = dot(c, vec3(0.3, 0.59, 0.11));
      c = mix(vec3(l), c, 1.12); c = mix(c, c * c * (3.0 - 2.0 * c), 0.4);
      c *= mix(vec3(0.9, 1.0, 1.12), vec3(1.04, 1.0, 0.96), smoothstep(0.0, 0.55, l));
      vec2 q = (v - 0.5) * vec2(1.15, 1.0); c *= 1.0 - uVig * smoothstep(0.3, 1.0, length(q) * 1.2);
      c += (texture2D(tNoise, uv0 * uLow / 128.0 + uSeed).g - 0.5) * 0.035;
    }
    gl_FragColor = vec4(c, 1.0);
  }`, { visitor:{value:new THREE.Vector4()},footprint:{value:new THREE.Vector4()},alarm:{value:0},base:{value:new THREE.Vector2()},beacon:{value:new THREE.Vector2()},ring:{value:center},zoom:{value:1},answer:{value:new THREE.Vector3(0,0,-10)},age:{value:10},ink:{value:null},velocity:{value:null},fluid:{value:0},tScene: { value: null }, tBlur: { value: null }, tAtmo: { value: null }, tB1: { value: null }, tB2: { value: null }, tDepth: { value: null }, tNoise: U.tNoise,
  storm:SU.storm,seaLife:SU.seaLife,photo:{value:new THREE.Vector4(0,0,1,0)},uLow: { value: new THREE.Vector2() }, uSeed: { value: new THREE.Vector2() }, uOn: { value: new THREE.Vector4(1, 1, 1, 1) }, uNear: { value: NEAR }, uFar: { value: FAR }, uPlay: { value: CAMD }, uWob: { value: 1 }, uT: { value: 0 }, uVig: { value: 0.4 } });
Object.assign(mFinal.uniforms,water.uniforms,vents.lens,{bellMap:{value:null},through:{value:false},jelly:mBright.uniforms.jelly,showBell:mBright.uniforms.showBell,art:{value:true}});
function pass(mat, target) { quad.material = mat; renderer.setRenderTarget(target); renderer.render(quadScene, quadCam); }
function blur(src, tmp, dst, r) { mBlur.uniforms.t.value = src.texture; mBlur.uniforms.d.value.set(r / src.width, 0); pass(mBlur, tmp); mBlur.uniforms.t.value = tmp.texture; mBlur.uniforms.d.value.set(0, r / tmp.height); pass(mBlur, dst); }

function alloc() {
  redraw=true;
  releaseTargets(RT);
  const h2 = [Math.max(2, W >> 1), Math.max(2, H >> 1)], h4 = [Math.max(2, W >> 2), Math.max(2, H >> 2)];
  RT = { mirror:mkRT(W,H,1),mist:mkRT(W,H,0), scene: mkRT(W, H, 2), atmo: mkRT(W, H, 0), a: mkRT(W, H, 0), b: mkRT(W, H, 0), b1a: mkRT(h2[0], h2[1], 0), b1b: mkRT(h2[0], h2[1], 0), b2a: mkRT(h4[0], h4[1], 0), b2b: mkRT(h4[0], h4[1], 0) };
  bindScene();
  // 水平なカメラ。視線の高さは画面のまん中（上下どちらへも泳ぐので、night-street のように下へ寄せない）。遊ぶ面では 1 単位 = 1 画素
  lens(zoom);

}
function lens(value){
  zoom=value;
  mFinal.uniforms.zoom.value=zoom;
  const hor = HOR = Math.round(H * 0.5), k = NEAR / (CAMD*zoom);
  camera.projectionMatrix.makePerspective(-W / 2 * k, W / 2 * k, (H - hor) * k, -hor * k, NEAR, FAR); camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
}
let isTouch = matchMedia('(pointer:coarse)').matches;
function layout() {
  if(studio.active)return;
  const fw = frame.clientWidth, fh = frame.clientHeight; if (!fw || !fh) return;
  const band = fh / fw > 1.25, bh = band ? Math.round(fh*.48) : fh, dpr = window.devicePixelRatio || 1;
  const f = Math.max(1, Math.round(bh * dpr / 216)), nw = clamp(Math.ceil(fw * dpr / f), 160, 720), nh = clamp(Math.ceil(bh * dpr / f), 120, 300);
  $('view').style.height = bh + 'px'; frame.classList.toggle('band', band);
  let fs = f; while (fs > 1 && nw * nh * fs * fs > 2.6e6) fs--;          // 画面に出す絵の画素数の上限
  const cssW = (nw * f / dpr) + 'px';
  if (RT && nw === W && nh === H && fs === FS && canvas.style.width === cssW) { measureButtons(); hud.resize(); return; }
  W = nw; H = nh; FS = fs; renderer.setSize(W * FS, H * FS, false); canvas.style.width = cssW; canvas.style.height = (H * f / dpr) + 'px';
  alloc(); measureButtons(); resetRate(); hud.resize();
}

// ---- HUD ----
const hud = Hud.build({ canvas: $('hud'), frame, compact: () => frame.clientHeight < 520 || frame.clientWidth < 560,
  top: () => frame.classList.contains('band') ? $('view').clientHeight + 10 : (frame.clientHeight < 520 ? 8 : 14),      // 縦持ちでは、絵の下の空いた所へ出す（左上の版の表示・右上のボタンと重なるため）
  zones: Z.ZONES.map(z => ({ name: z.name, en: z.en, from: Math.round(-z.y * Z.M_PER_UNIT) + ' m 〜' })) });

// ---- 進行 ----
let watching=false, bottomView=false, bottomFocus=0, focus=0, zoom=1;
let schoolView=false,schoolFocus=0;
function watchSchool(){
  if(!encounter)return;
  if(paused)hold();
  bottomView=watching=false;schoolView=!schoolView;
  if(schoolView&&!on('shoal')){FX.on=FX.shoal=true;fxUI();}
}
$('school').onclick=watchSchool;
function watch(){
  tideView=false;
  if(zoneWas!==2)return;
  if(paused)hold();
  abyss.cancelCamera();schoolView=bottomView=false;watching=!watching;
}
$('watch').onclick=watch;
function lookDown(){
  if(!encounter&&!Z.inAbyss(sim.p))return;
  tideView=false;
  abyss.cancelCamera();
  if(paused)hold();
  schoolView=watching=false;bottomView=!bottomView;
}
$('seabed').onclick=lookDown;
const cam = { x: sim.p.x, y: sim.p.y };
let ext = null, tSec = 0, lampI = 0, zoneWas = 0;
function camClamp() { const lo = Math.min(330, W / 2 - 90), hi = Math.max(330, S.WORLD - W / 2 + 90); cam.x = clamp(cam.x, lo, hi); cam.y = clamp(cam.y, Z.SEABED + H / 2 - 44, -(H / 2 - 30)); }
// On narrow screens, leave enough space to the right to see the bell
// when the player looks toward it. Return to normal framing on departure.
function trackX(p){
  const target=p.x+p.face*W*.05+p.vx*12;
  if(Z.inAbyss(p))return target+(86-W*.05)*clamp(1-Math.abs(p.x-4912)/176,0,1);
  if(Z.inWreck(p))return target+83*clamp(1-Math.abs(p.x-3776)/144,0,1);
  if(Z.inGeode(p))return target+88*clamp(1-Math.abs(p.x-2920)/145,0,1);
  if(Z.inVents(p))return target+54*clamp(1-Math.abs(p.x-2222)/110,0,1);
  if(Z.inBasin(p))return target+Math.min(84,Math.max(76,W*.27))*clamp(1-Math.abs(p.x-1450)/105,0,1);
  if(Z.inCave(p))return target+Math.max(0,50-W*.11)*clamp(1-Math.abs(p.x-901)/54,0,1);
  if(p.face<0||W>=282)return target;
  const interest=clamp((153-Math.abs(p.y+870))/65,0,1)*clamp((160-Math.abs(p.x-420))/45,0,1);
  const limit=p.x+W*.5-32;
  return target+(Math.max(target,Math.min(limit,424-(W*.5-55)*1.26))-target)*interest;
}
function tick() {
  syncDay();day.step(1/60);
  if(weather.step())AU?.event({t:'thunder',depth:-sim.p.y*Z.M_PER_UNIT});
  tide.step(tide.hunt&&!FX.life?null:AU,day.light.enabled,zoneWas===2&&FX.life);
  if(life.enabled)life.sample(day.light.enabled&&FX.life,camera.position,W/zoom,H/zoom);
  life.tick(AU);
  tSec += 1 / 60; hud.tick(1 / 60);
  if(call&&!call.sounded&&tSec-arrived>=call.at+.18){
    call.sounded=true;
    if(encounter&&on('whale')&&tSec-voiceAt>2.1){
      const eye=whale.eye,k=250/(250-eye.z);
      life.call(camera.position.x+(eye.x-camera.position.x)*k,camera.position.y+(eye.y-camera.position.y)*k);
      AU?.event({t:'whale'});voiceAt=tSec;
    }
  }
  if(tSec>=coralAt){
    coralAt=Infinity;
    if(Z.inCave(sim.p)&&tSec-lastEcho>1.35){
      lastEcho=tSec;
      AU?.event({t:'coral'});
    }
  }
  if(contact&&!contact.sounded&&tSec>=contact.at+.22){
    contact.sounded=true;
    if(zoneWas===1&&riftOn()&&tSec-lastEcho>1.45){
      lastEcho=tSec;
      AU?.event({t:'answer'});
    }
  }
  abyss.tick(tSec,Z.inAbyss(sim.p)&&on("abyss"),AU);
  wreck.tick(tSec,sim.p,Z.inWreck(sim.p)&&on("wreck"),AU);
  geode.tick(tSec,Z.inGeode(sim.p)&&on("moon"),AU);
  vents.tick(tSec,Z.inVents(sim.p)&&on("vents"),AU);
  const inp = readInput();
  if(Math.hypot(inp.ax||0,inp.ay||0)>.1 || inp.up||inp.down||inp.left||inp.right){tideView=watching=bottomView=schoolView=false;abyss.cancelCamera();}
  const wasAbyss=Z.inAbyss(sim.p);
  if(!tideView)tideFocus=reduced?0:Math.max(0,tideFocus-1/42);
  Z.step(sim, inp,day.light.night,life);visitBasin();notebook.log.visit(sim.p);
  // The same O button selects two different subjects in the two basins.
  if(wasAbyss!==Z.inAbyss(sim.p)){
    bottomView=watching=false;bottomFocus=focus=0;
    abyss.reset(tSec);
  }
  for (const e of sim.events) if (AU) try { AU.event(e); } catch (_) { }
  sim.events.length = 0; Diver.step(A, sim.p);
  const p = sim.p, tx = trackX(p), ty = p.y + p.vy * 16 + (Z.inAbyss(p)?49*clamp(1-Math.abs(p.x-4912)/156,0,1):0)+ (Z.inWreck(p)?40*clamp(1-Math.abs(p.x-3776)/136,0,1):0)+ (Z.inGeode(p)?35*clamp(1-Math.abs(p.x-2920)/160,0,1):0) + (encounter?42*clamp(1-Math.abs(p.x-1450)/160,0,1):0); cam.x += (tx - cam.x) * 0.09; cam.y += (ty - cam.y) * 0.09; camClamp();
  const z = Z.zoneAt(p.y);
  if(z!==2)watching=bottomView=schoolView=false;
  if(on('shoal')&&p.x>=1120&&p.x<=2010&&p.y< -500)
    school.model.step(p,on('whale')?whale.clearance(tSec-arrived):null,encounter?AU:null,day.light.night,life);
  schoolFocus=clamp(schoolFocus+(schoolView?1:-1)/54,0,1);
  bottomFocus=clamp(bottomFocus+(bottomView?1:-1)/54,0,1);
  focus=clamp(focus+(watching?1:-1)/54,0,1); if (z !== zoneWas) { zoneWas = z; hud.setZone(z); if (AU) AU.event({ t: 'zone' }); }
}
const col = new THREE.Color();
function update() {
  const o = Diver.render(A, sim.p), p = sim.p; F.setHero(o); F.setBubbles(sim.bubbles); F.setFish(sim.fish);
  const fov=focus*focus*(3-2*focus);
  const grotto=Z.inCave(p), hot=Z.inVents(p), moon=Z.inGeode(p);
  const framing=grotto?Math.min(H/170,W/172,1.58):Math.min(H/130,W/165);
  const wreckView=Z.inWreck(p);
  const panorama=clamp((p.x-3430)/237,0,1);
  const normal=1+clamp((p.x-1260)/160,0,1)*(clamp(W/389,.47,1)-1);
  const preWide=normal+panorama*(Math.min(W/545,H/287,1.15)-normal);
  const deep=Z.inAbyss(p);
  const near=clamp((p.x-4380)/320,0,1);
  const wide=preWide+near*(Math.min(W/353,H/200,1.51)-preWide);
  const low=bottomFocus*bottomFocus*(3-2*bottomFocus);
  const group=schoolFocus*schoolFocus*(3-2*schoolFocus);
  let mag=wide+group*(Math.min(W/329,H/194,1.8)-wide)+fov*((deep?Math.min(W/152,H/88,3.6):wreckView?Math.min(W/220,H/145,2.32):moon?Math.min(W/311,H/196,1.86):hot?Math.min(H/154,W/189,1.92):encounter?clamp(W/394,.43,1.14):clamp(framing,1,2.2))-wide)
    +(deep?0:low)*(Math.min(W/250,H/144,1.82)-wide);
  const reveal=deep?Math.max(low,abyss.view):0;
  if(reveal)mag*=Math.pow(Math.min(W/764,H/423)/mag,reveal);
  const tidalLens=tideFocus*tideFocus*(3-2*tideFocus);
  mag+=(Math.min(W/416,H/232)-mag)*tidalLens;
  if(mag!==zoom)lens(mag);
  // Keep a nearby diver inside the composition in landscape.
  const span=W/(2*zoom), aim=grotto?985:415+11*Math.sin(tSec*.49);
  const bias=clamp((span-91)/17,0,1)*clamp((span+46-Math.abs(p.x-aim))/38,0,1);
  const composed=grotto?Math.max(952,Math.min(aim,p.x+span-24)):aim+bias*clamp(clamp(aim,p.x-span+29,p.x+span-29)-aim,-32,32);
  const orbit=(tSec-arrived)*.116-.32;
  const follow=deep?abyss.focus(tSec):wreckView?wreck.focus(tSec):moon?geode.focus(tSec):null;
  const focusX=follow?follow.x:hot?2301:encounter?1540-153*Math.sin(orbit)+20*Math.cos(orbit):composed;
  const floor=deep?0:low;
  let cx=Math.round(cam.x)*(1-fov-floor-group)+group*(1550+18*Math.sin(school.model.time*.27))+focusX*fov+1618*floor;
  let cy=Math.round(cam.y)*(1-fov-floor-group)-837*group-886*floor+(follow?follow.y:hot?-881:encounter?-800:grotto?-860:-841+4*Math.sin(tSec*.65))*fov;
  if(tidalLens){cx+=(vista.x-cx)*tidalLens;cy+=(vista.y-cy)*tidalLens;}
  if(reveal){cx+=(abyss.x-cx)*reveal;cy+=(abyss.y-cy)*reveal;}
  // 深さで決まるもの：水の色、霧、太陽と環境光（深いほど暗く、青く）
  const w=S.water(cam.y);
  scene.fog.density=SU.uFogD.value=w.dens;
  for(const m of S.sil)m.visible=cx<2100;
  SU.uCaus.value = on('caus') ? 1 : 0;
  const rayK = clamp(w.sun / 1.5, 0, 1); for (const s of S.shafts) s.mesh.material.uniforms.uK.value = s.k * (0.25 + 0.75 * rayK); S.sunHalo.k = 0.5 * rayK;
  // ダイバーのライト（影つきのスポット光）と、光の束
  const L = o.lamp, sp = S.lamp.l; lampI += ((p.lamp ? 1 : 0) - lampI) * 0.3;
  sp.position.set(L.x, L.y, 2); sp.target.position.set(L.x + L.dx * 100, L.y + L.dy * 100, -20); sp.intensity = S.lamp.base * lampI * (1 - 0.35 * rayK);
  S.spill.l.position.set(L.x - L.dx * 5, L.y - L.dy * 5 + 2, 9); S.spill.l.intensity = 0.46 * lampI * (1 - 0.6 * rayK);
  F.beam.position.set(L.x, L.y, 0); F.beam.rotation.z = Math.atan2(L.dy, L.dx); F.beamU.uK.value = 0.34 * lampI * (1 - 0.7 * rayK);
  for (const m of F.fogPlanes) { m.position.x = cx; m.position.y = cy; }
  S.backdrop.position.x = cx; S.backdrop.position.y = cy;
  SU.uTime.value = tSec; F.heroU.uRim.value = on('rim') ? 1 : 0; F.heroU.uSee.value = F.backU.uSee.value = SEE / 4;
  camera.position.set(cx, cy, CAMD); camera.rotation.set(0, 0, 0); camera.updateMatrixWorld(); SU.uCam.value.copy(camera.position);
  life.sample(day.light.enabled&&FX.life,camera.position,W/zoom,H/zoom);
  hud.depth = Math.max(0, -p.y * Z.M_PER_UNIT); hud.lamp = p.lamp; hud.boost = boostLock; hud.glow = FX.hud;
  mFinal.uniforms.uVig.value = 0.36 + 0.22 * clamp(-cam.y / 700, 0, 1);
}
let shadowState = null, meterRevision=day.revision,weatherRevision=weather.revision;
function response(x,y){
  return Math.max(procession.relay(x,y),life.revive(x,y),life.answer(x,y));
}
function draw() {
  if (!RT) return;
  syncDay();
  if(meterRevision!==day.revision||weatherRevision!==weather.revision){
    water.resetMeter();meterRevision=day.revision;weatherRevision=weather.revision;
  }
  dial.refresh();
  const climate=weather.state;
  AU?.weather(climate.rain,climate.wind,-sim.p.y*Z.M_PER_UNIT);
  SU.storm.value.set(climate.cloud,climate.rain,climate.wind,climate.flash);
  const tint=sky.set(day.light,S.water(cam.y),cam.y);
  col.setRGB(...tint);
  for(const m of S.sil)m.color.setRGB(tint[0]*.45,tint[1]*.45,tint[2]*.45);
  sky.drift(camera.position,H,sim.p,center,tSec-pulseAt);
  SU.uCaus.value=on('caus')?1:0;
  F.heroU.uRim.value=on('rim')?1:0;
  const enabled=!!current&&on('flow'), uf=mFinal.uniforms;
  const photo=uf.photo.value.w>.5;
  if(enabled&&!photo)current.flow.follow(camera.position.x,camera.position.y);
  procession.update(day.light.enabled,camera.position,W/zoom,H/zoom,enabled?current.flow.vel:null,
    center,tSec-pulseAt,day.light.night,climate.wind);
  life.sample(day.light.enabled&&FX.life,camera.position,W/zoom,H/zoom);
  S.update(tSec,life);
  for (const h of S.halos) h.mesh.material.uniforms.uK.value = h.k;
  const {head,origin}=life;
  uf.visitor.value.set(head.x,head.y,head.dir,life.shade);
  uf.footprint.value.set(origin.x,origin.y,origin.k,life.hunt?308:156);
  uf.alarm.value=life.quiet;
  AU?.hush(life.hush(camera.position.x,camera.position.y));
  const visitorEye=nocturne.update();
  const giant=glassOn() ? glass.pose(tSec,center,tSec-pulseAt) : null;
  if(giant){
    giant.tide=response(giant.x,giant.y);
    giant.hush=life.hush(giant.x,giant.y);
    giant.light=(giant.light+.82*giant.tide)*(1-.98*giant.hush);
  }
  lanterns.update(camera.position,W/zoom,H/zoom,giant,enabled?current.flow.vel:null,center,tSec-pulseAt);
  const j=bells(tSec,sim.p,enabled?current.flow:null,Math.exp(-(tSec-pulseAt)*2),giant,response,life);
  if(giant && zoneWas===2)j.giant=giant;
  cave.update(tSec,center,tSec-pulseAt,H,on('bio'),W/zoom,response);
  whale.dim.value=schoolFocus;
  const jets=whale.update(tSec-arrived,call,H,W/zoom,on('whale'),on('bio'),procession.relay);
  const jetsHot=vents.update(tSec,H,W/zoom,on('vents'),on('bio'));
  const siphon=geode.update(tSec,W/zoom,on('moon'),on('bio'));
  const octopus=wreck.update(tSec,W/zoom,on('wreck'),on('bio'),sim.p,lampI,zoom);
  const eye=abyss.update(tSec,W/zoom,on('abyss'),on('bio'),sim.p,zoom,procession.relay);
  const emit=on('wake')&&enabled?jets:null;
  if(current)current.tick(tSec,sim.p,j,enabled,emit||siphon||wreck.jet||abyss.jet,jetsHot);
  const shoalSeen=school.update(camera.position,W/zoom,H/zoom,enabled?current.flow.vel:null,on('shoal'),schoolFocus,response,life);
  if(!photo)notebook.encounter(camera.position,W/zoom,H/zoom,
    on('whale')?whale.pod.position:null,zoneWas===1&&riftOn()?mantaAt(tSec):null,giant,bottomView,on("moon")?geode.pod.position:null,shoalSeen,octopus,eye,visitorEye);
  wreck.flow(enabled?current.flow.vel:null);
  geode.flow(enabled?current.flow.vel:null);
  vents.flow(enabled?current.flow.vel:null);
  if(wake)wake.update(tSec,tSec-arrived,H,current,emit,whale.song);
  garden.update(tSec,tSec-arrived,H,W/zoom,current,enabled&&on('garden'));
  uf.art.value=on('art')&&!FX.old&&!FX.prior;
  uf.base.value.set(camera.position.x,camera.position.y);uf.beacon.value.set(j.x,j.y);uf.age.value=tSec-pulseAt;uf.fluid.value=enabled?1:0;
  if(enabled){uf.ink.value=current.flow.dye;uf.velocity.value=current.flow.vel}
  const lensButton=$('school');
  if(lensButton.hidden!==!encounter)lensButton.hidden=!encounter;
  if(lensButton.getAttribute('aria-pressed')!==String(schoolView)){
    lensButton.setAttribute('aria-pressed',String(schoolView));
    lensButton.title=schoolView?'遊泳に戻る（0）':'群泳を観察（0）';
  }
  const floorButton=$('seabed');
  const ring=Z.inAbyss(sim.p);
  floorButton.hidden=!(encounter||ring);
  if(floorButton.getAttribute('aria-pressed')!==String(bottomView)||floorButton.dataset.zone!==String(ring)){
    floorButton.dataset.zone=String(ring);floorButton.title=ring?'全景（O）':'海底の観察（O）';
    floorButton.setAttribute('aria-pressed',String(bottomView));
    floorButton.textContent=bottomView?'戻る':ring?'全景':'海底';
  }
  const button=$('watch');
  if(button.hidden!==(zoneWas!==2))button.hidden=zoneWas!==2;
  if(button.getAttribute('aria-pressed')!==String(watching)){
    button.textContent=watching?'戻る':'観察';
    button.setAttribute('aria-pressed',String(watching));
  }
  $('depth').textContent=(-sim.p.y*.25).toFixed(1)+' m';
  $('zone').textContent=ring?'星環の淵':Z.inWreck(sim.p)?'沈没船の墓場':Z.inGeode(sim.p)?'月虹の晶洞':Z.inVents(sim.p)?'黒煙の庭':encounter?'星鯨の大空洞':Z.inCave(sim.p)?'星灯洞':['有光層','薄明層','無光層'][zoneWas];
  $('flow').textContent=!current?'流体 非対応':enabled?'流体 ON':'流体 OFF';
  const sh = on('shadow'); if (sh !== shadowState) { shadowState = sh; S.lamp.l.castShadow = sh; }
  S.rockPillars.visible=FX.on&&!FX.old&&!FX.prior;
  S.oldPillars.visible=!S.rockPillars.visible;
  S.terrain.detail.value=on('strata');
  S.terrain.debris.visible=on('strata');
  bio.update(renderer,scene,mkRT,on('bio')&&camera.position.x-W*.5/zoom<748?j:null,sh);
  F.updateLights();
  for (const m of F.snow) m.visible = on('snow');
  renderer.setClearColor(col, 1);
  rift(tSec,sim.p,center,tSec-pulseAt,riftOn(),contact);
  if(contact && riftOn() && zoneWas===1){
    const k=CAMD/(CAMD-contact.z);
    uf.answer.value.set(camera.position.x+(contact.x-camera.position.x)*k,
      camera.position.y+(contact.y-camera.position.y)*k,tSec-contact.at-.22);
  }else if(call && encounter && on('whale')){
    const eye=whale.eye,k=CAMD/(CAMD-eye.z);
    uf.answer.value.set(camera.position.x+(eye.x-camera.position.x)*k,
      camera.position.y+(eye.y-camera.position.y)*k,tSec-arrived-call.at-.18);
  }else if(ring&&on('abyss')){
    uf.answer.value.copy(abyss.answer);
  }else if(Z.inGeode(sim.p)&&on('moon')){
    uf.answer.value.copy(geode.answer);
  }else uf.answer.value.z=-10;
  swell(renderer,camera,RT.mirror,S.flatSea,(!photo||camera.position.y> -H*.5/zoom-50)&&on('swell')&&!FX.old&&!FX.prior,W,H,on('crest'));
  // 1. 舞台（＋粒・泡）
  camera.layers.set(0); camera.layers.enable(2); renderer.setRenderTarget(RT.scene); renderer.clear(); renderer.render(scene, camera);
  // 2. もやと光（舞台の奥行きを見て、物の後ろは描かない）
  renderer.shadowMap.autoUpdate = false;
  renderer.setClearColor(0x000000, 1); renderer.setRenderTarget(RT.atmo); renderer.clear();
  if (on('atmo')) { camera.layers.set(1); renderer.render(scene, camera); }
  // 3. にじみ（明るい所だけ）と、ぼかし
  const u = mFinal.uniforms;
  camera.layers.set(0);
  const medusa=photo&&giant&&Math.abs(giant.x-camera.position.x)>W*.75/zoom+190?null:glass.render(renderer,camera,RT.scene,giant,enabled&&on('drift')?current.flow.vel:null,
    on('diffuseBell'),lampI,S.lamp.l,photo&&W*H>400000?1:Math.min(FS,2),on('optics'),zoom);
  u.through.value=!!medusa&&on('optics');
  u.bellMap.value=u.through.value?glass.lens:null;
  u.jelly.value=medusa; u.showBell.value=!!medusa;
  if (on('bloom')) { mBright.uniforms.t.value = RT.scene.texture; mBright.uniforms.ta.value = RT.atmo.texture; pass(mBright, RT.b1a); blur(RT.b1a, RT.b1b, RT.b1a, 1.2); blur(RT.b1a, RT.b2b, RT.b2a, 1.0); blur(RT.b2a, RT.b2b, RT.b2a, 1.6); }
  if (photo||on('dof')) {
    const radius=photo?Math.max(W,H)/470:1;
    blur(RT.scene,RT.a,RT.b,radius);blur(RT.b,RT.a,RT.b,radius*1.5);
  }
  // 4. 画面の解像度で合成
  u.tScene.value = RT.scene.texture; u.tBlur.value = RT.b.texture; u.tAtmo.value = RT.atmo.texture; u.tB1.value = RT.b1a.texture; u.tB2.value = RT.b2a.texture; u.tDepth.value = RT.scene.depthTexture;
  u.uOn.value.set(on('bloom') ? 1 : 0, on('atmo') ? 1 : 0, on('dof') ? 1 : 0, on('grade') ? 1 : 0); u.uWob.value = on('wob') ? 1 : 0; u.uT.value = tSec; if(!paused&&!photo)u.uSeed.value.set(Math.random(), Math.random());
  water.render(RT,camera,S.lamp.l,lampI,tSec,j,enabled?current.flow:null,FX,u);
  pass(mFinal, null);
  renderer.shadowMap.autoUpdate = true;
}

// ---- 入力（キー、タッチのスティック＝8方向より細かい向き、パッド） ----
const KEYMAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', Space: 'boost', ShiftLeft: 'boost', ShiftRight: 'boost', KeyK: 'boost', KeyF: 'lamp', KeyE: 'lamp', KeyL: 'lamp', KeyJ: 'lamp' };
const held = { left: false, right: false, up: false, down: false, boost: false, lamp: false }, latch = { lamp: 0 };
let started = true;
let fakePad = null, padSeen = false, boostLock = false;      // 右クリックで「強く蹴る」を入れっぱなしにする（もう一度で戻す）
function soundUI(){
  $('volume').value=AU.volume;
  $('level').textContent=AU.volume+'%';
  $('mute').textContent=AU.muted?'消音解除':'消音';
}
function mute(){ AU.toggle(); soundUI(); }
$('mute').onclick=mute;
$('volume').oninput=e=>{ AU.setVolume(+e.target.value); soundUI(); };
$('volume').onpointerup=e=>e.target.blur();
soundUI();
function wakeAudio() { if (AU) try { AU.start(); } catch (_) { } }
addEventListener('keydown', e => {
  if (e.target.tagName==='INPUT' && /^(Arrow|Home|End|Page)/.test(e.code)) return;
  if (e.target.id==='mute' && e.code==='Space') return;
  const act = KEYMAP[e.code]; if (act) e.preventDefault(); if (e.repeat) return;
  if (!started) { if (window.__ready && (e.code === 'Enter' || e.code === 'Space')) start(); return; }
  wakeAudio();
  if(e.code==='Digit9'&&e.shiftKey){e.preventDefault();warp(8);return;}
  if(e.code==='Digit8'&&e.shiftKey){e.preventDefault();warp(7);return;}
  if(e.code==='KeyL'){$('perf').click();return;}
  if(e.code==='KeyE'){FX.on=true;FX.moon=!FX.moon;fxUI();return;}
  if(e.code==='KeyX'){FX.vents=!FX.vents;fxUI();return;}
  if(e.code==='Digit0'||(e.code==='Escape'&&schoolView)){watchSchool();return;}
  if(e.code==='Digit9'){FX.on=true;FX.shoal=!FX.shoal;fxUI();return;}
  if(e.code==='KeyO'){lookDown();return;}
  if(e.code==='KeyU'&&current){FX.garden=!FX.garden;fxUI();return;}
  if(e.code==='Escape'&&bottomView){lookDown();return;}
  if(e.code==='KeyC'){watch();return;}
  if(e.code==='Escape'&&watching){watch();return;}
  if(e.code==='KeyV'){FX.on=true;FX.prior=false;FX.old=!FX.old;fxUI();return;}
  if(e.code==='KeyJ'&&!FX.old&&!FX.prior){FX.on=true;FX.glass=!FX.glass;fxUI();return;}
  if(e.code==='KeyY'&&current){FX.wake=!FX.wake;fxUI();return;}
  if(e.code==='KeyK'){FX.on=true;FX.whale=!FX.whale;fxUI();return;}
  if(e.code==='KeyN'){FX.on=true;FX.strata=!FX.strata;fxUI();return;}
  if(e.code==='KeyI'&&glassOn()){FX.bio=!FX.bio;fxUI();return;}
  if(e.code==='KeyT'&&glassOn()){FX.optics=!FX.optics;fxUI();return;}
  if(e.code==='KeyB'){compare();return;}
  if(e.code==='KeyR'){hold();return;}
  if (e.code === 'KeyP') { FX.on = !FX.on; fxUI(); return; }
  if (e.code === 'KeyM' && AU) { mute(); return; }
  if (/^Digit[1-7]$/.test(e.code)) { warp(+e.code.slice(5) - 1); return; }
  if (paused && act) hold();
  if (!act) return; held[act] = true; if (act in latch) latch[act] = 2; });
addEventListener('keyup', e => {
  const act = KEYMAP[e.code]; if (act) held[act] = false; });
const stickEl = $('stick'), knob = $('stickKnob'), stick = { id: null, ox: 0, oy: 0, ax: 0, ay: 0 }, pointers = new Map();
let buttons = [];
function measureButtons() { buttons = [...document.querySelectorAll('.tbtn')].map(el => { const r = el.getBoundingClientRect(); return { el, act: el.dataset.act, x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2 }; }); }
function buttonAt(x, y) { let best = null, bd = 1e9; for (const b of buttons) { if (!b.r) continue; const d = Math.hypot(x - b.x, y - b.y) / b.r; if (d < 1.6 && d < bd) { best = b; bd = d; } } return best; }
function showButtons(o) { for (const b of buttons) b.el.classList.toggle('on', !!o[b.act]); }
function stickStart(e) { const half = (stickEl.offsetWidth || 116) / 2 + 6; stick.id = e.pointerId; stick.ox = clamp(e.clientX, half, frame.clientWidth * 0.5); stick.oy = clamp(e.clientY, half, frame.clientHeight - half); stickEl.style.left = stick.ox + 'px'; stickEl.style.top = stick.oy + 'px'; stickEl.classList.add('active'); stickMove(e); }
function stickMove(e) { const reach = (stickEl.offsetWidth || 116) * 0.34; let dx = e.clientX - stick.ox, dy = e.clientY - stick.oy; const d = Math.hypot(dx, dy);
  if (d > reach) { dx *= reach / d; dy *= reach / d; }
  const m = Math.hypot(dx, dy) / reach; if (m < 0.22) { stick.ax = stick.ay = 0; } else { stick.ax = dx / reach; stick.ay = -dy / reach; }
  knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; }
function stickEnd() { stick.id = null; stick.ax = stick.ay = 0; stickEl.classList.remove('active'); stickEl.style.left = stickEl.style.top = ''; knob.style.transform = ''; }
function setTouch(v) { if (isTouch === v) return; isTouch = v; document.body.classList.toggle('touch', v); layout(); bootKeys(); }
frame.addEventListener('pointerdown', e => {
  if (e.pointerType === 'touch') setTouch(true);
  if (!started) return;
  wakeAudio();
  if (e.target.closest('button,#fxPanel')) return;
  if (e.pointerType !== 'touch') return;
  if(paused)hold();
  e.preventDefault();
  if (stick.id === null && e.clientX < frame.clientWidth * 0.5 && !buttonAt(e.clientX, e.clientY)) { stickStart(e); return; }
  const b = buttonAt(e.clientX, e.clientY); pointers.set(e.pointerId, b ? b.act : null); if (b && b.act in latch) latch[b.act] = 2; });
addEventListener('pointermove', e => { if (e.pointerId === stick.id) stickMove(e);
  else if (pointers.has(e.pointerId)) { const b = buttonAt(e.clientX, e.clientY), was = pointers.get(e.pointerId), now = b ? b.act : null; if (now !== was) pointers.set(e.pointerId, now); } });
function pointerEnd(e) { if (e.pointerId === stick.id) stickEnd(); pointers.delete(e.pointerId); }
addEventListener('pointerup', pointerEnd); addEventListener('pointercancel', pointerEnd);
for (const type of ['touchend', 'touchcancel']) addEventListener(type, e => { if (e.touches.length === 0 && (stick.id !== null || pointers.size)) { stickEnd(); pointers.clear(); showButtons({}); } }, { passive: true });
frame.addEventListener('mousedown', e => { if (!started || e.button !== 2 || e.target.closest('button,#fxPanel')) return; e.preventDefault(); wakeAudio(); boostLock = !boostLock; if (AU) AU.event({ t: 'boost', on: boostLock }); });
frame.addEventListener('contextmenu', e => e.preventDefault());
function releaseAll() { for (const k in held) held[k] = false; stickEnd(); pointers.clear(); showButtons({}); }
addEventListener('blur', releaseAll);
function readInput() {
  if(studio.active)return {};
  if (ext) return Object.assign({}, ext);
  if (!started) return {};
  const inp = { left: held.left, right: held.right, up: held.up, down: held.down, boost: held.boost || boostLock, lamp: false };
  const tt = {}; for (const act of pointers.values()) if (act) { tt[act] = true; if (act === 'boost') inp.boost = true; }
  if (isTouch) showButtons(tt);
  let ax = (inp.right ? 1 : 0) - (inp.left ? 1 : 0), ay = (inp.up ? 1 : 0) - (inp.down ? 1 : 0), padLamp = false;
  if (stick.ax || stick.ay) { ax = stick.ax; ay = stick.ay; }
  const pads = fakePad ? [fakePad] : navigator.getGamepads ? navigator.getGamepads() : [];
  for (const g of pads) { if (!g) continue; const b = i => g.buttons[i] && g.buttons[i].pressed, sx = g.axes[0] || 0, sy = g.axes[1] || 0;
    if (Math.hypot(sx, sy) > 0.25) { ax = sx; ay = -sy; }
    if (b(14)) ax = -1; if (b(15)) ax = 1; if (b(12)) ay = 1; if (b(13)) ay = -1;
    if (b(0) || b(1) || b(5) || b(7)) inp.boost = true; if (b(2) || b(3)) padLamp = true;
    if (!padSeen && (b(0) || b(1) || b(2))) { padSeen = true; wakeAudio(); } }
  inp.ax = ax; inp.ay = ay;
  // ライトは「押した瞬間」で切り替える（ルール側が、前のコマとの差で見る）
  inp.lamp = padLamp || latch.lamp > 0 && latch.lamp-- === 2;
  return inp;
}

// ---- UI（ドットにしない） ----
const WARP = [[300, -48, '浅瀬'], [201, -380, '中層'], [310, -873, '深部'], [901, -861, '星灯洞'],[1450,-854,'大空洞'],[2222,-854,'熱水域'],[2920,-854,'月虹の晶洞'],[3776,-854,'沈没船'],[4912,-854,'星環の淵']];
function warp(i,point) {
  tideView=false;tideFocus=0;procession.reanchor();life.reset();
  watching=bottomView=schoolView=false;schoolFocus=bottomFocus=focus=0;contact=null;coralAt=Infinity;call=null;
  if(paused)hold();
  const q=point||WARP[i],p=sim.p;
  p.x=q[0];p.y=q[1];p.vx=p.vy=0;p.face=1;
  encounter=false;arrived=tSec;visitBasin();wake?.reset();school.model.start();garden.reset();vents.reset();geode.reset(tSec);wreck.reset(tSec);abyss.reset(tSec);
  cam.x=i>=4?trackX(p):W<282&&i===2?trackX(p):i===3?p.x+Math.max(0,50-W*.11):p.x;
  cam.y=p.y+(i===8?49:i===7?40:i===6?35:encounter?42:0);camClamp();A.pony.init=false;
  zoneWas=Z.zoneAt(p.y);hud.setZone(zoneWas);notebook.log.visit(p);
}
function compare(){FX.on=true;FX.old=false;FX.prior=!FX.prior;fxUI()}
function hold(){paused=!paused;redraw=true;resetRate();$('hold').textContent=paused?'再生':'停止';}
$('compare').onclick=compare;
$('hold').onclick=hold;
function fxUI() {
  redraw=true;
  $('compare').textContent=FX.old?'0.1.0':FX.prior?'旧 0.2.0':'新 '+VERSION.slice(1);
  $('compare').classList.toggle('old',FX.old||FX.prior);
 const box = $('fxList'); box.innerHTML = '';
  const stats=document.createElement('div');stats.id='stats';stats.className='shint';box.appendChild(stats);info();
  const row0 = document.createElement('div'); row0.className = 'wrow'; row0.innerHTML = '<span>移動</span>';
  WARP.forEach((q, i) => { const b = document.createElement('button'); b.className = 'wbtn'; b.textContent = q[2]; b.addEventListener('click', () => warp(i)); row0.appendChild(b); }); box.appendChild(row0);
  for (const [k, name] of FXKEYS) { const b = document.createElement('button'); b.className = 'pbtn' + (FX[k] ? ' on' : '') + (k === 'on' ? ' master' : ''); b.textContent = name + '：' + (FX[k] ? 'ON' : 'OFF');
    if ((k==='garden'&&(!current||!FX.flow)) || (k==='wake'&&(!current||!FX.whale||!FX.flow)) || ((FX.prior||FX.old)&&['swell','art','crest','rift','bio','glass','optics','diffuseBell','drift'].includes(k)) || ((k==='bio'||k==='optics'||k==='diffuseBell')&&!FX.glass)||(k==='drift'&&(!FX.glass||!FX.flow||!current))||(k==='crest'&&!FX.swell)|| (k==='fine'&&!FX.scatter)|| (k !== 'on' && (!FX.on || (FX.old&&['scatter','fine','absorb','refract','film'].includes(k))))) b.disabled = true; b.addEventListener('click', () => { FX[k] = !FX[k]; fxUI(); }); box.appendChild(b); }
  const row = document.createElement('label'); row.className = 'srow'; row.innerHTML = '<span>主人公の見え方：<b id="seeVal"></b></span><input type="range" min="0" max="4" step="1">';
  const sl = row.querySelector('input'); sl.value = SEE; row.querySelector('b').textContent = SEENAME[SEE]; sl.addEventListener('input', () => { redraw=true;SEE = +sl.value;F.heroU.uSee.value=F.backU.uSee.value=SEE/4; $('seeVal').textContent = SEENAME[SEE]; }); box.appendChild(row);
  const hint = document.createElement('div'); hint.className = 'shint'; hint.textContent = '後ろのもや・縁の光の下限・服の暗部の3つを一緒に動かす'; box.appendChild(hint);
  $('fxBtn').textContent = (FX.on ? '演出・音' : '設定・音'); }
$('fxBtn').addEventListener('click', () => $('fxPanel').classList.toggle('show'));
// 全画面（スマホ用。使えない環境ではボタンを出さない）
{ const fsBtn = $('fsBtn'), el = document.documentElement, can = !!(document.fullscreenEnabled && el.requestFullscreen), isFs = () => !!document.fullscreenElement;
  const show = () => { fsBtn.textContent = '全画面：' + (isFs() ? 'ON' : 'OFF'); };
  if (!can) fsBtn.style.display = 'none';
  fsBtn.addEventListener('click', () => { const p = isFs() ? document.exitFullscreen() : el.requestFullscreen({ navigationUI: 'hide' });
    Promise.resolve(p).then(() => { if (isFs() && screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => { }); })
      .catch(() => { fsBtn.textContent = '全画面：使えません'; setTimeout(show, 1800); }); });
  document.addEventListener('fullscreenchange', () => { show(); layout(); }); show(); }
// 起動画面
function bootKeys() { $('bootKeys').innerHTML = isTouch ? '<b>左のスティック</b>泳ぐ<b>BOOST</b>強く蹴る<b>灯</b>ライトの入切' : '<b>W A S D / 矢印</b>泳ぐ<b>Space / Shift</b>強く蹴る<br><b>右クリック</b>強く蹴るの入切<b>F</b>ライトの入切'; }
function start() { if (started) return; started = true; window.__started = true; $('boot').classList.add('hide'); wakeAudio(); hud.call = { z: zoneWas, t: 0 }; }
$('bootBtn').addEventListener('click', start);
// Count rendered frames, independently of the fixed 60 Hz simulation.
let fps=null, fpsN=0, fpsT=null, previousFrame=null;
const samples=[];
function timings(){
  if($('timings').hidden)return;
  const values=samples.map(s=>s.ms).sort((a,b)=>a-b);
  const n=values.length;
  $('intervals').textContent=n?'平均 '+(values.reduce((a,b)=>a+b,0)/n).toFixed(1)+' ms　P95 '+values[Math.ceil(.95*n)-1].toFixed(1)+' ms':'計測待ち';
  const grid=current?.flow.region;
  $('cells').textContent=grid&&on('flow')?
    '流体 '+grid.w+'×'+grid.h+'　全域の '+(100*grid.w*grid.h/(Z.FLOW_W*Z.FLOW_H)).toFixed(1)+'%':'流体 OFF';
}
$('perf').onclick=()=>{
  const pane=$('timings');
  pane.hidden=!pane.hidden;
  $('perf').setAttribute('aria-expanded',String(!pane.hidden));
  timings();
};
function resetRate(){
  fpsT=null;fpsN=0;fps=null;previousFrame=null;samples.length=0;info();
}
function info(){
  timings();
  const rate=paused?'停止中':fps===null?'— FPS':fps+' FPS';
  $('rate').textContent=rate;
  $('outRes').textContent=gl.drawingBufferWidth+'×'+gl.drawingBufferHeight;
  $('baseRes').textContent=W+'×'+H;
  const el=$('stats');
  if(el)el.textContent=VERSION+'  /  '+W+'×'+H+'  /  '+(HALF?'FP16':'8 bit')+'  /  '+rate;
}
function measureRate(now){
  if(document.hidden)return;
  if(previousFrame!==null)samples.push({t:now,ms:now-previousFrame});
  previousFrame=now;
  while(samples.length&&samples[0].t<now-2000)samples.shift();
  if(fpsT===null){fpsT=now;return;}
  ++fpsN;
  const elapsed=now-fpsT;
  if(elapsed<500)return;
  const value=1000*fpsN/elapsed;
  fps=value.toFixed(value<10?1:0);
  fpsT=now;fpsN=0;info();
}
document.addEventListener('visibilitychange',resetRate);

// Photo mode swaps the render targets, not the simulation. The game keeps
// its normal camera, viewport, trail and local fluid grid throughout.
let studioRT=null;
function releaseTargets(targets){
  if(targets)for(const rt of Object.values(targets)){
    if(rt.depthTexture)rt.depthTexture.dispose();
    rt.dispose();
  }
}
function bindScene(){
  U.uRes.value.set(W,H);
  U.tDepth.value=RT.scene.depthTexture;
  mFinal.uniforms.uLow.value.set(W,H);
}
function aim(x,y){
  camera.position.set(x,y,CAMD);
  camera.updateMatrixWorld();
  SU.uCam.value.copy(camera.position);
  for(const m of F.fogPlanes){m.position.x=x;m.position.y=y;}
  S.backdrop.position.x=x;S.backdrop.position.y=y;
}
const captureEngine={
  begin(){
    dial.close();
    releaseAll();latch.lamp=0;activeStir=null;
    $('fxPanel').classList.remove('show');
    if(!sim.frame){update();draw();}
    return {x:camera.position.x,y:camera.position.y,span:Math.max(W,H)/zoom,
      zone:$('zone').textContent,depth:(-sim.p.y*.25).toFixed(1)};
  },
  seaTime(){
    if(!day.light.enabled)return '旧照明';
    return SeaTime.text(day.minutes)+'　'+weather.title+(weather.state.flash>.45?'・雷光':'')+(tide.title&&(!tide.hunt||life.hunt)?'・'+tide.title:'')+(life.enabled&&life.echo.age<6?'・星鯨の歌':'');
  },
  end(){
    dial.close();
    releaseTargets(studioRT);studioRT=null;
    renderer.setSize(W*FS,H*FS,false);
    layout();releaseAll();resetRate();last=performance.now();acc=0;
    draw();hud.draw();
  },
  closeBook(){notebook.close();},
  resetTime(){last=performance.now();acc=0;resetRate();},
  step(){tick();update();},
  pulse(shot){
    wakeAudio();
    const {x,y}=camera.position;
    aim(shot.x,shot.y);
    try{pulse(shot.x,shot.y);}finally{aim(x,y);}
  },
  render(shot,high){
    const save={W,H,FS,RT,x:camera.position.x,y:camera.position.y,zoom};
    const scale=high?2:1;
    try{
      W=shot.w*scale;H=shot.h*scale;FS=2;
      if(canvas.width!==W*FS||canvas.height!==H*FS)renderer.setSize(W*FS,H*FS,false);
      if(high||!studioRT||studioRT.scene.width!==W||studioRT.scene.height!==H){
        releaseTargets(studioRT);
        RT=studioRT=null;
        alloc();
        if(!high)studioRT=RT;
      }else{
        RT=studioRT;bindScene();
      }
      lens(Math.max(W,H)/shot.span);
      aim(shot.x,shot.y);
      // A 36 mm long sensor axis. Distance uses the game's metre scale.
      // Blur is deliberately exaggerated to stay legible at these distances.
      mFinal.uniforms.photo.value.set(shot.focus/Z.M_PER_UNIT-CAMD,
        6/shot.f*Math.pow(shot.focal/32,.8),Math.pow(2,shot.ev),1);
      draw();
    }finally{
      if(high&&RT&&RT!==save.RT)releaseTargets(RT);
      W=save.W;H=save.H;FS=save.FS;RT=save.RT;
      bindScene();lens(save.zoom);aim(save.x,save.y);
      mFinal.uniforms.photo.value.set(0,0,1,0);
    }
  },
  pick(x,y){
    // Resolve a single depth sample to RGBA8, including the separate bell
    // pass. No full-size GPU readback and no float extension required.
    const target=new THREE.WebGLRenderTarget(1,1,{depthBuffer:false});
    const u=mFinal.uniforms;
    const shader=pmat(`
      uniform sampler2D depthMap,jelly;
      uniform vec2 point;
      uniform float nearZ,farZ;
      uniform bool bell;
      void main(){
        float z=texture2D(depthMap,point).x*2.-1.;
        float d=2.*nearZ*farZ/(farZ+nearZ-z*(farZ-nearZ));
        if(bell&&d>310.&&texture2D(jelly,point).a>.06)d=316.;
        float n=clamp(d*.25/240.,0.,1.)*255.;
        gl_FragColor=vec4(floor(n)/255.,fract(n),0.,1.);
      }`,{depthMap:{value:studioRT.scene.depthTexture},jelly:u.jelly,bell:u.showBell,
        point:{value:new THREE.Vector2(x,y)},nearZ:{value:NEAR},farZ:{value:FAR}});
    const pixel=new Uint8Array(4);
    try{
      pass(shader,target);renderer.readRenderTargetPixels(target,0,0,1,1,pixel);
      return (pixel[0]+pixel[1]/255)*240/255;
    }finally{renderer.setRenderTarget(null);shader.dispose();target.dispose();}
  }
};
function visitHunter(){
  warp(2,[222,-839]);
  vista.x=310;vista.y=-797;tideView=true;tideFocus=1;
}
function sing(){
  warp(4);update();voiceAt=-Infinity;pulse(1480,-804);
}
const dial=createTimeDial(day,weather,tide,wakeAudio,choice=>{
  if(choice&&(tide.hunt||choice==='sing')){
    FX.life=true;
    if(choice==='sing')FX.whale=true;
    fxUI();
  }
  if(day.mode!=='classic'&&(!FX.on||FX.old||FX.prior)){
    FX.on=true;FX.old=FX.prior=false;fxUI();
  }
  syncDay();redraw=true;
  if(choice==='sing')sing();
  studio.invalidate();
});
const studio=createStudio(captureEngine);

const notebook=createJournal(Z,sim,WARP,enter=>{
  if(enter){
    for(const k in held)held[k]=false;
    stickEnd();pointers.clear();latch.lamp=0;showButtons({});activeStir=null;
    $('fxPanel').classList.remove('show');
  }
  resetRate();redraw=true;
},(i,id)=>{
  if(id==='hunter'){
    FX.life=FX.on=true;FX.old=FX.prior=false;fxUI();
    if(day.mode==='classic')day.rate('fixed');
    tide.choose('hunt');visitHunter();return;
  }
  warp(i);
  if(id==='weaver')watchSchool();
  else if(id==='polyp')lookDown();
  else if(id&&i>=2)watch();
},()=>schoolView&&on('shoal'));

window.__game = {life,tide,abyss,wreck,weather,day,studio,notebook,school,geode,vents,garden,wake,get song(){return call&&{...call}},whale, get flowRegion(){return current?.flow.region;}, get observation(){return {watching,zoom,focus,bottomView,bottomFocus,schoolView,schoolFocus}},get echo(){return contact&&{...contact}}, get sim() { return sim; }, get started() { return started; }, get boostLock() { return boostLock; }, get hero() { return A; }, hud, FX, draw, see(v) { SEE = v; }, seeNow() { return SEE; }, fxUI, S, F, cam, warp, get view() { return [W, H, FS]; },
  step(n) { for (let i = 0; i < (n || 1); i++) tick(); update(); draw(); hud.draw(); }, fast(n) { for (let i = 0; i < (n || 1); i++) { tick(); update(); } draw(); hud.draw(); },
  pad(btns, axes) { fakePad = btns ? { axes: axes || [0, 0], buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: btns.includes(i) })) } : null; }, input(k) { ext = k; },
  place(x, y) { sim.p.x = x; sim.p.y = y; visitBasin();sim.p.vx = sim.p.vy = 0; cam.x = x; cam.y = y; camClamp(); A.pony.init = false; zoneWas = Z.zoneAt(y); hud.setZone(zoneWas, true); }, layout };
let last = performance.now(), acc = 0;
function loop(now) {
  requestAnimationFrame(loop);                          // 先に次のコマを予約する（途中で落ちても止まらない）
  if (!RT) { layout(); last = now; if (!RT) return; }   // 読みこみ時に枠の大きさが 0 だった場合は、ここで作り直す
  if(studio.active||notebook.active){last=now;return;}
  if(paused){last=now;if(redraw){draw();redraw=false;}return;}
  acc += Math.min(0.1, (now - last) / 1000); last = now; let n = 0; while (acc >= 1 / 60 && n < 5) { tick(); acc -= 1 / 60; n++; }
  if (!started && navigator.getGamepads) for (const g of navigator.getGamepads()) if (g && g.buttons.some(b => b.pressed)) { start(); break; }      // パッドのボタンでも始められる
  update(); draw(); hud.draw();
  measureRate(now);
}
document.body.classList.toggle('touch', isTouch);
addEventListener('resize', layout); if (window.visualViewport) visualViewport.addEventListener('resize', layout);
if (window.ResizeObserver) new ResizeObserver(() => layout()).observe(frame);
function pulse(x=schoolView?1550:bottomView?1618:sim.p.x,y=schoolView?-853:bottomView?-886:sim.p.y){
 if(paused&&!studio.active)hold();
 if(Z.inAbyss(sim.p)&&on('abyss')){
   if(watching&&Math.hypot(x-camera.position.x,y-camera.position.y)>64){
     x=camera.position.x-49;y=camera.position.y-11;
   }
   abyss.pulse(tSec,x,y,camera.position,!bottomView);
 }
 if(Z.inWreck(sim.p)&&on('wreck')){
   if(watching&&Math.hypot(x-camera.position.x,y-camera.position.y)>113){
     x=camera.position.x-68;y=camera.position.y-16;
   }
   wreck.pulse(tSec,x,y);
 }
 if(Z.inGeode(sim.p)&&on('moon')){
   if(watching&&Math.hypot(x-camera.position.x,y-camera.position.y)>145){
     x=camera.position.x-74;y=camera.position.y-26;
   }
   geode.pulse(tSec,x,y,camera.position);
 }
 if(watching&&Z.inVents(sim.p)&&Math.abs(x-2301)>90){x=2274;y=-864;}
 if(Z.inVents(sim.p)&&on("vents"))vents.pulse(tSec,x,y);
 if(encounter&&on('shoal'))school.model.pulse(x,y,camera.position);
 if(encounter&&on("whale"))call=whale.contact(x,y,tSec-arrived,camera.position.x,camera.position.y);
 const reach=Math.hypot(x-984,y+889)/125;
 coralAt=Z.inCave(sim.p)&&reach<1.74?tSec+reach+.08:Infinity;
 contact=zoneWas===1&&riftOn()?riftContact(x,y,tSec):null;
 center.set(x,y); pulseAt=tSec;if(current&&on('flow'))current.pulse(x,y);
}
function toggleFlow(){if(!current)return; FX.flow=!(FX.flow&&FX.on);if(FX.flow){FX.on=true;pulse()}fxUI()}
$('ping').onclick=()=>{wakeAudio();pulse()};
$('flow').onclick=toggleFlow;
$('jump').onclick=()=>warp((DiveLog.region(Z,sim.p)+1)%WARP.length);
$('clean').onclick=()=>document.body.classList.toggle('clean');
addEventListener('keydown',e=>{if(e.repeat)return;if(e.code==='KeyQ')pulse();if(e.code==='KeyG')toggleFlow();if(e.code==='KeyH')$('clean').click()});
function point(e){const r=canvas.getBoundingClientRect();return [camera.position.x+((e.clientX-r.left)/r.width-.5)*W/zoom,camera.position.y+(.5-(e.clientY-r.top)/r.height)*H/zoom]}
frame.addEventListener('pointerdown',e=>{
 if(e.target.closest('button,#fxPanel,.tbtn')||e.button!==0||buttonAt(e.clientX,e.clientY)||e.pointerId===stick.id||e.clientY>$('view').clientHeight)return;
 let [x,y]=point(e); activeStir={id:e.pointerId,x,y};pulse(x,y)
});
addEventListener('pointermove',e=>{let a=activeStir;if(a?.id!==e.pointerId||!current||!on('flow'))return;
 const [x,y]=point(e);current.stir(x,y,clamp((x-a.x)*5,-90,90),clamp((y-a.y)*5,-90,90),.88,.00025);a.x=x;a.y=y});
for(let ev of ['pointercancel','pointerup'])addEventListener(ev,e=>{if(activeStir?.id===e.pointerId)activeStir=null});
layout();fxUI();bootKeys();
if(lifeStart)visitHunter();
else if(location.hash==='#choir')sing();
else if(location.hash==='#tide'){warp(2,[204,-766]);tideView=true;tideFocus=1;}
else if(location.hash==='#shallow')warp(0);
else if(location.hash==='#twilight')warp(1);
else if(location.hash==='#deep'){warp(2);pulse(251,-904);}
else if(location.hash==='#grotto')warp(3);
else if(location.hash==='#whale'||location.hash==='#garden'){
  warp(4);
  if(location.hash==='#garden'){bottomView=true;bottomFocus=1;}
}else if(location.hash==='#vents')warp(5);
else if(location.hash==='#moon')warp(6);
else if(location.hash==='#wreck')warp(7);
else if(location.hash==='#abyss')warp(8);
else {warp(4);schoolView=true;schoolFocus=1;}
hud.call=null;

window.__ready = true; $('bootMsg').textContent = started ? '' : 'クリック / タップ / Enter / パッドのボタンで開始'; $('bootBtn').hidden = false; if (started) $('boot').classList.add('hide');
if (!/[?&]manual/.test(location.search)) requestAnimationFrame(loop);
})();
