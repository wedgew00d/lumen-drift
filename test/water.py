"""python test/water.py [capture directory] — requires Playwright + Chromium."""
from pathlib import Path
import os, sys
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
output = Path(sys.argv[1]) if len(sys.argv)>1 else None
if output:
    output.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv("CHROME_BIN"),args=["--enable-unsafe-swiftshader"])
    page=browser.new_page(viewport={"width":1280,"height":720})
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.on("console",lambda m:errors.append(m.text) if m.type=="error" else None)
    page.goto((root/"index.html").as_uri()+"?manual")
    page.evaluate("document.querySelector('#clean').click(); document.querySelector('#clean').style.opacity=0")
    for i in (2,1,0):
        page.evaluate("(i)=>{__game.warp(i);__game.fast(120)}",i)
        page.keyboard.press("r")
        start=page.evaluate("__game.sim.frame")
        for mode in ("water","legacy"):
            page.evaluate("__game.draw()")
            assert page.evaluate("__game.FX.prior")== (mode=="legacy")
            assert page.evaluate("__game.sim.frame")==start
            if output:
                page.screenshot(path=str(output/f"{mode}-{i}.png"))
            page.keyboard.press("b")
        print(i, page.inner_text("#zone"), start)
    assert not errors, errors
    browser.close()
