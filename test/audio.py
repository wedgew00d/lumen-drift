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
    browser.close()
