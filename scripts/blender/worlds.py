"""Renders Kru's world backdrops and 3D emblems.

    blender -b --python scripts/blender/worlds.py -- <Poly Haven folder> <output folder> [name ...]

Every scene is built in code. Lighting comes from Poly Haven HDRIs and the ground from Poly Haven textures
(all CC0, https://polyhaven.com); the camera sees a theme-colored sky instead of the photo.
The middle of each picture is kept calm because the game's cards and buttons sit on top of it.
"""
import bpy, math, os, random, sys
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:]
PH, OUT, names = argv[0], argv[1], argv[2:]

W, H = 1218, 562


def lin(c):
    """'#rrggbb' to linear RGBA."""
    c = c.lstrip('#')
    out = []
    for i in (0, 2, 4):
        v = int(c[i:i + 2], 16) / 255
        out.append(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4)
    return (*out, 1.0)


def reset(samples):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.samples = samples
    s.cycles.use_denoising = True
    s.cycles.max_bounces = 6
    s.view_settings.view_transform = 'AgX'
    s.view_settings.look = 'AgX - Medium High Contrast'
    s.render.image_settings.file_format = 'PNG'
    return s


def world(hdri, top, horizon, strength=0.7, stars=False):
    """HDRI lights the scene; the camera sees a vertical gradient (and stars) in the theme colors."""
    w = bpy.data.worlds.new('w')
    bpy.context.scene.world = w
    w.use_nodes = True
    n, l = w.node_tree.nodes, w.node_tree.links
    n.clear()
    out = n.new('ShaderNodeOutputWorld')
    env = n.new('ShaderNodeTexEnvironment')
    env.image = bpy.data.images.load(os.path.join(PH, hdri + '.hdr'))
    bg_light = n.new('ShaderNodeBackground')
    bg_light.inputs['Strength'].default_value = strength
    l.new(env.outputs['Color'], bg_light.inputs['Color'])
    coord = n.new('ShaderNodeTexCoord')
    sep = n.new('ShaderNodeSeparateXYZ')
    l.new(coord.outputs['Generated'], sep.inputs[0])
    ramp = n.new('ShaderNodeValToRGB')
    e = ramp.color_ramp.elements
    e[0].position, e[0].color = 0.0, lin(horizon)
    e[1].position, e[1].color = 0.34, lin(top)
    l.new(sep.outputs['Z'], ramp.inputs['Fac'])
    color = ramp.outputs['Color']
    if stars:
        vor = n.new('ShaderNodeTexVoronoi')
        vor.inputs['Scale'].default_value = 120
        l.new(coord.outputs['Generated'], vor.inputs['Vector'])
        dot = n.new('ShaderNodeMath')
        dot.operation = 'LESS_THAN'
        dot.inputs[1].default_value = 0.07
        l.new(vor.outputs['Distance'], dot.inputs[0])
        add = n.new('ShaderNodeMix')
        add.data_type, add.blend_type = 'RGBA', 'ADD'
        l.new(dot.outputs[0], add.inputs['Factor'])
        l.new(color, add.inputs['A'])
        add.inputs['B'].default_value = (1.2, 1.3, 1.5, 1)
        color = add.outputs['Result']
    bg_cam = n.new('ShaderNodeBackground')
    l.new(color, bg_cam.inputs['Color'])
    path = n.new('ShaderNodeLightPath')
    mix = n.new('ShaderNodeMixShader')
    # reflections see the theme sky too: the photo only lights the scene, so floors never turn photo-grey
    seen = n.new('ShaderNodeMath')
    seen.operation = 'MAXIMUM'
    l.new(path.outputs['Is Camera Ray'], seen.inputs[0])
    l.new(path.outputs['Is Glossy Ray'], seen.inputs[1])
    l.new(seen.outputs[0], mix.inputs['Fac'])
    l.new(bg_light.outputs[0], mix.inputs[1])
    l.new(bg_cam.outputs[0], mix.inputs[2])
    l.new(mix.outputs[0], out.inputs['Surface'])


_mats = {}


def mat(color, rough=0.45, metal=0.0, glow=0.0, coat=0.3):
    key = (color, rough, metal, glow, coat)
    if key in _mats:
        return _mats[key]
    m = bpy.data.materials.new(color)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = lin(color)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = coat
    if glow:
        b.inputs['Emission Color'].default_value = lin(color)
        b.inputs['Emission Strength'].default_value = glow
    _mats[key] = m
    return m


def tex(name, scale=6, tint=None, rough=None, metal=0.0):
    """A Poly Haven texture set, tiled; tint multiplies the photo so it sits in the theme."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    b = n['Principled BSDF']
    b.inputs['Metallic'].default_value = metal
    coord, mapping = n.new('ShaderNodeTexCoord'), n.new('ShaderNodeMapping')
    mapping.inputs['Scale'].default_value = (scale, scale, scale)
    l.new(coord.outputs['UV'], mapping.inputs['Vector'])

    def img(kind, data):
        p = os.path.join(PH, f'{name}_{kind}.jpg')
        if not os.path.exists(p):
            return None
        t = n.new('ShaderNodeTexImage')
        t.image = bpy.data.images.load(p)
        if data:
            t.image.colorspace_settings.name = 'Non-Color'
        l.new(mapping.outputs['Vector'], t.inputs['Vector'])
        return t

    d = img('diff', False)
    if d and tint:
        mix = n.new('ShaderNodeMix')
        mix.data_type, mix.blend_type = 'RGBA', 'MULTIPLY'
        mix.inputs['Factor'].default_value = 1
        l.new(d.outputs['Color'], mix.inputs['A'])
        mix.inputs['B'].default_value = lin(tint)
        l.new(mix.outputs['Result'], b.inputs['Base Color'])
    elif d:
        l.new(d.outputs['Color'], b.inputs['Base Color'])
    elif tint:
        b.inputs['Base Color'].default_value = lin(tint)
    r = img('rough', True)
    if rough is not None:
        b.inputs['Roughness'].default_value = rough
    elif r:
        l.new(r.outputs['Color'], b.inputs['Roughness'])
    nor = img('nor', True)
    if nor:
        nm = n.new('ShaderNodeNormalMap')
        l.new(nor.outputs['Color'], nm.inputs['Color'])
        l.new(nm.outputs['Normal'], b.inputs['Normal'])
    return m


def put(o, m, bevel=0.0, smooth=False):
    o.data.materials.append(m)
    if bevel:
        mod = o.modifiers.new('b', 'BEVEL')
        mod.width, mod.segments = bevel, 3
    if smooth or bevel:
        for p in o.data.polygons:
            p.use_smooth = True
    return o


def box(x, y, z, sx, sy, sz, m, rz=0.0, bevel=0.06, rx=0.0, ry=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z), rotation=(rx, ry, rz))
    o = bpy.context.object
    o.scale = (sx, sy, sz)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return put(o, m, min(bevel, min(sx, sy, sz) * 0.3))


def cyl(x, y, z, r, h, m, sides=40, rx=0.0, ry=0.0, bevel=0.04):
    bpy.ops.mesh.primitive_cylinder_add(vertices=sides, radius=r, depth=h, location=(x, y, z), rotation=(rx, ry, 0))
    return put(bpy.context.object, m, min(bevel, r * 0.3, h * 0.3) if sides > 12 else 0)


def cone(x, y, z, r1, r2, h, m, sides=32, rx=0.0, ry=0.0):
    bpy.ops.mesh.primitive_cone_add(vertices=sides, radius1=r1, radius2=r2, depth=h, location=(x, y, z), rotation=(rx, ry, 0))
    return put(bpy.context.object, m, 0, sides > 20)


def ball(x, y, z, r, m, sz=1.0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=20, radius=r, location=(x, y, z))
    o = bpy.context.object
    o.scale.z = sz
    return put(o, m, smooth=True)


def rock(x, y, z, r, m, squash=0.8):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4, radius=r, location=(x, y, z))
    o = bpy.context.object
    for v in o.data.vertices:
        v.co *= 1 + 0.2 * math.sin(v.co.x * 3.1 / r + x) * math.cos(v.co.y * 4.3 / r + y) + random.uniform(-0.04, 0.04)
        v.co.z *= squash
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.uv.smart_project()
    bpy.ops.object.mode_set(mode='OBJECT')
    return put(o, m)


def ring(x, y, z, R, r, m, rx=math.pi / 2, ry=0.0):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=72, location=(x, y, z), rotation=(rx, ry, 0))
    return put(bpy.context.object, m, smooth=True)


def text(s, x, y, z, size, m, depth=0.18, rz=0.0, tilt=0.0):
    c = bpy.data.curves.new('t', 'FONT')
    c.body, c.size, c.extrude, c.bevel_depth = s, size, size * depth, size * 0.025
    c.align_x, c.align_y = 'CENTER', 'CENTER'
    o = bpy.data.objects.new('t', c)
    bpy.context.collection.objects.link(o)
    o.location, o.rotation_euler = (x, y, z), (math.pi / 2, tilt, rz)
    o.data.materials.append(m)
    return o


def ground(m, z=0.0, size=120):
    bpy.ops.mesh.primitive_plane_add(size=size, location=(0, 20, z))
    return put(bpy.context.object, m)


def waves(m, z=0.0, size=120, amp=0.16):
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=260, y_subdivisions=260, size=size, location=(0, 20, z))
    o = bpy.context.object
    for v in o.data.vertices:
        x, y = v.co.x, v.co.y
        v.co.z = amp * (math.sin(x * 1.3 + y * 0.5) + 0.6 * math.sin(y * 2.1 - x * 0.7) + 0.35 * math.sin((x + y) * 3.7))
    return put(o, m, smooth=True)


def lamp(x, y, z, color, power, size=2.0):
    l = bpy.data.lights.new('l', 'AREA')
    l.color, l.energy, l.size = lin(color)[:3], power, size
    o = bpy.data.objects.new('l', l)
    bpy.context.collection.objects.link(o)
    o.location = (x, y, z)
    o.rotation_euler = Vector((-x, 8 - y, 1 - z)).to_track_quat('-Z', 'Y').to_euler()
    return o


def sun(color, strength, rx, ry):
    l = bpy.data.lights.new('s', 'SUN')
    l.color, l.energy, l.angle = lin(color)[:3], strength, 0.06
    o = bpy.data.objects.new('s', l)
    bpy.context.collection.objects.link(o)
    o.rotation_euler = (rx, ry, 0)


def camera(height=3.6, look=2.1, lens=28, dist=-7.0, fstop=0.55, focus=12.0):
    c = bpy.data.cameras.new('c')
    c.lens = lens
    c.dof.use_dof = bool(fstop)
    if fstop:
        c.dof.focus_distance, c.dof.aperture_fstop = focus, fstop
    o = bpy.data.objects.new('c', c)
    bpy.context.collection.objects.link(o)
    o.location = (0, dist, height)
    o.rotation_euler = Vector((0, 8 - dist, look - height)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.camera = o


def scatter(n, fn, xs=(3.6, 12), ys=(1, 18)):
    """Props down both sides; the middle of the view stays open."""
    for i in range(n):
        side = -1 if i % 2 else 1
        y = random.uniform(*ys)
        x = side * random.uniform(xs[0] + y * 0.16, xs[1] + y * 0.3)
        fn(x, y, i)


def floaters(n, colors, kinds=('q', 'star', 'cube', 'ring'), zs=(1.6, 5.6)):
    for i in range(n):
        side = -1 if i % 2 else 1
        y = random.uniform(2, 11)
        x = side * random.uniform(4.4, 8.4) + side * y * 0.12
        z = random.uniform(*zs)
        m = mat(colors[i % len(colors)], 0.22, 0.25, 0.25)
        k = kinds[i % len(kinds)]
        if k in ('q', 'ex', 'abc'):
            s = '?' if k == 'q' else '!' if k == 'ex' else 'ABCDEFG'[i % 7]
            text(s, x, y, z, random.uniform(0.9, 1.4), m, rz=-side * 0.4, tilt=random.uniform(-0.3, 0.3))
        elif k == 'cube':
            box(x, y, z, 0.6, 0.6, 0.6, m, rz=random.random(), rx=random.random(), bevel=0.14)
        elif k == 'ring':
            ring(x, y, z, 0.4, 0.13, m, rx=random.random() * 2)
        elif k == 'ball':
            ball(x, y, z, 0.3, m)
        else:
            star(x, y, z, random.uniform(0.35, 0.6), m, -side * 0.4)


def star(x, y, z, r, m, rz=0.0):
    pts = []
    for i in range(10):
        rr = r if i % 2 == 0 else r * 0.45
        pts.append((math.sin(i * math.pi / 5) * rr, math.cos(i * math.pi / 5) * rr))
    t = r * 0.18
    verts = [(px, -t, pz) for px, pz in pts] + [(px, t, pz) for px, pz in pts]
    faces = [list(range(10)), list(range(19, 9, -1))] + [[i, i + 10, (i + 1) % 10 + 10, (i + 1) % 10] for i in range(10)]
    me = bpy.data.meshes.new('star')
    me.from_pydata(verts, [], faces)
    o = bpy.data.objects.new('star', me)
    bpy.context.collection.objects.link(o)
    o.location, o.rotation_euler.z = (x, y, z), rz
    o.data.materials.append(m)
    mod = o.modifiers.new('b', 'BEVEL')
    mod.width = r * 0.08
    return o


def tree_pine(x, y, s, leaf, snow=None):
    cyl(x, y, 0.4 * s, 0.16 * s, 0.8 * s, mat('#4a2f1d', 0.8), 10)
    for k in range(3):
        cone(x, y, (1.1 + k * 0.75) * s, (1.15 - k * 0.28) * s, 0.0, 1.25 * s, leaf, 14)
        if snow:
            cone(x, y, (1.5 + k * 0.75) * s, (0.58 - k * 0.14) * s, 0.0, 0.55 * s, snow, 14)


def blade(x, y, z, length, width, angle, droop, m):
    """One curved, pointed leaf."""
    n = 9
    verts = []
    for i in range(n + 1):
        t = i / n
        d, w = t * length, width * math.sin(math.pi * min(0.97, t * 0.9 + 0.08))
        h = math.sin(t * math.pi * 0.62) * length * 0.3 - t * t * droop
        cx, cy = math.cos(angle) * d, math.sin(angle) * d
        px, py = -math.sin(angle) * w, math.cos(angle) * w
        verts += [(cx + px, cy + py, h - w * 0.45), (cx, cy, h), (cx - px, cy - py, h - w * 0.45)]
    faces = []
    for i in range(n):
        a, b = i * 3, i * 3 + 3
        faces += [(a, b, b + 1, a + 1), (a + 1, b + 1, b + 2, a + 2)]
    me = bpy.data.meshes.new('leaf')
    me.from_pydata(verts, [], faces)
    o = bpy.data.objects.new('leaf', me)
    bpy.context.collection.objects.link(o)
    o.location = (x, y, z)
    o.data.materials.append(m)
    return o


def palm(x, y, s, lean):
    c = bpy.data.curves.new('trunk', 'CURVE')
    c.dimensions, c.bevel_depth, c.bevel_resolution, c.use_fill_caps = '3D', 0.17 * s, 5, True
    sp = c.splines.new('POLY')
    pts = 16
    sp.points.add(pts - 1)
    for k in range(pts):
        t = k / (pts - 1)
        sp.points[k].co = (x + lean * t * t * 1.5 * s, y, t * 4.0 * s, 1)
        sp.points[k].radius = (1.25 - 0.55 * t) * (1.0 if k % 2 else 1.14)
    o = bpy.data.objects.new('trunk', c)
    bpy.context.collection.objects.link(o)
    o.data.materials.append(mat('#8a5c36', 0.8))
    tx, tz = x + lean * 1.5 * s, 4.0 * s
    greens = [mat('#1f9d55', 0.45), mat('#37b85f', 0.45)]
    for k in range(9):
        blade(tx, y, tz, (2.0 + (k % 3) * 0.3) * s, 0.36 * s, k * math.tau / 9 + x, (1.1 + (k % 2) * 0.6) * s, greens[k % 2])
    for k in range(3):
        ball(tx + (k - 1) * 0.22 * s, y - 0.2, tz - 0.12, 0.19 * s, mat('#5a3a1a', 0.6))


# ------------------------------------------------------------------ the twelve worlds

def w_cosmos():
    world('studio_small_09', '#0d0a1f', '#4a2b8c', 0.6, stars=True)
    ground(mat('#171130', 0.18, 0.5))
    line = mat('#7b4dff', glow=2.2)
    for i in range(-8, 9):
        box(i * 2.2, 14, 0.01, 0.035, 34, 0.02, line, bevel=0)
    for j in range(16):
        box(0, j * 2.2 - 2, 0.01, 36, 0.035, 0.02, line, bevel=0)
    ball(-13, 26, 6.5, 3.2, mat('#ff7ab6', 0.55, glow=0.12))
    ring(-13, 26, 6.5, 4.8, 0.12, mat('#ffd166', 0.3, 0.4, 0.6), rx=1.2, ry=0.3)
    ball(14, 30, 8.5, 2.1, mat('#2ec4b6', 0.5, glow=0.2))
    floaters(18, ['#ffb703', '#ff6b6b', '#2ec4b6', '#9b7bff'])
    for i, c in enumerate(['#ffb703', '#ff6b6b', '#2ec4b6', '#9b7bff']):
        x = (-1 if i % 2 else 1) * (6.4 + (i // 2) * 2.6)
        cyl(x, 9 + i, 0.6 + i * 0.18, 1.0, 1.2 + i * 0.36, mat(c, 0.25, 0.3), 6)
    lamp(-8, 0, 6, '#ff6bd6', 600)
    lamp(8, 0, 6, '#4cc9f0', 600)
    camera()


def w_arena():
    world('studio_small_09', '#12062e', '#6a1fb0', 0.45, stars=True)
    ground(tex('metal_plate', 14, '#5a4a9a', 0.22, 0.7))
    cols = ['#ff3d9a', '#3df0ff', '#ffd23f', '#9b7bff']
    for k in range(4):
        ring(0, 17 + k * 2.6, 0, 7.5 + k * 2.2, 0.14, mat(cols[k], glow=4))
    for side in (-1, 1):
        for k in range(4):
            x, y = side * (6.2 + k * 1.3), 3 + k * 4
            cyl(x, y, 2.6, 0.28, 5.2, mat('#241a4d', 0.3, 0.8), 8)
            for j in range(5):
                ring(x, y, 0.8 + j * 1.05, 0.36, 0.06, mat('#3df0ff' if side < 0 else '#ff3d9a', glow=5), rx=0)
        cone(side * 5.4, 7, 0.35, 1.5, 1.2, 0.7, mat('#2b1f63', 0.25, 0.8), 6)
        text('?' if side < 0 else '!', side * 5.4, 7, 2.3, 3.0, mat('#ffd23f', 0.2, 0.6, 0.8), rz=-side * 0.4)
    floaters(10, ['#3df0ff', '#ff3d9a', '#ffd23f'])
    lamp(-9, 1, 7, '#ff3d9a', 900)
    lamp(9, 1, 7, '#3df0ff', 900)
    camera()


def w_race():
    world('dikhololo_night', '#070b1f', '#b4356a', 0.9, stars=True)
    ground(tex('aerial_grass_rock', 26, '#3c6b4a'), -0.02)
    box(0, 16, 0.02, 9, 46, 0.04, tex('asphalt_02', 8, '#77778a', 0.5), bevel=0)
    for j in range(16):
        box(0, j * 3 - 6, 0.06, 0.18, 1.4, 0.02, mat('#f4f1e8', 0.5, glow=0.5), bevel=0)
    for side in (-1, 1):
        for j in range(30):
            box(side * 4.7, j * 1.3 - 5, 0.12, 0.45, 1.3, 0.2, mat('#e63946' if j % 2 else '#f4f1e8', 0.35), bevel=0.03)
        for k in range(4):
            x, y = side * (8.5 + k * 1.2), 4 + k * 5
            cyl(x, y, 3, 0.12, 6, mat('#8a8fa3', 0.3, 0.9), 10)
            box(x - side * 0.5, y, 6.1, 1.5, 0.3, 0.6, mat('#2a2d3a', 0.4, 0.6))
            for i in range(3):
                ball(x - side * (0.05 + i * 0.45), y - 0.22, 6.1, 0.17, mat('#fff3c4', glow=14))
        for k in range(12):
            cyl(side * (5.7 + (k % 3) * 0.05), 1.5 + (k // 3) * 0.9, 0.18 + (k % 3) * 0.33, 0.42, 0.3, mat(['#e63946', '#1d1f2b'][k % 2], 0.6), 24)
    for x in (-5.2, 5.2):
        cyl(x, 20, 2.6, 0.22, 5.2, mat('#d9dbe6', 0.3, 0.8))
    for i in range(20):
        for j in range(2):
            box(-4.75 + i * 0.5, 20, 4.7 + j * 0.5, 0.5, 0.3, 0.5, mat('#f4f1e8' if (i + j) % 2 else '#101014', 0.4), bevel=0)
    for i in range(-9, 10):
        h = random.uniform(1, 5)
        box(i * 3.4, 42 + random.random() * 4, h / 2, 2.2, 2, h, mat('#141633', 0.7))
        for j in range(int(h * 2)):
            box(i * 3.4 + random.uniform(-0.8, 0.8), 40.9, random.uniform(0.3, h), 0.18, 0.05, 0.18, mat('#ffd166', glow=4), bevel=0)
    lamp(-10, 2, 8, '#ff4d6d', 900)
    lamp(10, 2, 8, '#4cc9f0', 700)
    camera(4.2, 1.6, 26)


def w_snow():
    world('snowy_field', '#0b1c46', '#5f86c9', 0.55, stars=True)
    ground(tex('snow_02', 14, '#dbe8ff', 0.55))
    leaf, cap = mat('#14553a', 0.7), mat('#eef5ff', 0.5, glow=0.05)
    scatter(30, lambda x, y, i: tree_pine(x, y, random.uniform(0.7, 1.35), leaf, cap), (5, 12), (4, 24))
    for side in (-1, 1):
        x, y = side * 6.6, 7
        box(x, y, 0.9, 2.4, 2, 1.8, mat('#8a3b22', 0.7))
        for s in (-1, 1):
            box(x + s * 0.66, y, 2.25, 1.75, 2.4, 0.22, mat('#eef5ff', 0.5), ry=s * 0.66)
        for dx in (-0.6, 0.6):
            box(x + dx, y - 1.02, 1.0, 0.55, 0.06, 0.55, mat('#ffc14d', glow=6), bevel=0.02)
        lamp(x, y - 2.5, 1.2, '#ffb347', 70, 0.6)
        for k in range(3):
            gx = side * (4.4 + k * 0.8)
            box(gx, 3.4 + k * 0.5, 0.35, 0.7, 0.7, 0.7, mat(['#e63946', '#2a9d5c', '#ffd166'][k], 0.3), rz=k * 0.4)
            box(gx, 3.4 + k * 0.5, 0.36, 0.73, 0.14, 0.73, mat('#fff8e7', 0.3), rz=k * 0.4)
    scatter(60, lambda x, y, i: ball(x, y, random.uniform(0.5, 6), 0.035, mat('#ffffff', glow=2)), (1, 11), (0, 14))
    ball(9, 40, 11, 2.4, mat('#fdf6d8', glow=2.4))
    rock(-14, 30, 0, 7, cap, 0.55)
    rock(13, 34, 0, 8, cap, 0.5)
    sun('#a9c4ff', 1.6, 0.7, -0.5)
    camera()


def w_island():
    world('kloofendal_48d_partly_cloudy_puresky', '#0a5fb4', '#9fe3f5', 0.8)
    waves(mat('#0a7f9e', 0.08, 0.35, coat=1.0))
    sand = tex('sand_01', 3, '#ffdf9e', 0.8)

    def island(x, y, r, palms):
        rock(x, y, -r * 0.12, r, sand, 0.34)
        for k in range(palms):
            palm(x + (k - (palms - 1) / 2) * r * 0.55, y + 0.3, random.uniform(0.75, 1.0) * min(1.0, r / 2), 1 if x < 0 else -1)

    island(-7.4, 6, 2.6, 2)
    island(7.6, 7, 2.4, 2)
    island(-12, 20, 3.0, 2)
    island(12.5, 24, 3.2, 2)
    island(2, 40, 2.4, 1)
    wood = tex('wood_floor', 2, '#8a5a33', 0.6)
    bx, by = -3.4, 27
    hull = ball(bx, by, 0.75, 1.0, wood, 0.75)
    hull.scale = (2.4, 0.9, 0.75)
    box(bx, by, 1.15, 4.2, 1.3, 0.3, mat('#4a2a18', 0.7), bevel=0.1)
    for dx, h in ((-0.7, 3.6), (0.9, 4.4)):
        cyl(bx + dx, by, h / 2 + 0.8, 0.07, h, mat('#3d2618', 0.7), 10)
        sail = ball(bx + dx, by - 0.1, h * 0.62 + 0.8, 1.0, mat('#f6efe0', 0.7), 1.0)
        sail.scale = (0.8 if dx < 0 else 0.95, 0.24, h * 0.27)
    box(bx + 1.35, by, 5.35, 0.8, 0.05, 0.45, mat('#d62839', 0.5), bevel=0.01)
    for side in (-1, 1):
        chest_x = side * 5.6
        box(chest_x, 3.6, 0.55, 1.1, 0.75, 0.55, wood, rz=side * 0.3)
        cyl(chest_x, 3.6, 0.85, 0.38, 1.1, wood, 20, ry=math.pi / 2)
        for k in range(22):
            cyl(chest_x + random.uniform(-0.9, 0.9), 2.9 + random.uniform(-0.5, 0.4), 0.3 + random.random() * 0.16, 0.14, 0.05, mat('#ffc93c', 0.18, 1.0), 20, rx=random.uniform(-0.5, 0.5))
    sun('#fff0cf', 3.0, 0.75, 0.6)
    camera(3.8, 1.9)


def w_base():
    world('belfast_sunset_puresky', '#141b2d', '#e2703a', 0.7)
    ground(tex('sand_01', 16, '#8a7a56'))
    olive, dark, steel = mat('#4d5a32', 0.55, 0.2), mat('#20261a', 0.5, 0.4), tex('metal_plate', 2, '#8d9aa5', 0.35, 0.8)
    for side in (-1, 1):
        x = side * 7.4
        cyl(x, 8, 0.9, 2.0, 1.8, mat('#6d6a52', 0.8), 8)
        ball(x, 8, 1.8, 1.5, steel, 0.6)
        for k in range(14):
            box(side * (4.6 + (k % 7) * 0.5), 3.6 + (k % 2) * 0.12, 0.16 + (k // 7) * 0.3, 0.55, 0.4, 0.28, mat('#a08a5a', 0.9), bevel=0.12)
        tx = side * 5.6
        box(tx, 11, 0.8, 1.6, 3.4, 0.5, olive)
        box(tx, 9.7, 1.45, 1.5, 0.9, 0.9, olive, bevel=0.2)
        for k in range(3):
            cyl(tx + (k - 1) * 0.48, 11.6, 1.75, 0.2, 2.4, dark, 20, rx=math.radians(62))
            cone(tx + (k - 1) * 0.48, 10.54, 2.31, 0.2, 0.0, 0.5, mat('#d1495b', 0.3), 24, rx=math.radians(62))
        for wx in (-0.85, 0.85):
            for wy in (9.8, 11.2, 12.4):
                cyl(tx + wx, wy, 0.42, 0.42, 0.3, mat('#121212', 0.8), 24, ry=math.pi / 2)
        rx_ = side * 11.5
        for k in range(8):
            box(rx_, 19, 0.5 + k * 0.7, 0.9 - k * 0.06, 0.9 - k * 0.06, 0.1, dark)
        cyl(rx_, 19, 3, 0.14, 6, steel, 10)
        ball(rx_, 19, 6.4, 1.1, steel, 0.35).rotation_euler = (0.9, side * 0.4, 0)
        ball(rx_, 18, 6.6, 0.14, mat('#ff4d4d', glow=12))
    for i in range(-6, 7):
        rock(i * 7 + random.uniform(-2, 2), 46, 0, random.uniform(3, 6), mat('#3b2b33', 0.9), 0.7)
    ball(-3, 60, 6, 4, mat('#ffb35c', glow=5))
    sun('#ff9e5c', 3.2, 1.25, -0.6)
    lamp(10, 0, 7, '#6db3ff', 500)
    camera()


def w_storm():
    world('dikhololo_night', '#040b14', '#1d5a72', 0.6)
    waves(mat('#06283a', 0.06, 0.5, coat=1.0), amp=0.34)
    cloud = mat('#2a3f52', 0.95)
    for i in range(46):
        ball(random.uniform(-22, 22), random.uniform(22, 36), random.uniform(7.2, 10), random.uniform(1.2, 2.8), cloud, 0.5)
    for k in range(3):
        cx = [-10, 11.5, -19][k]
        for j in range(16):
            ring(cx + math.sin(j * 0.7) * 0.25, 20 + k * 3, 0.4 + j * 0.46, 0.3 + j * 0.14, 0.09 + j * 0.006, mat('#7fc4da', 0.4, glow=0.5), rx=0.05)
    bolt = mat('#d9f6ff', glow=18)
    for bx, by in ((-6.5, 26), (7.5, 30), (15, 24)):
        x, z = bx, 8.0
        while z > 0.3:
            nx, nz = bx + random.uniform(-0.8, 0.8), z - 1.15
            cyl((x + nx) / 2, by, (z + nz) / 2, 0.055, math.hypot(nx - x, z - nz), bolt, 6, ry=math.atan2(x - nx, z - nz))
            x, z = nx, nz
    wet = tex('mossy_rock', 2, '#4a5f6e', 0.25)
    for side in (-1, 1):
        rock(side * 7.0, 5, 0.1, 1.7, wet)
        rock(side * 8.8, 8, 0.2, 2.3, wet)
        rock(side * 5.6, 3.4, 0, 0.8, wet)
    lamp(-9, 0, 7, '#8fd3e8', 800)
    lamp(9, 2, 6, '#4b6cff', 600)
    camera()


def w_jungle():
    world('venice_sunset', '#08200f', '#d9a441', 0.55)
    ground(tex('aerial_grass_rock', 10, '#5c7a3a'))
    stone = tex('stone_wall', 2, '#b9a67c')
    for k in range(6):
        box(0, 34, 0.6 + k * 1.15, 14 - k * 2.1, 8 - k * 1.1, 1.15, stone, bevel=0.08)
    box(0, 30, 7.9, 2.2, 1.4, 1.8, stone)
    box(0, 29.25, 7.6, 0.9, 0.1, 1.2, mat('#ffcf5c', glow=6))
    for side in (-1, 1):
        x = side * 5.9
        for j in range(5):
            cyl(x, 6, 0.45 + j * 0.85, 0.62 - (j % 2) * 0.06, 0.82, stone, 10)
        box(x, 6, 4.7, 1.6, 1.6, 0.4, stone)
        ball(x, 6, 5.35, 0.42, mat('#ffb703', 0.15, 1.0, 0.3))
        cyl(x - side * 0.9, 5, 1.0, 0.09, 2.0, mat('#3d2618', 0.8), 8)
        cone(x - side * 0.9, 5, 2.25, 0.2, 0.0, 0.55, mat('#ff8a1f', glow=12), 12)
        lamp(x - side * 1.2, 4, 2.6, '#ff9a2e', 110, 0.5)
    leaf = [mat('#1c6b33', 0.6), mat('#2f8f3e', 0.6), mat('#14522b', 0.6)]

    def bush(x, y, i):
        for k in range(14):
            o = ball(x + random.uniform(-0.9, 0.9), y + random.uniform(-0.6, 0.6), random.uniform(0.1, 1.2), random.uniform(0.3, 0.75), leaf[(i + k) % 3], 0.18)
            o.rotation_euler = (random.uniform(-0.7, 0.7), random.uniform(-0.7, 0.7), random.random() * 6)

    scatter(26, bush, (6, 12), (2, 24))
    for side in (-1, 1):
        palm(side * 10.5, 12, 1.35, -side)
        palm(side * 14, 22, 1.5, -side)
        for k in range(36):
            ball(side * (6.5 + random.random() * 2.5), random.uniform(1, 5), 7.2 - random.random() * 2.2, random.uniform(0.2, 0.45), leaf[k % 3], 0.3)
    sun('#ffd98a', 2.6, 0.8, -0.8)
    camera(3.8, 2.6, 27)


def w_gala():
    world('studio_small_09', '#160510', '#57142e', 0.5)
    ground(tex('marble_01', 8, '#5a2a36', 0.12))
    velvet, gold = mat('#7d0f2b', 0.75), mat('#f4c04e', 0.18, 1.0)
    for side in (-1, 1):
        for k in range(9):
            cyl(side * (6.8 + k * 0.62), 11 + (k % 2) * 0.28, 3.6, 0.44, 7.2, velvet, 20)
        cyl(side * 6.3, 10.4, 3.6, 0.2, 7.2, gold)
        ring(side * 6.6, 10.6, 2.2, 0.55, 0.07, gold)
        for k in range(3):
            x, y = side * (4.6 + k * 0.9), 3.5 + k * 2
            cyl(x, y, 0.5, 0.05, 1.0, gold, 12)
            ball(x, y, 1.08, 0.13, gold)
        cyl(side * 5.4, 8, 0.55, 0.85, 1.1, mat('#2a0a14', 0.2, 0.5))
        ring(side * 5.4, 8, 1.12, 0.85, 0.05, gold, rx=0)
    ball(-5.4, 8, 1.75, 0.52, mat('#1f6f8b', 0.08), 1.1)
    cyl(-5.4, 8, 2.45, 0.2, 0.45, gold)
    cone(5.4, 8, 2.15, 0.12, 0.62, 0.9, gold)
    cyl(5.4, 8, 1.5, 0.3, 0.18, gold)
    cyl(5.4, 8, 1.66, 0.08, 0.3, gold)
    for side in (-1, 1):
        ring(5.4 + side * 0.55, 8, 2.3, 0.26, 0.05, gold)
    for i in range(70):
        ball(random.uniform(-9, 9), random.uniform(14, 20), random.uniform(5.2, 8.6), 0.05, mat('#ffe6a3', glow=10))
    lamp(-6, 3, 8, '#ffd99a', 700, 1.2)
    lamp(6, 3, 8, '#ff9aa8', 500, 1.2)
    camera()


def w_library():
    world('studio_small_09', '#170d0a', '#4a2a18', 0.45)
    ground(tex('wood_floor', 7, '#9a6a45', 0.3))
    shelf = tex('wood_floor', 2, '#6b4127', 0.5)
    colors = ['#b23a48', '#2a6f97', '#e9a23b', '#3c7a53', '#6d4c9f', '#d8cbb0', '#8c2f39']
    for side in (-1, 1):
        for bay in range(3):
            cx, y = side * (7.2 + bay * 2.7), 8 + bay * 3.2
            for s in (-1.3, 1.3):
                box(cx + s, y, 3.4, 0.14, 0.9, 6.8, shelf)
            for row in range(6):
                z = 0.15 + row * 1.15
                box(cx, y, z, 2.7, 0.9, 0.12, shelf)
                x = cx - 1.2
                while x < cx + 1.1:
                    w, h = random.uniform(0.12, 0.26), random.uniform(0.6, 0.95)
                    box(x + w / 2, y - 0.15, z + 0.06 + h / 2, w * 0.9, 0.6, h, mat(random.choice(colors), 0.45), bevel=0.02)
                    x += w
        tx = side * 5.0
        for k in range(5):
            box(tx + random.uniform(-0.15, 0.15), 4, 0.16 + k * 0.26, 1.3 - k * 0.08, 0.9, 0.24, mat(colors[(k + (side > 0) * 3) % 7], 0.4), rz=random.uniform(-0.3, 0.3))
        cyl(tx, 4, 1.6, 0.05, 0.55, mat('#f4c04e', 0.2, 1.0), 12)
        cone(tx, 4, 2.0, 0.55, 0.25, 0.45, mat('#1f7a5c', 0.3, glow=0.3))
        ball(tx, 4, 1.83, 0.14, mat('#ffd98a', glow=16))
        lamp(tx, 3, 2.4, '#ffbf69', 110, 0.5)
    floaters(10, ['#ffd166', '#f4efe2', '#7ee0c3'], ('abc',), (2.6, 5.8))
    ball(0, 30, 5, 2.4, mat('#ffcf8a', glow=0.5))
    lamp(-7, 0, 7, '#ffd0a0', 400)
    lamp(7, 0, 7, '#9ab8ff', 300)
    camera()


def w_lab():
    world('studio_small_09', '#04161c', '#0f5e66', 0.55)
    ground(tex('metal_plate', 10, '#4d8a92', 0.25, 0.75))
    steel, teal = tex('metal_plate', 2, '#9fc4cc', 0.28, 0.9), mat('#4ff0d0', glow=3.5)
    ring(0, 24, 4.2, 6.0, 0.75, steel)
    ring(0, 23.6, 4.2, 4.9, 0.12, teal)
    cyl(0, 24.6, 4.2, 5.4, 0.5, mat('#123038', 0.35, 0.8), 72, rx=math.pi / 2)
    for k in range(8):
        a = k * math.tau / 8
        ball(math.cos(a) * 6, 23.2, 4.2 + math.sin(a) * 6, 0.28, mat('#ffd166', 0.2, 1.0))
    text('?', 0, 23.9, 4.2, 4.4, mat('#5fe0b0', 0.3, 0.4, 0.7))
    for side in (-1, 1):
        for k in range(3):
            x, y = side * (6.0 + k * 1.9), 6 + k * 3.4
            cyl(x, y, 0.3, 0.8, 0.6, steel)
            cyl(x, y, 3.3, 0.66, 0.2, steel)
            cyl(x, y, 1.9, 0.5, 2.4, mat(['#2ee6c8', '#7b6cff', '#ffb02e'][k], 0.1, 0.2, 1.1), 32)
            for j in range(9):
                ball(x + random.uniform(-0.3, 0.3), y - 0.52, random.uniform(0.9, 2.9), random.uniform(0.04, 0.1), mat('#ffffff', glow=3))
        for k in range(3):
            cyl(side * (9 + k), 12, 5.6 - k * 0.7, 0.14, 9, steel, 16, ry=math.pi / 2)
    floaters(8, ['#5fe0b0', '#ffd166'], ('q', 'ring', 'cube'))
    lamp(-8, 1, 7, '#4ff0d0', 600)
    lamp(8, 1, 7, '#7b6cff', 600)
    camera()


def w_stage():
    world('studio_small_09', '#1a0826', '#8c2a6e', 0.45, stars=True)
    ground(mat('#2a1240', 0.12, 0.6))
    cyl(0, 13, 0.06, 8.5, 0.12, mat('#3c1b5c', 0.15, 0.6), 80)
    for k, c in enumerate(['#ffd23f', '#ff4fa3', '#4ff0e0']):
        ring(0, 13, 0.14, 8.5 - k * 1.5, 0.07, mat(c, glow=4), rx=0)
    for k in range(3):
        ring(0, 19, 0.1, 8.0 + k * 0.9, 0.16, mat(['#ff4fa3', '#ffd23f', '#4ff0e0'][k], glow=3.5))
    for k in range(27):
        a = math.pi * k / 26
        ball(math.cos(a) * 10.8, 19, 0.1 + math.sin(a) * 10.8, 0.16, mat('#fff3c4', glow=12))
    for side in (-1, 1):
        for k in range(3):
            x, y = side * (6.6 + k * 1.8), 5 + k * 3.5
            h = 2.0 + k * 0.9
            box(x, y, h / 2, 1.2, 1.2, h, mat(['#5b2a86', '#1f6f8b', '#a8326e'][k], 0.2, 0.4), bevel=0.12)
            box(x, y - 0.62, h - 0.25, 1.0, 0.05, 0.14, mat('#ffd23f', glow=5))
        for k in range(3):
            x = side * (5 + k * 2.6)
            cyl(x, 12, 7.4, 0.3, 0.7, mat('#15101f', 0.3, 0.9), 20, ry=side * 0.5)
            ball(x - side * 0.18, 11.8, 7.0, 0.22, mat(['#ffd23f', '#ff4fa3', '#4ff0e0'][k], glow=14))
        star(side * 5.2, 6, 3.6, 0.9, mat('#ffd23f', 0.15, 0.9, 0.5), -side * 0.4)
    floaters(10, ['#ffd23f', '#ff4fa3', '#4ff0e0'], ('star', 'ball', 'ex'))
    lamp(-9, 0, 7, '#ff4fa3', 800)
    lamp(9, 0, 7, '#4ff0e0', 700)
    camera()


WORLDS = {f.__name__[2:]: f for f in (w_cosmos, w_arena, w_race, w_snow, w_island, w_base, w_storm, w_jungle, w_gala, w_library, w_lab, w_stage)}


# ------------------------------------------------------------------ emblems: chunky 3D badges on a clear background

def e_quizzes():
    cone(0, 0, 0.35, 0.3, 1.0, 1.3, mat('#ffc93c', 0.16, 1.0))
    cyl(0, 0, -0.45, 0.15, 0.4, mat('#ffc93c', 0.16, 1.0))
    cyl(0, 0, -0.8, 0.62, 0.32, mat('#7b4dff', 0.2, 0.4))
    for s in (-1, 1):
        ring(s * 0.88, 0, 0.55, 0.36, 0.09, mat('#ffc93c', 0.16, 1.0))
    star(0, -0.75, 0.42, 0.34, mat('#fff4cf', 0.2, 0.2, 0.4))


def e_reading():
    for s in (-1, 1):
        box(s * 0.62, 0.1, 0, 1.22, 0.16, 1.5, mat('#e4572e', 0.3), rz=s * 0.28, bevel=0.06)
        box(s * 0.58, -0.04, 0.02, 1.08, 0.14, 1.34, mat('#fff6e0', 0.5), rz=s * 0.28, bevel=0.05)
        for k in range(5):
            box(s * 0.58, -0.135, 0.42 - k * 0.22, 0.72, 0.04, 0.06, mat('#4a4f6b', 0.5), rz=s * 0.28, bevel=0.005)


def e_speaking():
    ball(0, 0, 0.55, 0.62, mat('#d9dbe6', 0.25, 0.9))
    for k in range(5):
        z = 0.2 + k * 0.18
        ring(0, 0, z, math.sqrt(max(0.05, 0.62 ** 2 - (z - 0.55) ** 2)), 0.03, mat('#2b2d42', 0.4, 0.8), rx=0)
    cyl(0, 0, -0.3, 0.27, 0.95, mat('#ff4f79', 0.2, 0.4))
    ring(0, 0, 0.12, 0.34, 0.08, mat('#ffc93c', 0.16, 1.0), rx=0)
    ring(0, 0, 0.3, 0.95, 0.07, mat('#2ec4b6', 0.3, glow=1.0))


def e_writing():
    tilt = math.radians(42)
    d = Vector((math.sin(tilt), 0, math.cos(tilt)))
    for k, r, h, m, sides in ((0.0, 0.34, 1.6, mat('#ffc93c', 0.25, 0.1), 6), (0.9, 0.36, 0.2, mat('#d9dbe6', 0.25, 0.9), 32), (1.15, 0.34, 0.32, mat('#ff6b8a', 0.45), 32)):
        p = d * k
        cyl(p.x, 0, p.z, r, h, m, sides, ry=tilt)
    p = d * -1.07
    cone(p.x, 0, p.z, 0.0, 0.34, 0.55, mat('#e8c39e', 0.6), 6, ry=tilt)
    p = d * -1.27
    cone(p.x, 0, p.z, 0.0, 0.13, 0.2, mat('#2b2d42', 0.3, 0.5), 6, ry=tilt)


def e_tools():
    m, dot = mat('#ff5d5d', 0.12, 0.1, coat=1.0), mat('#fff8ee', 0.3)
    box(0, 0, 0, 1.35, 1.35, 1.35, m, bevel=0.3)
    for x, z in ((-0.36, 0.36), (0, 0), (0.36, -0.36)):
        ball(x, -0.66, z, 0.14, dot)
    for x, y in ((-0.3, -0.3), (0.3, 0.3)):
        ball(x, y, 0.66, 0.14, dot)
    ball(0.66, 0, 0, 0.15, dot)


def e_favorites():
    star(0, 0, 0, 1.15, mat('#ffc93c', 0.14, 1.0))
    star(0, -0.24, 0, 0.55, mat('#fff0bd', 0.2, 0.4, 0.3))


def e_recent():
    cyl(0, 0, 0, 1.0, 0.42, mat('#3df0c0', 0.18, 0.7), 64, rx=math.pi / 2, bevel=0.14)
    cyl(0, -0.2, 0, 0.82, 0.1, mat('#fff8ee', 0.35), 64, rx=math.pi / 2)
    box(0, -0.3, 0.26, 0.11, 0.06, 0.6, mat('#2b2d42', 0.3), bevel=0.02)
    box(0.2, -0.3, 0, 0.46, 0.06, 0.11, mat('#ff4f79', 0.3), bevel=0.02)
    ball(0, -0.34, 0, 0.11, mat('#2b2d42', 0.3))
    for s in (-1, 1):
        ball(s * 0.68, 0, 0.92, 0.3, mat('#ffc93c', 0.16, 1.0), 0.75)


EMBLEMS = {f.__name__[2:]: f for f in (e_quizzes, e_reading, e_speaking, e_writing, e_tools, e_favorites, e_recent)}


for name in names or [*WORLDS, *EMBLEMS]:
    emblem = name in EMBLEMS
    s = reset(48 if emblem else 32)
    _mats.clear()
    random.seed(name)
    if emblem:
        s.render.resolution_x = s.render.resolution_y = 256
        s.render.film_transparent = True
        s.render.image_settings.color_mode = 'RGBA'
        world('studio_small_09', '#7a6aa8', '#ffe4b0', 1.1)
        EMBLEMS[name]()
        lamp(-3, -4, 4, '#fff0d8', 180)
        lamp(4, -2, 1, '#7fb4ff', 140)
        c = bpy.data.cameras.new('c')
        c.type, c.ortho_scale = 'ORTHO', 2.75
        o = bpy.data.objects.new('c', c)
        bpy.context.collection.objects.link(o)
        o.location, o.rotation_euler = (2.0, -8, 2.4), Vector((-2.0, 8, -2.4)).to_track_quat('-Z', 'Y').to_euler()
        s.camera = o
    else:
        s.render.resolution_x, s.render.resolution_y = W, H
        WORLDS[name]()
    s.render.filepath = os.path.join(OUT, name + '.png')
    bpy.ops.render.render(write_still=True)
    print('DONE', name, flush=True)
