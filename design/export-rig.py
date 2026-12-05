"""Assemble and shade Lumi's mesh, bind the armature, and export animated glTF."""
import collections
import json
import math
import sys

import bpy
from mathutils import Matrix, Vector

source, destination = sys.argv[sys.argv.index("--") + 1 :]
with open(source, encoding="utf-8") as file:
    data = json.load(file)

bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)
up = Matrix.Rotation(math.pi / 2, 4, "X")


def mat(values):
    return Matrix(tuple(tuple(values[column * 4 + row] for column in range(4)) for row in range(4)))


def coord(values):
    return up @ mat(values)


armature = bpy.data.armatures.new("Lumi Joints")
rig = bpy.data.objects.new("Lumi", armature)
rig["equipmentSockets"] = json.dumps(data["sockets"], ensure_ascii=False)
bpy.context.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
rig.select_set(True)
bpy.ops.object.mode_set(mode="EDIT")
rest = {}
for name, joint in data["joints"].items():
    rest[name] = coord(joint["matrix"])
    bone = armature.edit_bones.new(name)
    bone.head = rest[name].translation
    bone.tail = bone.head + Vector((0, 0, 0.16))
    bone.matrix = rest[name]
    bone.length = 0.16
    if joint["parent"]:
        bone.parent = armature.edit_bones[joint["parent"]]
bpy.ops.object.mode_set(mode="OBJECT")

groups = collections.defaultdict(list)
for part in data["parts"]:
    rgb, kind = part["material"]
    groups[(tuple(round(value, 2) for value in rgb), kind)].append(part)

palette = {0: "Ceramic", 1: "Anodized metal", 2: "Smoked glass", 3: "Indicator", 4: "Cyan display"}
for (rgb, kind), parts in groups.items():
    material = bpy.data.materials.new(palette[kind])
    material.use_nodes = True
    material["surfaceKind"] = kind
    shader = material.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*rgb, 1.0)
    shader.inputs["Metallic"].default_value = 0.70 if kind == 1 else 0.10
    shader.inputs["Roughness"].default_value = {0: .32, 1: .27, 2: .13}.get(kind, .42)
    shader.inputs["Coat Weight"].default_value = {0: .46, 1: .22, 2: .78}.get(kind, 0)
    shader.inputs["Coat Roughness"].default_value = .10 if kind == 2 else .21
    if kind == 0 and min(rgb) > .55:
        shader.inputs["Coat Tint"].default_value = (.85, .95, 1, 1)
    if kind >= 3:
        shader.inputs["Emission Color"].default_value = (*rgb, 1.0)
        shader.inputs["Emission Strength"].default_value = 0.65

    vertices, polygons, normals = [], [], []
    bindings = collections.defaultdict(list)
    for part in parts:
        offset = len(vertices)
        placement = coord(part["matrix"])
        normal_transform = placement.to_3x3().inverted().transposed()
        raw = part["mesh"]["vertices"]
        for index in range(0, len(raw), 6):
            bindings[part["joint"]].append(len(vertices))
            vertices.append(placement @ Vector(raw[index:index + 3]))
            normals.append((normal_transform @ Vector(raw[index + 3:index + 6])).normalized())
        indices = part["mesh"]["indices"]
        for i in range(0, len(indices), 3):
            a, b, c = [offset + index for index in indices[i:i + 3]]
            facing = (vertices[b] - vertices[a]).cross(vertices[c] - vertices[a])
            if facing.length_squared < 1e-16:
                continue
            polygons.append((a, c, b) if facing.dot(normals[a] + normals[b] + normals[c]) < 0 else (a, b, c))
    mesh = bpy.data.meshes.new(material.name)
    mesh.from_pydata(vertices, [], polygons)
    mesh.update()
    if hasattr(mesh, "normals_split_custom_set_from_vertices"):
        mesh.normals_split_custom_set_from_vertices(normals)
    model = bpy.data.objects.new(material.name, mesh)
    model.parent = rig
    bpy.context.collection.objects.link(model)
    model.data.materials.append(material)
    for polygon in mesh.polygons:
        polygon.use_smooth = True
    for joint, indices in bindings.items():
        model.vertex_groups.new(name=joint).add(indices, 1.0, "REPLACE")
    modifier = model.modifiers.new("Lumi rig", "ARMATURE")
    modifier.object = rig

bpy.context.scene.render.fps = 18
rig.animation_data_create()
for label, frames in data["animations"].items():
    action = bpy.data.actions.new(label)
    rig.animation_data.action = action
    for i, frame in enumerate(frames, 1):
        for name, values in frame.items():
            pose_bone = rig.pose.bones[name]
            parent = data["joints"][name]["parent"]
            actual = coord(values)
            before = rest[name]
            if parent:
                before = rest[parent].inverted() @ before
                actual = coord(frame[parent]).inverted() @ actual
            loc, rot, scale = (before.inverted() @ actual).decompose()
            pose_bone.rotation_mode = "QUATERNION"
            pose_bone.location = loc
            pose_bone.rotation_quaternion = rot
            pose_bone.scale = scale
            for prop in ("location", "rotation_quaternion", "scale"):
                pose_bone.keyframe_insert(prop, frame=i)
    rig.animation_data.action = None
    track = rig.animation_data.nla_tracks.new()
    track.name = label
    track.strips.new(label, 1, action)

bpy.ops.export_scene.gltf(filepath=destination, export_format="GLB", export_animations=True,
                          export_animation_mode="NLA_TRACKS", export_extras=True, export_yup=True)
