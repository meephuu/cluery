"""The cut-glass ashtray, built in Blender like the mug.

    blender -b --factory-startup -P scripts/art/ashtray.py -- [--samples N] [--size PIXELS] [--out DIR]

It stands on the desk's own wood, at its own place on the desk, so the grain bends through the glass. Two pictures:

- ashtray.webp: the ashtray, and around it only what it does to the desk (its shadow, the light it gathers)
- ashtray-ember.webp: the light of the burning cigarette alone, for the game to brighten and dim

Measured in the ashtray's own units: 140 across its box in src/desk/layout.ts, its middle at (0, 0), y pointing down.
The pictures show 240 of them. One Blender unit is 10.
"""

import math
import sys
from pathlib import Path

import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from evidence import add, light, mat, reset, shoot, world  # noqa: E402
from mug import pixels, ripple, save, smooth  # noqa: E402

OUT = Path(__file__).resolve().parents[2] / "public" / "art" / "desk"
FRAME = 240
# Its middle on the desk and the size of a unit there (LAYOUT.ashtray), and how the wood lies (DeskSurface.tsx).
SPOT, UNIT = (1532, 444), 144 / 140
WOOD_AT, WOOD_SIZE = (-700, -450), (3000, 1500)
WOOD_DARK = np.array([14, 7, 3]) / 255

FOOT, TOP, BOWL, FLOOR = 66.0, 52.0, 45.0, 37.0  # radii: the foot, the rim's outer and inner edge, the floor
HIGH, THICK = 27.0, 7.0  # the rim, and the glass under the bowl
RESTS = (110, 230, 350)  # where the cigarette rests are cut, in degrees, clockwise from the right
CIGARETTE = 4.2


def zigzag(t):
    """0 at whole numbers, 1 halfway between."""
    return 1 - np.abs(2 * (t % 1) - 1)


def material(alpha=False):
    """A material in the colours given to the points; `glow` makes a point burn."""
    m = mat(0.5, 0.7)
    t = m.node_tree
    b = t.nodes["Principled BSDF"]
    for name, sockets in (("tint", ["Base Color"]), ("glow", ["Emission Color"]), ("alpha", ["Alpha"])):
        if name == "alpha" and not alpha:
            continue
        n = t.nodes.new("ShaderNodeAttribute")
        n.attribute_name = name
        for s in sockets:
            t.links.new(n.outputs["Fac" if name == "alpha" else "Color"], b.inputs[s])
    b.inputs["Emission Strength"].default_value = 1
    return m


def sheet(x, y, z, m, tint=None, glow=None, alpha=None, around=True, flat=None):
    """A surface through a grid of points, closed around its second direction."""
    n, k = x.shape
    mesh = bpy.data.meshes.new("s")
    i = np.arange(n * k).reshape(n, k)
    j = np.roll(i, -1, 1)
    f = np.stack([i[:-1], j[:-1], j[1:], i[1:]], -1)
    if not around:
        f = f[:, :-1]
    mesh.from_pydata((np.stack([x, -y, z], -1).reshape(-1, 3) / 10).tolist(), [], f.reshape(-1, 4).tolist())
    for name, v in (("tint", tint), ("glow", glow)):
        if v is not None:
            v = np.concatenate([np.broadcast_to(v, (n, k, 3)), np.ones((n, k, 1))], -1)
            mesh.attributes.new(name, "FLOAT_COLOR", "POINT").data.foreach_set("color", v.astype(np.float32).ravel())
    if alpha is not None:
        mesh.attributes.new("alpha", "FLOAT", "POINT").data.foreach_set("value", alpha.astype(np.float32).ravel())
    o = add(mesh, m, smooth=True)
    if flat is not None:
        rows = np.repeat(~flat[: n - 1], f.shape[1])
        mesh.polygons.foreach_set("use_smooth", rows)
    return o


def bowl_height(r):
    """The inside: a flat floor, rounded up into a leaning wall."""
    t = np.clip((r - FLOOR + 7) / (BOWL - FLOOR + 7), 0, 1)
    return THICK + (HIGH - THICK) * (0.25 * t**2 + 0.75 * t**4)


def glass():
    k = 1152
    a = np.linspace(0, 2 * math.pi, k, endpoint=False)[None, :]
    r = np.concatenate([
        np.linspace(0, BOWL, 90),
        np.linspace(BOWL, TOP, 40)[1:],
        np.linspace(TOP, FOOT, 90)[1:],
    ])[:, None]  # fmt: skip
    slope = (r[:, 0] >= TOP)[:]
    # The rim is polished round; below it the outside is cut in two rows of facets, like bricks.
    crown = HIGH + 1.6 * np.sin(np.pi * np.clip((r - BOWL) / (TOP - BOWL), 0, 1))
    s = np.clip((r - TOP) / (FOOT - TOP), 0, 1)
    side = HIGH - (HIGH - 3.5) * s**1.15
    turn = a * 24 / (2 * math.pi)
    cut = np.where(s < 0.5, zigzag(turn), zigzag(turn + 0.5))
    side = side - 4.2 * (1 - cut) * np.sin(np.pi * np.clip(2 * s % 1, 0, 1)) ** 0.6
    z = np.where(r < BOWL, bowl_height(r), np.where(r <= TOP, crown, side)) * np.ones_like(a)
    x, y = r * np.cos(a), r * np.sin(a)
    for deg in RESTS:
        c, d = math.cos(math.radians(deg)), math.sin(math.radians(deg))
        along, across = x * c + y * d, np.abs(y * c - x * d)
        groove = HIGH - 5.5 + 7.5 * (1 - np.sqrt(np.clip(1 - (across / 7.5) ** 2, 0, 1))) + 40 * smooth(6.5, 7.5, across)
        z = np.where(along > 20, np.minimum(z, np.maximum(groove, 3.5)), z)
    # Underneath: a foot ring, and a star cut up into the floor.
    rb = np.linspace(FOOT, 0, 120)[:, None]
    star = 3.0 * zigzag(a * 16 / (2 * math.pi)) * smooth(37, 33, rb) * smooth(0, 9, rb)
    lift = 0.3 + 0.9 * smooth(56, 52, rb) + star
    x = np.concatenate([x, rb * np.cos(a)])
    y = np.concatenate([y, rb * np.sin(a)])
    z = np.concatenate([z, lift * np.ones_like(a)])
    m = mat((0.97, 0.99, 0.98), 0.0, glass=1.0, ior=1.52)
    flat = np.concatenate([slope, np.ones(120, bool)])
    o = sheet(x, y, z, m, flat=flat)
    # Close the two middles.
    import bmesh

    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(o.data)
    bm.free()


PAPER = np.array([0.83, 0.79, 0.70])
CORK = np.array([0.52, 0.27, 0.10])
SOOT = np.array([0.018, 0.016, 0.015])
ASH = np.array([0.36, 0.35, 0.335])


def blend(a, b, t):
    return a + (b - a) * t[..., None]


def stick(path, radius, tint, glow=None, squash=1.0, m=None):
    """A cigarette: rings around a path. `radius`, `tint` and `glow` are given (along 0..1, around in radians)."""
    n, k = 220, 72
    t = np.linspace(0, 1, n)
    p = np.array([path(v) for v in t])
    d = np.gradient(p, axis=0)
    d /= np.linalg.norm(d, axis=1)[:, None]
    side = np.cross(d, [0, 0, 1.0])
    side /= np.linalg.norm(side, axis=1)[:, None]
    up = np.cross(side, d)
    a = np.linspace(0, 2 * math.pi, k, endpoint=False)[None, :]
    tt = np.repeat(t[:, None], k, 1)
    aa = np.repeat(a, n, 0)
    r = radius(tt, aa)
    # Shut the ends.
    ends = np.sqrt(np.clip(np.minimum(t, 1 - t) / 0.006, 0, 1))[:, None]
    r = r * ends
    q = p[:, None] + r[..., None] * (np.cos(a)[..., None] * side[:, None] + squash * np.sin(a)[..., None] * up[:, None])
    g = np.zeros((n, k, 3)) if glow is None else glow(tt, aa)
    return sheet(q[..., 0], q[..., 1], q[..., 2], m or material(), tint(tt, aa), g)


def cork(t, a, seed):
    """The filter's paper: cork printed in little flecks."""
    fleck = smooth(0.25, 0.8, ripple(t * 90, a * 9, seed, (9, 5, 3)))
    return blend(np.broadcast_to(CORK, (*t.shape, 3)), CORK * 0.55, 0.75 * fleck)


def lit_cigarette():
    deg = math.radians(RESTS[0])
    ux, uy = math.cos(deg), math.sin(deg)
    tip, end = 15.0, 86.0
    rest = HIGH - 5.5 + CIGARETTE
    long = end - tip

    def path(t):
        r = tip + long * t
        # It lies in the groove and leans a little into the bowl.
        return (ux * r, uy * r, rest + (r - 51) * 0.13)

    burnt, coal = 9.5 / long, 12.5 / long
    paper_end = 48 / long

    def edge(a, seed):
        return 0.010 * ripple(np.cos(a) * 9, np.sin(a) * 9, seed, (17, 9, 5))

    def crust(t, a):
        return ripple(t * long * 2.2, a * 5, 41, (11, 6, 3.5))

    def radius(t, a):
        ash = smooth(coal + 0.01, burnt - 0.01, t + edge(a, 42))
        r = CIGARETTE * (1 - ash * (0.07 + 0.10 * np.abs(crust(t, a))))
        r = r * (1 - 0.45 * smooth(burnt * 0.45, 0, t))
        return r + 0.05 * (t > paper_end)

    def tint(t, a):
        e = t + edge(a, 42)
        c = np.broadcast_to(PAPER, (*t.shape, 3))
        # Fine rings in the paper.
        c = c * (1 - 0.05 * zigzag(t * long / 0.9))[..., None]
        c = blend(c, np.array([0.20, 0.10, 0.04]), smooth(coal + 0.05, coal + 0.012, e))
        c = blend(c, SOOT, smooth(coal + 0.018, coal, e))
        ash = blend(np.broadcast_to(ASH * 1.25, c.shape), SOOT * 5, smooth(0.0, 0.9, -crust(t, a)))
        c = blend(c, ash, smooth(coal - 0.012, burnt - 0.012, e))
        return np.where((t > paper_end)[..., None], cork(t, a, 43), c)

    def glow(t, a):
        e = t + edge(a, 42)
        ring = smooth(burnt - 0.02, burnt + 0.022, e) * smooth(coal + 0.012, coal - 0.006, e)
        cracks = smooth(0.15, 0.7, -crust(t, a)) * smooth(0.02, burnt, e) * smooth(coal, burnt, e)
        heat = np.clip(ring * (0.75 + 0.75 * crust(t, a)) + 0.5 * cracks, 0, 1.5)
        return EMBER[0] * heat[..., None] ** np.array([1, 1.9, 3.0]) * np.array([1, 0.24, 0.03])

    stick(path, radius, tint, glow)
    r = tip + long * (burnt + coal) / 2
    return ux * r, uy * r, path((burnt + coal) / 2)[2]


EMBER = [0.0]


def butt(x, y, turn, long, seed, lean=0.0, bend=0.5):
    """A cigarette stubbed out: the paper crushed into folds behind a black, frayed end."""
    a0 = math.radians(turn)
    ux, uy = math.cos(a0), math.sin(a0)
    crush = 0.52  # where the paper gives in, counted from the burnt end

    def path(t):
        s = (t - 0.5) * long
        w = max(0.0, crush - t) / crush
        off = bend * long * 0.35 * w**1.6
        lift = lean * (t - 0.5) * long
        return (x + ux * s - uy * off, y + uy * s + ux * off, THICK + CIGARETTE * 0.93 + 0.4 + lift + 1.2 * w * math.sin(w * 7))

    def folds(t, a):
        w = np.clip((crush - t) / crush, 0, 1)
        bumps = ripple(t * long * 1.5, a * 3.4, seed, (9, 5.5, 3.6))
        return w, bumps

    def radius(t, a):
        w, bumps = folds(t, a)
        pleat = zigzag(t * long / 3.1 + 0.35 * np.sin(a + seed))
        r = CIGARETTE * (1 - 0.30 * smooth(0, 0.5, w) * (0.5 * pleat + 0.5 * np.abs(bumps)) + 0.13 * smooth(0.45, 1, w))
        return r * (1 - 0.35 * smooth(0.10, 0, t) * (0.5 + 0.5 * bumps))

    def tint(t, a):
        w, bumps = folds(t, a)
        pleat = zigzag(t * long / 3.1 + 0.35 * np.sin(a + seed))
        c = np.broadcast_to(PAPER * 0.93, (*t.shape, 3))
        c = blend(c, PAPER * 0.45, 0.5 * smooth(0.45, 1, pleat) * smooth(0, 0.4, w))
        e = t + 0.05 * bumps
        c = blend(c, np.array([0.19, 0.10, 0.045]), 0.85 * smooth(0.30, 0.14, e))
        c = blend(c, SOOT, smooth(0.19, 0.10, e))
        c = np.where((t > 0.5)[..., None], cork(t, a, seed + 1), c)
        # The filter's cut end, stained by the smoke.
        return np.where((t > 0.992)[..., None], np.array([0.50, 0.36, 0.17]), c)

    stick(path, radius, tint, squash=0.93)


def ashes():
    """Ash: a film on the floor, a soft heap where the cigarettes were tapped, and flakes."""
    n, k = 170, 420
    a = np.linspace(0, 2 * math.pi, k, endpoint=False)[None, :]
    r = np.linspace(0.02, FLOOR + 3, n)[:, None]
    x, y = r * np.cos(a), r * np.sin(a)
    near = np.hypot((x + 4) / 21, (y - 4) / 15) + 0.22 * ripple(x, y, 51)
    heap = smooth(1.05, 0.15, near)
    grain = ripple(x, y, 52, (7, 4.4, 2.8, 1.8))
    clump = ripple(x, y, 53, (13, 8, 5))
    z = bowl_height(r) + 0.12 + 2.6 * heap * (0.8 + 0.35 * clump) + 0.55 * grain * smooth(0, 0.35, heap)
    film = 0.42 * smooth(0.25, 1.0, ripple(x, y, 54, (31, 19, 9, 5)) + 0.9 * smooth(1.9, 0.9, near) - 0.1)
    alpha = np.clip(smooth(0.06, 0.32, heap + 0.10 * grain) + film * (0.6 + 0.4 * grain), 0, 1) * smooth(FLOOR + 2, FLOOR - 7, r)
    c = blend(np.broadcast_to(ASH, (*x.shape, 3)), ASH * 0.55, smooth(0.0, 0.9, -grain))
    c = blend(c, SOOT * 4, 0.7 * smooth(0.6, 1.1, ripple(x, y, 55, (9, 5, 3))))
    sheet(x, y, z, material(alpha=True), c, np.zeros((n, k, 3)), alpha)

    rng = np.random.default_rng(56)
    dust = [mat(tuple(ASH * v), 0.9) for v in (1.45, 1.1, 0.8, 0.3)]
    for m in dust:
        m.node_tree.nodes["Principled BSDF"].inputs["Specular IOR Level"].default_value = 0.05
    for i in range(130):
        far = min(abs(rng.normal(0, 17)), FLOOR - 4)
        t = rng.uniform(0, 2 * math.pi)
        x0, y0 = -3 + far * math.cos(t), 3 + far * 0.9 * math.sin(t)
        if math.hypot(x0, y0) > FLOOR - 4:
            continue
        size = rng.uniform(0.25, 0.8) if i > 16 else rng.uniform(0.9, 1.7)
        h = float(np.interp(math.hypot((x0 + 4) / 21, (y0 - 4) / 15), [0, 0.5, 1.05], [2.7, 1.7, 0.2]))
        spin = rng.uniform(0, 2 * math.pi)
        pts = []
        for c in range(6):
            b = spin + c * math.pi / 3
            q = size * rng.uniform(0.55, 1.1)
            pts.append(((x0 + q * math.cos(b)) / 10, -(y0 + 0.7 * q * math.sin(b)) / 10, (THICK + 0.3 + h + rng.uniform(0, 0.8) * size) / 10))
        mesh = bpy.data.meshes.new("f")
        mid = tuple(np.mean(pts, 0) + [0, 0, 0.05 * size])
        mesh.from_pydata([*pts, mid], [], [(c, (c + 1) % 6, 6) for c in range(6)])
        add(mesh, dust[int(rng.choice(4, p=(0.35, 0.35, 0.22, 0.08)))])


def wood():
    """The desk, as DeskSurface.tsx lays it."""
    src = bpy.data.images.load(str(OUT / "wood.webp"))
    w, h = src.size
    px = np.empty(w * h * 4, np.float32)
    src.pixels.foreach_get(px)
    px = px.reshape(-1, 4)
    px[:, :3] = 0.5 * px[:, :3] + 0.5 * WOOD_DARK
    img = bpy.data.images.new("wood", w, h)
    img.pixels.foreach_set(px.ravel())
    img.pack()
    m = mat(0.1, 1.0)
    m.node_tree.nodes["Principled BSDF"].inputs["Specular IOR Level"].default_value = 0
    t = m.node_tree.nodes.new("ShaderNodeTexImage")
    t.image = img
    m.node_tree.links.new(t.outputs[0], m.node_tree.nodes["Principled BSDF"].inputs["Base Color"])
    far = 220
    mesh = bpy.data.meshes.new("w")
    at = [(-far, far), (far, far), (far, -far), (-far, -far)]
    mesh.from_pydata([(x / 10, -y / 10, 0) for x, y in at], [], [(0, 1, 2, 3)])
    uv = mesh.uv_layers.new()
    for i, (x, y) in enumerate(at):
        uv.data[i].uv = (
            (SPOT[0] + x * UNIT - WOOD_AT[0]) / WOOD_SIZE[0],
            1 - (SPOT[1] + y * UNIT - WOOD_AT[1]) / WOOD_SIZE[1],
        )
    return add(mesh, m)


def card(at, size, power, color, turn):
    """Something bright in the room, seen only as the glass mirrors and bends it."""
    o = light("AREA", at, (0, 0, 1), power, size)
    o.data.color = color
    o.data.shape = "RECTANGLE"
    o.data.size_y = size * 0.35
    o.rotation_euler.rotate_axis("Z", math.radians(turn))
    o.visible_glossy = o.visible_transmission = True
    o.visible_diffuse = False


def camera():
    data = bpy.data.cameras.new("c")
    away = 62
    data.lens = 36 * away * 10 / FRAME
    data.clip_end = 1000
    c = bpy.data.objects.new("c", data)
    bpy.context.collection.objects.link(c)
    c.location = (0, 0, away)
    bpy.context.scene.camera = c


def scene(part, lamp_on=True):
    """`part`: "all", "desk" (the bare wood) or "shape" (the ashtray's outline)."""
    reset()
    camera()
    EMBER[0] = 0.0 if lamp_on else 2.6
    if part != "shape":
        wood()
    if part != "desk":
        glass()
        ashes()
        ember = lit_cigarette()
        butt(18, -14, 28, 30, 61, bend=0.45)
        butt(-20, 12, -57, 28, 71, bend=-0.5)
        butt(-16, -18, 160, 26, 81, lean=0.05, bend=0.35)
        if not lamp_on:
            glow = light("POINT", (ember[0] / 10, -ember[1] / 10, ember[2] / 10 + 0.55), (0, 0, 0), 30, 0.3)
            glow.data.color = (1, 0.27, 0.05)
    world(0.05 if lamp_on else 0.0)
    if lamp_on:
        # The desk lamp, far off to the top left.
        lamp = light("AREA", (-34, 18.7, 47), (0, 0, 0), 26000, 5)
        lamp.data.color = (1, 0.88, 0.72)
        lamp.visible_glossy = lamp.visible_transmission = True
        # The hologram over the computer, to the left; the lamp's shade; a window behind the chair.
        card((-26, 3, 22), 16, 5200, (0.82, 0.93, 1), 90)
        card((8, 26, 26), 20, 9000, (1, 0.86, 0.68), 15)
        card((24, -14, 24), 14, 2600, (1, 0.80, 0.58), -55)


def srgb(v):
    v = np.clip(v, 0, None)
    return np.where(v <= 0.0031308, 12.92 * v, 1.055 * np.maximum(v, 1e-9) ** (1 / 2.4) - 0.055)


def soften(a, r):
    k = np.exp(-(np.arange(-3 * r, 3 * r + 1) ** 2) / (2 * r * r))
    k /= k.sum()
    for axis in (0, 1):
        a = np.apply_along_axis(lambda v: np.convolve(np.pad(v, 3 * r, mode="edge"), k, "valid"), axis, a)
    return a


def main():
    args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []

    def option(name, value):
        return type(value)(args[args.index(name) + 1]) if name in args else value

    samples, size, out = option("--samples", 1024), option("--size", 640), Path(option("--out", str(OUT)))
    tmp = Path(bpy.app.tempdir)
    shots = {}
    for name, part, lamp_on, n, cutout in (
        ("bare", "desk", True, 64, False),
        ("shape", "shape", True, 32, True),
        ("lit", "all", True, samples, False),
        ("ember", "all", False, samples, False),
    ):
        scene(part, lamp_on)
        path = tmp / f"ash-{name}.{'png' if cutout else 'exr'}"
        shoot(path, n, cutout, (size, size), clamp=0)
        shots[name] = pixels(path)

    # The lamp's strength is whatever shows the bare wood as the game does.
    bare, lit = shots["bare"][..., :3], shots["lit"][..., :3]
    at = np.array(SPOT)
    img = bpy.data.images.load(str(OUT / "wood.webp"))
    w, h = img.size
    px = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(px)
    px = px.reshape(h, w, 4)[::-1]
    c, r = ((at - WOOD_AT) / WOOD_SIZE * (w, h)).astype(int)
    half = int(FRAME / 2 * UNIT / WOOD_SIZE[0] * w)
    game = 0.5 * px[r - half : r + half, c - half : c + half, :3] + 0.5 * WOOD_DARK
    linear = np.where(game <= 0.04045, game / 12.92, ((game + 0.055) / 1.055) ** 2.4)
    gain = linear.mean((0, 1)) / bare.mean((0, 1))
    print("## gain", gain)
    d, l = srgb(bare * gain), srgb(lit * gain)

    # Off the glass: only how much darker or lighter it makes the wood.
    y, x = (np.mgrid[0:size, 0:size] + 0.5) / size * 2 - 1
    fade = smooth(1.0, 0.86, np.hypot(x, y))
    change = soften((l - d).mean(-1), 2)
    base = d.mean(-1)
    dark = np.clip(-change / base, 0, 0.92) * fade
    warm = np.array([1.0, 0.80, 0.52])
    bright = np.clip(change / (warm.mean() - base), 0, 0.9) * fade
    a = np.where(change < 0, dark, bright)
    around = np.where((change < 0)[..., None], np.array([6, 3, 1]) / 255, warm)

    m = shots["shape"][..., 3]
    alpha = m + a * (1 - m)
    # The colour of the glass runs on a little past its edge, where the wood's own would show as a line.
    colour = (np.clip(l, 0, 1) * m[..., None] + around * (a * (1 - m))[..., None]) / np.maximum(alpha, 1e-4)[..., None]
    out.mkdir(parents=True, exist_ok=True)
    save(np.concatenate([colour, alpha[..., None]], -1), out / "ashtray.webp")

    e = np.clip(srgb(shots["ember"][..., :3] * 1.0), 0, 1) * fade[..., None]
    a = e.max(-1)
    save(np.concatenate([e / np.maximum(a, 1e-3)[..., None], a[..., None]], -1), out / "ashtray-ember.webp")


main()
