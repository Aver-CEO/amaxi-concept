"""Сохраняет текстуры модели в PNG для просмотра (поиск логотипов). Запуск:
blender -b -P tools/blender/dump_textures.py -- assets-src/3d/CarConcept.glb assets-src/render/textures
"""
import os
import sys
import bpy

args = sys.argv[sys.argv.index('--') + 1:]
src, out = os.path.abspath(args[0]), os.path.abspath(args[1])
os.makedirs(out, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
for img in bpy.data.images:
    if img.size[0] == 0:
        continue
    users = [m.name for m in bpy.data.materials if m.use_nodes and any(n.type == 'TEX_IMAGE' and n.image == img for n in m.node_tree.nodes)]
    sockets = set()
    for m in bpy.data.materials:
        if not m.use_nodes:
            continue
        for n in m.node_tree.nodes:
            if n.type == 'TEX_IMAGE' and n.image == img:
                for l in n.outputs[0].links:
                    sockets.add(l.to_node.type + ':' + l.to_socket.name)
    path = os.path.join(out, img.name + '.png')
    img.filepath_raw = path
    img.file_format = 'PNG'
    img.save()
    print('TEX', img.name, tuple(img.size), users, sorted(sockets))
