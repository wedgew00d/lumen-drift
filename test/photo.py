"""Photo mode, codec, the journal and storage denial. Optional output folder for real downloads."""
from pathlib import Path
import os, sys
from playwright.sync_api import sync_playwright

url=(Path(__file__).resolve().parents[1]/'index.html').as_uri()+'?manual'
out=Path(sys.argv[1]) if len(sys.argv)>1 else None
if out:out.mkdir(parents=True,exist_ok=True)

def check_controls(p):
    missed=p.evaluate("""() => [...studio.querySelectorAll('button,input,#gate')].filter(el=>{
        const b=el.getBoundingClientRect();
        return b.left<0||b.top<0||b.right>innerWidth||b.bottom>innerHeight||
          !el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));
    }).map(el=>el.id||el.innerText)""")
    assert not missed,missed

def adjust(p,**values):
    p.evaluate("""map=>{for(const [name,n] of Object.entries(map)){
        const el=document.getElementById(name);el.value=n;el.dispatchEvent(new Event('input'));
    }}""",values)

def snap(p,name):
    if out:p.screenshot(path=str(out/(name+'.jpg')),quality=92)

def print_photo(p,name,w,h,touch=False):
    tap=p.tap if touch else p.click
    frame=p.evaluate('__game.sim.frame')
    if touch:tap('#shutter')
    else:p.keyboard.press('Space')
    p.wait_for_function('!shutter.disabled')
    print(name,p.inner_text('#photoNotice'))
    tap('#film')
    p.wait_for_function('fullPhoto.complete && fullPhoto.naturalWidth>0')
    assert p.evaluate('[fullPhoto.naturalWidth,fullPhoto.naturalHeight]')==[w,h]
    assert p.evaluate('__game.sim.frame')==frame
    assert p.evaluate("""() => {
        const c=document.createElement('canvas');c.width=64;c.height=48;
        const ctx=c.getContext('2d');ctx.drawImage(fullPhoto,0,0,64,48);
        const px=ctx.getImageData(0,0,64,48).data.filter((_,i)=>i%4===1);
        return Math.max(...px)-Math.min(...px)>80;
    }""")
    with p.expect_download() as ev:tap('#exportPhoto')
    assert ev.value.suggested_filename.endswith('.jpg')
    assert ev.value.path().read_bytes()[:3]==b'\xff\xd8\xff'
    if out:ev.value.save_as(out/(name+'.jpg'))

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'),args=['--enable-unsafe-swiftshader'])
    errors=[]
    def page(w,h,touch=False):
        p=browser.new_page(viewport=dict(width=w,height=h),is_mobile=touch,has_touch=touch)
        p.set_default_timeout(120000)
        p.on('pageerror',lambda err:errors.append(str(err)))
        p.on('console',lambda m:errors.append(m.text[:300]) if m.type=='error' else None)
        return p
    p=page(1280,720)
    p.goto(url)
    p.evaluate('__game.fast(93)')
    p.keyboard.press('q')
    p.evaluate('__game.fast(73)')
    before=p.evaluate('[__game.sim.frame,c.width,c.height,__game.flowRegion]')
    p.keyboard.press('r')
    p.keyboard.press('8')
    p.wait_for_function('studio.open && c.width===1280 && c.height===720')
    check_controls(p)
    p.keyboard.press('g')
    assert p.is_visible('#guides') and p.evaluate('__game.FX.flow')
    box=p.locator('#gate').bounding_box()
    p.mouse.click(box['x']+box['width']*.33,box['y']+box['height']*.26)
    focus=float(p.input_value('#distance'))
    print('whale focus',focus)
    assert 25<=focus<=220 and focus!=66
    adjust(p,distance=80,aperture=4,ev=-.2)
    p.wait_for_function('reticle.hidden')
    snap(p,'camera')
    print_photo(p,'whale',2560,1440)
    assert '一時保存' not in p.inner_text('#storageNote')
    snap(p,'album')
    p.keyboard.press('Escape')
    assert p.evaluate('studio.open&&!album.open')
    p.keyboard.press('Escape')
    assert p.evaluate('[__game.sim.frame,c.width,c.height,__game.flowRegion]')==before
    assert p.inner_text('#hold')=='再生'
    p.keyboard.press('8')
    p.keyboard.press('.')
    assert p.evaluate('__game.sim.frame')==before[0]+1
    p.keyboard.press('q')
    assert p.evaluate('__game.studio.speed')==.25
    p.wait_for_function('__game.sim.frame>'+str(before[0]+2))
    p.click('[data-rate="0"]')
    assert p.evaluate('__game.studio.speed')==0
    p.mouse.move(box['x']+120,box['y']+120)
    p.mouse.wheel(0,-180)
    p.wait_for_function('Number(focal.value)>26')
    p.mouse.down()
    p.mouse.move(box['x']+180,box['y']+142)
    p.mouse.up()
    p.click('#homeLens')
    assert p.input_value('#focal')=='26'
    p.click('#endPhoto')
    p.reload()
    p.evaluate('__game.fast(1)')
    p.click('#logOpen')
    p.click('#albumTab')
    p.wait_for_function('fullPhoto.naturalWidth===2560')
    assert '星鯨' in p.inner_text('#photoInfo')
    p.click('#removePhoto')
    p.click('#cancelErase')
    assert p.is_visible('#exportPhoto')
    p.click('#takeMore')
    assert p.evaluate('studio.open && !journal.open && !album.open')
    p.click('#endPhoto')
    print('Clock, controls, JPEG and persistence OK')
    assert not errors,errors
    p.close()

    p=page(390,844,True)
    p.goto(url+'#deep')
    p.evaluate('__game.fast(52)')
    p.tap('#watch')
    p.evaluate('__game.fast(60)')
    p.tap('#photoOpen')
    p.wait_for_function('c.width===864 && c.height===1080')
    for w,h in [(320,568),(568,320),(512,360),(844,390),(390,844)]:
        p.set_viewport_size(dict(width=w,height=h))
        p.wait_for_timeout(140)
        check_controls(p)
        assert p.evaluate('c.width===864')
    adjust(p,focal=44,aperture=3,ev=-.2)
    p.tap('#gate')
    assert p.input_value('#distance')=='79'
    p.wait_for_function('reticle.hidden')
    snap(p,'mobile')
    print_photo(p,'jelly',1728,2160,True)
    p.tap('#closeAlbum')
    p.tap('[data-ratio="1"]')
    p.wait_for_function('c.width===960 && c.height===960')
    adjust(p,focal=65)
    print_photo(p,'macro',1920,1920,True)
    p.tap('#contactSheet button:last-child')
    p.wait_for_function('fullPhoto.naturalHeight===2160')
    p.tap('#removePhoto')
    p.tap('#eraseNow')
    p.wait_for_function('numberPhoto.textContent==="1 / 1" && fullPhoto.naturalWidth===1920')
    p.tap('#closeAlbum')
    p.tap('#endPhoto')
    p.reload()
    p.evaluate('__game.fast(1)')
    p.tap('#logOpen')
    p.tap('#albumTab')
    p.wait_for_function('fullPhoto.naturalWidth===1920')
    p.tap('#removePhoto')
    p.tap('#eraseNow')
    p.wait_for_function('numberPhoto.textContent==="0 / 0"')
    p.tap('#closeAlbum')
    assert p.is_visible('#guideTab')
    print('Touch, rotation, bell focus, multi-photo selection and deletion OK')
    assert not errors,errors
    p.close()

    p=page(844,390,True)
    p.add_init_script("""Object.defineProperty(window,'indexedDB',{get(){throw Error('storage denied')}});
        const ext=WebGL2RenderingContext.prototype.getExtension;
        WebGL2RenderingContext.prototype.getExtension=function(key){
            return key==='EXT_color_buffer_float'?null:ext.call(this,key);
        };""")
    p.goto(url+'#moon')
    p.evaluate('__game.fast(32)')
    p.tap('#watch')
    p.evaluate('__game.fast(60)')
    p.tap('#photoOpen')
    p.tap('[data-ratio="1"]')
    p.wait_for_function('c.width===960 && c.height===960')
    adjust(p,focal=44)
    print_photo(p,'fallback',1920,1920,True)
    assert '一時保存' in p.inner_text('#storageNote')
    p.tap('#closeAlbum')
    p.tap('#endPhoto')
    print('No-float and temporary storage fallback OK')
    assert not errors,errors
    browser.close()
