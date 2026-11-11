"""Технический перечень мешей подготовленной модели + крупные планы спорных узлов.
Запуск: blender -b -P tools/blender/mesh_inventory.py -- assets-src/render/inventory
Печатает строки INV (имя, родитель, треугольники, габариты в мм, материалы) и рендерит крупные планы:
колесо (с отодвинутыми шиной и диском), подкапотное пространство (с открытым капотом), низ кузова.
"""
import math
import os
import sys

import bpy
from mathutils import Vector

out = os.path.abspath(sys.argv[sys.argv.index('--') + 1])
os.makedirs(out, exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=os.path.abspath('assets-src/3d/car-amaxi.blend'))
sc = bpy.context.scene
dg = bpy.context.evaluated_depsgraph_get()

for o in sorted(bpy.data.objects, key=lambda o: o.name):
    if o.type not in ('MESH', 'EMPTY'):
        continue
    if o.type == 'MESH':
        ev = o.evaluated_get(dg)
        tris = sum(len(p.vertices) - 2 for p in ev.data.polygons)
        pts = [ev.matrix_world @ v.co for v in ev.data.vertices]
        mn = Vector(map(min, *[(p.x, p.y, p.z) for p in pts])) if pts else Vector()
        mx = Vector(map(max, *[(p.x, p.y, p.z) for p in pts])) if pts else Vector()
        size = tuple(round((mx[i] - mn[i]) * 1000) for i in range(3))
        mats = ','.join(s.material.name for s in o.material_slots if s.material)
    else:
        tris, size, mats = 0, (0, 0, 0), ''
    print(f'INV|{o.name}|{o.parent.name if o.parent else "-"}|{o.type}|{tris}|{size[0]}x{size[1]}x{size[2]}|{mats}')

# --- крупные планы -------------------------------------------------------------
cam_d = bpy.data.cameras.new('C'); cam_d.lens = 50
cam = bpy.data.objects.new('C', cam_d); sc.collection.objects.link(cam); sc.camera = cam
aim = bpy.data.objects.new('A', None); sc.collection.objects.link(aim)
t = cam.constraints.new('TRACK_TO'); t.target = aim; t.track_axis = 'TRACK_NEGATIVE_Z'; t.up_axis = 'UP_Y'
sun = bpy.data.lights.new('S', 'SUN'); sun.energy = 3; so = bpy.data.objects.new('S', sun); sc.collection.objects.link(so)
so.rotation_euler = (math.radians(50), 0, math.radians(30))
world = bpy.data.worlds.new('W'); sc.world = world; world.use_nodes = True
bg = next(n for n in world.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (0.25, 0.27, 0.3, 1)
sc.render.engine = 'BLENDER_EEVEE_NEXT'; sc.eevee.taa_render_samples = 16
sc.render.resolution_x, sc.render.resolution_y = 1000, 700
sc.view_settings.view_transform = 'AgX'


def shot(name, cam_loc, aim_loc):
    cam.location = cam_loc; aim.location = aim_loc
    sc.render.filepath = os.path.join(out, name + '.png')
    bpy.ops.render.render(write_still=True)


# колесо: шина и диск отодвинуты наружу — что остаётся на ступице
for n in ('Mesh_89', 'WheelFrontLRim'):
    bpy.data.objects[n].location.x += 0.7
shot('wheel_open', (2.6, -2.2, 0.55), (1.1, -1.48, 0.38))
shot('wheel_behind', (2.2, -0.6, 0.5), (0.95, -1.48, 0.38))
for n in ('Mesh_89', 'WheelFrontLRim'):
    bpy.data.objects[n].location.x -= 0.7

# капот: открыть сильно и посмотреть, что под ним
hood = bpy.data.objects['BodyHood']
hood.rotation_euler.rotate_axis('X', math.radians(-60))
shot('hood_open', (1.8, -4.6, 2.2), (0, -1.9, 0.4))
print('INVENTORY DONE')
