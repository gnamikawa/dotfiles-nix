import sys

import addon_utils
import bpy


def fail(message):
    """Print the failure and exit Blender with a non-zero status."""
    print(f"FAIL: {message}")
    sys.stdout.flush()
    sys.exit(1)


def select_new_text_object(body):
    """Create a text object holding `body` and make it the only selected, active object."""
    curve = bpy.data.curves.new("source", "FONT")
    curve.body = body
    text = bpy.data.objects.new("source", curve)
    bpy.context.scene.collection.objects.link(text)
    bpy.ops.object.select_all(action="DESELECT")
    text.select_set(True)
    bpy.context.view_layer.objects.active = text


def convert_and_freeze(freeze_type):
    """Turn a fresh text object into vertical text, then freeze it to `freeze_type`."""
    select_new_text_object("abc、\n(de)")
    if bpy.ops.tategaki.convert_text() != {"FINISHED"}:
        fail("convert_text did not finish")
    result = bpy.ops.tategaki.freeze(freeze_type=freeze_type)
    if result != {"FINISHED"}:
        fail(f"freeze to {freeze_type} returned {result}")


addon_utils.enable("tategaki_text", default_set=True, handle_error=None)
if not addon_utils.check("tategaki_text")[1]:
    fail("the add-on did not enable")

convert_and_freeze("MESH")
convert_and_freeze("CURVE")

frozen_types = {
    obj.type for obj in bpy.context.scene.objects if obj.name.endswith(".freeze")
}
if frozen_types != {"MESH", "CURVE"}:
    fail(f"frozen objects have types {frozen_types}")

print("PASS")
sys.stdout.flush()
sys.exit(0)
