import json
import os
import subprocess
import threading
import time

SCREEN_WIDTH = 1920
CARD_ROW, WINDOW_ROW = 250, 600
PHOTOS = 40
GLIDE_SECONDS = 10


def dispatch(call):
    subprocess.run(["hyprctl", "dispatch", call], check=True, stdout=subprocess.DEVNULL)


def first_and_last(row, colour):
    hits = [
        x
        for x in range(SCREEN_WIDTH)
        if all(abs(row[3 * x + i] - colour[i]) < 60 for i in range(3))
    ]
    return (hits[0], hits[-1]) if hits else None


def photograph():
    height = WINDOW_ROW - CARD_ROW + 1
    area = f"0,{CARD_ROW} {SCREEN_WIDTH}x{height}"
    shot = subprocess.run(
        ["grim", "-t", "ppm", "-g", area, "-"], check=True, capture_output=True
    ).stdout
    row_bytes = SCREEN_WIDTH * 3
    pixels = shot[-row_bytes * height :]
    card = first_and_last(pixels[:row_bytes], (0, 255, 0))
    window = first_and_last(pixels[-row_bytes:], (255, 0, 255))
    return card and window and (window[0], card[0] - window[0])


clients = json.loads(subprocess.check_output(["hyprctl", "-j", "clients"]))
address = next(c["address"] for c in clients if c["title"] == "dragged")
window = f'window = "address:{address}"'
dispatch(f'hl.dsp.window.float({{ {window}, action = "on" }})')
glides = os.environ.get("GLIDE") == "1"
no_anim = "0" if glides else "1"
dispatch(
    f'hl.dsp.window.set_prop({{ {window}, prop = "no_anim", value = "{no_anim}" }})'
)
dispatch(f"hl.dsp.window.resize({{ {window}, x = 800, y = 600 }})")
dispatch(f"hl.dsp.window.move({{ {window}, x = 100, y = 200, relative = false }})")
time.sleep(GLIDE_SECONDS + 1 if glides else 1.5)
print("rest", *photograph(), flush=True)

done = threading.Event()


def keep_moving():
    step = 0
    while not done.is_set():
        along = step * 37 % 1600
        x = 100 + (along if along < 800 else 1600 - along)
        dispatch(f"hl.dsp.window.move({{ {window}, x = {x}, y = 200, relative = false }})")
        step += 1


def glide_once():
    dispatch(f"hl.dsp.window.move({{ {window}, x = 1000, y = 200, relative = false }})")


mover = threading.Thread(target=glide_once if glides else keep_moving)
mover.start()
try:
    for _ in range(PHOTOS):
        print("moving", *(photograph() or ("unseen", "unseen")), flush=True)
finally:
    done.set()
    mover.join()
