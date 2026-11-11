"""Подготовка модели CarConcept (CC BY 4.0, Darmstadt Graphics Group / Eric Chadwick) для AMAXI.

Что делает (изменения модели — их нужно упоминать в атрибуции):
  1. Убирает товарные знаки Khronos / 3D Commerce:
     - атлас Image_3 (логотип Khronos) заливается его же чёрным фоном;
     - на боковине шины (цвет Image_10 и нормали Image_11) области логотипов выравниваются;
     - удаляются номерной знак (License Plate) и эмблема руля (InteriorSteeringEmblem).
  2. Ставит графитовый вариант окраски (Paint 1/2 Graphite, Interior 3 Graphite) вместо красного
     и добавляет к краске лаковый слой (clearcoat).
  3. Убирает варианты материалов (KHR_materials_variants) — сайту нужен один вид.
  4. Сохраняет .blend для рендера и GLB для сайта.

Запуск:
blender -b -P tools/blender/prep_car.py -- assets-src/3d/CarConcept.glb assets-src/3d/car-amaxi.blend assets-src/3d/car-amaxi.glb
"""
import os
import sys
import bpy
import numpy as np

args = [os.path.abspath(a) for a in sys.argv[sys.argv.index('--') + 1:]]
src, out_blend, out_glb = args
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)


def pixels(img):
    w, h = img.size
    a = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(a)
    return a.reshape(h, w, 4)  # строки снизу вверх


def store(img, a):
    img.pixels.foreach_set(a.ravel())
    img.pack()


def fill_rect(a, x0, y0, x1, y1, rgb):
    """Прямоугольник в координатах картинки (y сверху вниз), как на просмотре PNG."""
    h = a.shape[0]
    a[h - y1:h - y0, x0:x1, 0:3] = rgb


# 1. логотипы
img3 = bpy.data.images['Image_3']
a = pixels(img3)
a[:, :, 0:3] = 0.0
store(img3, a)

img10 = bpy.data.images['Image_10']  # цвет боковины, фон ≈ (30,30,30) в sRGB
a = pixels(img10)
bg = a[a.shape[0] // 2, a.shape[1] // 2, 0:3].copy()
for r in [(0, 340, 110, 660), (945, 420, 1015, 610)]:
    fill_rect(a, *r, bg)
store(img10, a)

img11 = bpy.data.images['Image_11']  # нормали боковины: плоская нормаль (0.5, 0.5, 1)
a = pixels(img11)
flat = np.array([0.5, 0.5, 1.0], dtype=np.float32)
for r in [(18, 355, 95, 648), (950, 428, 1006, 602)]:
    fill_rect(a, *r, flat)
store(img11, a)

for name in ['License Plate', 'InteriorSteeringEmblem']:
    o = bpy.data.objects.get(name)
    if o:
        bpy.data.objects.remove(o, do_unlink=True)

# 2. графитовая окраска
swap = {
    'Paint 1 Carmine': 'Paint 1 Graphite',
    'Paint 2 Carmine': 'Paint 2 Graphite',
    'Interior 3 Carmine': 'Interior 3 Graphite',
}
for o in bpy.data.objects:
    if o.type != 'MESH':
        continue
    for s in o.material_slots:
        if s.material and s.material.name in swap:
            s.material = bpy.data.materials[swap[s.material.name]]

# лак поверх графитового металлика: без него краска в тёмной студии выглядит матовой
for name, rough in (('Paint 1 Graphite', 0.36), ('Paint 2 Graphite', 0.28)):
    m = bpy.data.materials[name]
    p = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    p.inputs['Base Color'].default_value = (0.055, 0.058, 0.064, 1)
    p.inputs['Metallic'].default_value = 0.85
    p.inputs['Roughness'].default_value = rough
    p.inputs['Coat Weight'].default_value = 1.0
    p.inputs['Coat Roughness'].default_value = 0.04

# 3. без вариантов материалов
sc = bpy.context.scene
if 'gltf2_KHR_materials_variants_variants' in sc:
    del sc['gltf2_KHR_materials_variants_variants']
for o in bpy.data.objects:
    if o.type == 'MESH' and hasattr(o.data, 'gltf2_variant_mesh_data'):
        o.data.gltf2_variant_mesh_data.clear()
for m in list(bpy.data.materials):
    if m.users == 0:
        bpy.data.materials.remove(m)

# 4. сохранение
bpy.ops.wm.save_as_mainfile(filepath=out_blend, compress=True)
bpy.ops.export_scene.gltf(
    filepath=out_glb, export_format='GLB', use_selection=False,
    export_apply=True, export_yup=True, export_image_format='AUTO',
    export_cameras=False, export_lights=False, export_animations=False,
)
print('PREP DONE', out_blend, os.path.getsize(out_glb))
