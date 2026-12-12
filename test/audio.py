"""Run with Playwright and CHROME_BIN, optionally passing a standalone HTML path."""
import os, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

source = Path(sys.argv[1]).resolve() if len(sys.argv)>1 else Path(__file__).resolve().parents[1]/'index.html'
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'),args=['--enable-unsafe-swiftshader'])
    for w,h in [(960,540),(390,844),(844,390)]:
        touch=w!=960
        p=browser.new_page(viewport=dict(width=w,height=h),is_mobile=touch,has_touch=touch)
        errors=[]
        p.on('pageerror',lambda err:errors.append(str(err)))
        p.goto(source.as_uri()+'?manual')
        p.wait_for_function('window.__ready')
        click=p.tap if touch else p.click
        click('#fxBtn')
        assert p.inner_text('#level')=='20%'
        click('#volume',position={'x':85,'y':18})
        level=p.evaluate('DiveAudio.volume')
        assert 25<level<45 and p.evaluate('DiveAudio.ready')
        click('#mute')
        assert p.evaluate('DiveAudio.muted')
        p.reload()
        p.wait_for_function('window.__ready')
        assert p.evaluate('[DiveAudio.volume,DiveAudio.muted]')==[level,True]
        p.keyboard.press('m')
        assert p.evaluate('[DiveAudio.volume,DiveAudio.muted]')==[level,False]
        click('#fxBtn')
        p.focus('#volume')
        p.keyboard.press('End')
        assert p.evaluate('DiveAudio.volume')==100
        p.keyboard.press('Home')
        assert p.evaluate('[DiveAudio.volume,DiveAudio.muted]')==[0,True]
        assert not errors, errors
        print(w,'OK',level)
        p.close()
    # Repeatable stereo recording of the sea, rain and a nearby thunderclap.
    # Inspect the signal before a physical audio output would clip the sum.
    for v in (0,20,100):
        p=browser.new_page()
        p.add_script_tag(path=str(Path(__file__).resolve().parents[1]/'js/audio.js'))
        peak,rms=p.evaluate("""async vol=>{
          let ctx,seed=9937;
          Math.random=()=>((seed=16807*seed%2147483647)/2147483647);
          window.AudioContext=class extends OfflineAudioContext{
            constructor(){super(2,44100*5,44100);ctx=this}
          };
          DiveAudio.setVolume(vol);DiveAudio.start();DiveAudio.weather(1,1,12);
          DiveAudio.event({t:'thunder',depth:12});
          const buf=await ctx.startRendering();
          let peak=0,sum=0;
          for(let i=0;i<2;i++)for(const a of buf.getChannelData(i)){
            peak=Math.max(peak,Math.abs(a));sum+=a*a;
          }
          return [peak,Math.sqrt(sum/(buf.length*2))];
        }""",v)
        print(v,'storm peak',peak,'RMS',rms)
        if v==0: assert peak==rms==0
        elif v==20: assert .03<rms<.08 and peak<.4
        else: assert .12<rms<.4 and .6<peak<.97
        p.close()
    browser.close()
