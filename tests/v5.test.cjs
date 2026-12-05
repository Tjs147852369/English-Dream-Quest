const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const {test} = require('node:test')
const {readSkin, jointPalette} = require('../lib/lumi/skin')
const {createLumi} = require('../lib/lumi')
const {createMotion} = require('../lib/motion')
const {words} = require('../learning/words')
const {createSession} = require('../lib/lumi/session')
const profile = require('../lib/lumi/settings')

const root = path.resolve(__dirname, '..')

test('mobile GLB uses the same 13 bind transforms as live poses and keeps valid GPU batches', () => {
  const asset = Buffer.from(require('../lib/lumi/model-data'), 'base64')
  const buffer = Uint8Array.from(asset).buffer
  const skin = readSkin(buffer)
  assert.equal(skin.joints.length,13)
  assert(asset.length < 360000)
  assert(skin.meshes.length <= 10)
  for (const {vertices,indices} of skin.meshes) {
    assert(vertices.every(Number.isFinite))
    assert(indices.every(index => index < vertices.length/7))
  }
  const character = createLumi(mesh => mesh,{refined:true,compact:true})
  const motion = createMotion()
  function transforms(time) {
    const result = {}
    character.draw(()=>{},motion.update(time,[0,0]),time,undefined,{},(name,_,value)=>{result[name]=value},true)
    return result
  }
  const bind = jointPalette(skin,transforms(0))
  assert(bind.every((value,i) => Math.abs(value - (i % 16 % 5 === 0 ? 1 : 0)) < 0.002))
  motion.play('Clap')
  const live = jointPalette(skin,transforms(.8))
  for (const name of ['Shoulder.L','Shoulder.R','Wrist.L','Wrist.R']) {
    const start = skin.joints.indexOf(name)*16
    assert(live.slice(start,start+16).some((value,i) => Math.abs(value-bind[start+i])>.08),name)
  }
  assert.throws(()=>readSkin(new ArrayBuffer(20)),/GLB header/)
})

test('Blender master provides a separate articulation rig and the hand and flight animation tracks', () => {
  const file = fs.readFileSync(path.join(root,'design/Lumi-V5.glb'))
  const data = JSON.parse(file.toString('utf8',20,20+file.readUInt32LE(12)))
  assert.equal(data.skins[0].joints.length,13)
  for (const name of ['Flight','Clap','Walk','Shy','Stretch','Outfit','Prop','Reading']) {
    const action = data.animations.find(action => action.name === name)
    assert(action?.channels.some(channel => channel.target.path==='rotation'),name)
  }
})

test('all 15 animal words have their matched images and separate word, example and rescue tracks', () => {
  assert.equal(new Set(words.map(word => word.id)).size,15)
  for (const word of words) {
    const files=[word.image,word.wordAudio,word.lineAudio,word.rescueAudio]
    for (const asset of files) assert(fs.statSync(root + asset).size > 1200,asset)
    assert.notDeepEqual(fs.readFileSync(root+word.wordAudio),fs.readFileSync(root+word.rescueAudio),word.id)
  }
})

test('an interrupted microphone clears the last waveform and keeps the explicit offline state', async () => {
  let capture
  const settings = {settings:{ai:true,practice:true,voiceConsent:profile.policy,minutes:5},days:{}}
  const session = createSession({api:{},audio:{stopVoice(){}},animate(){},paint(){},config:()=>settings,
    privacy:async()=>{},recorder:()=>({start(events){capture=events;return true},cancel(){}})})
  assert(await session.record({activity:'word'}))
  capture.start()
  capture.volume(.8)
  assert.equal(session.state.measured,true)
  capture.error()
  assert.equal(session.state.engine,'离线预设')
  assert.equal(session.state.phase,'Offline')
  assert.equal(session.state.measured,false)
  assert.equal(session.state.loudness,0)
})
