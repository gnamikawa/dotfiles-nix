import mmap
import os
import sys

from pywayland.client import Display
from protocols.wayland import WlCompositor, WlShm
from protocols.wlr_layer_shell_unstable_v1 import ZwlrLayerShellV1, ZwlrLayerSurfaceV1

NAMESPACE, MARGIN, WIDTH, HEIGHT = sys.argv[1], int(sys.argv[2]), 300, 150
GREEN = bytes([0, 255, 0, 255])
WANTED = {
    "wl_compositor": (WlCompositor, 4),
    "wl_shm": (WlShm, 1),
    "zwlr_layer_shell_v1": (ZwlrLayerShellV1, 1),
}

display = Display()
display.connect()
found = {}


def on_global(registry, name, interface, version):
    if interface in WANTED:
        found[interface] = registry.bind(name, *WANTED[interface])


registry = display.get_registry()
registry.dispatcher["global"] = on_global
display.roundtrip()

pixels = os.memfd_create("card")
os.ftruncate(pixels, WIDTH * HEIGHT * 4)
mmap.mmap(pixels, WIDTH * HEIGHT * 4).write(GREEN * (WIDTH * HEIGHT))
pool = found["wl_shm"].create_pool(pixels, WIDTH * HEIGHT * 4)
buffer = pool.create_buffer(0, WIDTH, HEIGHT, WIDTH * 4, WlShm.format.xrgb8888.value)

surface = found["wl_compositor"].create_surface()
layer = found["zwlr_layer_shell_v1"].get_layer_surface(
    surface, None, ZwlrLayerShellV1.layer.overlay.value, NAMESPACE
)
layer.set_size(WIDTH, HEIGHT)
layer.set_anchor(
    ZwlrLayerSurfaceV1.anchor.top.value | ZwlrLayerSurfaceV1.anchor.left.value
)
layer.set_exclusive_zone(-1)
layer.set_margin(MARGIN, 0, 0, MARGIN)


def on_configure(layer, serial, width, height):
    layer.ack_configure(serial)
    surface.attach(buffer, 0, 0)
    surface.damage(0, 0, WIDTH, HEIGHT)
    surface.commit()


layer.dispatcher["configure"] = on_configure
surface.commit()
while display.dispatch(block=True) != -1:
    pass
