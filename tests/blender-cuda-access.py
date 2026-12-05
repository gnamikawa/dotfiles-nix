import os
import ctypes

import bpy

ctypes.CDLL("libcuda.so.1")


preferences = bpy.context.preferences.addons["cycles"].preferences
preferences.compute_device_type = "CUDA"
preferences.get_devices()

devices = [device for device in preferences.devices if device.type == "CUDA"]
device_names = {device.name for device in devices}
required_devices = {
    "NVIDIA GeForce GTX 1650",
    "NVIDIA GeForce RTX 3070",
}
missing_devices = required_devices - device_names

if missing_devices:
    raise RuntimeError(f"Cycles cannot access required CUDA devices: {sorted(missing_devices)}")

for device in devices:
    device.use = device.name in required_devices

print(f"Cycles discovered CUDA devices: {', '.join(sorted(device_names))}")

if os.environ.get("BLENDER_CUDA_TEST_RENDER") == "1":
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "GPU"
    scene.cycles.samples = 1
    scene.render.resolution_x = 32
    scene.render.resolution_y = 32
    scene.render.resolution_percentage = 100
    scene.render.filepath = "/tmp/blender-cuda-access.png"

    bpy.ops.render.render(write_still=True)
    print("Cycles rendered with both CUDA devices enabled")
