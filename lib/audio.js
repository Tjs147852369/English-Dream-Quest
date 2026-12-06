const envelopes = require('./lumi/voice-envelopes')

const sounds = {
  music: '/assets/ambience.mp3', flight: '/assets/flight.wav', select: '/assets/select.wav',
  animal: '/assets/animal.wav', star: '/assets/reward.wav', correct: '/assets/correct.wav'
}

let settings = { voice: true, music: true, volume: .85, voiceVolume: 1 }
let voice = null, bed = null, effect = null
let unlocked = false, paused = false
let musicTrack = sounds.music
let effectKind, voiceEnvelope = null
let speechClock = null, speechOffset = 0, speechRate = 1

function destroy(context) {
  if (context) context.destroy()
}

function bedVolume() {
  if (bed) bed.volume = settings.volume * (voice ? .12 : .29)
}

function stopVoice() {
  const context = voice
  voice = null
  voiceEnvelope = null
  speechClock = null
  destroy(context)
  bedVolume()
}

function configure(next) {
  settings = { ...settings, ...next }
  if (voice) voice.volume = settings.volume * settings.voiceVolume
  if (effect) effect.volume = settings.volume * .45
  if (!settings.voice || settings.volume * settings.voiceVolume === 0) stopVoice()
  if (!settings.music || settings.volume === 0) {
    destroy(bed)
    bed = null
  } else if (unlocked) music()
  bedVolume()
}

function make(path, volume) {
  const context = wx.createInnerAudioContext()
  context.src = path
  context.volume = volume
  return context
}

function music(track) {
  if (track && musicTrack !== track) {
    destroy(bed)
    bed = null
    musicTrack = track
  }
  unlocked = true
  if (!settings.music || !settings.volume || bed || paused) return
  const context = make(musicTrack, settings.volume * .29)
  bed = context
  context.loop = true
  context.onError(() => {
    if (bed !== context) return
    bed = null
    destroy(context)
  })
  bedVolume()
  context.play()
}

function speak(path, handlers = {}) {
  if (paused) return false
  stopVoice()
  if (!settings.voice || !settings.volume || !settings.voiceVolume) return false
  const context = make(path, settings.volume * settings.voiceVolume)
  voice = context
  voiceEnvelope = envelopes[path] || null
  speechRate = handlers.rate || 1
  speechOffset = 0
  if(handlers.rate && 'playbackRate' in context)context.playbackRate=handlers.rate
  bedVolume()
  context.onPlay(() => {
    if (voice !== context) return
    speechClock = Date.now()
    speechOffset = context.currentTime || 0
    handlers.play?.(context.duration || 0)
  })
  if (handlers.progress || voiceEnvelope) context.onTimeUpdate?.(() => {
    if (voice !== context) return
    speechClock = Date.now()
    speechOffset = context.currentTime || 0
    if (context.duration > 0) handlers.progress?.(Math.min(1, speechOffset / context.duration))
  })
  context.onEnded(() => {
    if (voice !== context) return
    stopVoice()
    if (handlers.end) handlers.end()
  })
  context.onError(() => {
    if (voice !== context) return
    stopVoice()
    if (handlers.error) handlers.error()
  })
  context.play()
  return true
}

function sound(name) {
  if (!sounds[name] || !settings.volume || paused) return
  destroy(effect)
  const context = make(sounds[name], settings.volume * .45)
  effect = context
  effectKind = name
  const stop = () => {
    if (effect !== context) return
    effect = null
    effectKind = null
    destroy(context)
  }
  context.onEnded(stop)
  context.onError(stop)
  context.play()
}

function stopAnswerSound() {
  if (effectKind !== 'correct' && effectKind !== 'star') return
  const context = effect
  effect = null
  effectKind = null
  destroy(context)
}

function voiceMouth(at = Date.now()) {
  if (!voiceEnvelope || speechClock === null || paused) return 0
  const time = (speechOffset + Math.max(0, at - speechClock) * speechRate / 1000) * 25
  const i = Math.floor(time)
  if (i >= voiceEnvelope.length) return 0
  const start = voiceEnvelope.charCodeAt(i) - 65
  const end = i + 1 < voiceEnvelope.length ? voiceEnvelope.charCodeAt(i + 1) - 65 : 0
  return (start + (end - start) * (time - i)) / 25
}

function pauseAll(value) {
  paused = value
  if (paused) speechClock = null
  for (const context of [bed, voice, effect]) {
    if (context) {
      if (paused) context.pause()
      else context.play()
    }
  }
  if (!paused && unlocked) music()
}

function stop() {
  unlocked = false
  paused = false
  musicTrack = sounds.music
  stopVoice()
  destroy(bed)
  destroy(effect)
  bed = effect = null
  effectKind = null
}

module.exports = { configure, music, speak, sound, pauseAll, stopVoice, stopAnswerSound, voiceMouth, stop }
