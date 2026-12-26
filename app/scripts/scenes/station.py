"""Draws the petrol station of the tutorial at night, in three layers that pass at their own speeds.

The camera is the one of scenes.html, so the station stands on the same road. Needs Blender's Python
module and Pillow, which the app itself does not use:
    uv run --python 3.11 --with bpy==5.0.1 --with pillow app/scripts/scenes/station.py
"""

import math
import random
import sys
import tempfile
from pathlib import Path

import bpy
from mathutils import Matrix, Vector
from PIL import Image, ImageFilter

OUT = Path(__file__).resolve().parents[2] / "src/screens/scenes"
W, H, HORIZON, LENS = 1206, 1500, 949, 3708
VIEWS = {
    "": dict(height=1.06, turn=54, near=11.6, canopy=(-7, 13.5), pumps=(1.3, 6.6), shop=(-3, 27)),
    # The drawn cars are seen from the side, where the road shows only seven metres.
    "-side": dict(height=1.37, turn=0, near=14.9, canopy=(-12, 3.1), pumps=(-2.3, 1.9), shop=(-9, 3.6)),
}
args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
SAMPLES = int(args[0]) if args else 64
ONLY = args[1] if len(args) > 1 else None  # one of the names in VIEWS

scene = bpy.context.scene
layers = {}


def material(name, color, rough=0.5, metal=0.0, glow=0.0, coat=0.0, glass=False):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["Coat Weight"].default_value = coat
    if glass:
        b.inputs["Alpha"].default_value = 0.12
    if glow:
        b.inputs["Emission Color"].default_value = (*color, 1)
        b.inputs["Emission Strength"].default_value = glow
    return m


def box(layer, x, y, z, mat, bevel=0.0):
    """A box from the first to the second value on each axis: along the road, across it and up."""
    size = [b - a for a, b in (x, y, z)]
    bpy.ops.mesh.primitive_cube_add(size=1, location=[(a + b) / 2 for a, b in (x, y, z)])
    o = bpy.context.object
    o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False)
    if bevel:
        mod = o.modifiers.new("bevel", "BEVEL")
        mod.width, mod.segments = bevel, 4
        bpy.ops.object.shade_smooth_by_angle()
    o.data.materials.append(mat)
    layers.setdefault(layer, []).append(o)
    return o


def rod(layer, x, y, z, radius, mat):
    bpy.ops.mesh.primitive_cylinder_add(
        radius=radius, depth=z[1] - z[0], vertices=48, location=(x, y, sum(z) / 2)
    )
    o = bpy.context.object
    bpy.ops.object.shade_smooth_by_angle()
    o.data.materials.append(mat)
    layers.setdefault(layer, []).append(o)


def hose(layer, points, radius, mat):
    curve = bpy.data.curves.new("hose", "CURVE")
    curve.dimensions, curve.bevel_depth, curve.bevel_resolution = "3D", radius, 6
    line = curve.splines.new("BEZIER")
    line.bezier_points.add(len(points) - 1)
    for p, at in zip(line.bezier_points, points):
        p.co = at
        p.handle_left_type = p.handle_right_type = "AUTO"
    o = bpy.data.objects.new("hose", curve)
    scene.collection.objects.link(o)
    curve.materials.append(mat)
    layers.setdefault(layer, []).append(o)


def light(at, size, watts, color, turn=(0, 0, 0), shine=1.0):
    data = bpy.data.lights.new("light", "AREA")
    data.shape, data.size, data.size_y = "RECTANGLE", *size
    data.energy, data.color, data.specular_factor = watts, color, shine
    o = bpy.data.objects.new("light", data)
    o.location, o.rotation_euler = at, turn
    o.visible_camera = False
    scene.collection.objects.link(o)


def build(view):
    white = material("white", (0.78, 0.81, 0.85), 0.35, coat=0.3)
    soffit = material("soffit", (0.34, 0.37, 0.42), 0.6)
    blue = material("blue", (0.008, 0.085, 0.52), 0.28, glow=0.3, coat=0.6)
    steel = material("steel", (0.5, 0.53, 0.58), 0.3, metal=0.9)
    dark = material("dark", (0.012, 0.014, 0.018), 0.4)
    rubber = material("rubber", (0.006, 0.006, 0.007), 0.45)
    concrete = material("concrete", (0.3, 0.31, 0.32), 0.85)
    panel = material("panel", (0.82, 0.91, 1.0), glow=3.2)
    strip = material("strip", (0.45, 0.75, 1.0), glow=7)
    screen = material("screen", (0.25, 0.65, 1.0), glow=1.6)
    glass = material("glass", (0.6, 0.7, 0.8), 0.04, glass=True)
    wall = material("wall", (0.09, 0.1, 0.12), 0.7)
    warm = material("warm", (1.0, 0.72, 0.42), glow=1.1)
    random.seed(4)

    # The canopy with its lights.
    x0, x1 = view["canopy"]
    y0, y1 = 5.6, 11.2
    box("canopy", (x0, x1), (y0, y1), (3.72, 3.8), soffit)
    box("canopy", (x0 - 0.03, x1 + 0.03), (y0 - 0.05, y0 + 0.02), (3.68, 4.3), blue, 0.03)
    box("canopy", (x1 - 0.02, x1 + 0.05), (y0 - 0.05, y1), (3.68, 4.3), blue, 0.03)
    box("canopy", (x0, x1 + 0.06), (y0 - 0.075, y0 - 0.045), (3.7, 3.735), strip)
    box("canopy", (x1 + 0.045, x1 + 0.075), (y0 - 0.05, y1), (3.7, 3.735), strip)
    box("canopy", (x0, x1 + 0.03), (y0 - 0.06, y1), (4.3, 4.33), white)
    x = x1 - 1.4
    while x > x0:
        for y in (6.7, 9.6):
            box("canopy", (x - 0.32, x + 0.32), (y - 0.32, y + 0.32), (3.7, 3.725), panel)
            light((x, y, 3.66), (0.6, 0.6), 62, (0.82, 0.91, 1.0))
        x -= 1.9
    for p in view["pumps"]:
        rod("canopy", p + 1.0, 8.2, (0, 3.75), 0.16, steel)
        box("canopy", (p + 0.8, p + 1.2), (8.0, 8.4), (0, 0.9), blue, 0.04)

    # The pumps on their island.
    first, last = view["pumps"]
    box("pumps", (first - 1.5, last + 9), (3.0, 4.3), (0, 0.15), concrete, 0.05)
    box("pumps", (first - 1.5, last + 9), (2.985, 3.0), (0.03, 0.1), material("edge", (0.85, 0.6, 0.05), 0.5))
    for p in view["pumps"]:
        box("pumps", (p - 0.48, p + 0.48), (3.35, 3.9), (0.15, 0.3), dark, 0.02)
        box("pumps", (p - 0.5, p + 0.5), (3.33, 3.92), (0.3, 1.86), white, 0.06)
        box("pumps", (p - 0.54, p + 0.54), (3.28, 3.97), (1.86, 2.24), blue, 0.06)
        box("pumps", (p - 0.545, p + 0.545), (3.275, 3.3), (1.85, 1.875), strip)
        box("pumps", (p - 0.4, p + 0.4), (3.315, 3.34), (1.3, 1.76), dark, 0.02)
        box("pumps", (p - 0.32, p + 0.32), (3.305, 3.32), (1.5, 1.68), screen)
        box("pumps", (p - 0.32, p + 0.02), (3.305, 3.32), (1.37, 1.44), screen)
        box("pumps", (p - 0.4, p + 0.4), (3.31, 3.34), (0.55, 1.18), dark, 0.03)
        for i, c in enumerate([(0.02, 0.2, 0.75), (0.7, 0.42, 0.03), (0.35, 0.36, 0.38)]):
            n = p - 0.24 + i * 0.24
            grip = material("grip", c, 0.4)
            box("pumps", (n - 0.045, n + 0.045), (3.2, 3.33), (0.92, 1.1), grip, 0.02)
            box("pumps", (n - 0.03, n + 0.03), (3.2, 3.27), (0.72, 0.95), rubber, 0.015)
            hose(
                "pumps",
                [(n, 3.24, 0.74), (n + 0.05, 3.12, 0.38), (n + 0.12, 3.2, 0.62), (p + 0.47, 3.33, 1.2)],
                0.017,
                rubber,
            )
        for side in (-0.95, 0.95):
            rod("pumps", p + side, 3.3, (0.15, 0.85), 0.06, material("post", (0.85, 0.6, 0.05), 0.4))

    # The shop behind them.
    s0, s1 = view["shop"]
    y = 14.2
    box("shop", (s0, s1), (y, y + 5), (3.0, 3.75), wall)
    box("shop", (s0, s1), (y - 0.1, y), (3.0, 3.55), blue, 0.02)
    box("shop", (s0, s1), (y - 0.12, y - 0.1), (2.97, 3.01), strip)
    box("shop", (s0, s1), (y + 4.9, y + 5), (0, 3), warm)
    box("shop", (s0, s1), (y, y + 5), (-0.02, 0.02), concrete)
    box("shop", (s0, s1), (y, y + 0.04), (0.25, 3), glass)
    box("shop", (s0, s1), (y - 0.02, y + 0.1), (0, 0.28), wall)
    x = s0
    while x <= s1:
        box("shop", (x - 0.04, x + 0.04), (y - 0.03, y + 0.06), (0, 3), dark)
        if x + 1.7 < s1:
            box("shop", (x + 0.2, x + 1.6), (y + 1.6, y + 2.1), (0, 1.75), wall)
            for level in (0.25, 0.7, 1.15, 1.6):
                gx = x + 0.24
                while gx < x + 1.5:
                    w, h = random.uniform(0.07, 0.16), random.uniform(0.18, 0.34)
                    c = random.choice(
                        [(0.6, 0.06, 0.04), (0.7, 0.45, 0.05), (0.06, 0.3, 0.55), (0.6, 0.6, 0.55), (0.08, 0.4, 0.15)]
                    )
                    box("shop", (gx, gx + w), (y + 1.5, y + 1.62), (level, level + h), material("goods", c, 0.5))
                    gx += w + 0.02
            light((x + 0.9, y + 1.2, 2.9), (1.2, 1.2), 55, (1.0, 0.8, 0.55))
        x += 1.9

    # The lights over the car, which are out of the picture.
    middle = sum(view["pumps"]) / 2
    light((middle, -2.5, 4.4), (7, 1.5), 420, (0.82, 0.91, 1.0), (math.radians(58), 0, 0), shine=0.0)

    # Unseen, but it throws the light back up.
    bpy.ops.mesh.primitive_plane_add(size=80)
    ground = bpy.context.object
    ground.data.materials.append(material("ground", (0.06, 0.065, 0.075), 0.35))
    ground.visible_camera = False


def camera(view):
    data = bpy.data.cameras.new("camera")
    data.sensor_width, data.sensor_fit = 36, "HORIZONTAL"
    data.lens = LENS / W * 36
    data.shift_y = (HORIZON - H / 2) / W
    data.dof.use_dof, data.dof.focus_distance, data.dof.aperture_fstop = True, view["near"] + 2.5, 1.6
    o = bpy.data.objects.new("camera", data)
    t = math.radians(view["turn"])
    ahead, right = Vector((math.sin(t), math.cos(t), 0)), Vector((math.cos(t), -math.sin(t), 0))
    at = -view["near"] * ahead + Vector((0, 0, view["height"]))
    turned = Matrix((right, Vector((0, 0, 1)), -ahead)).transposed().to_4x4()
    o.matrix_world = Matrix.Translation(at) @ turned
    scene.collection.objects.link(o)
    scene.camera = o


for suffix, view in VIEWS.items():
    if ONLY is not None and suffix != ONLY:
        continue
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    layers.clear()
    scene.render.engine = "CYCLES"
    scene.cycles.samples, scene.cycles.use_denoising = SAMPLES, True
    scene.cycles.max_bounces, scene.cycles.transparent_max_bounces = 5, 12
    scene.render.resolution_x, scene.render.resolution_y = W, H
    scene.render.film_transparent = True
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    world = bpy.data.worlds.new("night")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.012, 0.02, 0.05, 1)
    scene.world = world
    build(view)
    camera(view)
    for name, objects in layers.items():
        for other, others in layers.items():
            for o in others:
                o.visible_camera = other == name
        with tempfile.TemporaryDirectory() as folder:
            scene.render.filepath = folder + "/layer.png"
            bpy.ops.render.render(write_still=True)
            Image.open(scene.render.filepath).save(OUT / f"station-{name}{suffix}.webp", quality=82, method=6)

# The home screen of the last step: the station, far out of focus.
if not ONLY:
    picture = Image.open(OUT / "night-bare.jpg").convert("RGBA")
    for name in ("shop", "canopy", "pumps"):
        picture.alpha_composite(Image.open(OUT / f"station-{name}.webp").convert("RGBA"))
    picture = picture.convert("RGB").resize((402, 500), Image.LANCZOS)
    picture = picture.filter(ImageFilter.GaussianBlur(20)).point(lambda value: int(value * 0.75))
    picture.save(OUT / "home.jpg", quality=88)
