const {test}=require('node:test')
const assert=require('node:assert/strict')
const {createOrbit}=require('../lib/orbit-control')
const {surface,profiles,createGovernor}=require('../lib/render-quality')
const {roomLayout}=require('../worlds/cabin/layout')
const limits={width:4096,height:4096,buffer:4096}

test('viewport reserves native UI while using the visible surface for the HiDPI budget',()=>{
  const size=surface(360,804,{top:181,bottom:157},3,profiles.high,1,limits)
  assert.equal(size.dpr,2)
  assert.equal(size.width,720)
  assert.equal(size.height,932)
  assert.equal(size.offset,-314)
  assert.equal(size.fullHeight,1608)
  assert.equal(surface(800,1200,null,3,profiles.high,1,limits).width,1049)
  assert.equal(surface(360,804,null,1,profiles.high,1,limits).dpr,1)
})

test('dynamic quality spends its effect budget first, then resolution, and recovers with hysteresis',()=>{
  const control=createGovernor()
  const bad=()=>control.sample(profiles.high,24,.4,3,1100)
  const good=()=>control.sample(profiles.high,16.67,.01,2,1100)
  bad();bad()
  assert.equal(control.effect,1)
  assert.equal(control.scale,1)
  bad()
  assert.equal(control.scale,1)
  bad();bad()
  assert.equal(control.scale,.92)
  for(let i=0;i<4;i++)good()
  assert.equal(control.scale,.92)
  for(let i=0;i<14;i++)good()
  assert.equal(control.scale,1)
  control.reset()
  assert.equal(control.effect,0)
})

function point(x,y=0){return {x,y}}
function angleDistance(a,b){return Math.atan2(Math.sin(a-b),Math.cos(a-b))}

test('long drags rotate more than two full turns, preserve direction and bound pitch',()=>{
  const control=createOrbit()
  control.start([point(0)],100)
  let drags=0, travel=0, before=0
  for(let i=1;i<101;i++) {
    control.move([point(i*18,-i*3)],100+i*16,false,()=>drags++)
    travel+=angleDistance(control.view.yaw,before)
    before=control.view.yaw
  }
  assert(travel>Math.PI*4)
  assert.equal(control.view.pitch,.40)
  assert.equal(drags,1)
  assert.equal(control.end(0,1716,false),false)
  const end=control.view.yaw
  control.step(.12,false)
  assert(angleDistance(control.view.yaw,end)>0)
  control.start([point(55)],1840)
  const grabbed=control.view.yaw
  control.step(.12,false)
  assert.equal(control.view.yaw,grabbed)
  assert.equal(control.end(0,1856,false),true)
})

test('inertia is frame-rate independent, and reduced motion stops when the finger lifts',()=>{
  function simulate(step, reduced) {
    const control=createOrbit()
    control.start([point(0)],100)
    for(let i=1;i<=6;i++)control.move([point(i*19)],100+i*16,reduced,()=>{})
    control.end(0,199,reduced)
    const origin=control.view.yaw
    for(let t=0;t<.49;t+=step)control.step(step,reduced)
    return angleDistance(control.view.yaw,origin)
  }
  assert(Math.abs(simulate(1/30,false)-simulate(1/60,false))<.002)
  assert.equal(simulate(1/60,true),0)
})

test('pinching clamps zoom and suppresses a trailing tap after either finger lifts',()=>{
  const control=createOrbit()
  control.start([point(40),point(100)],100)
  control.move([point(0),point(240)],132,false,()=>{})
  assert.equal(control.view.zoom,.70)
  control.move([point(40),point(51)],150,false,()=>{})
  assert.equal(control.view.zoom,1.28)
  assert.equal(control.end(1,166,false),false)
  assert.equal(control.end(0,174,false),false)
  control.reset()
  assert.deepEqual(control.view,{yaw:0,pitch:0,zoom:1})
})

test('the cabin uses the artwork crop to anchor buttons and keeps touch targets inside the frame',()=>{
  for(const [width,height,safe] of [[320,568,0],[375,812,34],[432,965,30],[780,660,14]]){
    const frame=roomLayout(width,height,36,safe)
    assert(frame.y>=157 && frame.y+frame.h <= height-safe-80)
    assert(frame.spots[1].x < frame.spots[0].x && frame.spots[0].x < frame.spots[2].x)
    for(const spot of frame.spots){
      assert(spot.x>=25 && spot.x<=frame.w-25)
      assert(spot.y>=25 && spot.y<=frame.h-36)
    }
  }
})
