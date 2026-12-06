const jointNames = ['Body', 'Head', 'Antenna', 'Hip.L', 'Foot.L', 'Hip.R', 'Foot.R',
  'Jet.L', 'Jet.R', 'Shoulder.L', 'Wrist.L', 'Shoulder.R', 'Wrist.R']

// Reads the single, bundled Blender skin. No assets are resolved from network URLs.
function readSkin(buffer) {
  const view = new DataView(buffer)
  if (view.getUint32(0, true) !== 0x46546c67 || view.getUint32(4, true) !== 2 ||
      view.getUint32(8, true) !== view.byteLength || view.getUint32(16, true) !== 0x4e4f534a) {
    throw Error('Invalid Lumi GLB header')
  }
  const jsonEnd = 20 + view.getUint32(12, true)
  const bytes = new Uint8Array(buffer, 20, jsonEnd - 20)
  let json = ''
  for (let offset = 0; offset < bytes.length; offset += 2048) {
    json += String.fromCharCode(...bytes.subarray(offset, offset + 2048))
  }
  const gltf = JSON.parse(json)
  const bin = jsonEnd + 8
  if (view.getUint32(jsonEnd + 4, true) !== 0x004e4942 || bin + view.getUint32(jsonEnd, true) !== view.byteLength ||
      gltf.buffers.length !== 1 || gltf.buffers[0].uri || gltf.skins.length !== 1) {
    throw Error('Unexpected Lumi GLB layout')
  }

  function accessor(index, type, componentType, size) {
    const item = gltf.accessors[index]
    const slice = gltf.bufferViews[item.bufferView]
    const offset = (item.byteOffset || 0) + (slice.byteOffset || 0)
    const stride = slice.byteStride || size
    if (item.type !== type || item.componentType !== componentType || slice.buffer !== 0 ||
        item.sparse || !item.count || stride < size ||
        bin + offset + ((item.count - 1) * stride + size) > view.byteLength) {
      throw Error('Unexpected Lumi skin accessor')
    }
    return { offset: bin + offset, stride, count: item.count }
  }

  const skin = gltf.skins[0]
  const joints = skin.joints.map(index => gltf.nodes[index].name)
  const binds = accessor(skin.inverseBindMatrices, 'MAT4', 5126, 64)
  if (binds.count !== jointNames.length || new Set(joints).size !== jointNames.length ||
      jointNames.some(name => !joints.includes(name))) throw Error('Unexpected Lumi skeleton')
  const inverse = joints.map((_, i) => new Float32Array(buffer, binds.offset + i * binds.stride, 16))
  const meshes = gltf.meshes.flatMap(mesh => mesh.primitives.map(primitive => {
    const {POSITION, NORMAL, JOINTS_0, WEIGHTS_0} = primitive.attributes
    const pos = accessor(POSITION, 'VEC3', 5126, 12)
    const norm = accessor(NORMAL, 'VEC3', 5120, 3)
    const bone = accessor(JOINTS_0, 'VEC4', 5121, 4)
    const weight = accessor(WEIGHTS_0, 'VEC4', 5121, 4)
    const indices = accessor(primitive.indices, 'SCALAR', 5123, 2)
    if (pos.count !== norm.count || pos.count !== bone.count || pos.count !== weight.count || indices.count % 3) {
      throw Error('Unexpected Lumi skin geometry')
    }
    // Lumi uses one rigid mechanical joint per vertex. Reject other exports for this renderer.
    const vertices = new Float32Array(pos.count * 7)
    for (let i = 0; i < pos.count; i++) {
      const joint = view.getUint8(bone.offset + i * bone.stride)
      if (joint >= joints.length || view.getUint8(weight.offset + i * weight.stride) !== 255) throw Error('Invalid Lumi joint weight')
      for (let j = 0; j < 3; j++) {
        vertices[i * 7 + j] = view.getFloat32(pos.offset + i * pos.stride + j * 4, true)
        vertices[i * 7 + 3 + j] = view.getInt8(norm.offset + i * norm.stride + j) / 127
      }
      vertices[i * 7 + 6] = joint
    }
    const material = gltf.materials[primitive.material]
    return {
      vertices,
      indices: new Uint16Array(buffer, indices.offset, indices.count),
      material: [material.pbrMetallicRoughness.baseColorFactor.slice(0, 3), material.extras.surfaceKind]
    }
  }))
  return { joints, inverse, meshes }
}

function jointPalette(skin, transforms, palette = new Float32Array(skin.joints.length * 16)) {
  for (let index=0;index<skin.joints.length;index++) {
    const a=transforms[skin.joints[index]], b=skin.inverse[index], offset=index*16
    for (let col=0;col<16;col+=4) {
      for (let row=0;row<4;row++) {
        palette[offset+col+row]=a[row]*b[col]+a[row+4]*b[col+1]+a[row+8]*b[col+2]+a[row+12]*b[col+3]
      }
    }
  }
  return palette
}

const skinVertex = `
attribute vec3 aPosition;
attribute vec3 aNormal;
attribute float aJoint;
uniform mat4 uJoints[${jointNames.length}];
uniform mat4 uCamera;
uniform mat4 uPanelBind;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vLocal;
void main() {
  mat4 bone = uJoints[int(aJoint)];
  vec4 world = bone * vec4(aPosition, 1.);
  vWorld = world.xyz;
  vNormal = normalize(mat3(bone) * aNormal);
  vLocal = (uPanelBind * vec4(aPosition, 1.)).xyz;
  gl_Position = uCamera * world;
}
`

module.exports = {readSkin, jointPalette, skinVertex}
