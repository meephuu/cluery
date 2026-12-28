"""The archive box (the case archive), built in Blender like the evidence pictures.

    blender -b --factory-startup -P scripts/art/archive_box.py -- [desk|back|front ...] [--samples N] [--out DIR]

desk:  the open box as it stands on the desk, seen from above, for public/art/desk/archive-box.webp.
back:  the box up close, looking down into it, without its front wall.
front: only that front wall. The game puts the case folders between the two.

One Blender unit is 100 scene units. The box has no text: the game writes its label.
"""

import math
import random
import sys
from pathlib import Path

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).parent))
from evidence import add, bevel, box, develop, grid, light, mat, reset, shoot, tube, world  # noqa: E402

OUT = Path(__file__).resolve().parents[2] / "public" / "art" / "desk"
# What the close pictures keep of their frames (the layout in src/desk/ArchiveBox.tsx is measured on the full frame).
CLOSE_CROP = (0.19, 0.81, 0.22, 0.79)
W, D, H, T = 8.6, 9.4, 5.2, 0.09  # width, depth, height, thickness of the cardboard


def tinted(color, spread=0.12, rough=0.85, scale=1.6, bump=0.12, stretch=(1, 1, 1)):
    """Card or paper: one colour, mottled and slightly uneven."""
    m = mat(color, rough)
    t = m.node_tree
    b = t.nodes["Principled BSDF"]
    pos, mp = t.nodes.new("ShaderNodeTexCoord"), t.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = stretch
    n = t.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value, n.inputs["Detail"].default_value = scale, 12
    ramp = t.nodes.new("ShaderNodeValToRGB")
    lo, hi = ramp.color_ramp.elements
    lo.position, hi.position = 0.3, 0.72
    lo.color = (*(c * (1 - spread) for c in color), 1)
    hi.color = (*(min(1, c * (1 + spread)) for c in color), 1)
    bmp = t.nodes.new("ShaderNodeBump")
    bmp.inputs["Strength"].default_value, bmp.inputs["Distance"].default_value = bump, 0.05
    t.links.new(pos.outputs["Object"], mp.inputs[0])
    t.links.new(mp.outputs[0], n.inputs["Vector"])
    t.links.new(n.outputs[0], ramp.inputs[0])
    t.links.new(ramp.outputs[0], b.inputs["Base Color"])
    t.links.new(n.outputs[0], bmp.inputs["Height"])
    t.links.new(bmp.outputs[0], b.inputs["Normal"])
    return m


def board():
    return tinted((0.78, 0.60, 0.29), 0.06, scale=1.4, bump=0.05)


def front_wall(card, band, white):
    """The end the player sees: a hand hole, a band of colour along the bottom, a blank label."""
    y = -D / 2
    hole, hz = 1.15, H - 1.0
    for size, at in (
        ((W, T, H - 1.3), (0, y, (H - 1.3) / 2)),
        ((W, T, 0.7), (0, y, H - 0.35)),
        ((W / 2 - hole, T, 0.6), (-(W / 2 + hole) / 2, y, hz)),
        ((W / 2 - hole, T, 0.6), ((W / 2 + hole) / 2, y, hz)),
    ):
        box(at, size, card)
    box((0, y - T / 2 - 0.004, 0.62), (W + 0.02, 0.012, 1.24), band)
    label = box((0, y - T / 2 - 0.02, 2.3), (4.7, 0.012, 2.25), white, (0, 0.6, 0))
    bevel(label, 0.004)


def shell(card, band, front=True, white=None):
    box((0, 0, T / 2), (W, D, T), card)
    box((0, D / 2, H / 2), (W, T, H), card)
    for s in (-1, 1):
        box((s * W / 2, 0, H / 2), (T, D + T, H), card)
        box((s * (W / 2 + T / 2 + 0.004), 0, 0.62), (0.012, D + T, 1.24), band)
    if front:
        front_wall(card, band, white)


def file(y, high, m, tab=None, lean=0.0, wide=None):
    """One folder standing in the box, its tab (if any) centred at `tab`."""
    wide = wide or W - 0.55
    sag = random.uniform(-0.05, 0.05)
    rows = []
    for k in range(9):
        z = high * k / 8
        rows.append([(-wide / 2 + wide * u / 16, y + lean * z + sag * math.sin(u / 16 * math.pi) * z / high, z) for u in range(17)])
    o = add(grid(rows), m, (0, 0, 0.1), smooth=True)
    o.modifiers.new("s", "SOLIDIFY").thickness = 0.035
    if tab is not None:
        t = box((tab, y + lean * high, high + 0.2), (1.7, 0.035, 0.42), m)
        bevel(t, 0.012)


def folder_colours():
    return (
        [tinted((0.62, 0.46, 0.25), 0.1) for _ in range(3)]
        + [tinted((0.36, 0.19, 0.08), 0.1) for _ in range(2)]
        + [tinted((0.055, 0.085, 0.06), 0.15) for _ in range(2)]
    )


def pack(first, last, step, high=(4.45, 4.9), skip_tabs=False):
    colours = folder_colours()
    tabs = [t * W for t in (-0.31, -0.105, 0.105, 0.31)]
    y, i = first, 0
    while y < last:
        m = random.choice(colours)
        tab = None if skip_tabs or random.random() < 0.35 else tabs[i % 4]
        file(y, random.uniform(*high), m, tab, random.uniform(-0.01, 0.03))
        if random.random() < 0.3:
            file(y + 0.05, random.uniform(4.2, 4.5), tinted((0.8, 0.76, 0.66), 0.04), wide=W - 0.9)
        y += step * random.uniform(0.7, 1.3)
        i += 1


def warm(*args):
    light(*args).data.color = (1, 0.86, 0.68)


def frame(loc, at, lens, size, shift=(0, 0), crop=None):
    data = bpy.data.cameras.new("c")
    data.lens, data.shift_x, data.shift_y = lens, *shift
    data.clip_end = 1000
    o = bpy.data.objects.new("c", data)
    bpy.context.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = (Vector(at) - o.location).to_track_quat("-Z", "Y").to_euler()
    s = bpy.context.scene
    s.camera = o
    s.render.resolution_x, s.render.resolution_y = size
    if crop:  # left, right, top and foot, as parts of the picture
        s.render.use_border = s.render.use_crop_to_border = True
        s.render.border_min_x, s.render.border_max_x = crop[:2]
        s.render.border_min_y, s.render.border_max_y = 1 - crop[3], 1 - crop[2]
    bpy.context.view_layer.update()
    return o


def desk():
    """From above, as the desk is seen: the player sits towards -Y, so the front wall shows a little.
    It is wider and less deep than up close: it stands along the top of the case folders."""
    world(0.12)
    card, band, white = board(), tinted((0.22, 0.035, 0.028), 0.12), tinted((0.78, 0.73, 0.62), 0.05)
    shell(card, band, True, white)
    pack(-D / 2 + 0.5, D / 2 - 0.4, 0.42)
    warm("AREA", (-14, 6, 16), (0, 0, 2), 4600, 5)
    warm("AREA", (4, -14, 14), (0, 0, 1), 1300, 8)
    # Straight down, but standing off towards the player and to the right: shifted, not turned.
    cam = (5, -17, 46)
    size = (2000, 1516)
    lens = 100 * 1516 / 2000
    unit = lens / 36 / 46  # how much of the picture's longer side one unit takes, on the floor
    top = 46 / (46 - H)
    mid = (-cam[0] * (1 + top) / 2, -cam[1] * (1 + top) / 2)
    shift = (mid[0] * unit, mid[1] * unit)
    c = frame(cam, (cam[0], cam[1], 0), lens, size, shift)

    def seen(x, y, z):
        v = world_to_camera_view(bpy.context.scene, c, Vector((x, y, z)))
        return v.x, 1 - v.y

    corners = [
        seen(x * (W / 2 + 0.1), y * (D / 2 + 0.1), z)
        for x in (-1, 1)
        for y in (-1, 1)
        for z in (0, H)
    ]
    left, right = min(p[0] for p in corners) - 0.004, max(p[0] for p in corners) + 0.004
    top, foot = min(p[1] for p in corners) - 0.004, max(p[1] for p in corners) + 0.004
    label = seen(0, -D / 2, 2.3)
    print(f"## label's middle: {(label[0] - left) / (right - left):.3f}, {(label[1] - top) / (foot - top):.3f}")
    bpy.data.objects.remove(c)
    return frame(cam, (cam[0], cam[1], 0), lens, size, shift, crop=(left, right, top, foot))


def close(front_only):
    """Looking down into it from the front. The box's front rim lands at the same place in both layers."""
    world(0.10)
    card, band, white = board(), tinted((0.22, 0.035, 0.028), 0.12), tinted((0.78, 0.73, 0.62), 0.05)
    if front_only:
        front_wall(card, band, white)
    else:
        shell(card, band, False)
        # The back of the box is full of old files; the player's cases stand in front of them.
        pack(1.6, D / 2 - 0.35, 0.3)
    warm("AREA", (-12, -8, 17), (0, 0, 3), 4200, 4)
    warm("AREA", (7, -22, 12), (0, -4, 2), 1900, 6)
    cam = frame((0, -25.5, 20.5), (0, -1.2, 3.1), 62, (2200, 2240), crop=CLOSE_CROP)
    s = bpy.context.scene
    for name, p in {
        "front rim left": (-W / 2, -D / 2, H),
        "front rim right": (W / 2, -D / 2, H),
        "front foot": (0, -D / 2, 0),
        "back rim left": (-W / 2, D / 2, H),
        "last case floor": (0, 1.4, 0),
        "label left top": (-2.35, -D / 2 - 0.05, 3.42),
        "label right foot": (2.35, -D / 2 - 0.05, 1.18),
    }.items():
        v = world_to_camera_view(s, cam, Vector(p))
        print(f"## {name}: {v.x:.4f}, {1 - v.y:.4f}")


# The box is wider and less deep on the desk than up close.
SIZES = {"desk": (15.3, 6.7), "back": (W, D), "front": (W, D)}
LAYERS = {"desk": desk, "back": lambda: close(False), "front": lambda: close(True)}


def main():
    global W, D
    args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    samples, out = 256, OUT
    if "--samples" in args:
        i = args.index("--samples")
        samples = int(args[i + 1])
        del args[i : i + 2]
    if "--out" in args:
        i = args.index("--out")
        out = Path(args[i + 1])
        del args[i : i + 2]
    for name in args or LAYERS:
        reset()
        W, D = SIZES[name]
        LAYERS[name]()
        size = bpy.context.scene.render.resolution_x, bpy.context.scene.render.resolution_y
        raw = Path(bpy.app.tempdir) / f"{name}.png"
        shoot(raw, samples, True, size)
        final = out / ("archive-box.webp" if name == "desk" else f"archive-box-{name}.webp")
        develop(raw, final, "cutout", None)
        print(f"## {name}: {final.stat().st_size // 1024} KB")


main()
