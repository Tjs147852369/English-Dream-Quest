const assert = require('node:assert/strict')
const {test} = require('node:test')

let dream
global.Page = definition => { dream = definition }
require('../pages/dream/index')
delete global.Page

function fixture(width, height, safeBottom) {
  const page = { ...dream, visible:true, data:{...dream.data},
    setData(patch) { Object.assign(this.data, patch) },
    scene: { resize(w,h,ratio,stage) { this.stage = stage }, resume(){ this.active=true }, pause(){ this.active=false } }}
  global.wx = {
    getWindowInfo:()=>({windowWidth:width,windowHeight:height,screenHeight:height,pixelRatio:2,statusBarHeight:24,
      safeArea:{bottom:height-safeBottom}}),
    getMenuButtonBoundingClientRect:()=>({top:28,bottom:60,height:32,left:width-96})
  }
  page.updateLayout()
  return page
}

test('home keeps the native canvas clear of all primary controls on compact and tall screens', () => {
  for (const [w,h,safe] of [[320,568,0],[402,874,34]]) {
    const page = fixture(w,h,safe)
    assert.equal(page.data.sceneTop,Math.round(page.data.dialogueTop+72))
    assert(page.data.sceneBottom > safe+154+44)
    assert(page.scene.active)
    assert.deepEqual(page.scene.stage.clip,{top:page.data.sceneTop,bottom:page.data.sceneBottom})
    assert(page.data.sceneTop + page.data.sceneBottom < h)
    page.data.voiceOpen=true
    page.updateLayout()
    assert(page.data.sceneBottom >= safe+300)
  }
  delete global.wx
})

test('canvas releases the surface to a full panel and restores it for planet selection and flight', () => {
  const page=fixture(402,874,34)
  page.data.panel='parents'
  page.layoutScene()
  assert(page.data.maskScene)
  assert.equal(page.scene.active,false)
  page.data.panel='explore'
  page.layoutScene()
  assert.equal(page.data.maskScene,false)
  assert(page.scene.active)
  const before=page.data.sceneBottom
  page.data.target={id:'animals'}
  page.layoutScene()
  assert(page.data.sceneBottom > before)
  page.data.flight='landing'
  page.layoutScene()
  assert(page.data.sceneBottom < before)
  delete global.wx
})
