import bpy
import sys
from mathutils import Vector

asset, output, view = sys.argv[sys.argv.index('--')+1:]
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=asset)
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.device='CPU'
scene.cycles.samples=18
scene.cycles.use_denoising=True
scene.render.resolution_x=560
scene.render.resolution_y=620
scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
scene.render.filepath=output
scene.view_settings.view_transform='AgX'
scene.world.use_nodes=True
scene.world.node_tree.nodes.get('Background').inputs[0].default_value=(.085,.13,.24,1)
scene.world.node_tree.nodes.get('Background').inputs[1].default_value=.5

def aim(obj,point):
    obj.rotation_euler=(Vector(point)-obj.location).to_track_quat('-Z','Y').to_euler()

cam=bpy.data.cameras.new('Portrait')
camera=bpy.data.objects.new('Portrait',cam)
scene.collection.objects.link(camera)
camera.location={
    'front': (.65,-7.2,1.0), 'side': (7.2,-.15,1.0), 'back': (-1.55,7.2,1.1),
    'happy': (1.7,-7.2,1.4), 'curious': (-1.5,-7.2,1.25), 'motion': (2.,-7.2,1.3),
    'fallback': (.65,-7.2,1.0)
}[view]
aim(camera,(0,0,.10))
cam.type='ORTHO'
cam.ortho_scale=3.42
scene.camera=camera
for name,location,energy,color,size in [
    ('Pearl',(-3.1,-4.2,5),490,(.80,.90,1),4),
    ('Solar',(4.1,-1.7,2.4),410,(1,.73,.53),3.3),
    ('Blue rim',(-.1,3.2,3.7),530,(.40,.65,1),2.8),
    ('Fill',(0,-4,-.5),28,(.47,.78,1),2)
]:
    light=bpy.data.lights.new(name,'AREA')
    light.energy=energy
    light.color=color
    light.shape='DISK'
    light.size=size
    obj=bpy.data.objects.new(name,light)
    scene.collection.objects.link(obj)
    obj.location=location
    aim(obj,(0,0,.15))
for obj in scene.objects:
    if obj.type=='ARMATURE' and obj.animation_data:
        for track in obj.animation_data.nla_tracks:
            track.mute = view != 'motion' or track.name != 'Flight'
if view == 'fallback':
    scene.render.film_transparent=True
    scene.render.resolution_x=340
    scene.render.resolution_y=365
else:
    bpy.ops.mesh.primitive_plane_add(size=200, location=(0,0,-1.36))
    floor=bpy.context.object
    mat=bpy.data.materials.new('Indigo stage')
    mat.diffuse_color=(.036,.052,.10,1)
    floor.data.materials.append(mat)
if view == 'motion':
    scene.render.resolution_x=340
    scene.render.resolution_y=378
    scene.cycles.samples=8
    for frame in range(1, 31, 3):
        scene.frame_set(frame)
        scene.render.filepath=f'{output}/{frame:03}.png'
        bpy.ops.render.render(write_still=True)
else:
    scene.frame_set(1)
    bpy.ops.render.render(write_still=True)
