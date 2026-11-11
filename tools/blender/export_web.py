"""Веб-версия модели для страницы «Автосервис»: Draco-сжатие геометрии, текстуры JPEG не больше 1024 px.
Запуск: blender -b -P tools/blender/export_web.py -- apps/web/public/models/service-car.glb
"""
import os
import sys
import bpy

out = os.path.abspath(sys.argv[sys.argv.index('--') + 1])
bpy.ops.wm.open_mainfile(filepath=os.path.abspath('assets-src/3d/car-amaxi.blend'))

for img in bpy.data.images:
    w, h = img.size
    if max(w, h) > 1024:
        k = 1024 / max(w, h)
        img.scale(int(w * k), int(h * k))
        img.pack()   # после масштабирования изображение нужно перепаковать, иначе экспорт не сохранит его

bpy.ops.export_scene.gltf(
    filepath=out, export_format='GLB', use_selection=False, export_apply=True, export_yup=True,
    export_image_format='JPEG', export_image_quality=82,   # WEBP-экспорт Blender 4.3 падает на служебных копиях текстур
    export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7,
    export_draco_position_quantization=14, export_draco_normal_quantization=10, export_draco_texcoord_quantization=12,
    export_cameras=False, export_lights=False, export_animations=False,
)
print('WEB GLB', out, os.path.getsize(out))
