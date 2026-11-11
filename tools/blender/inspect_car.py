"""Осмотр исходной модели: иерархия, размеры, материалы, текстуры. Запуск:
blender -b -P tools/blender/inspect_car.py -- assets-src/3d/CarConcept.glb
"""
import sys
import bpy
from mathutils import Vector

src = sys.argv[sys.argv.index('--') + 1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)

objs = list(bpy.context.scene.objects)
mn = Vector((1e9, 1e9, 1e9)); mx = Vector((-1e9, -1e9, -1e9))
for o in objs:
    if o.type != 'MESH':
        continue
    for c in o.bound_box:
        w = o.matrix_world @ Vector(c)
        mn = Vector(map(min, mn, w)); mx = Vector(map(max, mx, w))
print('BBOX min', tuple(round(v, 3) for v in mn), 'max', tuple(round(v, 3) for v in mx))

def tree(o, d=0):
    loc = tuple(round(v, 3) for v in o.matrix_world.translation)
    mats = [s.material.name for s in o.material_slots if s.material] if o.type == 'MESH' else []
    tris = sum(len(p.vertices) - 2 for p in o.data.polygons) if o.type == 'MESH' else 0
    print('  ' * d + f'{o.name} [{o.type}] at {loc} tris={tris} mats={mats}')
    for c in o.children:
        tree(c, d + 1)

for o in objs:
    if o.parent is None:
        tree(o)

print('MATERIALS')
for m in bpy.data.materials:
    imgs = []
    if m.use_nodes:
        for n in m.node_tree.nodes:
            if n.type == 'TEX_IMAGE' and n.image:
                imgs.append(f'{n.image.name} {n.image.size[0]}x{n.image.size[1]}')
    print(' ', m.name, 'users', m.users, imgs)
print('IMAGES', [(i.name, tuple(i.size)) for i in bpy.data.images])
print('SCENE props', {k: str(v)[:200] for k, v in bpy.context.scene.items()})
