"""The evidence pictures of the launch cases, built and photographed in Blender (5.x, Cycles).

    blender -b --factory-startup -P scripts/art/evidence.py -- [scene ...] [--samples N] [--out DIR]

With no scene names it renders all of them, straight into the cases' evidence folders. Each scene is a
function below. The photos are developed the same way (black and white, grain, a warm tone), so they look
like one bureau took them. No text in any picture: captions and notes are real text, in the case's markdown.
"""

import math
import random
import sys
import time
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
PHOTO = (1200, 844)

# --- Building blocks -------------------------------------------------------------------------------


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    random.seed(7)


def mat(color=(0.5, 0.5, 0.5), rough=0.6, metal=0.0, glow=0.0, glass=0.0, ior=1.45):
    m = bpy.data.materials.new("m")
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    if isinstance(color, (int, float)):
        color = (color, color, color)
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["IOR"].default_value = ior
    b.inputs["Transmission Weight"].default_value = glass
    if glow:
        b.inputs["Emission Color"].default_value = (*color, 1)
        b.inputs["Emission Strength"].default_value = glow
    return m


def worn(m, dark, light, scale=6.0, bump=0.2, rough=None, stretch=(1, 1, 1), detail=8):
    """Mottles a material between two greys, with matching bumps, and optionally roughness."""
    t = m.node_tree
    b = t.nodes["Principled BSDF"]
    pos = t.nodes.new("ShaderNodeTexCoord")
    mp = t.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = stretch
    n = t.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = scale
    n.inputs["Detail"].default_value = detail
    ramp = t.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.35
    ramp.color_ramp.elements[1].position = 0.68
    ramp.color_ramp.elements[0].color = (dark, dark, dark, 1)
    ramp.color_ramp.elements[1].color = (light, light, light, 1)
    bmp = t.nodes.new("ShaderNodeBump")
    bmp.inputs["Strength"].default_value = bump
    bmp.inputs["Distance"].default_value = 0.02
    t.links.new(pos.outputs["Object"], mp.inputs["Vector"])
    t.links.new(mp.outputs["Vector"], n.inputs["Vector"])
    t.links.new(n.outputs[0], ramp.inputs[0])
    t.links.new(ramp.outputs[0], b.inputs["Base Color"])
    t.links.new(n.outputs[0], bmp.inputs["Height"])
    t.links.new(bmp.outputs[0], b.inputs["Normal"])
    if rough:
        r = t.nodes.new("ShaderNodeMapRange")
        r.inputs["From Min"].default_value = 0.4
        r.inputs["From Max"].default_value = 0.6
        r.inputs["To Min"].default_value, r.inputs["To Max"].default_value = rough
        t.links.new(n.outputs[0], r.inputs["Value"])
        t.links.new(r.outputs[0], b.inputs["Roughness"])
    return m


def brick(dark=0.10, light=0.26, mortar=0.32, width=0.23, row=0.078):
    m = mat(rough=0.9)
    t = m.node_tree
    b = t.nodes["Principled BSDF"]
    uv = t.nodes.new("ShaderNodeTexCoord")
    n = t.nodes.new("ShaderNodeTexBrick")
    n.inputs["Color1"].default_value = (dark, dark, dark, 1)
    n.inputs["Color2"].default_value = (light, light, light, 1)
    n.inputs["Mortar"].default_value = (mortar, mortar, mortar, 1)
    n.inputs["Scale"].default_value = 1
    n.inputs["Mortar Size"].default_value = 0.007
    n.inputs["Mortar Smooth"].default_value = 0.3
    n.inputs["Brick Width"].default_value = width
    n.inputs["Row Height"].default_value = row
    noise = t.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 9
    noise.inputs["Detail"].default_value = 10
    mix = t.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.blend_type = "MULTIPLY"
    mix.inputs[0].default_value = 0.75
    hgt = t.nodes.new("ShaderNodeMath")
    hgt.operation = "MULTIPLY_ADD"
    hgt.inputs[1].default_value = -1.0
    bmp = t.nodes.new("ShaderNodeBump")
    bmp.inputs["Strength"].default_value = 0.8
    bmp.inputs["Distance"].default_value = 0.012
    t.links.new(uv.outputs["UV"], n.inputs["Vector"])
    t.links.new(uv.outputs["UV"], noise.inputs["Vector"])
    t.links.new(n.outputs["Color"], mix.inputs[6])
    t.links.new(noise.outputs[0], mix.inputs[7])
    t.links.new(mix.outputs[2], b.inputs["Base Color"])
    t.links.new(n.outputs["Fac"], hgt.inputs[0])
    t.links.new(noise.outputs[0], hgt.inputs[2])
    t.links.new(hgt.outputs[0], bmp.inputs["Height"])
    t.links.new(bmp.outputs[0], b.inputs["Normal"])
    return m


def add(mesh, m, loc=(0, 0, 0), rot=(0, 0, 0), smooth=False):
    o = bpy.data.objects.new("o", mesh)
    bpy.context.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = [math.radians(a) for a in rot]
    if m:
        mesh.materials.append(m)
    if smooth:
        for p in mesh.polygons:
            p.use_smooth = True
    return o


def from_bmesh(bm):
    me = bpy.data.meshes.new("me")
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    return me


def grid(rows, close_u=False, close_v=False):
    """A surface through rows of points."""
    bm = bmesh.new()
    v = [[bm.verts.new(p) for p in r] for r in rows]
    nu, nv = len(rows), len(rows[0])
    for i in range(nu if close_u else nu - 1):
        for j in range(nv if close_v else nv - 1):
            q = [v[i][j], v[(i + 1) % nu][j], v[(i + 1) % nu][(j + 1) % nv], v[i][(j + 1) % nv]]
            if len({tuple(x.co) for x in q}) >= 3:
                bm.faces.new(q)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return from_bmesh(bm)


def bevel(o, width, segments=3):
    b = o.modifiers.new("b", "BEVEL")
    b.width, b.segments, b.limit_method = width, segments, "ANGLE"
    for p in o.data.polygons:
        p.use_smooth = True
    o.modifiers.new("n", "WEIGHTED_NORMAL")
    return o


def box(loc, size, m, rot=(0, 0, 0), bev=0.0, seg=3):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        v.co = Vector(v.co[i] * size[i] for i in range(3))
    o = add(from_bmesh(bm), m, loc, rot)
    return bevel(o, bev, seg) if bev else o


def lathe(profile, m, loc=(0, 0, 0), rot=(0, 0, 0), n=48):
    rows = [
        [(r * math.cos(a), r * math.sin(a), z) for r, z in profile]
        for a in (2 * math.pi * i / n for i in range(n))
    ]
    return add(grid(rows, close_u=True), m, loc, rot, smooth=True)


def cyl(loc, r, h, m, rot=(0, 0, 0), bev=0.0, r2=None):
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm, cap_ends=True, segments=40, radius1=r, radius2=r if r2 is None else r2, depth=h
    )
    o = add(from_bmesh(bm), m, loc, rot)
    return bevel(o, bev or min(r, h) * 0.04, 2)


def ball(loc, r, m, squash=1.0):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=20, radius=r)
    o = add(from_bmesh(bm), m, loc, smooth=True)
    o.scale = (1, 1, squash)
    return o


def quad(a, u, v, m):
    """A flat rectangle from corner `a`, along `u` and `v`, with its UVs in metres (for brick)."""
    a, u, v = Vector(a), Vector(u), Vector(v)
    me = bpy.data.meshes.new("q")
    me.from_pydata([a, a + u, a + u + v, a + v], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new()
    for i, c in enumerate([(0, 0), (u.length, 0), (u.length, v.length), (0, v.length)]):
        uv.data[i].uv = c
    return add(me, m)


def tube(points, r, m):
    c = bpy.data.curves.new("c", "CURVE")
    c.dimensions, c.bevel_depth, c.bevel_resolution = "3D", r, 3
    s = c.splines.new("NURBS")
    s.points.add(len(points) - 1)
    for p, q in zip(s.points, points):
        p.co = (*q, 1)
    s.use_endpoint_u, s.order_u = True, min(4, len(points))
    o = bpy.data.objects.new("t", c)
    bpy.context.collection.objects.link(o)
    c.materials.append(m)
    return o


def aim(o, at):
    o.rotation_euler = (Vector(at) - o.location).to_track_quat("-Z", "Y").to_euler()


def light(kind, loc, at, power, size=0.5, angle=60, blend=0.6):
    data = bpy.data.lights.new("l", kind)
    data.energy = power
    if kind == "AREA":
        data.size = size
    elif kind == "SUN":
        data.angle = math.radians(size)
    else:
        data.shadow_soft_size = size
    if kind == "SPOT":
        data.spot_size, data.spot_blend = math.radians(angle), blend
    o = bpy.data.objects.new("l", data)
    bpy.context.collection.objects.link(o)
    o.location = loc
    aim(o, at)
    o.visible_camera = o.visible_glossy = False
    return o


def camera(loc, at, lens=35, focus=None, fstop=4.0, roll=0.0):
    data = bpy.data.cameras.new("c")
    data.lens = lens
    o = bpy.data.objects.new("c", data)
    bpy.context.collection.objects.link(o)
    o.location = loc
    aim(o, at)
    o.rotation_euler.rotate_axis("Z", math.radians(roll))
    if focus:
        data.dof.use_dof = True
        data.dof.focus_distance = (Vector(focus) - o.location).length
        data.dof.aperture_fstop = fstop
    bpy.context.scene.camera = o
    return o


def world(level):
    w = bpy.data.worlds.new("w")
    bpy.context.scene.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes.get("Background")
    bg.inputs[0].default_value = (level, level, level, 1)


def haze(center, size, density):
    m = bpy.data.materials.new("haze")
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    v = t.nodes.new("ShaderNodeVolumeScatter")
    v.inputs["Density"].default_value = density
    v.inputs["Anisotropy"].default_value = 0.35
    t.links.new(v.outputs[0], t.nodes.new("ShaderNodeOutputMaterial").inputs["Volume"])
    box(center, size, m)


# --- The scenes ------------------------------------------------------------------------------------


def cctv_still():
    """A traffic camera's view down a wet street at night: a high, square-backed van with no lights on."""
    world(0.004)
    road = worn(mat(rough=0.3), 0.012, 0.05, scale=1.3, bump=0.12, rough=(0.04, 0.42))
    pave = worn(mat(rough=0.6), 0.05, 0.12, scale=3, bump=0.2, rough=(0.2, 0.7))
    quad((-4, -14, 0), (8, 0, 0), (0, 70, 0), road)
    for side in (-1, 1):
        box((side * 5.2, 20, 0.07), (2.4, 70, 0.14), pave, bev=0.02)
        x, y = side * 6.4, -12.0
        while y < 50:
            deep, high = random.uniform(6, 9), random.uniform(8, 13)
            wall = brick(0.05, 0.13, 0.14)
            face = quad((x, y, 0), (0, deep, 0), (0, 0, high), wall)
            face.data.materials[0].use_backface_culling = False
            quad((x, y, 0), (side * 6, 0, 0), (0, 0, high), wall)
            frame, dark = mat(0.12, 0.6), mat(0.01, 0.08)
            for floor in range(int(high // 3)):
                for k in range(int(deep // 2.1)):
                    lit = floor > 0 and random.random() < 0.10
                    at = (x, y + 1.2 + k * 2.1, 1.7 + floor * 3)
                    box(at, (0.16, 1.15, 1.75), frame)
                    pane = mat((0.9, 0.8, 0.6), glow=1.1) if lit else dark
                    box((at[0] - side * 0.06, *at[1:]), (0.1, 0.95, 1.55), pane)
            y += deep
    iron, lamp = mat(0.03, 0.4, 0.6), mat((1, 0.93, 0.8), glow=40)
    for side, y in ((1, 3.5), (-1, 13), (1, 23), (-1, 34)):
        x = side * 4.5
        cyl((x, y, 2.7), 0.06, 5.4, iron)
        tube([(x, y, 5.3), (x, y, 5.8), (x - side * 0.5, y, 5.95), (x - side * 1.1, y, 5.8)], 0.04, iron)
        ball((x - side * 1.1, y, 5.66), 0.13, lamp, 0.6)
        light("SPOT", (x - side * 1.1, y, 5.55), (x - side * 1.3, y, 0), 900, 0.12, 135, 0.9)

    # The van, moving towards the camera: its side drawn in profile and pulled across its width.
    paint, black = mat((0.012, 0.028, 0.018), 0.2), mat(0.008, 0.5)
    glass, chrome = mat(0.015, 0.04), mat(0.35, 0.25, 0.9)
    side = [(-2.42, 0.42), (-2.46, 0.98), (-1.85, 1.2), (-1.2, 2.02), (-0.85, 2.2), (2.45, 2.26), (2.5, 0.42)]
    w = 0.98
    bm = bmesh.new()
    left = [bm.verts.new((-w, y, z)) for y, z in side]
    right = [bm.verts.new((w, y, z)) for y, z in side]
    bm.faces.new(left)
    bm.faces.new(right[::-1])
    for i in range(len(side)):
        j = (i + 1) % len(side)
        bm.faces.new((left[i], right[i], right[j], left[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    parts = [bevel(add(from_bmesh(bm), paint), 0.09, 4)]
    slope = math.degrees(math.atan2(0.82, 0.65))
    parts += [
        box((0, -1.545, 1.62), (1.66, 0.86, 0.03), glass, (slope, 0, 0), 0.01),
        box((0, -2.47, 0.8), (1.0, 0.05, 0.2), black, bev=0.01),
        box((0, -2.5, 0.47), (1.96, 0.16, 0.2), black, bev=0.04),
        box((0, -2.6, 0.5), (0.52, 0.02, 0.12), mat(0.6, 0.5), bev=0.004),
    ]
    for s in (-1, 1):
        parts += [
            cyl((s * 0.72, -2.46, 0.8), 0.13, 0.06, chrome, (90, 0, 0)),
            cyl((s * 0.72, -2.5, 0.8), 0.105, 0.03, glass, (90, 0, 0)),
            box((s * 0.985, -0.85, 1.62), (0.02, 0.7, 0.55), glass, bev=0.004),
            box((s * 1.13, -1.35, 1.42), (0.2, 0.08, 0.26), black, bev=0.03),
        ]
        for y in (-1.6, 1.55):
            parts += [
                cyl((s * 0.9, y, 0.36), 0.36, 0.24, black, (0, 90, 0), 0.04),
                cyl((s * 1.0, y, 0.36), 0.2, 0.06, chrome, (0, 90, 0)),
            ]
    van = bpy.data.objects.new("van", None)
    bpy.context.collection.objects.link(van)
    for p in parts:
        p.parent = van
    van.rotation_euler.z = math.radians(-7)
    for frame, y in ((0, 2.6), (2, 1.7)):
        van.location = (-0.7, y, 0)
        van.keyframe_insert("location", frame=frame)
    bpy.context.scene.render.use_motion_blur = True
    bpy.context.scene.render.motion_blur_shutter = 0.32

    drops = bmesh.new()
    for _ in range(900):
        x, y, z = random.uniform(-6, 6), random.uniform(-6.5, 20), random.uniform(0, 8)
        a = [drops.verts.new((x + dx, y, z + dz)) for dx, dz in ((0, 0), (0.007, 0), (-0.04, 0.42), (-0.047, 0.42))]
        drops.faces.new((a[0], a[1], a[2], a[3]))
    add(from_bmesh(drops), mat(0.45, 0.3, glow=0.02))
    light("SPOT", (3.4, -6, 7), (-0.5, 1, 0.8), 900, 0.2, 62, 1)  # the lamp on the bridge
    haze((0, 18, 5), (30, 62, 12), 0.006)
    camera((2.9, -7.2, 4.5), (-0.25, 2.6, 1.35), 38, roll=-1.5)


def coal_store():
    """A brick coal store with nothing in it: a barred window, a swept floor with frost on it, one shovel."""
    world(0.012)
    walls = brick(0.09, 0.24, 0.2)
    floor = worn(mat(rough=0.7), 0.12, 0.38, scale=3.2, bump=0.3, rough=(0.75, 0.35))
    quad((-2.3, -3, 0), (4.6, 0, 0), (0, 5.4, 0), floor)
    quad((-2.3, 2.4, 0), (0, -5.4, 0), (0, 0, 2.9), walls)
    quad((2.3, -3, 0), (0, 5.4, 0), (0, 0, 2.9), walls)
    # The back wall, around the window.
    x0, x1, z0, z1 = -0.75, 0.25, 1.65, 2.35
    for a, u, v in (
        ((-2.3, 2.4, 0), (4.6, 0, 0), (0, 0, z0)),
        ((-2.3, 2.4, z1), (4.6, 0, 0), (0, 0, 2.9 - z1)),
        ((-2.3, 2.4, z0), (x0 + 2.3, 0, 0), (0, 0, z1 - z0)),
        ((x1, 2.4, z0), (2.3 - x1, 0, 0), (0, 0, z1 - z0)),
    ):
        quad(a, u, v, walls)
    stone, iron = worn(mat(rough=0.9), 0.2, 0.34, scale=8), worn(mat(rough=0.5, metal=0.7), 0.05, 0.14, scale=20)
    box(((x0 + x1) / 2, 2.42, z0 - 0.05), (1.2, 0.3, 0.1), stone, bev=0.012)
    box(((x0 + x1) / 2, 2.5, z1 + 0.07), (1.3, 0.25, 0.14), stone, bev=0.012)
    for i in range(1, 5):
        cyl((x0 + i * 0.2, 2.5, (z0 + z1) / 2), 0.014, z1 - z0, iron)
    beam = worn(mat(rough=0.85), 0.03, 0.10, scale=5, stretch=(1, 0.1, 1))
    for x in (-1.5, 0, 1.5):
        box((x, -0.3, 2.83), (0.16, 5.4, 0.2), beam, bev=0.01)
    box((0, -0.3, 2.95), (5.4, 6.2, 0.12), mat(0.05, 0.9))
    for x in (-2.4, 2.4):
        box((x, -0.3, 1.4), (0.18, 6.2, 3.2), mat(0.05, 0.9))  # no daylight through the corners
    quad((-3, 3.4, 0.5), (6, 0, 0), (0, 0, 3), mat(0.9, glow=2.5))  # a white sky
    # The shovel, against the right of the back wall.
    ash = worn(mat(rough=0.6), 0.2, 0.42, scale=6, stretch=(6, 6, 0.6))
    shovel = bpy.data.objects.new("shovel", None)
    bpy.context.collection.objects.link(shovel)
    blade = [
        [
            (0.15 * s * (1 - 0.12 * max(0, t - 0.6)), 0.035 * s * s - 0.05 * t * t, 0.36 * (1 - t) + 0.02)
            for s in (-1, -0.8, -0.4, 0, 0.4, 0.8, 1)
        ]
        for t in (0, 0.1, 0.3, 0.6, 0.85, 1)
    ]
    pan = add(grid(blade), iron, smooth=True)
    pan.modifiers.new("s", "SOLIDIFY").thickness = 0.006
    for p in (
        pan,
        cyl((0, 0.0, 0.8), 0.018, 0.95, ash),
        cyl((0, 0.0, 0.38), 0.024, 0.14, iron),
        tube([(0, 0, 1.24), (-0.07, 0, 1.32), (-0.07, 0, 1.38)], 0.013, ash),
        tube([(0, 0, 1.24), (0.07, 0, 1.32), (0.07, 0, 1.38)], 0.013, ash),
        cyl((0, 0, 1.38), 0.017, 0.16, ash, (0, 90, 0)),
    ):
        p.parent = shovel
    shovel.location = (1.2, 1.9, 0)
    shovel.rotation_euler = [math.radians(a) for a in (-15, 5, 14)]
    # Winter sun through the bars, and the lantern of whoever took the picture.
    light("SUN", (0, 0, 0), (0.42, -1.5, -1.15), 9, 0.6)
    light("AREA", (-0.25, 3.2, 2.3), (-0.2, 0, 0.4), 90, 0.9)
    light("AREA", (-1.6, -2.6, 2.3), (0.9, 2, 0.8), 75, 0.5)
    haze((0, -0.3, 1.4), (4.5, 5.2, 2.9), 0.022)
    camera((0.15, -2.75, 1.42), (0.12, 2, 0.98), 24)


def silver_shoe(loc, turn, size=1.0):
    """A high-heeled court shoe, lofted from toe to heel. The toe points along -Y."""
    rows = []
    for i in range(29):
        t = i / 28
        y = t * 0.235
        half = 0.004 + 0.037 * math.sin(min(1, t / 0.3) * math.pi / 2) ** 0.8
        half -= 0.013 * math.exp(-(((t - 0.62) / 0.16) ** 2)) + 0.008 * max(0, t - 0.8) / 0.2
        if t > 0.93:
            half *= math.sqrt(max(0.05, 1 - ((t - 0.93) / 0.075) ** 2))
        rise = max(0, t - 0.3) / 0.7
        under = 0.082 * (rise * rise * (3 - 2 * rise))
        tall = 0.03 + 0.012 * t if t < 0.3 else 0.034 + 0.026 * max(0, (t - 0.45) / 0.55) ** 1.5
        opening = 180 if t < 0.27 else 180 - 78 * min(1, (t - 0.27) / 0.12)
        row = []
        for k in range(25):
            a = math.radians(-opening + 2 * opening * k / 24)
            x, z = math.sin(a), -math.cos(a)
            row.append((half * math.copysign(abs(x) ** 0.75, x), y, under + tall * (0.5 + 0.5 * max(z, -0.86) / 0.86 if z < 0 else 0.5 + 0.5 * z)))
        rows.append(row)
    silver, lining = mat(0.8, 0.24, 0.85), mat(0.05, 0.7)
    shoe = bpy.data.objects.new("shoe", None)
    bpy.context.collection.objects.link(shoe)
    upper = add(grid(rows), silver, smooth=True)
    upper.data.materials.append(lining)
    s = upper.modifiers.new("s", "SOLIDIFY")
    s.thickness, s.offset, s.material_offset = 0.0025, -1, 1
    heel = lathe([(0, 0), (0.0055, 0), (0.0055, 0.03), (0.009, 0.058), (0.02, 0.083), (0, 0.086)], silver, (0, 0.212, 0))
    for p in (upper, heel):
        p.parent = shoe
    shoe.location, shoe.scale = loc, (size,) * 3
    shoe.rotation_euler = [math.radians(a) for a in turn]


def curtain(x0, x1, y, top, bottom, m, blow=0.0):
    rows = []
    for i in range(40):
        s = i / 39
        z = top + (bottom - top) * s
        rows.append(
            [
                (
                    x0 + (x1 - x0) * u + blow * 0.35 * s * s,
                    y - 0.045 * math.sin(u * 34 + s * 1.5) * (0.5 + 0.5 * s) - blow * math.sin(s * 2.4) ** 2 * (0.4 + 0.6 * u),
                    z,
                )
                for u in (j / 70 for j in range(71))
            ]
        )
    return add(grid(rows), m, smooth=True)


def dressing_room():
    """A singer's dressing room: the mirror's lamps still on, the chair pushed back, one shoe, an open window."""
    world(0.006)
    paper = worn(mat(rough=0.85), 0.10, 0.15, scale=3, bump=0.05)
    wood = worn(mat(rough=0.3), 0.035, 0.09, scale=4, bump=0.05, stretch=(0.4, 4, 4))
    for i in range(46):
        tone = random.uniform(0.75, 1.3)
        plank = worn(mat(rough=0.35), 0.04 * tone, 0.10 * tone, scale=7, bump=0.08, rough=(0.22, 0.42), stretch=(6, 0.5, 1))
        y = random.uniform(-3.4, 1)
        for a, b in ((-4, y), (y, 2)):
            box((-2.53 + i * 0.13, (a + b) / 2, -0.01), (0.127, b - a - 0.003, 0.02), plank, bev=0.0015)
    x0, x1, z0, z1 = 1.02, 1.92, 0.95, 2.25  # the window
    for a, u, v in (
        ((-2.6, 2, 0), (6, 0, 0), (0, 0, z0)),
        ((-2.6, 2, z1), (6, 0, 0), (0, 0, 0.9)),
        ((-2.6, 2, z0), (x0 + 2.6, 0, 0), (0, 0, z1 - z0)),
        ((x1, 2, z0), (3.4 - x1, 0, 0), (0, 0, z1 - z0)),
        ((-2.6, -4, 0), (0, 6, 0), (0, 0, 3.1)),
        ((-2.6, -4, 0), (6, 0, 0), (0, 0, 3.1)),
        ((3.4, -4, 0), (0, 6, 0), (0, 0, 3.1)),
    ):
        quad(a, u, v, paper)
    box((0.4, 1.98, 0.08), (6, 0.05, 0.16), wood, bev=0.01)
    # Dressing table and its mirror, ringed with lamps.
    box((-0.45, 1.66, 0.76), (1.7, 0.6, 0.05), wood, bev=0.012)
    for x in (-1.1, 0.2):
        box((x, 1.68, 0.4), (0.4, 0.52, 0.68), wood, bev=0.01)
        for z in (0.2, 0.42, 0.63):
            box((x, 1.41, z), (0.34, 0.025, 0.18), wood, bev=0.012)
            ball((x, 1.385, z), 0.016, mat(0.6, 0.25, 0.9))
    box((-0.45, 1.93, 1.42), (1.42, 0.07, 1.16), wood, bev=0.02)
    box((-0.45, 1.89, 1.42), (1.1, 0.01, 0.86), mat(0.9, 0.015, 1.0))
    bulb, cup = mat((1, 0.9, 0.7), glow=11), mat(0.4, 0.3, 0.9)
    spots = [(-0.45 + s * 0.63, 0.99 + i * 0.215) for s in (-1, 1) for i in range(5)]
    spots += [(-0.45 + (i - 1.5) * 0.31, 1.925) for i in range(4)]
    for x, z in spots:
        cyl((x, 1.885, z), 0.026, 0.03, cup, (90, 0, 0))
        ball((x, 1.845, z), 0.034, bulb)
    glass, clear = mat(0.9, 0.05, glass=0.9), mat(0.5, 0.2, 0.7)
    lathe([(0, 0), (0.035, 0), (0.04, 0.07), (0.012, 0.09), (0.012, 0.11), (0.02, 0.115), (0.02, 0.14), (0, 0.14)], glass, (-0.98, 1.6, 0.786))
    lathe([(0, 0), (0.05, 0), (0.05, 0.05), (0, 0.05)], clear, (-0.8, 1.52, 0.786))
    lathe([(0, 0), (0.026, 0), (0.026, 0.12), (0.01, 0.13), (0.01, 0.17), (0, 0.17)], glass, (0.1, 1.62, 0.786))
    lathe([(0, 0), (0.05, 0), (0.05, 0.004), (0.006, 0.01), (0.006, 0.08), (0.045, 0.13), (0.05, 0.19), (0.047, 0.19), (0.04, 0.13), (0, 0.085)], glass, (0.24, 1.5, 0.786))
    box((-0.45, 1.5, 0.79), (0.26, 0.08, 0.02), mat(0.7, 0.8), (0, 0, 14), 0.004)
    # The chair, pushed back and turned towards the window.
    chair = bpy.data.objects.new("chair", None)
    bpy.context.collection.objects.link(chair)
    velvet, legs = worn(mat(rough=0.8), 0.10, 0.2, scale=4, bump=0.03), mat(0.03, 0.25)
    back = []
    for i in range(15):
        a = math.radians(-78 + 156 * i / 14)
        high = 0.93 - 0.16 * abs(a / 1.36) ** 2.5
        back.append([(0.25 * math.sin(a), 0.25 * math.cos(a), z) for z in (0.42, 0.55, 0.7, high)])
    rest = add(grid(back), velvet, smooth=True)
    rest.modifiers.new("s", "SOLIDIFY").thickness = 0.055
    bevel(rest, 0.02)
    seat = cyl((0, 0, 0.44), 0.25, 0.12, velvet, bev=0.04)
    legs = [cyl((sx * 0.17, sy * 0.17, 0.2), 0.013, 0.4, legs, (sy * 5, -sx * 5, 0), r2=0.02) for sx in (-1, 1) for sy in (-1, 1)]
    for p in (rest, seat, *legs):
        p.parent = chair
    chair.location, chair.rotation_euler = (0.38, 0.72, 0), (0, 0, math.radians(-128))
    # The window, thrown open on the alley.
    white, night = mat(0.35, 0.5), mat((0.5, 0.6, 0.75), glow=0.05)
    for x in (x0, x1):
        box((x, 1.98, (z0 + z1) / 2), (0.07, 0.12, z1 - z0 + 0.07), white, bev=0.008)
    for z in (z0, z1):
        box(((x0 + x1) / 2, 1.96, z), (x1 - x0 + 0.1, 0.16, 0.07), white, bev=0.008)
    for z in (1.62, 1.68):
        box(((x0 + x1) / 2, 2.0, z), (x1 - x0, 0.04, 0.035), white)
    box(((x0 + x1) / 2, 2.0, 1.95), (0.025, 0.03, 0.6), white)
    quad((-1, 4.2, -1), (6, 0, 0), (0, 0, 5), brick(0.10, 0.22, 0.2))
    light("SPOT", (2.6, 3.0, 3.6), (1.5, 4.2, 1.0), 45, 0.1, 100)
    sheer = mat(0.62, 0.8)
    sheer.node_tree.nodes["Principled BSDF"].inputs["Transmission Weight"].default_value = 0.25
    curtain(0.78, 1.2, 1.88, 2.4, 0.32, sheer, 0.42)
    curtain(1.8, 2.2, 1.88, 2.4, 0.2, sheer, 0.06)
    cyl((1.48, 1.88, 2.42), 0.014, 1.7, cup, (0, 90, 0))
    light("AREA", (1.5, 2.6, 2.3), (0.9, 0, 0), 14, 0.8)
    light("AREA", (-1.7, -2.4, 2.6), (0.3, 0.6, 0.2), 6, 0.6)
    silver_shoe((0.86, -0.02, 0.001), (0, 0, 118), 1.35)
    light("SPOT", (0.1, -1.9, 2.4), (0.74, 0.05, 0), 26, 0.1, 22, 1)
    camera((0.36, -1.9, 1.2), (0.42, 1.0, 0.74), 25, (0.75, 0.3, 0.3), 8, roll=1)


def back_room():
    """A back room in the dark: six telephones lit up along a shelf, and a server underneath."""
    world(0.004)
    plaster = worn(mat(rough=0.85), 0.10, 0.22, scale=1.8, bump=0.35)
    quad((-3, 0, 0), (7, 0, 0), (0, 0, 3), plaster)
    quad((-3, -4, 0), (7, 0, 0), (0, 4, 0), worn(mat(rough=0.5), 0.03, 0.08, scale=3, rough=(0.2, 0.6)))
    wood = worn(mat(rough=0.55), 0.10, 0.24, scale=5, bump=0.1, stretch=(0.4, 6, 6))
    metal, black = mat(0.05, 0.4, 0.6), mat(0.01, 0.35)
    box((0.1, -0.14, 1.25), (2.3, 0.28, 0.04), wood, bev=0.005)
    for x in (-0.85, 1.05):
        box((x, -0.02, 1.13), (0.03, 0.02, 0.22), metal)
        box((x, -0.13, 1.22), (0.03, 0.24, 0.02), metal)
        tube([(x, -0.03, 1.04), (x, -0.12, 1.12), (x, -0.23, 1.21)], 0.008, metal)
    for i, level in enumerate((0.5, 0.12, 0.6, 0.42, 0.15, 0.55)):
        x = -0.78 + i * 0.35 + random.uniform(-0.02, 0.02)
        lean, turn = -13 + random.uniform(-2, 2), random.uniform(-7, 7)
        phone = bpy.data.objects.new("phone", None)
        bpy.context.collection.objects.link(phone)
        shell = box((0, 0, 0.105), (0.1, 0.011, 0.21), black, bev=0.005)
        screen = box((0, -0.0062, 0.105), (0.09, 0.001, 0.192), mat((0.62, 0.8, 0.9), 0.2, glow=level * 0.55))
        parts = [shell, screen]
        # What came in: a stack of pale notices on the screen.
        for k in range(random.randint(2, 4)):
            parts.append(box((0, -0.0072, 0.163 - k * 0.031), (0.076, 0.001, 0.023), mat(0.95, 0.3, glow=level * 2.6), bev=0.0004))
        for p in parts:
            p.parent = phone
        phone.location = (x, -0.115, 1.272)
        phone.rotation_euler = [math.radians(a) for a in (lean, 0, turn)]
        light("AREA", (x, -0.16, 1.4), (x, -1.2, 1.2), level * 2.4, 0.12)
        end = -0.15 + i * 0.09
        tube([(x, -0.11, 1.28), (x + 0.01, -0.27, 1.27), (x + 0.02, -0.32, 1.1), (x + 0.05, -0.2, 0.96 - 0.03 * (i % 3)), ((x + end) / 2, -0.12, 0.72 - 0.04 * (i % 2)), (end, -0.2, 0.62)], 0.0045, black)
    # The server, on a crate.
    box((0.12, -0.36, 0.42), (0.78, 0.56, 0.4), black, bev=0.008)
    grey = mat(0.09, 0.35, 0.7)
    for u in range(4):
        z = 0.28 + u * 0.093
        box((0.12, -0.645, z), (0.74, 0.012, 0.082), grey, bev=0.003)
        for k in range(16):
            box((-0.18 + k * 0.026, -0.653, z), (0.011, 0.004, 0.05), black)
        for k in range(5):
            if random.random() < 0.8:
                ball((0.3 + k * 0.032, -0.655, z + 0.012), 0.0055, mat((0.7, 1, 0.8), glow=random.choice((3, 9, 9))))
    box((0.12, -0.36, 0.11), (0.9, 0.6, 0.22), wood, bev=0.006)
    # A stool nobody is sitting on, a cup, and the way in.
    steel = mat(0.3, 0.3, 0.9)
    cyl((1.0, -0.95, 0.6), 0.17, 0.04, wood, bev=0.01)
    for a in (45, 135, 225, 315):
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        tube([(1.0 + c * 0.11, -0.95 + s * 0.11, 0.58), (1.0 + c * 0.16, -0.95 + s * 0.16, 0.3), (1.0 + c * 0.2, -0.95 + s * 0.2, 0)], 0.011, steel)
    lathe([(0, 0), (0.032, 0), (0.042, 0.09), (0.039, 0.09), (0.03, 0.006), (0, 0.006)], mat(0.7, 0.35), (0.97, -0.98, 0.62))
    light("SPOT", (-2.0, -3.2, 2.2), (0.2, -0.2, 0.7), 60, 0.12, 40, 0.8)
    haze((0.4, -1.6, 1.4), (6, 3.6, 3), 0.012)
    camera((-0.6, -2.45, 1.4), (0.13, -0.1, 0.93), 33, (-0.1, -0.12, 1.36), 5.6, roll=-1)


def armchair(loc, turn, cloth, legs):
    chair = bpy.data.objects.new("armchair", None)
    bpy.context.collection.objects.link(chair)
    parts = [
        box((0, 0, 0.27), (0.74, 0.74, 0.22), cloth, bev=0.05, seg=5),
        box((0, -0.05, 0.42), (0.56, 0.64, 0.17), cloth, bev=0.07, seg=6),
        box((0, 0.33, 0.68), (0.66, 0.2, 0.82), cloth, (-9, 0, 0), 0.09, 7),
    ]
    for s in (-1, 1):
        parts.append(box((s * 0.36, -0.03, 0.42), (0.16, 0.72, 0.44), cloth, bev=0.075, seg=7))
        parts.append(box((s * 0.33, 0.24, 0.83), (0.09, 0.26, 0.42), cloth, (-9, 0, 0), 0.042, 6))
        for y in (-0.3, 0.3):
            parts.append(cyl((s * 0.31, y, 0.08), 0.018, 0.16, legs, r2=0.028))
    for p in parts:
        p.parent = chair
    chair.location, chair.rotation_euler = loc, (0, 0, math.radians(turn))


def room_508():
    """A hotel suite by morning light: two armchairs face to face, two brandy glasses, one of them drunk."""
    world(0.02)
    paper = worn(mat(rough=0.85), 0.22, 0.28, scale=2, bump=0.03)
    carpet = worn(mat(rough=0.95), 0.07, 0.14, scale=60, bump=0.4)
    quad((-3.5, -4, 0), (7, 0, 0), (0, 7, 0), carpet)
    x0, x1, z0, z1 = -0.85, 0.85, 0.7, 2.35
    for a, u, v in (
        ((-3.5, 3, 0), (7, 0, 0), (0, 0, z0)),
        ((-3.5, 3, z1), (7, 0, 0), (0, 0, 0.7)),
        ((-3.5, 3, z0), (x0 + 3.5, 0, 0), (0, 0, z1 - z0)),
        ((x1, 3, z0), (3.5 - x1, 0, 0), (0, 0, z1 - z0)),
        ((-3.5, -4, 0), (0, 7, 0), (0, 0, 3)),
        ((3.5, -4, 0), (0, 7, 0), (0, 0, 3)),
    ):
        quad(a, u, v, paper)
    white, slat = mat(0.5, 0.4), mat(0.5, 0.5)
    for x in (x0, 0, x1):
        box((x, 2.98, (z0 + z1) / 2), (0.06, 0.1, z1 - z0), white, bev=0.006)
    for z in (z0, z1):
        box((0, 2.95, z), (x1 - x0 + 0.12, 0.18, 0.07), white, bev=0.006)
    for i in range(27):
        box((0, 2.88, z1 - 0.07 - i * 0.058), (x1 - x0 - 0.05, 0.05, 0.003), slat, (-32, 0, 0))
    heavy = worn(mat(rough=0.9), 0.06, 0.1, scale=5, bump=0.05)
    curtain(-1.5, -0.86, 2.82, 2.6, 0.02, heavy)
    curtain(0.86, 1.5, 2.82, 2.6, 0.02, heavy)
    # A radiator under the window.
    for i in range(17):
        box((-0.8 + i * 0.1, 2.7, 0.3), (0.075, 0.12, 0.52), mat(0.12, 0.45), bev=0.025)
    box((0, 2.72, 0.05), (1.75, 0.08, 0.1), mat(0.05, 0.6))
    # The city outside, against a white sky.
    quad((-9, 14, -4), (18, 0, 0), (0, 0, 14), mat((0.9, 0.95, 1), glow=2.6))
    for i in range(9):
        high = random.uniform(1.4, 4.2)
        box((-5.2 + i * 1.3, 11 + random.random(), high / 2 - 1.2), (1.15, 1, high), mat(0.16, 0.9))
    cloth, dark = worn(mat(rough=0.75), 0.10, 0.2, scale=5, bump=0.06), mat(0.02, 0.25)
    armchair((-1.13, 1.0, 0), 74, cloth, dark)
    armchair((1.13, 1.12, 0), -78, cloth, dark)
    # The table between them, and what was on it.
    top = worn(mat(rough=0.14), 0.03, 0.08, scale=3, bump=0.01, stretch=(0.4, 5, 5))
    cyl((0, 0.1, 0.56), 0.46, 0.03, top, bev=0.012)
    lathe([(0, 0), (0.2, 0), (0.2, 0.02), (0.05, 0.06), (0.03, 0.2), (0.045, 0.35), (0.03, 0.5), (0.1, 0.55), (0, 0.55)], dark, (0, 0.1, 0))
    glass = mat(1.0, 0.0, glass=1.0, ior=1.47)
    brandy = mat((0.75, 0.32, 0.06), 0.0, glass=1.0, ior=1.36)
    bowl = [(0.006, 0.05), (0.03, 0.06), (0.047, 0.083), (0.05, 0.105), (0.043, 0.135), (0.034, 0.155)]
    outer = [(0, 0), (0.036, 0), (0.036, 0.003), (0.006, 0.008), (0.005, 0.04), *bowl]
    inner = [(r - 0.0014, z + 0.0012) for r, z in reversed(bowl[1:])] + [(0, 0.0555)]
    table = 0.575
    for x, y, fill in ((-0.17, -0.02, 0.0615), (0.15, 0.06, 0.102)):
        lathe(outer + inner, glass, (x, y, table), n=72)
        wet = [(0, 0.0556)]
        for r, z in bowl[1:]:
            if z < fill:
                wet.append((r - 0.0011, z + 0.0012))
        last = wet[-1][0]
        lathe([*wet, (last + 0.0012, fill), (0, fill)], brandy, (x, y, table), n=72)
    bottle = mat(0.35, 0.02, glass=0.9)
    lathe([(0, 0), (0.05, 0), (0.054, 0.01), (0.054, 0.14), (0.045, 0.17), (0.016, 0.2), (0.015, 0.26), (0.019, 0.262), (0.019, 0.285), (0, 0.285)], bottle, (0.02, 0.34, table))
    light("SUN", (0, 0, 0), (-0.32, -1.5, -0.42), 5, 0.8)
    light("AREA", (0, 2.7, 1.55), (0, 0, 1.0), 22, 1.4)
    light("AREA", (-2.2, -2.4, 2.4), (0.2, 0.6, 0.5), 40, 1.0)
    haze((0, 0.6, 1.5), (6.8, 4.6, 3), 0.018)
    camera((0.04, -1.3, 1.02), (0.0, 0.7, 0.68), 30, (0, 0, 0.66), 4.0)


def key_card():
    """A hotel key card with a brass fan and no room number, cut out on nothing."""
    world(0.25)
    w, h = 0.0856, 0.054
    cream = worn(mat(rough=0.42), 0.5, 0.62, scale=30, bump=0.01, rough=(0.34, 0.5))
    ramp = next(n for n in cream.node_tree.nodes if n.type == "VALTORGB").color_ramp
    ramp.elements[0].color, ramp.elements[1].color = (0.72, 0.58, 0.36, 1), (0.84, 0.72, 0.5, 1)
    card = box((0, 0, 0), (w, h, 0.0011), cream)
    b = card.modifiers.new("b", "BEVEL")
    b.width, b.segments, b.affect, b.limit_method = 0.0031, 6, "VERTICES", "NONE"
    card.modifiers.clear()
    # Rounded like any bank card: an outline, pulled up.
    r, pts = 0.0031, []
    for cx, cy, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for k in range(9):
            a = math.radians(a0 + k * 90 / 8)
            pts.append((cx * (w / 2 - r) + r * math.cos(a), cy * (h / 2 - r) + r * math.sin(a)))
    bpy.data.objects.remove(card)
    bm = bmesh.new()
    face = bm.faces.new([bm.verts.new((x, y, 0)) for x, y in pts])
    up = bmesh.ops.extrude_face_region(bm, geom=[face])
    bmesh.ops.translate(bm, verts=[v for v in up["geom"] if isinstance(v, bmesh.types.BMVert)], vec=(0, 0, 0.0011))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bevel(add(from_bmesh(bm), cream), 0.00018, 2)
    top = 0.0011
    box((0, 0.0152, top), (w, 0.0092, 0.00008), worn(mat(rough=0.3), 0.012, 0.03, scale=60, stretch=(0.2, 3, 1)))
    brass = mat((0.62, 0.4, 0.14), 0.28, 1.0)
    foot = Vector((0, -0.0215, top))
    n, reach = 9, 0.0245
    angles = [math.radians(18 + 144 * i / (n - 1)) for i in range(n)]
    ray = lambda a, d: foot + Vector((math.cos(a) * d, math.sin(a) * d, 0))
    for a in angles:
        tube([ray(a, 0.0045), ray(a, reach / 2), ray(a, reach - 0.0018)], 0.00022, brass)
    for a, c in zip(angles, angles[1:]):
        m = (a + c) / 2
        tube([ray(a, reach - 0.0018), ray(a, reach), ray(m, reach + 0.0018), ray(c, reach), ray(c, reach - 0.0018)], 0.00022, brass)
    for d in (0.0045, 0.0145):
        tube([ray(math.radians(18 + 144 * i / 24), d) for i in range(25)], 0.0002, brass)
    for s in (-1, 1):
        for y in (-0.0225, -0.0207):
            box((s * 0.0265, y, top), (0.024, 0.0003, 0.0002), brass)
    light("AREA", (-0.12, 0.14, 0.2), (0, 0, 0), 0.62, 0.12)
    light("AREA", (0.2, -0.06, 0.12), (0, 0, 0), 0.12, 0.1)
    camera((0, -0.012, 0.25), (0, 0, 0), 98)


def coat(loc, cloth, dark):
    """A man's overcoat hung up by the loop in its collar: the front towards the camera (-Y), the hem at 1.12 m."""
    o = bpy.data.objects.new("coat", None)
    bpy.context.collection.objects.link(o)
    rows = []
    for i in range(61):
        s = i / 60
        # Narrow at the collar, out over the empty shoulders, then straight down and a little wider.
        half = 0.04 + 0.15 * min(1, s / 0.2) ** 0.95 + 0.09 * max(0, s - 0.2) - 0.012 * math.exp(-(((s - 0.45) / 0.12) ** 2))
        deep = 0.045 + 0.05 * min(1, s / 0.2) + 0.035 * s
        fold = 0.034 * max(0, s - 0.1) ** 0.7
        row = []
        for j in range(120):
            a = 2 * math.pi * j / 120
            r = fold * (math.sin(5 * a + 1.3 * s) + 0.55 * math.sin(11 * a + 2.1 + 2 * s)) * (0.5 + 0.5 * abs(math.sin(a)))
            x, y = (half + r) * math.cos(a), -(deep + r) * math.sin(a)
            # One front lies over the other: a step just left of the middle.
            if math.sin(a) > 0 and s > 0.1:
                y -= 0.012 / (1 + math.exp(-(x + 0.035) * 420))
            row.append((x + 0.012 * math.sin(3 * s), y, -1.12 * s - 0.012 * math.sin(4 * a) * s))
        rows.append(row)
    parts = [add(grid(rows, close_v=True), cloth, smooth=True)]
    for side in (-1, 1):
        # A sleeve: hung from the shoulder, flattened, bent a little at the elbow.
        arm = []
        for i in range(31):
            s = i / 30
            # It starts inside the shoulder and comes out over it, so the seam is a slope and not a step.
            top = min(1, s / 0.22)
            cx = side * (0.112 + 0.104 * math.sin(top * math.pi / 2) - 0.02 * s)
            cy, w = -0.03 - 0.035 * s * s, 0.02 + 0.038 * math.sin(top * math.pi / 2) - 0.008 * s
            crease = 0.007 * math.sin(19 * s + side) * (0.3 + 0.7 * math.exp(-(((s - 0.5) / 0.2) ** 2)))
            arm.append([(cx + (w + crease) * math.cos(a), cy + (0.018 + 0.026 * top) * math.sin(a), -0.128 - 0.69 * s + side * 0.012 * math.cos(a)) for a in (2 * math.pi * k / 28 for k in range(28))])
        sleeve = add(grid(arm, close_v=True), cloth, smooth=True)
        parts += [sleeve, cyl((side * 0.196, -0.065, -0.813), 0.034, 0.004, dark)]
        # Lapel and collar, folded back from the opening.
        flap = [[(side * (0.01 + u * (0.012 + 0.088 * math.sin(math.pi * min(1, t * 0.8 + 0.3)) ** 1.2 * (1 - t) ** 0.35)) - 0.02 * t, -0.1 - 0.016 * math.sin(math.pi * min(1, u + 0.2)) - 0.03 * t + 0.045 * (1 - t) ** 2, -0.035 - 0.42 * t - 0.03 * u * (1 - t)) for u in (k / 8 for k in range(9))] for t in (k / 14 for k in range(15))]
        lapel = add(grid(flap), cloth, smooth=True)
        lapel.modifiers.new("s", "SOLIDIFY").thickness = 0.005
        parts.append(lapel)
        parts.append(box((side * 0.115, -0.128, -0.7), (0.12, 0.01, 0.045), cloth, (0, side * 5, side * 26), 0.004))
    collar = [[(0.05 * math.sin(a) * (1 + 0.55 * t), 0.0 + 0.036 * math.cos(a) * (1 + 0.4 * t) - 0.012 * t, 0.012 - 0.07 * t - 0.022 * (1 - math.cos(a)) * 0.5) for a in (math.radians(-150 + 300 * k / 30) for k in range(31))] for t in (0, 0.3, 0.6, 1)]
    neck = add(grid(collar), cloth, smooth=True)
    neck.modifiers.new("s", "SOLIDIFY").thickness = 0.006
    parts.append(neck)
    for k in range(3):
        parts.append(cyl((0.012, -0.148 - 0.007 * k, -0.52 - k * 0.14), 0.0125, 0.006, dark, (90, 0, 0)))
    for p in parts:
        p.parent = o
    o.location = loc
    return o


def cloakroom():
    """A dance hall's cloakroom on the morning after: rows of bare hooks and a single coat."""
    world(0.01)
    plaster = worn(mat(rough=0.85), 0.20, 0.30, scale=1.6, bump=0.12)
    wood = worn(mat(rough=0.4), 0.05, 0.13, scale=5, bump=0.08, stretch=(0.4, 5, 5))
    floor = worn(mat(rough=0.35), 0.05, 0.12, scale=4, bump=0.06, rough=(0.18, 0.45), stretch=(5, 0.5, 1))
    quad((-4, 0, 0), (8, 0, 0), (0, 0, 3.2), plaster)
    quad((-4, -5, 0), (8, 0, 0), (0, 5, 0), floor)
    quad((-2.5, -5, 0), (0, 5, 0), (0, 0, 3.2), plaster)
    # Boarding up to the lower rail.
    for i in range(48):
        box((-2.42 + i * 0.13, -0.012, 0.5), (0.122, 0.024, 1.0), wood, bev=0.004)
    box((0.5, -0.025, 1.02), (6, 0.05, 0.05), wood, bev=0.008)
    iron, brass = mat(0.04, 0.35, 0.8), mat((0.6, 0.42, 0.18), 0.3, 1.0)
    for row, z in enumerate((1.36, 1.84, 2.32)):
        box((0.5, -0.02, z), (6, 0.035, 0.12), wood, bev=0.008)
        for i in range(28):
            x = -2.2 + i * 0.2
            cyl((x, -0.04, z + 0.028), 0.017, 0.004, brass, (90, 0, 0))
            tube([(x, -0.036, z - 0.012), (x, -0.07, z - 0.022), (x, -0.105, z - 0.012), (x, -0.112, z + 0.022)], 0.0055, iron)
            ball((x, -0.112, z + 0.026), 0.0095, iron)
            tube([(x, -0.036, z - 0.03), (x, -0.055, z - 0.052), (x, -0.075, z - 0.044)], 0.0045, iron)
    grey = worn(mat(rough=0.95), 0.05, 0.085, scale=60, bump=0.2)
    coat((0.6, -0.12, 1.815), grey, mat(0.008, 0.3))
    # The floor swept, the broom left; the counter's end in front.
    straw = worn(mat(rough=0.9), 0.2, 0.42, scale=60, stretch=(8, 8, 0.5))
    cyl((-1.32, -0.22, 0.92), 0.014, 1.45, wood, (-7, 5, 0))
    box((-1.39, -0.31, 0.12), (0.34, 0.07, 0.2), straw, (-7, 5, 0), 0.02)
    for k in range(7):
        t = random.uniform(0, 6)
        box((0.1 + 0.22 * math.cos(t) + k * 0.06, -1.05 + 0.13 * math.sin(t), 0.004), (0.05, 0.024, 0.002), mat(0.7, 0.8), (0, 0, random.uniform(0, 180)))
    light("SPOT", (0.95, -1.9, 2.95), (0.55, -0.05, 1.2), 85, 0.1, 58, 0.9)
    light("AREA", (-2.2, -3.6, 2.4), (0, 0, 1.4), 18, 1.0)
    haze((0.4, -2, 1.6), (6, 4, 3.2), 0.012)
    camera((-0.25, -3.2, 1.45), (0.22, 0, 1.08), 29, (0.6, -0.2, 1.3), 5.6, roll=0.8)


def pawn_street():
    """A pavement by lamplight after rain: a man's hat upside the kerb, a letter in the gutter, a closed gate."""
    world(0.006)
    road = worn(mat(rough=0.3), 0.015, 0.05, scale=5, bump=0.18, rough=(0.03, 0.4))
    stone = worn(mat(rough=0.6), 0.08, 0.17, scale=7, bump=0.15, rough=(0.12, 0.6))
    kerb = worn(mat(rough=0.5), 0.13, 0.24, scale=9, bump=0.2, rough=(0.15, 0.55))
    quad((-6, -5, 0), (12, 0, 0), (0, 5.02, 0), road)
    for i in range(14):
        box((-5.6 + i * 0.86, 0.08, 0.06), (0.852, 0.16, 0.13), kerb, bev=0.012)
        for j in range(3):
            shift = 0.4 * (j % 2)
            box((-5.6 + i * 0.86 + shift, 0.45 + j * 0.56, 0.055), (0.85, 0.55, 0.13), stone, (random.uniform(-0.4, 0.4), random.uniform(-0.4, 0.4), 0), 0.008)
    # The house front, and the driveway gate the car stood across.
    y = 1.8
    wall, gate = brick(0.07, 0.18, 0.15), worn(mat(rough=0.55), 0.03, 0.08, scale=5, bump=0.12, stretch=(6, 6, 0.5))
    quad((-6, y, 0), (4.7, 0, 0), (0, 0, 4), wall)
    quad((1.2, y, 0), (5, 0, 0), (0, 0, 4), wall)
    quad((-1.3, y, 2.5), (2.5, 0, 0), (0, 0, 1.5), wall)
    for x in (-1.36, 1.26):
        box((x, y - 0.02, 1.3), (0.24, 0.16, 2.6), kerb, bev=0.02)
    for i in range(17):
        box((-1.17 + i * 0.147, y + 0.08, 1.24), (0.14, 0.04, 2.42), gate, bev=0.005)
    for z in (0.4, 2.0):
        box((0.0, y + 0.05, z), (2.4, 0.04, 0.13), gate, bev=0.006)
    iron = mat(0.03, 0.4, 0.7)
    tube([(0.09, y, 1.2), (0.09, y - 0.05, 1.17), (0.09, y - 0.05, 1.05), (0.09, y, 1.02)], 0.009, iron)
    # The hat: felt, its crown pinched, lying as it fell.
    felt, band = worn(mat(rough=0.95), 0.10, 0.16, scale=60, bump=0.12), mat(0.012, 0.35)
    hat = bpy.data.objects.new("hat", None)
    bpy.context.collection.objects.link(hat)
    rows = []
    n = 72
    for r, z in ((0.004, 0.108), (0.03, 0.109), (0.055, 0.112), (0.07, 0.108), (0.078, 0.095), (0.082, 0.07), (0.087, 0.035), (0.09, 0.008), (0.094, 0.001), (0.11, 0.0), (0.13, 0.002), (0.146, 0.006), (0.15, 0.009)):
        row = []
        for k in range(n):
            a = 2 * math.pi * k / n
            c, s = math.cos(a), math.sin(a)
            high = z
            if z > 0.06:
                high -= 0.026 * math.exp(-((r * s / 0.02) ** 2)) * min(1, (0.085 - r) / 0.03 if r < 0.085 else 0)
                high += 0.008 * c
            elif r > 0.1:
                high += (0.02 * abs(s) ** 2 - 0.012 * max(0, c) ** 2) * (r - 0.1) / 0.05
            pinch = 1 - 0.16 * math.exp(-(((a if a < math.pi else a - 2 * math.pi) ** 2 - 0.35) / 0.25) ** 2) * (1 if z > 0.06 else 0)
            row.append((r * 1.16 * c, r * 0.96 * s * pinch, high))
        rows.append(row)
    shape = add(grid(rows, close_v=True), felt, smooth=True)
    shape.modifiers.new("s", "SOLIDIFY").thickness = 0.0035
    strip = [[(1.16 * r * math.cos(a), 0.96 * r * math.sin(a), z) for a in (2 * math.pi * k / n for k in range(n))] for r, z in ((0.0925, 0.006), (0.0895, 0.034))]
    ribbon = add(grid(strip, close_v=True), band, smooth=True)
    ribbon.modifiers.new("s", "SOLIDIFY").thickness = 0.002
    for p in (shape, ribbon):
        p.parent = hat
    hat.location, hat.scale = (0.3, 0.44, 0.128), (1.25,) * 3
    hat.rotation_euler = [math.radians(a) for a in (3, -5, 205)]
    box((-0.34, -0.12, 0.012), (0.17, 0.11, 0.003), mat(0.8, 0.6), (3, 4, 24), 0.0006)
    # A street lamp out of the picture, and one far down the road.
    light("SPOT", (1.5, -0.5, 3.9), (0.15, 0.5, 0), 260, 0.1, 62, 0.8)
    light("SPOT", (-3.6, 0.2, 3.6), (-2.6, 1.6, 0), 130, 0.1, 85, 0.9)
    light("AREA", (-0.5, -3, 1.8), (0.2, 0.6, 0.1), 5, 1.0)
    haze((0, -0.2, 1.8), (11, 3.8, 3.7), 0.02)
    camera((-0.42, -1.95, 0.88), (0.05, 0.85, 0.36), 34, (0.3, 0.42, 0.2), 5.0, roll=-1)


def left_luggage():
    """A wall of station lockers at night, one door hanging open, and a violin case on the bench before it."""
    world(0.008)
    steel = worn(mat(rough=0.4, metal=0.5), 0.16, 0.25, scale=3, bump=0.03, rough=(0.3, 0.5))
    frame, black, chrome = mat(0.06, 0.5, 0.5), mat(0.008, 0.6), mat(0.55, 0.22, 1.0)
    tiles = worn(mat(rough=0.25), 0.10, 0.2, scale=1.5, bump=0.02, rough=(0.08, 0.3))
    grout = mat(0.04, 0.8)
    quad((-5, -6, -0.006), (10, 0, 0), (0, 7, 0), grout)
    for i in range(20):
        for j in range(12):
            tone = tiles if (i + j) % 2 else frame
            box((-3.8 + i * 0.4, -4.4 + j * 0.4, -0.01), (0.394, 0.394, 0.02), tone, bev=0.002)
    w, h, base = 0.42, 0.44, 0.12
    box((0, 0.36, 1.25), (9, 0.05, 2.6), black)
    box((0, 0.02, base / 2), (9, 0.6, base), black, bev=0.004)
    opened = (6, 2)
    for i in range(12):
        x = -2.52 + i * w
        for z in range(6):
            box((x - w / 2, 0.03, base + (z + 0.5) * h), (0.018, 0.62, h), frame)
        for j in range(5):
            z = base + (j + 0.5) * h
            box((x, 0.03, base + j * h), (w, 0.62, 0.018), frame)
            if (i, j) == opened:
                continue
            box((x, -0.285, z), (w - 0.026, 0.02, h - 0.026), steel, bev=0.005)
            for k in range(3):
                box((x, -0.2965, z + 0.13 - k * 0.022), (0.16, 0.003, 0.007), black)
            cyl((x + 0.13, -0.3, z - 0.02), 0.017, 0.014, chrome, (90, 0, 0))
            box((x + 0.13, -0.308, z - 0.02), (0.003, 0.003, 0.016), black)
            box((x - 0.12, -0.297, z + 0.15), (0.062, 0.003, 0.03), mat(0.5, 0.4), bev=0.001)
    box((0, 0.03, base + 5 * h + 0.03), (9, 0.64, 0.06), frame, bev=0.006)
    quad((-5, 0.3, base + 5 * h), (10, 0, 0), (0, 0, 1.5), worn(mat(rough=0.8), 0.12, 0.2, scale=2))
    # The open one: its door swung out to the left, and nothing inside.
    x, z = -2.52 + opened[0] * w, base + (opened[1] + 0.5) * h
    door = bpy.data.objects.new("door", None)
    bpy.context.collection.objects.link(door)
    leaf = [box((w / 2 - 0.013, 0, 0), (w - 0.026, 0.02, h - 0.026), steel, bev=0.005), cyl((w - 0.08, -0.015, -0.02), 0.017, 0.014, chrome, (90, 0, 0)), box((w - 0.08, 0.016, -0.02), (0.05, 0.014, 0.06), chrome, bev=0.003)]
    for p in leaf:
        p.parent = door
    door.location, door.rotation_euler = (x - w / 2 + 0.013, -0.29, z), (0, 0, math.radians(-112))
    # The bench, and what lay on it.
    wood = worn(mat(rough=0.4), 0.07, 0.17, scale=5, bump=0.08, stretch=(0.4, 6, 6))
    for k in range(4):
        box((-0.15, -1.33 + k * 0.105, 0.45), (2.3, 0.095, 0.035), wood, bev=0.008)
    for bx in (-1.1, 0.8):
        for by in (-1.31, -1.04):
            cyl((bx, by, 0.215), 0.018, 0.43, frame)
        box((bx, -1.175, 0.42), (0.04, 0.38, 0.025), frame, bev=0.003)
    # The case: a violin's outline, wide at one end, narrow at the neck, pulled up in two halves.
    outline = [(-0.39, 0.0), (-0.385, 0.075), (-0.33, 0.118), (-0.24, 0.125), (-0.15, 0.108), (-0.06, 0.1), (0.03, 0.094), (0.12, 0.07), (0.22, 0.053), (0.33, 0.05), (0.385, 0.044), (0.4, 0.0)]
    pts = outline + [(px, -py) for px, py in outline[-2:0:-1]]
    skin = worn(mat(rough=0.42), 0.018, 0.04, scale=90, bump=0.12)
    case = bpy.data.objects.new("case", None)
    bpy.context.collection.objects.link(case)
    halves = []
    for z0, z1 in ((0.0, 0.062), (0.066, 0.118)):
        bm = bmesh.new()
        face = bm.faces.new([bm.verts.new((px, py, z0)) for px, py in pts])
        up = bmesh.ops.extrude_face_region(bm, geom=[face])
        bmesh.ops.translate(bm, verts=[v for v in up["geom"] if isinstance(v, bmesh.types.BMVert)], vec=(0, 0, z1 - z0))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        o = add(from_bmesh(bm), skin)
        b = o.modifiers.new("b", "BEVEL")
        b.width, b.segments, b.limit_method, b.angle_limit = 0.013, 5, "ANGLE", math.radians(50)
        for p in o.data.polygons:
            p.use_smooth = True
        o.modifiers.new("n", "WEIGHTED_NORMAL")
        halves.append(o)
    halves.append(box((0, 0, 0.064), (0.7, 0.1, 0.005), black))
    for cx, cy in ((-0.24, -0.128), (0.2, -0.06)):
        halves.append(box((cx, cy, 0.066), (0.034, 0.012, 0.036), chrome, bev=0.003))
    halves.append(tube([(-0.09, -0.103, 0.05), (-0.085, -0.135, 0.048), (-0.03, -0.147, 0.048), (0.03, -0.135, 0.048), (0.035, -0.095, 0.05)], 0.0075, black))
    for p in halves:
        p.parent = case
    case.location, case.rotation_euler = (-0.17, -1.17, 0.469), (0, 0, math.radians(7))
    # One lamp left on over the bench, the rest of the hall switched off.
    light("SPOT", (0.35, -1.7, 3.1), (-0.05, -0.8, 0.5), 150, 0.12, 62, 0.9)
    light("AREA", (-3.4, -3.2, 2.7), (-0.5, 0, 1.0), 22, 0.8)
    light("AREA", (1.9, -3.4, 1.4), (0, -0.6, 0.8), 6, 0.8)
    haze((0, -1.8, 1.5), (8, 2.9, 3), 0.014)
    camera((-0.95, -3.35, 1.4), (0.02, -0.5, 0.9), 34, (-0.1, -1.1, 0.6), 7.0, roll=0.7)


def latchkeys():
    """Two old latchkeys on a steel ring, cut out on nothing."""
    world(0.25)
    brass, steel = worn(mat(rough=0.35, metal=1.0), 0.3, 0.6, scale=90, bump=0.03), mat(0.55, 0.28, 1.0)
    ramp = next(n for n in brass.node_tree.nodes if n.type == "VALTORGB").color_ramp
    ramp.elements[0].color, ramp.elements[1].color = (0.36, 0.22, 0.08, 1), (0.66, 0.46, 0.2, 1)
    iron = worn(mat(rough=0.45, metal=1.0), 0.16, 0.34, scale=110, bump=0.05)
    loop = lambda c, rx, ry, z, r, m, n=48: tube([(c[0] + rx * math.cos(2 * math.pi * k / n), c[1] + ry * math.sin(2 * math.pi * k / n), z) for k in range(n + 1)], r, m)
    loop((-0.03, 0.0), 0.0125, 0.0125, 0.0032, 0.0008, steel)
    for turn, long, metal, teeth, lift in ((-27, 0.05, brass, (0.007, 0.0045, 0.0075), 0.0022), (17, 0.043, iron, (0.005, 0.008), 0.0036)):
        key = bpy.data.objects.new("key", None)
        bpy.context.collection.objects.link(key)
        parts = [
            loop((0.0085, 0), 0.0085, 0.0105, 0, 0.0017, metal),
            cyl((0.017 + long / 2, 0, 0), 0.0021, long, metal, (0, 90, 0)),
            cyl((0.0195, 0, 0), 0.0033, 0.0022, metal, (0, 90, 0), 0.0006),
            cyl((0.0235, 0, 0), 0.0028, 0.0014, metal, (0, 90, 0), 0.0004),
            box((0.017 + long - 0.0065, -0.0042, 0), (0.0095, 0.0055, 0.0016), metal, bev=0.0003),
        ]
        step = 0.0095 / len(teeth)
        for k, tall in enumerate(teeth):
            parts.append(box((0.017 + long - 0.0112 + step * (k + 0.5), -0.0055 - tall / 2, 0), (step * 0.7, tall, 0.0016), metal, bev=0.0002))
        for p in parts:
            p.parent = key
        a = math.radians(turn)
        key.location = (-0.03 + 0.0095 * math.cos(a), 0.0095 * math.sin(a), lift)
        key.rotation_euler = (0, 0, a)
    # Two bright cards out of the picture, for the metal to reflect.
    quad((-0.3, 0.05, 0.27), (0.42, 0, 0), (0, 0.16, -0.08), mat(1.0, glow=3.2))
    quad((0.16, -0.3, 0.2), (0.12, 0, -0.06), (0, 0.4, 0), mat(1.0, glow=1.6))
    light("AREA", (-0.1, 0.12, 0.16), (0, 0, 0), 1.5, 0.05)
    light("AREA", (0.05, 0.2, 0.05), (0, 0, 0), 0.9, 0.08)
    light("AREA", (0.2, -0.1, 0.1), (0, 0, 0), 0.5, 0.06)
    camera((-0.003, -0.0065, 0.25), (-0.003, -0.0065, 0), 72)


SCENES = {
    "cloakroom": (cloakroom, "2026-12-14-coat-on-hook-118/evidence/01-hook-118", "photo"),
    "latchkeys": (latchkeys, "2026-12-14-coat-on-hook-118/evidence/02-bag-latchkeys", "cutout"),
    "pawn-street": (pawn_street, "2026-12-21-ticket-on-pawn-street/evidence/01-pawn-street", "photo"),
    "left-luggage": (left_luggage, "2026-12-28-quiet-violin/evidence/01-left-luggage", "photo"),
    "cctv-still": (cctv_still, "2027-01-04-canal-street-job/evidence/01-cctv-still", "cctv"),
    "coal-store": (coal_store, "2027-01-11-coal-money/evidence/01-coal-store", "photo"),
    "dressing-room": (dressing_room, "2027-01-18-empty-dressing-room/evidence/01-dressing-room", "photo"),
    "back-room": (back_room, "2027-01-25-house-always-wins/evidence/01-back-room", "photo"),
    "room-508": (room_508, "2027-02-01-last-metro/evidence/01-room-508", "photo"),
    "key-card": (key_card, "2027-02-01-last-metro/evidence/02-bag-key-card", "cutout"),
}
# How bright each print is on the whole (its typical grey, before the film's curve).
KEY = {
    "cloakroom": 0.10,
    "pawn-street": 0.065,
    "left-luggage": 0.085,
    "cctv-still": 0.055,
    "coal-store": 0.14,
    "dressing-room": 0.075,
    "back-room": 0.055,
    "room-508": 0.12,
}

# --- Taking and developing the pictures ---------------------------------------------------------------


def shoot(path, samples, cutout, size=None, clamp=4):
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("OPTIX", "CUDA", "HIP", "METAL", "ONEAPI"):
        try:
            prefs.compute_device_type = kind
        except TypeError:
            continue
        prefs.get_devices()
        if any(d.type == kind for d in prefs.devices):
            for d in prefs.devices:
                d.use = d.type == kind
            s.cycles.device = "GPU"
            break
    s.cycles.samples = samples
    s.cycles.use_denoising = True
    s.cycles.sample_clamp_indirect = clamp
    s.render.resolution_x, s.render.resolution_y = size or ((900, 600) if cutout else PHOTO)
    s.render.film_transparent = cutout
    s.view_settings.view_transform = "Standard"
    s.render.image_settings.file_format = "PNG" if cutout else "OPEN_EXR"
    s.render.image_settings.color_mode = "RGBA"
    s.render.filepath = str(path)
    s.frame_set(1)
    bpy.ops.render.render(write_still=True)


def blur(a, sigma):
    n = int(sigma * 3) | 1
    k = np.exp(-(np.arange(-n, n + 1) ** 2) / (2 * sigma * sigma))
    k /= k.sum()
    for axis in (0, 1):
        pad = [(n, n) if i == axis else (0, 0) for i in range(2)]
        a = np.apply_along_axis(lambda r: np.convolve(r, k, "valid"), axis, np.pad(a, pad, "edge"))
    return a


def develop(source, target, look, key):
    img = bpy.data.images.load(str(source))
    w, h = img.size
    px = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(px)
    px = px.reshape(h, w, 4)
    if look != "cutout":
        rng = np.random.default_rng(7)
        g = px[..., :3] @ np.array([0.3, 0.59, 0.11], np.float32)
        g *= key / np.exp(np.mean(np.log(g + 1e-3)))
        g = np.maximum(g - np.percentile(g, 1), 0)
        g = g + 0.10 * blur(np.minimum(np.maximum(g - 1, 0), 3), 14)  # light bleeding in the film
        g = 1 - np.exp(-1.7 * g)
        g = np.clip(g, 0, 1) ** (1 / 2.2)
        g = g + 0.45 * (g - 0.45) * (1 - np.abs(2 * g - 1))
        y, x = np.mgrid[0:h, 0:w]
        g *= 1 - 0.42 * ((((x / w - 0.5) ** 2 + (y / h - 0.5) ** 2) * 2) ** 1.3)
        grain = blur(rng.standard_normal((h, w)), 0.9)
        grain /= grain.std()
        if look == "cctv":
            g = blur(g, 1.1)
            g = g * (1 - 0.13 * ((y // 3) % 2)) + 0.035
            g += 0.045 * np.repeat(rng.standard_normal((h, w // 2 + 1)), 2, axis=1)[:, :w] * 0.7
            tone = (0.96, 1.0, 0.99)
        else:
            tone = (1.0, 0.965, 0.9)
        g += 0.02 * grain * (0.5 + np.sqrt(np.clip(g * (1 - g), 0, 1)))
        g = 0.035 + 0.93 * np.clip(g, 0, 1)
        px[..., :3] = g[..., None] * np.array(tone, np.float32)
        px[..., 3] = 1
    out = bpy.data.images.new("out", w, h, alpha=look == "cutout")
    out.pixels.foreach_set(np.clip(px, 0, 1).astype(np.float32).ravel())
    out.file_format = "WEBP"
    out.save(filepath=str(target), quality=80)


def main():
    args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    samples, out = 384, None
    if "--samples" in args:
        i = args.index("--samples")
        samples = int(args[i + 1])
        del args[i : i + 2]
    if "--out" in args:
        i = args.index("--out")
        out = Path(args[i + 1])
        del args[i : i + 2]
    for name in args or SCENES:
        build, target, look = SCENES[name]
        start = time.time()
        reset()
        build()
        raw = Path(bpy.app.tempdir) / f"{name}.{'png' if look == 'cutout' else 'exr'}"
        shoot(raw, samples, look == "cutout")
        final = out / f"{name}.webp" if out else ROOT / "cases" / f"{target}.webp"
        develop(raw, final, look, KEY.get(name))
        print(f"## {name}: {time.time() - start:.0f}s, {final.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
