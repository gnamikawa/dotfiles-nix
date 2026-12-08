import addon_utils
import bpy

MODULE = "bl_ext.system.vmv"

assert MODULE in {module.__name__ for module in addon_utils.modules()}, (
    "Preferences does not list vmv as an extension"
)
assert not hasattr(bpy.types.TextCurve, "vmv"), "vmv is on before it is switched on"

bpy.ops.preferences.addon_enable(module=MODULE)
assert hasattr(bpy.types.TextCurve, "vmv"), "switching vmv on did not register it"

from bl_ext.system.vmv.blender_text import make_vertical

curve = bpy.data.curves.new("probe", "FONT")
curve.body = "日本語"
text_object = bpy.data.objects.new("probe", curve)
bpy.context.scene.collection.objects.link(text_object)
make_vertical(text_object, family="Noto Sans CJK JP", style="Regular", size=1.0)

assert curve.vmv.error == "", curve.vmv.error
assert len(bpy.data.objects["probe vmv geometry"].data.splines) > 0, "nothing was drawn"
assert "ime_begin" in bpy.types.Window.bl_rna.functions, (
    "Python cannot turn the input method on"
)
assert "ime_result" in bpy.types.Event.bl_rna.properties, (
    "Python cannot read input method text"
)
