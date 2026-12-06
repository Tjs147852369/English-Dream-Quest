const {test} = require('node:test')
const assert = require('node:assert/strict')
const {createMotion} = require('../lib/motion')
const audio = require('../lib/audio')
const envelopes = require('../lib/lumi/voice-envelopes')

test('LED expressions blend separately from the body and the deliberate blink reopens', () => {
  const motion = createMotion()
  const sample = now => motion.update(now,[0,0])
  const idle = sample(0)
  motion.play('Happy')
  assert.equal(sample(0).arch, idle.arch)
  assert.equal(sample(.1).arch, .5)
  assert.equal(sample(.2).arch, 1)
  motion.play('Excited')
  assert.equal(sample(.41).squint, 1)
  motion.play('Surprise')
  assert.equal(sample(.62).round, 1)
  motion.play('Sleep')
  assert.equal(sample(.83).closed, 1)
  motion.play('Blink')
  assert(sample(.922).blink < .08)
  assert.equal(sample(1.09).blink, 1)
  assert.equal(sample(1.30).mouthCurve, idle.mouthCurve)
})

test('mouth follows the real clip envelope and clears on pause, replacement and end', () => {
  let clip
  global.wx = { createInnerAudioContext() {
    clip = {
      currentTime:0, playbackRate:1,
      onPlay(fn){this.onStart=fn}, onEnded(fn){this.onEnd=fn}, onError(){},
      play(){this.onStart()}, pause(){}, destroy(){}
    }
    return clip
  } }
  try {
    const path = '/assets/hello.wav'
    const active = [...envelopes[path]].findIndex(c => c >= 'P')
    assert(active >= 0)
    const original = Date.now
    Date.now = () => 0
    try { audio.speak(path, {rate:.75}) } finally { Date.now = original }
    assert(audio.voiceMouth(active*40/.75) >= .59)
    audio.pauseAll(true)
    assert.equal(audio.voiceMouth(active*40/.75),0)
    audio.pauseAll(false)
    clip.onEnd()
    assert.equal(audio.voiceMouth(),0)
    audio.speak('/assets/go.wav')
    audio.speak('https://example.invalid/unmapped.wav')
    assert.equal(audio.voiceMouth(),0)
  } finally {
    audio.stop()
    delete global.wx
  }
})
