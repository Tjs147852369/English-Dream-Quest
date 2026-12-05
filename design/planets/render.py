"""Render front, three-quarter, side and back from the exported mobile source GLB."""
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

FILE, FOLDER, MODE=sys.argv[sys.argv.index('--')+1:]
folder=Path(FOLDER)
folder.mkdir(parents=True,exist_ok=True)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=FILE)
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=20
scene.cycles.use_denoising=True
scene.render.resolution_x=430
scene.render.resolution_y=430
scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
scene.render.film_transparent=True
scene.view_settings.view_transform='AgX'
scene.world.use_nodes=True
back=scene.world.node_tree.nodes.get('Background')
back.inputs[0].default_value=(.32,.44,.61,1)
back.inputs[1].default_value=.62
camera=bpy.data.objects.new('Collectible portrait',bpy.data.cameras.new('Collectible portrait'))
scene.collection.objects.link(camera)
camera.data.type='ORTHO';camera.data.ortho_scale=2.85
scene.camera=camera
target=Vector((0,0,.13))
def aim(obj,at=target):
    obj.rotation_euler=(at-obj.location).to_track_quat('-Z','Y').to_euler()
for name,position,watt,tint,size in (
    ('Window',(-3,-4,6),580,(1,.85,.72),4),
    ('Sky card',(3,-1,4),220,(.55,.78,1),4),
    ('Rim',(-1,4,4.6),410,(.81,.72,1),3)):
    data=bpy.data.lights.new(name,'AREA');data.energy=watt;data.color=tint;data.shape='DISK';data.size=size
    lamp=bpy.data.objects.new(name,data);scene.collection.objects.link(lamp);lamp.location=position;aim(lamp)
angles=[('front',.12),('side',1.62),('back',3.24)] if MODE=='all' else [('front',.12)]
for label,a in angles:
    camera.location=(math.sin(a)*5.6,-math.cos(a)*5.6,3.30);aim(camera)
    scene.render.filepath=str(folder/(Path(FILE).stem+'-'+label+'.png'))
    bpy.ops.render.render(write_still=True)
