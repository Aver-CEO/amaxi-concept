"""Сцена первого экрана: автомобиль выезжает из глубины, уходит в контролируемый занос и встаёт справа в 3/4.

Запуск (из корня проекта):
  кадр для проверки:  blender -b -P tools/blender/render_hero.py -- still 110 assets-src/render/still_110.png
  вся анимация:       blender -b -P tools/blender/render_hero.py -- anim assets-src/render/hero/
  постер телефона:    blender -b -P tools/blender/render_hero.py -- mobile assets-src/render/mobile.png
  кадр для автосервиса: blender -b -P tools/blender/render_hero.py -- service assets-src/render/service.png

Траектория считается покадрово в Python: позиция и курс машины по ключам, из них — угол скольжения,
поворот колёс (качение = пройденный путь / радиус), контрруль передних колёс, крен и «клевок» при торможении.
Следы шин строятся по реальной траектории задних колёс и проявляются по мере движения.
"""
import math
import os
import sys

import bpy
from mathutils import Euler, Matrix, Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
BLEND = os.path.join(ROOT, 'assets-src', '3d', 'car-amaxi.blend')
FPS = 30
FRAMES = 150          # 5 с
DRIFT = (66, 132)     # кадры, на которых видны следы

args = sys.argv[sys.argv.index('--') + 1:]
mode = args[0]

bpy.ops.wm.open_mainfile(filepath=BLEND)
sc = bpy.context.scene
col = sc.collection

# ---------------------------------------------------------------- машина и её «риг»
body = bpy.data.objects['BodyUnderside']
tire = bpy.data.objects['Mesh_89']
# опорная плоскость — по вершинам шины (bound_box у этой модели неточный)
_dg = bpy.context.evaluated_depsgraph_get()
_t = tire.evaluated_get(_dg)
zmin = min((_t.matrix_world @ v.co).z for v in _t.data.vertices)
rig = bpy.data.objects.new('CarRig', None)
col.objects.link(rig)
body.parent = rig
body.location = (0, 0, -zmin)               # колёса стоят на полу z=0
WHEEL_R = 0.384 - zmin                      # центр колеса над полом

wheels = {n: bpy.data.objects[n] for n in ['WheelFrontL', 'WheelFrontR', 'WheelRearL', 'WheelRearR']}
# поворот колеса — вокруг его собственного центра: раскладываем исходную матрицу
rest = {n: o.matrix_basis.decompose() for n, o in wheels.items()}
# оси в системе родителя (импорт glTF оставляет внутри модели Y-вверх): «вверх» — для руля, ось X — ось колеса
bpy.context.view_layer.update()
_inv = body.matrix_world.to_3x3().inverted()
UP_LOCAL = (_inv @ Vector((0, 0, 1))).normalized()
AXLE_LOCAL = (_inv @ Vector((1, 0, 0))).normalized()

# ---------------------------------------------------------------- траектория
# (кадр, x, y, курс°). Курс 0 — нос смотрит на камеру (−Y); отрицательный — нос влево.
KEYS = [
    (0, 7.2, 34.0, -8),
    (36, 5.9, 15.5, -9),
    (64, 4.7, 6.4, -15),
    (84, 3.75, 2.75, -64),
    (100, 3.05, 0.95, -108),
    (118, 2.7, 0.18, -60),
    (132, 2.62, 0.02, -41),
    (FRAMES, 2.62, 0.0, -40),
]


def hermite(keys, f, idx):
    """Монотонный кубический сплайн по ключам (Фриц–Карлсон) — без выбросов за ключи."""
    xs = [k[0] for k in keys]
    ys = [k[idx] for k in keys]
    n = len(xs)
    if f <= xs[0]:
        return ys[0]
    if f >= xs[-1]:
        return ys[-1]
    d = [(ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]) for i in range(n - 1)]
    m = [d[0]] + [0.0 if d[i - 1] * d[i] <= 0 else (d[i - 1] + d[i]) / 2 for i in range(1, n - 1)] + [0.0]
    for i in range(n - 1):
        if d[i] == 0:
            m[i] = m[i + 1] = 0.0
        else:
            a, b = m[i] / d[i], m[i + 1] / d[i]
            s = a * a + b * b
            if s > 9:
                t = 3 / math.sqrt(s)
                m[i], m[i + 1] = t * a * d[i], t * b * d[i]
    i = max(j for j in range(n - 1) if xs[j] <= f)
    h = xs[i + 1] - xs[i]
    t = (f - xs[i]) / h
    h00, h10, h01, h11 = 2 * t**3 - 3 * t**2 + 1, t**3 - 2 * t**2 + t, -2 * t**3 + 3 * t**2, t**3 - t**2
    return h00 * ys[i] + h10 * h * m[i] + h01 * ys[i + 1] + h11 * h * m[i + 1]


def state(f):
    return hermite(KEYS, f, 1), hermite(KEYS, f, 2), math.radians(hermite(KEYS, f, 3))


def node(nt, kind):
    """Узел по типу: имена узлов зависят от языка интерфейса Blender."""
    return next(n for n in nt.nodes if n.type == kind)


def forward(yaw):
    return Vector((math.sin(yaw), -math.cos(yaw), 0))


spin = {n: 0.0 for n in wheels}
prev = state(0)
steer_prev = 0.0
prev_speed = 0.0
rear_track = {'WheelRearL': [], 'WheelRearR': []}
for f in range(0, FRAMES + 1):
    x, y, yaw = state(f)
    vx, vy = x - prev[0], y - prev[1]
    speed = math.hypot(vx, vy)
    # крен в заносе и «клевок» при торможении (небольшие углы, как у реального кузова)
    yaw_rate = yaw - prev[2]
    roll = max(-0.02, min(0.02, -yaw_rate * 0.25))
    brake = max(0.0, prev_speed - speed)       # замедление за кадр
    prev_speed = speed
    pitch = -min(0.018, brake * 0.35)
    rig.location = (x, y, 0)
    rig.rotation_euler = Euler((pitch, roll, yaw), 'XYZ')   # тангаж и крен в системе машины, курс — последним
    rig.keyframe_insert('location', frame=f + 1)
    rig.keyframe_insert('rotation_euler', frame=f + 1)

    # направление движения и угол скольжения
    if speed > 1e-4:
        heading = math.atan2(vx, -vy)            # курс вектора скорости в той же системе, что yaw
        slip = math.atan2(math.sin(heading - yaw), math.cos(heading - yaw))
    else:
        slip = 0.0
    target_steer = max(-0.55, min(0.55, slip * 0.8)) if speed > 0.01 else -0.12
    steer = steer_prev + (target_steer - steer_prev) * 0.35
    steer_prev = steer
    for n, o in wheels.items():
        # качение: путь центра колеса вдоль его направления
        fwd = forward(yaw)
        spin[n] += (vx * fwd.x + vy * fwd.y) / WHEEL_R if f > 0 else 0.0
        st = steer if 'Front' in n else 0.0
        loc, rot, scl = rest[n]
        o.matrix_basis = (Matrix.Translation(loc) @ Matrix.Rotation(st, 4, UP_LOCAL) @ Matrix.Rotation(spin[n], 4, AXLE_LOCAL)
                          @ rot.to_matrix().to_4x4() @ Matrix.Diagonal((*scl, 1)))
        o.keyframe_insert('rotation_euler', frame=f + 1)
    if DRIFT[0] <= f <= DRIFT[1]:
        bpy.context.view_layer.update()
        for n in rear_track:
            w = wheels[n].matrix_world.translation
            rear_track[n].append((w.x, w.y))
    prev = (x, y, yaw)

for fc in (rig.animation_data.action.fcurves if rig.animation_data else []):
    for k in fc.keyframe_points:
        k.interpolation = 'LINEAR'
for o in wheels.values():
    for fc in o.animation_data.action.fcurves:
        for k in fc.keyframe_points:
            k.interpolation = 'LINEAR'

# ---------------------------------------------------------------- следы шин (геометрия по траектории)
mark_mat = bpy.data.materials.new('SkidMark')
mark_mat.use_nodes = True
bsdf = node(mark_mat.node_tree, 'BSDF_PRINCIPLED')
bsdf.inputs['Base Color'].default_value = (0.008, 0.008, 0.009, 1)
bsdf.inputs['Roughness'].default_value = 0.85
bsdf.inputs['Alpha'].default_value = 0.6
for n, pts in rear_track.items():
    cu = bpy.data.curves.new('Skid' + n, 'CURVE')
    cu.dimensions = '3D'
    sp = cu.splines.new('POLY')
    sp.points.add(len(pts) - 1)
    for i, (px, py) in enumerate(pts):
        sp.points[i].co = (px, py, 0.003, 1)
    cu.extrude = 0.0
    cu.bevel_depth = 0.0
    ob = bpy.data.objects.new('Skid' + n, cu)
    col.objects.link(ob)
    # ширина пятна: «лента» через geometry nodes не нужна — используем extrude по нормали пола
    cu.offset = 0.0
    cu.extrude = 0.0
    cu.bevel_mode = 'ROUND'
    cu.bevel_depth = 0.11
    ob.scale = (1, 1, 0.02)                     # сплющенная трубка = полоса на полу
    ob.data.materials.append(mark_mat)
    cu.bevel_factor_mapping_end = 'SPLINE'
    cu.bevel_factor_end = 0.0
    cu.keyframe_insert('bevel_factor_end', frame=DRIFT[0] + 1)
    cu.bevel_factor_end = 1.0
    cu.keyframe_insert('bevel_factor_end', frame=DRIFT[1] + 1)
    for fc in cu.animation_data.action.fcurves:
        for k in fc.keyframe_points:
            k.interpolation = 'LINEAR'

# ---------------------------------------------------------------- студия
def emission_mat(name, color, strength):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    e = nt.nodes.new('ShaderNodeEmission')
    e.inputs['Color'].default_value = (*color, 1)
    e.inputs['Strength'].default_value = strength
    o = nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(e.outputs[0], o.inputs[0])
    return m


floor_mat = bpy.data.materials.new('StudioFloor')
floor_mat.use_nodes = True
nt = floor_mat.node_tree
fb = node(nt, 'BSDF_PRINCIPLED')
fb.inputs['Base Color'].default_value = (0.006, 0.0065, 0.0075, 1)
fb.inputs['Roughness'].default_value = 0.42
fb.inputs['Specular IOR Level'].default_value = 0.3
# едва заметная сетка 1 м: светлее на тонких линиях
tc = nt.nodes.new('ShaderNodeTexCoord')
sep = nt.nodes.new('ShaderNodeSeparateXYZ')
nt.links.new(tc.outputs['Object'], sep.inputs[0])
def line(axis):
    fr = nt.nodes.new('ShaderNodeMath'); fr.operation = 'PINGPONG'; fr.inputs[1].default_value = 0.5
    nt.links.new(sep.outputs[axis], fr.inputs[0])
    lt = nt.nodes.new('ShaderNodeMath'); lt.operation = 'LESS_THAN'; lt.inputs[1].default_value = 0.006
    nt.links.new(fr.outputs[0], lt.inputs[0])
    return lt
gx, gy = line('X'), line('Y')
mx = nt.nodes.new('ShaderNodeMath'); mx.operation = 'MAXIMUM'
nt.links.new(gx.outputs[0], mx.inputs[0]); nt.links.new(gy.outputs[0], mx.inputs[1])
mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'
mix.inputs['A'].default_value = (0.006, 0.0065, 0.0075, 1)
mix.inputs['B'].default_value = (0.016, 0.017, 0.02, 1)
# сетка видна только вблизи машины: множитель гаснет с расстоянием от центра сцены
ln = nt.nodes.new('ShaderNodeVectorMath'); ln.operation = 'LENGTH'
nt.links.new(tc.outputs['Object'], ln.inputs[0])
fade = nt.nodes.new('ShaderNodeMapRange'); fade.inputs['From Min'].default_value = 4; fade.inputs['From Max'].default_value = 16
fade.inputs['To Min'].default_value = 1; fade.inputs['To Max'].default_value = 0
nt.links.new(ln.outputs['Value'], fade.inputs['Value'])
gm = nt.nodes.new('ShaderNodeMath'); gm.operation = 'MULTIPLY'
nt.links.new(mx.outputs[0], gm.inputs[0]); nt.links.new(fade.outputs['Result'], gm.inputs[1])
nt.links.new(gm.outputs[0], mix.inputs['Factor'])
nt.links.new(mix.outputs['Result'], fb.inputs['Base Color'])

bpy.ops.mesh.primitive_plane_add(size=600, location=(0, 0, 0))   # край пола далеко за кадром
floor = bpy.context.active_object
floor.name = 'Floor'
floor.data.materials.append(floor_mat)

# мягкие студийные источники
def area(name, loc, rot, size, energy, color=(1, 1, 1), shape='RECTANGLE', size_y=None, spread=180):
    d = bpy.data.lights.new(name, 'AREA')
    d.spread = math.radians(spread)   # узкий раскрыв — свет на машину, а не на весь пол
    d.specular_factor = 0.15          # блики даёт не сам свет, а светлые панели-отражатели (не «пятна» на полу)
    d.shape = shape
    d.size = size
    if size_y:
        d.size_y = size_y
    d.energy = energy
    d.color = color
    o = bpy.data.objects.new(name, d)
    o.location = loc
    o.rotation_euler = rot
    col.objects.link(o)
    return o

area('KeySoftbox', (2.6, 0.2, 5.2), (0, 0, 0), 5, 520, size_y=2.4, spread=55)
area('RimWarm', (7.5, 6.5, 2.6), (math.radians(70), 0, math.radians(130)), 4, 1500, (1.0, 0.86, 0.62), size_y=1.4, spread=60)
# мягкий фронтальный ключ на «лицо» машины в финальной позиции (с бликом в краске)
fk = area('FrontKey', (-1.2, -4.6, 2.4), (0, 0, 0), 3, 260, (1.0, 0.97, 0.92), size_y=1.6, spread=40)
fk.data.specular_factor = 0.6
fk.data.use_shadow = False   # заполняющий свет без теней: иначе невидимые панели-отражатели дают пятно на полу
_c = fk.constraints.new('TRACK_TO'); _t = bpy.data.objects.new('FrontKeyAim', None); col.objects.link(_t); _t.location = (2.6, 0.0, 0.6)
_c.target = _t; _c.track_axis = 'TRACK_NEGATIVE_Z'; _c.up_axis = 'UP_Y'
area('FillLeft', (-3.5, -2.0, 2.6), (math.radians(70), 0, math.radians(-110)), 4, 120, (0.85, 0.9, 1.0), size_y=2, spread=45)

# светлые полосы над сценой — только для отражений в краске и полу, в кадре их не видно
for i, (x, y) in enumerate([(0.5, -2.6), (2.6, -0.4), (4.6, 1.8)]):
    bpy.ops.mesh.primitive_plane_add(size=1, location=(x, y, 4.2))
    p = bpy.context.active_object
    p.name = f'StripReflector{i}'
    p.scale = (7, 0.28, 1)
    p.rotation_euler = (0, 0, math.radians(-30))
    p.data.materials.append(emission_mat(f'Strip{i}', (1, 1, 1), 9))
    p.visible_camera = False
    p.visible_shadow = False

bpy.ops.mesh.primitive_plane_add(size=1, location=(2.6, 0.0, 7.5))
ceil = bpy.context.active_object
ceil.name = 'CeilingReflector'
ceil.scale = (14, 10, 1)
ceil.data.materials.append(emission_mat('Ceiling', (0.85, 0.88, 0.95), 0.6))
ceil.visible_camera = False
ceil.visible_shadow = False

# высокая боковая панель справа-сзади: длинный блик по борту
bpy.ops.mesh.primitive_plane_add(size=1, location=(9.0, 4.0, 2.2))
side = bpy.context.active_object
side.name = 'SideReflector'
side.scale = (6, 3.2, 1)
side.rotation_euler = (math.radians(90), 0, math.radians(120))
side.data.materials.append(emission_mat('Side', (1, 1, 1), 1.6))
side.visible_camera = False
side.visible_shadow = False

# жёлтая линия-акцент вдали на полу (фирменный цвет, мягко отражается в полу)
bpy.ops.mesh.primitive_plane_add(size=1, location=(4.0, 14.0, 0.004))
acc = bpy.context.active_object
acc.name = 'AccentLine'
acc.scale = (18, 0.03, 1)
acc.data.materials.append(emission_mat('Accent', (1.0, 0.72, 0.0), 3.0))

# фары: усилить свечение и дать световые пятна на полу
hl = bpy.data.materials.get('Headlight')
if hl and hl.use_nodes:
    p = next((n for n in hl.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if p:
        p.inputs['Emission Strength'].default_value = max(p.inputs['Emission Strength'].default_value, 25)
for side in (-0.62, 0.62):
    d = bpy.data.lights.new('Headbeam', 'SPOT')
    d.energy = 90
    d.spot_size = math.radians(48)
    d.spot_blend = 0.6
    d.color = (1.0, 0.96, 0.88)
    o = bpy.data.objects.new('Headbeam', d)
    col.objects.link(o)
    o.parent = rig
    o.location = (side, -2.25, 0.6)
    o.rotation_euler = (math.radians(78), 0, math.radians(180))  # вперёд (−Y) и чуть вниз

world = bpy.data.worlds.new('Studio')
sc.world = world
world.use_nodes = True
node(world.node_tree, 'BACKGROUND').inputs['Color'].default_value = (0.004, 0.0045, 0.0055, 1)
node(world.node_tree, 'BACKGROUND').inputs['Strength'].default_value = 1.0

# ---------------------------------------------------------------- камера
cam_d = bpy.data.cameras.new('Cam')
cam_d.lens = 35
cam = bpy.data.objects.new('Cam', cam_d)
col.objects.link(cam)
sc.camera = cam
aim = bpy.data.objects.new('Aim', None)
col.objects.link(aim)
tr = cam.constraints.new('TRACK_TO')
tr.target = aim
tr.track_axis = 'TRACK_NEGATIVE_Z'
tr.up_axis = 'UP_Y'

if mode in ('still', 'anim'):
    # кадр 16:9: машина в правой трети, слева — тёмная студия под текст и поиск
    FINAL_AIM = Vector((0.55, 0.6, 0.62))
    for f in range(0, FRAMES + 1):
        x, y, _ = state(f)
        w = min(1.0, max(0.0, (f - 20) / 110)) ** 1.6     # камера сначала следит за машиной, к концу — финальный кадр
        car = Vector((x - 1.6, y, 0.7))
        aim.location = car.lerp(FINAL_AIM, 0.35 + 0.65 * w)
        aim.keyframe_insert('location', frame=f + 1)
        cam.location = Vector((-2.2, -10.4, 1.55)).lerp(Vector((-1.6, -9.6, 1.42)), w)
        cam.keyframe_insert('location', frame=f + 1)
    sc.render.resolution_x, sc.render.resolution_y = 1920, 1080
elif mode == 'mobile':
    # финальная поза, машина по центру кадра (телефоны и планшеты получают постер, а не видео)
    sc.frame_set(FRAMES + 1)
    aim.location = (2.62, 0.1, 0.55)
    cam.location = (-0.2, -7.4, 1.45)
    sc.render.resolution_x, sc.render.resolution_y = 1280, 800
elif mode == 'service':
    # постер автосервиса: машина в центре, ракурс совпадает с общим видом 3D-сцены на сайте
    # (three.js: камера (5.4, 2.1, 5.6) → цель (0, 0.5, 0.15); в Blender ось Y = −Z three.js)
    for ob in [rig, *wheels.values()]:
        ob.animation_data_clear()
    rig.location = (0, 0, 0)
    rig.rotation_euler = (0, 0, 0)
    for n, o in wheels.items():
        loc, rot, scl = rest[n]
        o.matrix_basis = Matrix.Translation(loc) @ rot.to_matrix().to_4x4() @ Matrix.Diagonal((*scl, 1))
    for n in ('SkidWheelRearL', 'SkidWheelRearR'):
        bpy.data.objects[n].hide_render = True
    for o in [o for o in sc.objects if o.type == 'LIGHT' and o.name.startswith('Headbeam')]:
        o.data.energy = 25
    aim.location = (0, -0.15, 0.5)
    cam.location = (5.4, -5.6, 2.1)
    cam_d.sensor_fit = 'VERTICAL'
    cam_d.angle_y = math.radians(30)
    for nm, loc in (('KeySoftbox', (0.0, 0.0, 5.2)), ('FrontKeyAim', (0.0, 0.0, 0.6))):
        bpy.data.objects[nm].location = loc
    sc.render.resolution_x, sc.render.resolution_y = 1600, 1000

# ---------------------------------------------------------------- рендер
# следы шин в финальной версии выключены: в кадре их почти не видно, а конец следа под колесом читался как пятно
for n in ('SkidWheelRearL', 'SkidWheelRearR'):
    bpy.data.objects[n].hide_render = True

# отладка: still N out.png hide=Имя1,Имя2 — скрыть объекты в рендере
for extra in args[3:]:
    if extra.startswith('hide='):
        for n in extra[5:].split(','):
            if n in bpy.data.objects:
                bpy.data.objects[n].hide_render = True
sc.render.engine = 'BLENDER_EEVEE_NEXT'
ee = sc.eevee
ee.taa_render_samples = 80
ee.use_raytracing = True
ee.ray_tracing_method = 'SCREEN'
ee.ray_tracing_options.resolution_scale = '1'
ee.use_shadows = True
sc.render.use_motion_blur = mode == 'anim' or mode == 'still'
sc.render.motion_blur_shutter = 0.45
sc.render.fps = FPS
sc.frame_start, sc.frame_end = 1, FRAMES + 1
sc.view_settings.view_transform = 'AgX'
sc.view_settings.look = 'AgX - Medium High Contrast'
sc.view_settings.exposure = 0.7
sc.render.image_settings.file_format = 'PNG'
sc.render.image_settings.color_depth = '8'
sc.render.film_transparent = False

if mode == 'probe':
    # проверка: нижняя точка каждой шины над полом на указанных кадрах
    tires = {'FL': 'Mesh_89', 'FR': 'Mesh_91', 'RL': 'Mesh_93', 'RR': 'Mesh_95'}
    for fr in [int(v) for v in args[1].split(',')]:
        sc.frame_set(fr)
        dg = bpy.context.evaluated_depsgraph_get()
        row = []
        for k, n in tires.items():
            ob = bpy.data.objects[n].evaluated_get(dg)
            zs = [(ob.matrix_world @ v.co).z for v in ob.data.vertices]
            row.append(f'{k} min={min(zs):+.3f}')
        print('PROBE', fr, ' '.join(row), 'rig', tuple(round(v, 3) for v in rig.matrix_world.to_euler()))
    for o in sc.objects:
        if o.parent is None and o.type in ('MESH', 'CURVE', 'EMPTY', 'LIGHT', 'CAMERA'):
            print('OBJ', o.name, o.type, tuple(round(v, 2) for v in o.matrix_world.translation), 'shadow', getattr(o, 'visible_shadow', None), 'cam', getattr(o, 'visible_camera', None))
    raise SystemExit

if mode == 'anim':
    out = os.path.abspath(args[1])
    os.makedirs(out, exist_ok=True)
    sc.render.filepath = os.path.join(out, 'f_')
    bpy.ops.render.render(animation=True)
else:
    frame = int(args[1]) if mode == 'still' else FRAMES + 1
    out = os.path.abspath(args[2] if mode == 'still' else args[1])
    os.makedirs(os.path.dirname(out), exist_ok=True)
    sc.frame_set(frame)
    sc.render.filepath = out
    bpy.ops.render.render(write_still=True)
print('RENDER DONE', mode)
