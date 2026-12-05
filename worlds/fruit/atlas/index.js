const {inflate}=require('./inflate')
const data=require('./data')

// The build step packs mesh vertices and delta-coded triangle indices from the checked-in GLBs.
function decode(base64, fromBase64) {
  const raw=inflate(new Uint8Array(fromBase64(base64)))
  const view=new DataView(raw.buffer,raw.byteOffset,raw.byteLength)
  const count=view.getUint32(0,true), indexCount=view.getUint32(4,true)
  if(count>65535 || 8+count*12+indexCount*2!==raw.byteLength || indexCount%3)throw Error('Invalid clay mesh')
  const vertices=new Float32Array(count*9),indices=new Uint16Array(indexCount)
  for(let v=0;v<count;v++){
    const packed=8+v*12, out=v*9
    for(let p=0;p<3;p++){
      vertices[out+p]=view.getInt16(packed+p*2,true)/16383
      vertices[out+3+p]=view.getInt8(packed+6+p)/127
      vertices[out+6+p]=raw[packed+9+p]/255
    }
  }
  let previous=0
  for(let i=0;i<indexCount;i++){
    previous=(previous+view.getUint16(8+count*12+i*2,true))&65535
    if(previous>=count)throw Error('Invalid clay mesh index')
    indices[i]=previous
  }
  return {vertices,indices}
}
function decodeAtlas(fromBase64){
  return Object.fromEntries(Object.entries(data).map(([id,{body,motion}])=>
    [id,{body:decode(body,fromBase64),motion:motion?decode(motion,fromBase64):null}]))
}
module.exports={decodeAtlas}
