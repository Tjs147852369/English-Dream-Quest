const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const {decodeAtlas}=require('../worlds/cabin/atlas')
const {createPlanets}=require('../lib/planets')
const {safeInsets}=require('../lib/interface')

const root=path.join(__dirname,'..')
const read=file=>fs.readFileSync(path.join(root,file),'utf8')
const ids=['animals','food','rainbow','numbers','stories','letters','daily']
const atlas=decodeAtlas(value=>new Uint8Array(Buffer.from(value,'base64')))

test('seven GLBs export distinct body geometry, animated props and matching map thumbnails',()=>{
  assert.deepEqual(Object.keys(atlas).sort(),ids.slice().sort())
  for(const id of ids){
    const glb=fs.readFileSync(path.join(root,'design/planets',id+'.glb'))
    assert.equal(glb.toString('ascii',0,4),'glTF')
    const manifest=JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12)))
    assert.equal(manifest.meshes.length,2,id)
    for(const batch of Object.values(atlas[id])){
      assert.ok(batch.indices.length>=3,id)
      assert.equal(batch.indices.length%3,0,id)
      assert.ok(batch.vertices.every(Number.isFinite),id)
      assert.ok(batch.indices.every(index=>index<batch.vertices.length/9),id)
    }
    assert.ok(fs.existsSync(path.join(root,'assets/planets',id+'.png')),id)
  }
  assert.equal(new Set(ids.map(id=>atlas[id].body.indices.length)).size,ids.length)
})

test('a failed GPU upload keeps all starter planets and releases partially uploaded clay models',()=>{
  const active=new Set()
  let attempt=0, failAt=10
  const map=createPlanets(data=>{
    if(++attempt===failAt)throw Error('GPU error')
    const handle={count:data.indices.length}
    active.add(handle)
    return handle
  },handle=>active.delete(handle))
  const fallback=map.items.map(item=>item.mesh)
  assert.throws(()=>map.useClay(atlas),/GPU error/)
  assert.deepEqual(map.items.map(item=>item.mesh),fallback)
  assert.equal(active.size,7)
  failAt=-1
  map.useClay(atlas)
  assert.ok(map.items.every(item=>item.clay && item.motion))
  assert.equal(active.size,14)
  map.dispose()
  assert.equal(active.size,0)
})

test('all redesigned surfaces use the shared close action and playground bitmap files exist',()=>{
  const app=JSON.parse(read('app.json'))
  assert.equal(app.usingComponents['close-button'],'/components/close-button/index')
  for(const file of ['pages/dream','pages/play','pages/parents','learning/planet','learning/forest','speech/station','worlds/cabin']){
    assert.match(read(file+'/index.wxml'),/<close-button\b[^>]*bind:close=/,file)
  }
  assert.match(read('lib/course/course.wxml'),/<close-button\b[^>]*bind:close=/)
  for(const icon of read('pages/play/index.wxml').matchAll(/src="\/(assets\/playground\/[^"]+)"/g)){
    assert.ok(fs.existsSync(path.join(root,icon[1])),icon[1])
  }
  assert.deepEqual(safeInsets({
    getWindowInfo:()=>({screenHeight:840,safeArea:{bottom:815}}),
    getMenuButtonBoundingClientRect:()=>({height:32,bottom:62})
  }),{top:71,bottom:25})
})
