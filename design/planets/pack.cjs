/* Extract vertex-coloured meshes from the Blender GLBs into the map's compact subpackage. */
const fs=require('node:fs')
const path=require('node:path')
const {deflateSync}=require('node:zlib')
const [source,output]=process.argv.slice(2)
const ids=['animals','food','rainbow','numbers','stories','letters','daily']

function batches(id) {
  const file=fs.readFileSync(path.join(source,id+'.glb'))
  const end=20+file.readUInt32LE(12)
  const gltf=JSON.parse(file.subarray(20,end))
  const bin=end+8
  const result={}
  function read(index,components) {
    const a=gltf.accessors[index], v=gltf.bufferViews[a.bufferView]
    const isIndex=a.type==='SCALAR'
    if(a.componentType!==(isIndex?5123:5126)||v.byteStride)throw Error('Unsupported Blender accessor in '+id)
    const start=bin+(v.byteOffset||0)+(a.byteOffset||0)
    return {count:a.count,get:(row,col=0)=>isIndex ? file.readUInt16LE(start+row*2) : file.readFloatLE(start+(row*components+col)*4)}
  }
  for(const node of gltf.nodes) {
    if(node.mesh===undefined)continue
    if(node.matrix||node.translation||node.scale||node.rotation)throw Error('Apply Blender transforms first')
    const primitive=gltf.meshes[node.mesh].primitives[0], {POSITION,NORMAL,COLOR_0}=primitive.attributes
    const vertices=read(POSITION,3), normals=read(NORMAL,3), color=read(COLOR_0,3), triangles=read(primitive.indices,1)
    if(vertices.count>=65536||vertices.count!==normals.count||vertices.count!==color.count)throw Error('Invalid geometry '+id)
    const data=Buffer.alloc(8+vertices.count*12+triangles.count*2)
    data.writeUInt32LE(vertices.count);data.writeUInt32LE(triangles.count,4)
    for(let i=0;i<vertices.count;i++) {
      const at=8+i*12
      for(let j=0;j<3;j++) {
        const p=vertices.get(i,j)
        if(Math.abs(p)>2)throw Error('Position exceeds clay map format')
        data.writeInt16LE(Math.round(p*16383),at+j*2)
        data.writeInt8(Math.round(Math.max(-1,Math.min(1,normals.get(i,j)))*127),at+6+j)
        const raw=Math.min(1,Math.max(0,color.get(i,j)))
        const srgb=raw<=.0031308 ? 12.92*raw : 1.055*Math.pow(raw,1/2.4)-.055
        data[at+9+j]=Math.round(srgb*255)
      }
    }
    let previous=0
    for(let i=0;i<triangles.count;i++){
      const next=triangles.get(i)
      data.writeUInt16LE((next-previous)&65535,8+vertices.count*12+i*2)
      previous=next
    }
    result[node.name==='Diorama'?'body':'motion']=deflateSync(data,{level:9}).toString('base64')
    console.log(id,node.name,triangles.count/3+' tris', result[node.name==='Diorama'?'body':'motion'].length+' bytes')
  }
  return result
}
fs.writeFileSync(output,'// Generated from Blender GLBs by design/planets/pack.cjs.\nmodule.exports='+JSON.stringify(Object.fromEntries(ids.map(id=>[id,batches(id)])),null,2)+'\n')
