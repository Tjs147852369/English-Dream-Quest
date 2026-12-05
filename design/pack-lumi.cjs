/* Quantize the mobile Blender export without changing bind poses or vertex positions. */
const fs = require('node:fs')
const [input, output] = process.argv.slice(2)
const source = fs.readFileSync(input)
const jsonEnd = 20 + source.readUInt32LE(12)
const gltf = JSON.parse(source.toString('utf8', 20, jsonEnd))
const bin = source.subarray(jsonEnd + 8)
const normals = new Set(), weights = new Set()
for (const mesh of gltf.meshes) {
  for (const {attributes} of mesh.primitives) {
    normals.add(attributes.NORMAL)
    weights.add(attributes.WEIGHTS_0)
  }
}
const quantized = new Map()
for (const [indices, signed] of [[normals, true], [weights, false]]) {
  for (const index of indices) {
    const accessor = gltf.accessors[index]
    const view = gltf.bufferViews[accessor.bufferView]
    if (accessor.componentType !== 5126 || accessor.byteOffset || view.byteStride) throw Error('Unexpected Blender layout')
    const bytes = Buffer.alloc(accessor.count * 4)
    for (let row = 0; row < accessor.count; row++) {
      for (let col = 0; col < (signed ? 3 : 4); col++) {
        const src = view.byteOffset + (row * (signed ? 3 : 4) + col) * 4
        const value = bin.readFloatLE(src)
        if (signed) bytes.writeInt8(Math.round(Math.max(-1, Math.min(1, value)) * 127), row * 4 + col)
        else bytes[row * 4 + col] = Math.round(Math.max(0, Math.min(1, value)) * 255)
      }
    }
    accessor.componentType = signed ? 5120 : 5121
    accessor.normalized = true
    if (signed) view.byteStride = 4
    quantized.set(accessor.bufferView, bytes)
  }
}
let offset = 0
const chunks = []
gltf.bufferViews.forEach((view, index) => {
  const data = quantized.get(index) || bin.subarray(view.byteOffset, view.byteOffset + view.byteLength)
  view.byteOffset = offset
  view.byteLength = data.length
  const padding = (4 - data.length % 4) % 4
  chunks.push(data, Buffer.alloc(padding))
  offset += data.length + padding
})
gltf.buffers[0].byteLength = offset
gltf.extensionsUsed = [...gltf.extensionsUsed, 'KHR_mesh_quantization']
gltf.extensionsRequired = ['KHR_mesh_quantization']
const json = Buffer.from(JSON.stringify(gltf))
const padding = Buffer.alloc((4 - json.length % 4) % 4, 32)
const header = Buffer.alloc(20)
header.write('glTF')
header.writeUInt32LE(2, 4)
header.writeUInt32LE(28 + json.length + padding.length + offset, 8)
header.writeUInt32LE(json.length + padding.length, 12)
header.write('JSON', 16)
const dataHeader = Buffer.alloc(8)
dataHeader.writeUInt32LE(offset)
dataHeader.write('BIN', 4)
const asset = Buffer.concat([header, json, padding, dataHeader, ...chunks])
fs.writeFileSync(output, '// Generated from Blender by design/pack-lumi.cjs.\nmodule.exports = '+JSON.stringify(asset.toString('base64'))+'\n')
console.log(asset.length + ' GLB bytes')
