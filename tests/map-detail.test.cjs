const assert = require('node:assert/strict')
const {test} = require('node:test')
const {worlds} = require('../lib/worlds')
const audio = require('../lib/audio')

let dream
global.Page = definition => { dream = definition }
require('../pages/dream/index')
delete global.Page

test('all six planet sheets close idempotently and block picks without blocking drag', t => {
  t.mock.method(audio, 'music', () => {})
  t.mock.method(audio, 'sound', () => {})
  const events = []
  let restoring = false
  const scene = {
    focus(id) { events.push(id); restoring = !id },
    cancelOrbit() { events.push('cancel') },
    startOrbit() { events.push('start') },
    moveOrbit(_points, _now, dragStart) { events.push('drag'); dragStart() },
    endOrbit(remaining) { return remaining === 0 },
    isMapRestoring() { return restoring },
    pick() { events.push('pick'); return 'animals' }
  }
  const page = {...dream, scene, isMap:true, data:{...dream.data,panel:'explore'},
    setData(patch) { Object.assign(this.data,patch) },
    layoutScene() { assert.fail('A detail transition must not resize the canvas') }}
  const touch = {touches:[{clientX:120,clientY:120}]}
  const lift = {changedTouches:touch.touches,touches:[]}
  for (const {id} of worlds) {
    events.length = 0
    page.selectPlanet(id)
    assert.equal(page.data.target.id,id)
    page.resetFocus()
    page.resetFocus()
    assert.equal(page.data.target,null)
    assert.equal(page.data.panel,'explore')
    page.selectPlanet('animals')
    page.mapStart(touch)
    page.mapMove(touch)
    restoring = false
    page.mapEnd(lift)
    assert.deepEqual(events,[id,'cancel','','start','drag'])
  }
  page.mapStart(touch)
  page.mapEnd(lift)
  assert.equal(page.data.target.id,'animals')
  assert(events.includes('pick'))
})

test('a map drag can dismiss the details without cancelling the active touch session', t => {
  t.mock.method(audio, 'music', () => {})
  t.mock.method(audio, 'sound', () => {})
  const page = {...dream, isMap:true, data:{...dream.data,panel:'explore'},
    setData(patch) { Object.assign(this.data,patch) },
    scene:{
      isMapRestoring:()=>false, startOrbit(){}, focus(){},
      moveOrbit(_points, _now, dragStart){ dragStart() },
      cancelOrbit(){ assert.fail('A drag must remain in progress') }
    }}
  const touch = {touches:[{clientX:120,clientY:120}]}
  page.selectPlanet('daily')
  page.mapStart(touch)
  page.mapMove(touch)
  assert.equal(page.data.target,null)
})

test('map recovery interrupts focus, clears the halo and preserves the orbit through repeated closes', async t => {
  const planets = require('../lib/planets')
  const base64 = string => Uint8Array.from(Buffer.from(string,'base64')).buffer
  const {decodeAtlas} = require('../worlds/fruit/atlas/index')
  t.mock.method(planets,'clayAtlas',async () => decodeAtlas(base64))
  const sceneModule = require.resolve('../lib/scene')
  delete require.cache[sceneModule]
  t.after(() => { delete require.cache[sceneModule] })
  const {createScene} = require(sceneModule)
  let callback, clock = 0
  const eyes = [], halos = [], uniforms = {
    getUniformLocation:(_,name)=>name,
    uniform3fv:(uniform,value)=>{ if(uniform==='uEye') eyes.push([...value]) },
    uniform3f:(uniform,...values)=>{ if(uniform==='uHalo') halos.push(values) },
    createBuffer:()=>({}), createShader:()=>({}), createProgram:()=>({}),
    drawingBufferWidth:0, drawingBufferHeight:0, getParameter:()=>null, getAttribLocation:()=>1,
    getShaderParameter:()=>true, getProgramParameter:()=>true
  }
  const canvas = {
    getContext:()=>new Proxy(uniforms,{get:(obj,key)=>obj[key] ?? (()=>{})}),
    requestAnimationFrame(fn){callback=fn;return 1}, cancelAnimationFrame(){}
  }
  const renderer = createScene(canvas)
  t.after(()=>renderer.dispose())
  renderer.configure({quality:'low'})
  renderer.resize(402,874,2,{origin:420,span:260,clip:{top:140,bottom:157}})
  await renderer.map()
  renderer.resume()
  const frame = () => {
    eyes.length = 0
    callback(clock += 1000/30)
    return eyes[0]
  }
  frame()
  renderer.startOrbit([{x:150,y:250},{x:220,y:250}],0)
  renderer.moveOrbit([{x:135,y:250},{x:235,y:250}],33,()=>{})
  renderer.endOrbit(0,66)
  for(let i=0;i<25;i++) frame()
  const panorama = frame()
  const {camera:orbit,surfaceResizes} = renderer.diagnostics()
  for (const {id} of worlds) {
    renderer.focus(id)
    frame()
    const focusing = frame()
    assert.notDeepEqual(focusing,panorama)
    assert(halos.at(-1)[2] > 0)
    renderer.focus('')
    renderer.focus('')
    assert(renderer.isMapRestoring())
    assert.equal(renderer.pick(200,380),undefined)
    assert.notDeepEqual(frame(),panorama)
    assert.equal(halos.at(-1)[2],0)
    for(let i=0;i<9;i++) frame()
    assert.equal(renderer.isMapRestoring(),false)
    assert(frame().every((value,index) => Math.abs(value-panorama[index]) < .001))
    assert.deepEqual(renderer.diagnostics().camera,orbit)
  }
  renderer.focus('animals')
  frame()
  renderer.focus('')
  renderer.startOrbit([{x:130,y:240}],100)
  renderer.moveOrbit([{x:200,y:240}],132,()=>{})
  frame()
  assert.notEqual(renderer.diagnostics().camera.yaw,orbit.yaw)
  assert.equal(renderer.endOrbit(0,133),false)
  assert.equal(renderer.diagnostics().atlasLoads,1)
  assert.equal(renderer.diagnostics().surfaceResizes,surfaceResizes)
})
