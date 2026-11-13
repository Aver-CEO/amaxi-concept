"""Главная, версия 2: машина появляется в глубине тёмной студии, быстро приближается, уходит в короткий
контролируемый занос с дымом из-под задних колёс и останавливается справа от блока поиска.

Отдельный сценарий: исходный render_hero.py и сцена car-amaxi.blend не меняются.

Запуск (из корня проекта), по шагам:
  1) симуляция дыма:   blender -b -P tools/blender/render_hero_drift.py -- bake draft|final
  2) черновик целиком: blender -b -P tools/blender/render_hero_drift.py -- anim draft assets-src/render/drift_draft/
  3) отдельный кадр:   blender -b -P tools/blender/render_hero_drift.py -- still final 120 assets-src/render/drift_120.png
  4) финал:            blender -b -P tools/blender/render_hero_drift.py -- anim final assets-src/render/drift/
  постер телефона:     blender -b -P tools/blender/render_hero_drift.py -- mobile final assets-src/render/drift_mobile.png
  постер автосервиса:  blender -b -P tools/blender/render_hero_drift.py -- service final assets-src/render/service_v2.png
                       (ракурс общего вида 3D-сцены сайта; кэш дыма не нужен)

Физика заноса считается покадрово: позиция и курс по ключам → вектор скорости → угол скольжения;
из него — контрруль передних колёс, пробуксовка задних, крен, «клевок» при торможении и подача дыма.
Дым — газовая симуляция Mantaflow (домен над площадкой заноса, источники у пятен контакта задних шин),
рендер — Eevee Next с объёмным освещением.
"""
import math
import os
import sys

import bpy
from mathutils import Euler, Matrix, Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
BLEND = os.path.join(ROOT, 'assets-src', '3d', 'car-amaxi.blend')
# кэш симуляции — только по ASCII-пути: Mantaflow аварийно завершает Blender на пути с кириллицей (папка «Сайт»)
import tempfile  # noqa: E402
CACHE = os.environ.get('AMAXI_SMOKE_CACHE') or os.path.join(tempfile.gettempdir(), 'amaxi_smoke_cache')
FPS = 30
FRAMES = 171            # 5,7 с; последние ~0,6 с — неподвижный финальный кадр (дым рассеивается)

args = sys.argv[sys.argv.index('--') + 1:]
mode, quality = args[0], args[1]
DRAFT = quality == 'draft'

bpy.ops.wm.open_mainfile(filepath=BLEND)
sc = bpy.context.scene
col = sc.collection


def node(nt, kind):
    """Узел по типу: имена узлов зависят от языка интерфейса Blender."""
    return next(n for n in nt.nodes if n.type == kind)


def smooth(t):
    t = min(1.0, max(0.0, t))
    return t * t * (3 - 2 * t)


# ---------------------------------------------------------------- машина и риг
body = bpy.data.objects['BodyUnderside']
tire = bpy.data.objects['Mesh_89']
_dg = bpy.context.evaluated_depsgraph_get()
_t = tire.evaluated_get(_dg)
zmin = min((_t.matrix_world @ v.co).z for v in _t.data.vertices)
rig = bpy.data.objects.new('CarRig', None)
col.objects.link(rig)
body.parent = rig
body.location = (0, 0, -zmin)
WHEEL_R = 0.384 - zmin

wheels = {n: bpy.data.objects[n] for n in ['WheelFrontL', 'WheelFrontR', 'WheelRearL', 'WheelRearR']}
rest = {n: o.matrix_basis.decompose() for n, o in wheels.items()}
bpy.context.view_layer.update()
_inv = body.matrix_world.to_3x3().inverted()
UP_LOCAL = (_inv @ Vector((0, 0, 1))).normalized()
AXLE_LOCAL = (_inv @ Vector((1, 0, 0))).normalized()
# пятна контакта задних колёс в системе машины (риг в начале координат)
REAR = {n: wheels[n].matrix_world.translation.copy() for n in ('WheelRearL', 'WheelRearR')}

# ---------------------------------------------------------------- траектория
# (кадр, x, y, курс°). Курс 0 — нос на камеру (−Y); отрицательный — нос влево (к −X).
# Подход: ~11 м/с из глубины; f60–72 — резкий доворот (срыв задней оси), f72–104 — скольжение боком
# с углом увода до ~80°, f104–140 — выход из заноса и остановка в 3/4.
KEYS = [
    (0, 7.2, 30.0, -6),
    (30, 6.2, 18.2, -7),
    (60, 5.0, 8.6, -12),
    (72, 4.45, 5.0, -48),
    (88, 3.55, 2.25, -96),
    (104, 2.95, 0.75, -104),
    (118, 2.7, 0.15, -64),
    (130, 2.63, 0.02, -44),
    (140, 2.62, 0.0, -40),
    (FRAMES, 2.62, 0.0, -40),
]


def hermite(keys, f, idx):
    """Монотонный кубический сплайн (Фриц–Карлсон): без выбросов за ключи."""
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


def forward(yaw):
    return Vector((math.sin(yaw), -math.cos(yaw), 0))


spin = {n: 0.0 for n in wheels}
prev = state(0)
steer_prev = 0.0
prev_speed = None
roll_prev = 0.0
smoke_amount = []           # подача дыма по кадрам 0…1
log = []
for f in range(0, FRAMES + 1):
    x, y, yaw = state(f)
    vx, vy = x - prev[0], y - prev[1]
    speed = math.hypot(vx, vy)                      # м/кадр
    if prev_speed is None:
        prev_speed = speed
    if speed > 1e-4:
        heading = math.atan2(vx, -vy)
        slip = math.atan2(math.sin(heading - yaw), math.cos(heading - yaw))
    else:
        slip = 0.0
    yaw_rate = yaw - prev[2]
    # крен наружу поворота и «клевок» при торможении — с инерцией кузова
    roll_goal = max(-0.045, min(0.045, -yaw_rate * 0.5))
    roll = roll_prev + (roll_goal - roll_prev) * 0.25
    roll_prev = roll
    brake = max(0.0, prev_speed - speed)
    prev_speed = speed
    pitch = -min(0.025, brake * 0.6)
    rig.location = (x, y, 0)
    rig.rotation_euler = Euler((pitch, roll, yaw), 'XYZ')
    rig.keyframe_insert('location', frame=f + 1)
    rig.keyframe_insert('rotation_euler', frame=f + 1)

    # контрруль: передние колёса смотрят по вектору скорости (ограничение 0,6 рад), в стоянке — лёгкий доворот
    target_steer = max(-0.6, min(0.6, slip * 0.85)) if speed > 0.008 else -0.12
    steer = steer_prev + (target_steer - steer_prev) * 0.4
    steer_prev = steer
    v_ms = speed * FPS
    sliding = smooth((abs(math.degrees(slip)) - 10) / 25) * smooth((v_ms - 1.0) / 4.0)
    smoke_amount.append(sliding)
    fwd = forward(yaw)
    for n, o in wheels.items():
        roll_dist = (vx * fwd.x + vy * fwd.y) if f > 0 else 0.0
        if 'Rear' in n:
            # пробуксовка задней оси в заносе: колесо вращается быстрее, чем катится машина
            roll_dist = roll_dist * (1 + 1.4 * sliding) + 0.05 * sliding
        spin[n] += roll_dist / WHEEL_R
        st = steer if 'Front' in n else 0.0
        loc, rot, scl = rest[n]
        o.matrix_basis = (Matrix.Translation(loc) @ Matrix.Rotation(st, 4, UP_LOCAL) @ Matrix.Rotation(spin[n], 4, AXLE_LOCAL)
                          @ rot.to_matrix().to_4x4() @ Matrix.Diagonal((*scl, 1)))
        o.keyframe_insert('rotation_euler', frame=f + 1)
    log.append((f, round(v_ms, 1), round(math.degrees(slip)), round(sliding, 2)))
    prev = (x, y, yaw)

for ob in [rig, *wheels.values()]:
    for fc in ob.animation_data.action.fcurves:
        for k in fc.keyframe_points:
            k.interpolation = 'LINEAR'

# ---------------------------------------------------------------- материалы и свет студии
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


# пол: тёмный полированный бетон — шероховатость «гуляет» по шуму, поэтому отражения мягкие и неровные
floor_mat = bpy.data.materials.new('StudioFloorV2')
floor_mat.use_nodes = True
nt = floor_mat.node_tree
fb = node(nt, 'BSDF_PRINCIPLED')
fb.inputs['Base Color'].default_value = (0.0045, 0.0048, 0.0055, 1)
fb.inputs['Specular IOR Level'].default_value = 0.35
noise = nt.nodes.new('ShaderNodeTexNoise')
noise.inputs['Scale'].default_value = 0.6
noise.inputs['Detail'].default_value = 6
tc = nt.nodes.new('ShaderNodeTexCoord')
nt.links.new(tc.outputs['Object'], noise.inputs['Vector'])
rr = nt.nodes.new('ShaderNodeMapRange')
rr.inputs['From Min'].default_value = 0.35
rr.inputs['From Max'].default_value = 0.65
rr.inputs['To Min'].default_value = 0.46
rr.inputs['To Max'].default_value = 0.58
nt.links.new(noise.outputs['Fac'], rr.inputs['Value'])
nt.links.new(rr.outputs['Result'], fb.inputs['Roughness'])
bpy.ops.mesh.primitive_plane_add(size=600, location=(0, 0, 0))
floor = bpy.context.active_object
floor.name = 'Floor'
floor.data.materials.append(floor_mat)


def area(name, loc, size, energy, color=(1, 1, 1), size_y=None, spread=180, spec=0.2, aim=None, shadow=True):
    d = bpy.data.lights.new(name, 'AREA')
    d.shape = 'RECTANGLE'
    d.size = size
    d.size_y = size_y or size
    d.energy = energy
    d.color = color
    d.spread = math.radians(spread)
    d.specular_factor = spec
    d.use_shadow = shadow
    o = bpy.data.objects.new(name, d)
    o.location = loc
    col.objects.link(o)
    if aim:
        t = bpy.data.objects.new(name + 'Aim', None)
        t.location = aim
        col.objects.link(t)
        c = o.constraints.new('TRACK_TO')
        c.target = t
        c.track_axis = 'TRACK_NEGATIVE_Z'
        c.up_axis = 'UP_Y'
    return o


FINAL_CAR = (2.62, 0.0)
# верхний софтбокс над точкой остановки: узкий раскрыв, светит на машину, а не на весь пол
area('TopKey', (2.7, 0.3, 5.6), 4.5, 520, size_y=2.2, spread=38, spec=0.25)
# контровые сзади: обрисовывают силуэт и подсвечивают дым на просвет
area('RimCool', (-2.6, 7.5, 2.6), 3.5, 650, (0.82, 0.88, 1.0), size_y=1.2, spread=50, spec=0.03, aim=(2.6, 0.5, 0.6))
area('RimWarm', (8.6, 5.5, 2.4), 3.5, 800, (1.0, 0.84, 0.62), size_y=1.2, spread=50, spec=0.03, aim=(2.6, 0.5, 0.6))
# мягкая заливка спереди, без теней — лицо машины в финальном ракурсе
area('FrontFill', (-1.4, -5.2, 2.2), 3.0, 200, (1.0, 0.97, 0.93), size_y=1.6, spread=40, spec=0.5, aim=(2.6, 0.0, 0.6), shadow=False)
# свет сопровождения: мягко держит машину читаемой на подходе из глубины
follow = area('Follow', (0, 0, 4.2), 3.0, 0, size_y=6, spread=60, spec=0.15)

# полосы-отражатели над площадкой: дают длинные блики в лаке (камера их не видит)
for i, (x, y) in enumerate([(0.6, -2.4), (2.7, -0.3), (4.8, 1.9)]):
    bpy.ops.mesh.primitive_plane_add(size=1, location=(x, y, 4.4))
    p = bpy.context.active_object
    p.name = f'StripReflector{i}'
    p.scale = (7, 0.26, 1)
    p.rotation_euler = (0, 0, math.radians(-30))
    p.data.materials.append(emission_mat(f'StripV2{i}', (1, 1, 1), 6))
    p.visible_camera = False
    p.visible_shadow = False

# видимые потолочные светильники: ряды линий уходят в глубину зала (дают масштаб и глубину)
ceil_mat = emission_mat('CeilingLamp', (0.86, 0.9, 0.97), 0.05)   # едва заметны: дают глубину, не спорят с заголовком
for cx in (-3.0, 1.2, 5.4, 9.6):
    for cy in range(4, 70, 10):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(cx, cy, 7.2))
        b = bpy.context.active_object
        b.scale = (0.1, 3.2, 0.04)
        b.data.materials.append(ceil_mat)
        b.visible_shadow = False

# фары: свечение и небольшие «лучи» на пол; без ярких белых пятен
hl = bpy.data.materials.get('Headlight')
if hl and hl.use_nodes:
    p = next((n for n in hl.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if p:
        p.inputs['Emission Strength'].default_value = max(p.inputs['Emission Strength'].default_value, 20)
for side in (-0.62, 0.62):
    d = bpy.data.lights.new('HeadbeamV2', 'SPOT')
    d.energy = 35
    d.spot_size = math.radians(55)
    d.spot_blend = 0.85
    d.color = (1.0, 0.95, 0.86)
    d.specular_factor = 0.2
    o = bpy.data.objects.new('HeadbeamV2', d)
    col.objects.link(o)
    o.parent = rig
    o.location = (side, -2.25, 0.62)
    o.rotation_euler = (math.radians(80), 0, math.radians(180))

world = bpy.data.worlds.new('StudioV2')
sc.world = world
world.use_nodes = True
node(world.node_tree, 'BACKGROUND').inputs['Color'].default_value = (0.0025, 0.0028, 0.0034, 1)

# ---------------------------------------------------------------- дым (Mantaflow)
# источники создаются до домена: после появления домена операторы добавления объектов ломают пересчёт сцены
emitters = []
for n, p in REAR.items():
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.3, location=(0, 0, 0))
    em = bpy.context.active_object
    em.name = 'SmokeSource' + n
    em.parent = rig
    # за пятном контакта, чуть наружу: дым срывается с протектора назад и вбок
    em.location = (p.x * 1.1, p.y + 0.25, 0.22)
    em.hide_render = True
    fm = em.modifiers.new('Flow', 'FLUID')
    fm.fluid_type = 'FLOW'
    fs = fm.flow_settings
    fs.flow_type = 'SMOKE'
    fs.flow_behavior = 'INFLOW'
    fs.flow_source = 'MESH'
    fs.surface_distance = 0.6
    fs.smoke_color = (0.7, 0.71, 0.74)
    fs.temperature = 1.4
    fs.use_initial_velocity = True
    fs.velocity_factor = 0.35       # дым частично увлекается движением машины
    fs.velocity_normal = 1.2        # и вырывается наружу от протектора
    for f, a in enumerate(smoke_amount):
        fs.density = 1.0 * a
        fs.keyframe_insert('density', frame=f + 1)
    emitters.append(em)

VDB_DIR = os.path.join(CACHE, quality + '_vdb')
DOMAIN_MIN = Vector((-1.6, -3.2, 0.0))
DOMAIN_MAX = Vector((8.4, 9.8, 3.2))
dom = ds = mod = None
if mode == 'bake':
    # домен нужен только для симуляции; при рендере дым читается из готовой последовательности OpenVDB
    bpy.ops.mesh.primitive_cube_add(size=1, location=(DOMAIN_MIN + DOMAIN_MAX) / 2)
    dom = bpy.context.active_object
    dom.name = 'SmokeDomain'
    dom.scale = DOMAIN_MAX - DOMAIN_MIN
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    mod = dom.modifiers.new('Smoke', 'FLUID')
    mod.fluid_type = 'DOMAIN'
    ds = mod.domain_settings
    ds.domain_type = 'GAS'
    ds.resolution_max = 72 if DRAFT else 150
    ds.use_adaptive_domain = False
    ds.vorticity = 0.3
    ds.alpha = 0.18          # плавучесть от плотности: дым шинный, холодный — поднимается медленно
    ds.beta = 0.35          # подъём от нагрева протектора: клубы встают до 1,5–2 м
    ds.use_dissolve_smoke = True
    ds.dissolve_speed = 110
    ds.use_dissolve_smoke_log = True
    ds.use_collision_border_bottom = True
    for side_flag in ('front', 'back', 'left', 'right', 'top'):
        setattr(ds, f'use_collision_border_{side_flag}', False)
    ds.cache_directory = os.path.join(CACHE, quality)
    ds.cache_type = 'ALL'
    ds.cache_frame_start = 1
    ds.cache_frame_end = FRAMES + 1
    if not DRAFT:
        ds.use_noise = True
        ds.noise_scale = 2
        ds.noise_strength = 0.9

smoke_mat = bpy.data.materials.new('TyreSmoke')
smoke_mat.use_nodes = True
nt = smoke_mat.node_tree
nt.nodes.clear()
out = nt.nodes.new('ShaderNodeOutputMaterial')
vol = nt.nodes.new('ShaderNodeVolumePrincipled')
vol.inputs['Color'].default_value = (0.62, 0.63, 0.66, 1)
vol.inputs['Anisotropy'].default_value = 0.35      # рассеивание вперёд: дым светится на просвет контровых
attr = nt.nodes.new('ShaderNodeAttribute')
attr.attribute_name = 'density'
mul = nt.nodes.new('ShaderNodeMath')
mul.operation = 'MULTIPLY'
mul.inputs[1].default_value = 14.0           # плотность дыма в шейдере (сетка Mantaflow — 0…1)
nt.links.new(attr.outputs['Fac'], mul.inputs[0])
nt.links.new(mul.outputs[0], vol.inputs['Density'])
nt.links.new(vol.outputs[0], out.inputs['Volume'])
if dom:
    dom.data.materials.append(smoke_mat)
elif mode != 'service':   # постер автосервиса — без дыма, кэш симуляции не нужен
    # дым — объект Volume с последовательностью кадров симуляции (fluid_data_####.vdb)
    first = os.path.join(VDB_DIR, 'fluid_data_0001.vdb')
    if not os.path.exists(first):
        raise SystemExit('Нет кэша дыма: сначала blender -b -P tools/blender/render_hero_drift.py -- bake ' + quality)
    vdata = bpy.data.volumes.new('TyreSmokeVDB')
    vdata.filepath = first
    vdata.is_sequence = True
    vdata.frame_start = 1
    vdata.frame_duration = FRAMES + 1
    vdata.sequence_mode = 'CLIP'
    vdata.materials.append(smoke_mat)
    smoke = bpy.data.objects.new('TyreSmoke', vdata)
    col.objects.link(smoke)
    smoke.location = DOMAIN_MIN          # сетки в системе домена: начало — его нижний угол

# ---------------------------------------------------------------- камера
cam_d = bpy.data.cameras.new('CamV2')
cam_d.lens = 35
cam = bpy.data.objects.new('CamV2', cam_d)
col.objects.link(cam)
sc.camera = cam
aim = bpy.data.objects.new('AimV2', None)
col.objects.link(aim)
tr = cam.constraints.new('TRACK_TO')
tr.target = aim
tr.track_axis = 'TRACK_NEGATIVE_Z'
tr.up_axis = 'UP_Y'

# финальная композиция — как в первой версии (вёрстка главной рассчитана на неё)
FINAL_AIM = Vector((0.55, 0.6, 0.62))
CAM_START = Vector((0.6, -11.8, 1.75))
CAM_END = Vector((-1.6, -9.6, 1.42))
if mode in ('still', 'anim'):
    a = None
    for f in range(0, FRAMES + 1):
        x, y, _ = state(f)
        target = Vector((x - 0.9, y, 0.7))
        a = target.copy() if a is None else a + (target - a) * 0.16   # камера следит с небольшой инерцией
        w = smooth((f - 104) / 50)                                   # к концу — фиксированный финальный кадр
        aim.location = a.lerp(FINAL_AIM, w)
        aim.keyframe_insert('location', frame=f + 1)
        k = smooth(f / 151)
        # камера мягко отъезжает влево и чуть опускается, следуя за машиной и открывая место под поиск
        cam.location = CAM_START.lerp(CAM_END, k) + Vector((0.25 * (1 - w) * smooth((x - 2.6) / 4), 0, 0))
        cam.keyframe_insert('location', frame=f + 1)
        follow.location = (x, y, 4.2)
        follow.data.energy = 240 * (1 - smooth((f - 96) / 40))
        follow.keyframe_insert('location', frame=f + 1)
        follow.data.keyframe_insert('energy', frame=f + 1)
    sc.render.resolution_x, sc.render.resolution_y = (960, 540) if DRAFT else (1920, 1080)
elif mode == 'mobile':
    aim.location = (2.62, 0.1, 0.55)
    cam.location = (-0.2, -7.4, 1.45)
    sc.render.resolution_x, sc.render.resolution_y = 1280, 800
elif mode == 'service':
    # Постер автосервиса (виден до загрузки 3D и без WebGL): ракурс совпадает с общим видом 3D-сцены сайта —
    # OVERVIEW в apps/web/src/service3d/config.ts: камера (4.15, 1.6, 4.35) → цель (0, 0.48, 0.1), вертикальный
    # угол 30° (fov камеры R3F относится к высоте области машины, область — 16:10). three.js (x, y, z) → Blender
    # (x, −z, y). На сайте модель стоит в своём исходном начале координат, здесь кузов поднят на −zmin — компенсируем.
    # Машина в финальной позе под верхним софтбоксом (свет студии рассчитан на эту точку), колёса прямо.
    sc.frame_set(FRAMES + 1)
    for n, o in wheels.items():
        o.animation_data_clear()
        loc, rot, scl = rest[n]
        o.matrix_basis = Matrix.Translation(loc) @ rot.to_matrix().to_4x4() @ Matrix.Diagonal((*scl, 1))
    bpy.context.view_layer.update()
    m = rig.matrix_world.copy()
    cam.location = m @ Vector((4.15, -4.35, 1.6 - zmin))
    aim.location = m @ Vector((0.0, -0.1, 0.48 - zmin))
    cam_d.sensor_fit = 'VERTICAL'
    cam_d.angle_y = math.radians(30)
    sc.render.resolution_x, sc.render.resolution_y = 1600, 1000
    # Свет как в 3D-студии сайта (ServiceCar3D.tsx): заполняющий со стороны камеры (directionalLight (5, 2.6, 4))
    # и ряды потолочных линий над машиной, которые отражаются в лаке (окружение makeEnvScene). Всё привязано к ригу,
    # то есть задано в системе машины; полосы камере не видны — только их отражения.
    fill = area('ServiceFill', (0, 0, 0), 3.2, 420, (0.93, 0.95, 1.0), size_y=2.4, spread=70, spec=0.7)
    fill.parent = rig
    fill.location = (5.0, -4.0, 2.6)
    fill_aim = bpy.data.objects.new('ServiceFillAim', None)
    col.objects.link(fill_aim)
    fill_aim.parent = rig
    fill_aim.location = (0.0, 0.0, 0.5)
    fc = fill.constraints.new('TRACK_TO')
    fc.target = fill_aim
    fc.track_axis = 'TRACK_NEGATIVE_Z'
    fc.up_axis = 'UP_Y'
    # верхний свет (directionalLight (0.8, 9, 1.6) в three.js): читаемая крыша и световое пятно на полу под машиной
    top = area('ServiceTop', (0, 0, 0), 6.0, 1400, (1, 1, 1), size_y=6.0, spread=55, spec=0.3)   # узкий раскрыв: дальний пол уходит в темноту, как туман в 3D
    top.parent = rig
    top.location = (0.8, -1.6, 9.0)
    tc = top.constraints.new('TRACK_TO')
    tc.target = fill_aim
    tc.track_axis = 'TRACK_NEGATIVE_Z'
    tc.up_axis = 'UP_Y'
    # сферический зонд вокруг машины: отражения окружения (полосы, софтбокс) в лаке, как PMREM-окружение на сайте;
    # без него скрытые от камеры полосы в экранные отражения Eevee не попадают
    probe = bpy.data.lightprobes.new('ServiceProbe', 'SPHERE')
    probe.influence_distance = 9.0
    probe.falloff = 0.2
    probe.clip_end = 80.0
    po = bpy.data.objects.new('ServiceProbe', probe)
    col.objects.link(po)
    po.parent = rig
    po.location = (0.0, 0.0, 1.0)
    strip_mat = emission_mat('ServiceCeilingStrip', (1, 1, 1), 4.2)
    for i in range(-2, 3):
        bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0, 0))
        p = bpy.context.active_object
        p.name = f'ServiceStrip{i + 2}'
        p.parent = rig
        p.location = (i * 1.9, 0.0, 3.6)
        p.scale = (0.22, 11, 1)
        p.data.materials.append(strip_mat)
        p.visible_camera = False
        p.visible_shadow = False

# ---------------------------------------------------------------- рендер
sc.render.engine = 'BLENDER_EEVEE_NEXT'
ee = sc.eevee
ee.taa_render_samples = 16 if DRAFT else 96
ee.use_raytracing = True
ee.ray_tracing_method = 'SCREEN'
ee.ray_tracing_options.resolution_scale = '2' if DRAFT else '1'
ee.use_shadows = True
ee.volumetric_tile_size = '8' if DRAFT else '4'
ee.volumetric_samples = 48 if DRAFT else 96
ee.volumetric_start = 2.0
ee.volumetric_end = 40.0
ee.use_volumetric_shadows = True
sc.render.use_motion_blur = mode in ('anim', 'still')
sc.render.motion_blur_shutter = 0.5
sc.render.fps = FPS
sc.frame_start, sc.frame_end = 1, FRAMES + 1
sc.view_settings.view_transform = 'AgX'
sc.view_settings.look = 'AgX - Medium High Contrast'
sc.view_settings.exposure = 0.7 if mode == 'service' else 0.55   # постер: ближе к экспозиции 3D-сцены сайта
sc.render.image_settings.file_format = 'PNG'
sc.render.image_settings.color_depth = '8'

if mode == 'log':
    for row in log[::6]:
        print('PHYS', *row)
    raise SystemExit

if mode == 'bake':
    # Кэш Mantaflow живёт, пока домен не пересоздан: при новой настройке домена Blender очищает папку кэша,
    # а домен, созданный скриптом заново, при рендере кэш не видит. Поэтому после симуляции копируем
    # кадры плотности (OpenVDB) в отдельную папку — рендер берёт дым оттуда как объект Volume.
    # fluid.free_all() не вызываем: в фоновом режиме Blender 4.3 на нём аварийно завершается.
    import glob
    import shutil
    import time
    shutil.rmtree(ds.cache_directory, ignore_errors=True)
    os.makedirs(ds.cache_directory, exist_ok=True)
    # Mantaflow кладёт служебный waveletNoiseTile.bin (25 МБ) в текущую папку — уводим его из проекта
    os.chdir(CACHE)
    t0 = time.time()
    with bpy.context.temp_override(active_object=dom, object=dom, selected_objects=[dom]):
        print('BAKE', bpy.ops.fluid.bake_all(), f'{time.time() - t0:.1f}s', flush=True)
    shutil.rmtree(VDB_DIR, ignore_errors=True)
    os.makedirs(VDB_DIR)
    files = sorted(glob.glob(os.path.join(ds.cache_directory, 'data', 'fluid_data_*.vdb')))
    for fp in files:
        shutil.copy2(fp, VDB_DIR)
    print('VDB', len(files), 'frames ->', VDB_DIR, round(sum(os.path.getsize(f) for f in files) / 1e6, 1), 'MB')
    raise SystemExit

if mode == 'anim':
    outdir = os.path.abspath(args[2])
    os.makedirs(outdir, exist_ok=True)
    sc.render.filepath = os.path.join(outdir, 'f_')
    if len(args) > 3:                       # anim draft out/ 100-140 — только часть кадров
        a0, a1 = (int(v) for v in args[3].split('-'))
        sc.frame_start, sc.frame_end = a0, a1
    bpy.ops.render.render(animation=True)
else:
    frame = int(args[2]) if mode == 'still' else FRAMES + 1
    outp = os.path.abspath(args[3] if mode == 'still' else args[2])
    os.makedirs(os.path.dirname(outp), exist_ok=True)
    sc.frame_set(frame)
    sc.render.filepath = outp
    bpy.ops.render.render(write_still=True)
print('RENDER DONE', mode, quality)
