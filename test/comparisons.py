"""Capture frozen v0.6.0 comparisons. Usage: python test/comparisons.py [output directory]"""
from pathlib import Path
import os
import sys

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
out = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("comparisons")
out.mkdir(parents=True, exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME_BIN"),
                                 args=["--enable-unsafe-swiftshader"])
    page = browser.new_page(viewport={"width": 960, "height": 540})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.goto((root / "index.html").as_uri() + "?manual")
    page.wait_for_function("window.__ready")
    page.evaluate("document.querySelector('#clean').click(); document.querySelector('#clean').style.opacity=0")

    def freeze(key, frames, observe=False):
        page.keyboard.press(key)
        if observe:
            page.keyboard.press("c")
            page.evaluate("__game.fast(60)")
            page.keyboard.press("q")
        page.evaluate("n => __game.fast(n)", frames)
        page.keyboard.press("r")
        return page.evaluate("__game.sim.frame")

    def capture(flag, frame, state):
        page.evaluate("""([flag, state]) => {
            __game.FX[flag] = state;
            __game.draw();
        }""", [flag, state])
        assert page.evaluate("__game.sim.frame") == frame
        return page.screenshot(type="jpeg", quality=92)

    def compare(flag, frame):
        enabled = capture(flag, frame, True)
        disabled = capture(flag, frame, False)
        assert enabled != disabled, flag
        assert capture(flag, frame, True) == enabled, flag
        (out / f"{flag}-on.jpg").write_bytes(enabled)
        (out / f"{flag}-off.jpg").write_bytes(disabled)
        print(flag, frame, "OK")

    compare("swell", freeze("1", 120))
    frame = freeze("3", 78, observe=True)
    compare("glass", frame)
    compare("bio", frame)
    compare("strata", freeze("4", 62))
    assert not errors, errors
    browser.close()
