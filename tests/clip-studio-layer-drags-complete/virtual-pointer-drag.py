import sys
import time

from pywayland.client import Display
from protocols.wayland import WlSeat
from protocols.wlr_virtual_pointer_unstable_v1 import ZwlrVirtualPointerManagerV1

BTN_LEFT = 0x110
PRESSED = 1
RELEASED = 0


def milliseconds():
    return int(time.monotonic() * 1000) & 0xFFFFFFFF


def bind_seat_and_virtual_pointer_manager(display):
    found = {}

    def on_global(registry, name, interface, version):
        if interface == "wl_seat":
            found["seat"] = registry.bind(name, WlSeat, 1)
        elif interface == "zwlr_virtual_pointer_manager_v1":
            found["manager"] = registry.bind(name, ZwlrVirtualPointerManagerV1, 1)

    registry = display.get_registry()
    registry.dispatcher["global"] = on_global
    display.roundtrip()
    return found["seat"], found["manager"]


def send_frame(display, pointer, event):
    event()
    pointer.frame()
    display.flush()


def drag(dx, dy, steps):
    display = Display()
    display.connect()
    seat, manager = bind_seat_and_virtual_pointer_manager(display)
    pointer = manager.create_virtual_pointer(seat)

    send_frame(display, pointer, lambda: pointer.motion(milliseconds(), 1, 0))
    send_frame(display, pointer, lambda: pointer.motion(milliseconds(), -1, 0))
    time.sleep(0.4)
    send_frame(display, pointer, lambda: pointer.button(milliseconds(), BTN_LEFT, PRESSED))
    time.sleep(0.3)
    for _ in range(steps):
        send_frame(display, pointer, lambda: pointer.motion(milliseconds(), dx / steps, dy / steps))
        time.sleep(0.04)
    time.sleep(0.4)
    send_frame(display, pointer, lambda: pointer.button(milliseconds(), BTN_LEFT, RELEASED))

    pointer.destroy()
    display.roundtrip()
    display.disconnect()


drag(float(sys.argv[1]), float(sys.argv[2]), int(sys.argv[3]) if len(sys.argv) > 3 else 25)
