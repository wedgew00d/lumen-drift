"""Exercise the light rig independently of the moving camera and post effects."""
from pathlib import Path
import os, sys
from playwright.sync_api import sync_playwright

src=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else Path(__file__).resolve().parents[1]/'index.html'
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'),args=['--enable-unsafe-swiftshader'])
    p=b.new_page(viewport=dict(width=960,height=540))
    errors=[]
    p.on('pageerror',lambda e: errors.append(str(e)))
    p.on('console',lambda m: errors.append(m.text) if m.type=='error' else None)
    p.goto(src.as_uri()+'?manual#deep')
    p.wait_for_function('window.__ready')
    # An off-axis light reaches the bell after about one second.
    p.evaluate('__game.fast(150)')
    p.keyboard.press('q')
    def sample(frames):
        return p.evaluate('''n=>{
            const g=__game;
            g.fast(n);
            const {bioPos,bioRGB}=g.S.bio.u;
            const start=g.S.lights.length;
            for(let i=0;i<4;i++){
                if(!g.F.U.uLP.value[start+i].equals(bioPos.value[i]))
                    throw Error('sprite and stage light positions differ');
            }
            return [bioRGB.value[0].x,bioRGB.value[1].x,bioPos.value[1].y];
        }''',frames)
    early=sample(25)
    heart=sample(50)
    arms=sample(66)
    print('Bell, arms, height:',early,heart,arms)
    assert early[0]<.5 and heart[0]>1.5 and arms[0]<.5
    assert early[1]<.05 and arms[1]>1 and arms[2]<heart[2]-20
    # Disable the diver's lamp. With the other effects disabled, any remaining
    # shadow change comes from the depth projection of the main bell.
    p.evaluate('''()=>{
        Object.assign(__game.FX,{scatter:false,atmo:false,bloom:false,flow:false,
          dof:false,grade:false,film:false,snow:false,wob:false});
        __game.sim.p.lamp=false;
        __game.place(425,-930);
        __game.fast(70);
    }''')
    p.keyboard.press('r')
    def shot(setting):
        p.evaluate('s=>{Object.assign(__game.FX,s);__game.draw()}',setting)
        return p.locator('#c').screenshot()
    lit=shot({})
    assert shot({'shadow':False})!=lit
    assert shot({'shadow':True})==lit
    assert shot({'bio':False})!=lit
    assert shot({'bio':True})==lit
    for zone in [1,0,2]:
        p.evaluate('z=>{__game.warp(z);__game.fast(10)}',zone)
        assert p.evaluate('__game.S.bio.u.bioOn.value')==(zone==2)
    assert not errors,errors
    print('Light timing, positions, independent shadows and zone changes OK')
    b.close()
