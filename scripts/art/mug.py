"""The coffee mug, built in Blender like the evidence pictures: one picture for each height of the coffee.

    blender -b --factory-startup -P scripts/art/mug.py -- [frame ...] [--samples N] [--out DIR]

Without frames, all of them, laid out four to a row in public/art/desk/mug.webp. With frames, only those, each as
its own picture (to try things out).

Everything is measured in the mug's own units as src/desk/coffee.ts has them: a 220 by 190 picture, the mug's middle
at (95, 95), y pointing down. One Blender unit is 10 of those. The mug is a true cylinder: its floor looks smaller
only because it is further from the camera.
"""

import math
import sys
from pathlib import Path

import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from evidence import add, light, mat, reset, shoot, tube, world  # noqa: E402

OUT = Path(__file__).resolve().parents[2] / "public" / "art" / "desk"
# How full the mug is in each picture. Keep in step with LEVELS in src/desk/coffee.ts.
LEVELS = [0, 0.04, 0.08, 0.12, 0.16, 0.2, 0.25, 0.3, 0.35, 0.45, 0.55, 0.65, 0.75, 0.85, 0.93, 1]
COLUMNS = 4
SIZE = (440, 380)

INSIDE, FLOOR, DEEP = 79.0, 67.0, 90.0  # radius of the wall, of the floor as it looks from above, and the depth
EYE = DEEP * FLOOR / (INSIDE - FLOOR)  # the camera's height above the rim that makes it look so
COVERED, FULL = 0.35, 77.0  # the level at which the floor is covered, and the surface of a full mug from above
AROUND = 800

# The last puddle: where its edge lies, and the direction in which it spreads until it meets the wall.
PUDDLE = [
    (51, 50, 226), (60, 41, 237), (76, 34, 252), (100, 32, 275), (124, 37, 297), (139, 48, 313),
    (151, 63, 331), (159, 83, 350), (161, 104, 368), (157, 121, 384), (148, 132, 395), (141, 127, 411),
    (136, 117, 427), (121, 111, 443), (107, 106, 459), (104, 99, 475), (108, 88, 490), (108, 77, 506),
    (100, 69, 522), (84, 65, 538), (66, 62, 554), (55, 57, 570),
]  # fmt: skip
# The drops beside it: the points their edges run through.
DROPS = [
    [(60, 111), (69, 107), (80, 109), (90, 114), (95, 118.5), (90, 123), (81, 127), (70, 126.5), (62, 120)],
    [(112, 134), (118, 131), (126, 131.5), (130, 134.5), (125, 137.5), (116, 138)],
]


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def ripple(x, y, seed, lengths=(46, 27, 17, 11)):
    """Slow, smooth unevenness between about -1 and 1."""
    rng = np.random.default_rng(seed)
    total, weight = 0, 0
    for i, length in enumerate(lengths):
        for _ in range(3):
            a, shift = rng.uniform(0, 2 * math.pi, 2)
            w = 0.62**i
            total = total + w * np.sin((x * math.cos(a) + y * math.sin(a)) * 2 * math.pi / length + shift)
            weight += w * 0.55
    return total / weight


def outline(level):
    """The puddle's edge at a level, a smooth closed curve around the middle of the mug."""
    spread = min(1, level / COVERED)
    p = []
    for x, y, to in PUDDLE:
        a = math.radians(to)
        x, y = x - 95, y - 95
        r = math.hypot(x, y)
        # What reaches the wall leans against it: no edge there.
        out = 1 + 9 * float(smooth(59, 65, r)) / r
        x, y = x * out, y * out
        far = FLOOR + 9
        p.append((x + (far * math.cos(a) - x) * spread, y + (far * math.sin(a) - y) * spread))
    return curve_through(p)


def curve_through(points):
    """A smooth closed curve through the points."""
    p = np.array(points, float)
    a, b, c, d = np.roll(p, 1, 0), p, np.roll(p, -1, 0), np.roll(p, -2, 0)
    t = np.linspace(0, 1, 8, endpoint=False)[None, :, None]
    a, b, c, d = (v[:, None, :] for v in (a, b, c, d))
    curve = 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2 + (3 * b - a - 3 * c + d) * t**3)
    return curve.reshape(-1, 2)


def inside(points, x, y):
    """How far (x, y) lies within a closed curve; negative outside."""
    best, within = np.full(x.shape, 1e9), np.zeros(x.shape, bool)
    for (ax, ay), (bx, by) in zip(points, np.roll(points, -1, 0)):
        ex, ey = bx - ax, by - ay
        t = np.clip(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey + 1e-9), 0, 1)
        best = np.minimum(best, (x - ax - t * ex) ** 2 + (y - ay - t * ey) ** 2)
        crosses = (ay > y) != (by > y)
        within ^= crosses & (x < ex * (y - ay) / (ey if ey else 1e-9) + ax)
    return np.sqrt(best) * np.where(within, 1, -1)


def join(a, b, soft=5.0):
    """Two shapes run together as wet ones do."""
    h = np.clip(0.5 + 0.5 * (a - b) / soft, 0, 1)
    return b + (a - b) * h + soft * h * (1 - h)


def wet(level, x, y):
    """How far (x, y) lies within the coffee on the floor; negative where the floor is dry."""
    d = inside(outline(level), x, y) + 1.3 * ripple(x, y, 3) * (1 - min(1, level / COVERED))
    for k, points in enumerate(DROPS):
        drop = inside(curve_through(points) - 95, x, y) + 0.7 * ripple(x, y, 5 + k, (19, 11, 7))
        # A small drop stands rounder than the puddle.
        d = join(d, np.where(drop > 0, drop * 1.5, drop), 3)
    return d


def tinted(rough, coat=0.0):
    """A material in the colours given to the points, as glossy as the points say."""
    m = mat(0.5, rough)
    t = m.node_tree
    b = t.nodes["Principled BSDF"]
    for name, socket in (("tint", "Base Color"), ("rough", "Roughness")):
        n = t.nodes.new("ShaderNodeAttribute")
        n.attribute_name = name
        t.links.new(n.outputs["Color" if name == "tint" else "Fac"], b.inputs[socket])
    b.inputs["Coat Weight"].default_value = coat
    return m


def surface(x, y, z, tint, rough, m):
    """A surface through a (rings, around) grid of points, closed around, with a colour and gloss for each."""
    n, k = x.shape
    mesh = bpy.data.meshes.new("s")
    at = np.stack([x / 10, -y / 10, z / 10], -1).reshape(-1, 3)
    i = np.arange(n * k).reshape(n, k)
    # y points down in the picture and up in Blender, so the corners go round the other way.
    f = np.stack([i[:-1], np.roll(i, -1, 1)[:-1], np.roll(i, -1, 1)[1:], i[1:]], -1).reshape(-1, 4)
    mesh.from_pydata(at.tolist(), [], f.tolist())
    c = mesh.attributes.new("tint", "FLOAT_COLOR", "POINT")
    c.data.foreach_set("color", np.concatenate([tint, np.ones((n, k, 1))], -1).astype(np.float32).ravel())
    g = mesh.attributes.new("rough", "FLOAT", "POINT")
    g.data.foreach_set("value", np.broadcast_to(rough, (n, k)).astype(np.float32).ravel())
    return add(mesh, m, smooth=True)


ENAMEL = np.array([0.80, 0.70, 0.53])
COFFEE = np.array([0.0135, 0.0065, 0.0032])  # looking into deep coffee
THROUGH = np.array([0.74, 1.15, 1.95])  # how fast coffee swallows red, green and blue
DRIED = np.array([0.55, 1.0, 1.9])  # the same for what is left when it dries


def stained(base, amount):
    return base * np.exp(-DRIED * amount[..., None])


def inside_of_mug(level):
    angle = np.linspace(0, 2 * math.pi, AROUND, endpoint=False)[None, :]
    r = (np.linspace(0, 1, 260) ** 0.8 * INSIDE)[:, None]
    r[0] = 0.01
    # On the floor, and as it looks from above.
    x, y = r * np.cos(angle), r * np.sin(angle)
    seen = FLOOR / INSIDE
    u, v = x * seen, y * seen

    # Dry: enamel, rounded up into the wall, with what earlier coffee left on it.
    corner = 6.0
    into = np.clip(r - (INSIDE - corner), 0, corner)
    floor = corner - np.sqrt(corner**2 - into**2)
    last = wet(0, u, v)
    film = inside(outline(0), u, v) + 7 + 3.4 * ripple(u, v, 11)
    old = np.hypot(u + 9, v - 7) - 47 - 1.6 * ripple(u, v, 12)
    mark = (
        0.10 * smooth(0, 5, film)
        + 0.2 * np.exp(-((film / 1.2) ** 2)) * smooth(-0.1, 0.9, ripple(u, v, 13))
        + 0.13 * np.exp(-((old / 1.1) ** 2)) * smooth(-0.3, 0.7, ripple(u, v, 14))
        + 0.05 * smooth(-0.2, 1, ripple(u, v, 15))
        + 0.22 * smooth(INSIDE - 9, INSIDE, r)
    )
    # Grounds that came through the filter, most of them stranded at the puddle's edge.
    rng = np.random.default_rng(21)
    for _ in range(70):
        a, far = rng.uniform(0, 2 * math.pi), 62 * math.sqrt(rng.uniform())
        gx, gy = far * math.cos(a), far * math.sin(a)
        near = float(wet(0, np.array([[gx]]), np.array([[gy]]))[0, 0])
        if near > 0 or rng.uniform() > math.exp(near / 9):
            continue
        mark = mark + 2.2 * smooth(1.25, 0.5, np.hypot(u - gx, v - gy) / rng.uniform(0.35, 0.8))
    dry = stained(np.broadcast_to(ENAMEL, (*u.shape, 3)), np.maximum(mark, 0))

    # Wet: a skin of coffee, thin at its edge, where the floor shows through it.
    d = wet(level, u, v)
    up = max(0.0, (level - COVERED) / (1 - COVERED))
    height = EYE + DEEP - INSIDE * EYE / (FLOOR + (FULL - FLOOR) * up)
    skin = 4.6 * (1 - np.exp(-np.maximum(d, 0) / 5.5)) + max(0.0, height)
    # It creeps up the wall a little.
    skin = np.where(d > 0, skin + 1.6 * np.exp(-(INSIDE - r) / 2.2) * smooth(0, 6, d), 0)
    thick = np.maximum(skin - floor, 0)
    clear = np.exp(-THROUGH * thick[..., None])
    tint = COFFEE + (dry - COFFEE) * clear
    if up > 0:
        # Fine foam, stranded along the wall.
        ring = np.exp(-(INSIDE - r) / 1.3) * (0.65 + 0.35 * ripple(u, v, 16, (15, 9, 5)))
        tint = tint + ring[..., None] * np.array([0.13, 0.055, 0.018])
    rough = np.where(thick > 0.02, 0.05, 0.32)
    surface(x, y, np.maximum(skin, floor), tint, rough, tinted(0.3))

    # The wall: tide marks, and runs down from them.
    z = np.linspace(corner * 0.6, DEEP, 150)[:, None]
    wx, wy = INSIDE * np.cos(angle), INSIDE * np.sin(angle)
    wave = ripple(wx, wy, 17)
    runs = smooth(0.35, 1.0, ripple(wx, wy, 18, (22, 13, 8)))
    tide = 58 + 2.5 * wave
    mark = (
        0.26 * np.exp(-(((z - tide) / 1.3) ** 2))
        + 0.12 * np.exp(-(((z - 34 - 3 * wave) / 1.6) ** 2))
        + 0.07 * smooth(tide + 1, tide - 4, z)
        + 0.16 * runs * smooth(tide, tide - 8, z)
        + 0.12 * smooth(20, 0, z)
    )
    flat = np.broadcast_to(ENAMEL, (*mark.shape, 3))
    k = np.ones_like(z)
    surface(k * wx, k * wy, z * np.ones_like(wx), stained(flat, mark), 0.3, tinted(0.3))


def lip():
    """The rolled edge, chipped down to the steel in three places."""
    angle = np.linspace(0, 2 * math.pi, AROUND * 2, endpoint=False)[None, :]
    round_ = np.linspace(-0.55 * math.pi, 1.55 * math.pi, 40)[:, None]
    tint = np.broadcast_to(ENAMEL * 1.06, (40, AROUND * 2, 3)).copy()
    rough = np.full((40, AROUND * 2), 0.22)
    sink = np.zeros((40, AROUND * 2))
    middle, thick = INSIDE + 2.5, 2.7
    for i, (at, along, size) in enumerate(((208, 0.0, 3.2), (292, 0.9, 2.2), (118, 0.4, 2.6))):
        a = (angle - math.radians(at) + math.pi) % (2 * math.pi) - math.pi
        s, t = a * middle, (round_ - math.pi / 2 + along) * thick
        near = size * (1 + 0.28 * ripple(s, t, 30 + i, (5, 3.2, 2.1))) - np.hypot(s, t * 1.15)
        steel, rust = smooth(0, 0.35, near), smooth(-0.8, 0.1, near)
        tint = tint * (1 - rust[..., None]) + rust[..., None] * np.array([0.10, 0.045, 0.02])
        tint = tint * (1 - steel[..., None]) + steel[..., None] * np.array([0.028, 0.027, 0.029])
        rough = rough + steel * 0.25
        sink = sink + steel * 0.45
    r = middle + (thick - sink) * np.cos(round_)
    z = DEEP + (thick - sink) * np.sin(round_) - thick
    surface(r * np.cos(angle), r * np.sin(angle), z, tint, rough, tinted(0.25))


def handle():
    path = [(80, 78), (92, 80), (100, 80), (106, 78), (110, 73), (112, 64), (112, 50), (108, 34), (98, 24), (82, 20)]
    o = tube([(x / 10, 0, z / 10 / 0.42) for x, z in path], 0.86, mat(tuple(ENAMEL * 1.02), 0.24))
    o.scale = (1, 1, 0.42)


def glow(at, across, power):
    """Something bright above the desk, seen only as it is mirrored in the coffee and the enamel."""
    m = bpy.data.materials.new("glow")
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    where, ball = t.nodes.new("ShaderNodeTexCoord"), t.nodes.new("ShaderNodeTexGradient")
    ball.gradient_type = "SPHERICAL"
    e, o = t.nodes.new("ShaderNodeEmission"), t.nodes.new("ShaderNodeOutputMaterial")
    e.inputs[0].default_value = (1, 0.8, 0.55, 1)
    times = t.nodes.new("ShaderNodeMath")
    times.operation, times.inputs[1].default_value = "MULTIPLY", power
    t.links.new(where.outputs["Object"], ball.inputs[0])
    t.links.new(ball.outputs[1], times.inputs[0])
    t.links.new(times.outputs[0], e.inputs[1])
    t.links.new(e.outputs[0], o.inputs[0])
    mesh = bpy.data.meshes.new("g")
    mesh.from_pydata([(-1, -1, 0), (1, -1, 0), (1, 1, 0), (-1, 1, 0)], [], [(0, 1, 2, 3)])
    p = add(mesh, m, at)
    p.scale = (*across, 1)
    p.rotation_euler = (0, 0, math.radians(38))
    p.visible_camera = p.visible_diffuse = p.visible_shadow = False


def mug(level):
    reset()
    world(0.10)
    inside_of_mug(level)
    lip()
    handle()
    # The desk lamp, top left. It stands high, so the rim's shadow crosses a third of the floor.
    lamp = light("AREA", (-20, 15, 62), (0, 0, 4), 21000, 9)
    lamp.data.color = (1, 0.9, 0.76)
    lamp.visible_glossy = True
    glow((9.0, 1.0, 50), (2.0, 5.2), 4.5)

    data = bpy.data.cameras.new("c")
    data.lens = 36 * EYE / 220
    data.shift_x = 15 / 220
    data.clip_end = 1000
    c = bpy.data.objects.new("c", data)
    bpy.context.collection.objects.link(c)
    c.location = (0, 0, (DEEP + EYE) / 10)
    bpy.context.scene.camera = c


def pixels(path):
    img = bpy.data.images.load(str(path))
    w, h = img.size
    px = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(px)
    return px.reshape(h, w, 4)


def save(px, path):
    h, w, _ = px.shape
    out = bpy.data.images.new("out", w, h, alpha=True)
    out.pixels.foreach_set(px.astype(np.float32).ravel())
    out.file_format = "WEBP"
    out.save(filepath=str(path), quality=86)
    print(f"## {path.name}: {path.stat().st_size // 1024} KB")


def main():
    args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    samples, out = 128, OUT
    if "--samples" in args:
        i = args.index("--samples")
        samples = int(args[i + 1])
        del args[i : i + 2]
    if "--out" in args:
        i = args.index("--out")
        out = Path(args[i + 1])
        del args[i : i + 2]
    shots = []
    for i in [int(a) for a in args] or range(len(LEVELS)):
        mug(LEVELS[i])
        raw = Path(bpy.app.tempdir) / f"mug-{i}.png"
        shoot(raw, samples, True, SIZE)
        shots.append(pixels(raw))
        if args:
            save(shots[-1], out / f"mug-{i}.webp")
    if not args:
        # Blender keeps pictures bottom row first.
        rows = [np.concatenate(shots[i : i + COLUMNS], 1) for i in range(0, len(shots), COLUMNS)]
        save(np.concatenate(rows[::-1], 0), out / "mug.webp")


if __name__ == "__main__":
    main()
