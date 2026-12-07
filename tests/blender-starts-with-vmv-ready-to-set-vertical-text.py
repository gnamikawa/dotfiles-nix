import bpy

from vmv.blender_text import make_vertical
from vmv.fonts import installed_catalog

assert hasattr(bpy.types.TextCurve, "vmv"), "vmv is not registered at startup"
assert "Noto Sans CJK JP" in installed_catalog().families(), "vmv cannot list fonts"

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
