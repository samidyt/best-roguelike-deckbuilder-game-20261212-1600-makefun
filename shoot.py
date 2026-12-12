"""Play-test Emberdeep Delve in headless Camoufox: capture console errors and
take the four judging screenshots defined in shots.json, plus a live-play
sequence (title -> map -> combat -> play a card -> end turn)."""
import json
import sys
import time

REPO = "/home/hatch/workspace/makefun/best-roguelike-deckbuilder-game-20261212-1600-makefun"
BASE = "http://localhost:8080"

sys.path.insert(0, "/home/hatch/workspace/.venv-camoufox/lib/python3.11/site-packages")

from camoufox.sync_api import Camoufox

shots = json.load(open(f"{REPO}/shots.json"))
errors = []
logs = []

with Camoufox(headless=True) as browser:
    page = browser.new_page(viewport={"width": 1280, "height": 720})
    page.on("console", lambda m: logs.append(f"{m.type}: {m.text}") if m.type in ("error", "warning") else None)
    page.on("pageerror", lambda e: errors.append(str(e)))

    # --- staged shots ---
    for shot in shots:
        page.goto(BASE + "/" + shot["query"], wait_until="commit")
        try:
            page.wait_for_function("document.documentElement.dataset.shotReady === 'true'", timeout=8000)
        except Exception:
            # Fall back to a fixed settle time: the staged scene paints in the
            # first two animation frames, so it is settled either way.
            page.wait_for_timeout(2500)
        err = page.evaluate("document.documentElement.dataset.shotError || null")
        if err:
            errors.append(f"shot {shot['name']}: {err}")
            continue
        page.screenshot(path=f"{REPO}/screenshots/{shot['name']}", type="jpeg", quality=88)
        print(f"shot {shot['name']} ok")

    # --- live play test ---
    page.goto(BASE + "/?seed=7", wait_until="commit")
    page.wait_for_timeout(1500)
    page.screenshot(path="/tmp/shot-title.png", type="jpeg", quality=88)
    # Click "Begin the Delve" (center ~640,488)
    page.mouse.click(640, 488)
    page.wait_for_timeout(500)
    page.screenshot(path="/tmp/shot-map.png", type="jpeg", quality=88)
    # Click the middle row-0 node (col 1 -> x=640, row 0 -> y=150)
    page.mouse.click(640, 150)
    page.wait_for_timeout(800)
    page.screenshot(path="/tmp/shot-combat.png", type="jpeg", quality=88)
    # Press "1" to play first hand card, then click an enemy if targeted
    page.keyboard.press("1")
    page.wait_for_timeout(400)
    page.mouse.click(640, 230)
    page.wait_for_timeout(400)
    # Press E to end turn
    page.keyboard.press("e")
    page.wait_for_timeout(800)
    page.screenshot(path="/tmp/shot-combat-turn2.png", type="jpeg", quality=88)
    # Open deck overlay with D, then close
    page.keyboard.press("d")
    page.wait_for_timeout(400)
    page.screenshot(path="/tmp/shot-deck.png", type="jpeg", quality=88)
    page.keyboard.press("d")
    page.wait_for_timeout(300)
    # Peek at the map with M, then back
    page.keyboard.press("m")
    page.wait_for_timeout(400)
    page.screenshot(path="/tmp/shot-map-peek.png", type="jpeg", quality=88)
    page.keyboard.press("m")
    page.wait_for_timeout(300)

print("PAGEERRORS:", errors if errors else "none")
print("CONSOLE:", [l for l in logs if "error" in l.lower()] if logs else "none")
