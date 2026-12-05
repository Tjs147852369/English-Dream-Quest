const sounds = {
  music: '/assets/ambience.mp3', flight: '/assets/flight.wav', select: '/assets/select.wav',
  animal: '/assets/animal.wav', star: '/assets/reward.wav', correct: '/assets/correct.wav'
}

let settings = { voice: true, music: true, volume: .85, voiceVolume: 1 }
let voice = null, bed = null, effect = null
let unlocked = false, paused = false
let musicTrack = sounds.music

function destroy(context) {
  if (context) context.destroy()
}

function bedVolume() {
  if (bed) bed.volume = settings.volume * (voice ? .12 : .29)
}

function stopVoice() {
  const context = voice
  voice = null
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
  if(handlers.rate && 'playbackRate' in context)context.playbackRate=handlers.rate
  bedVolume()
  context.onPlay(() => {
    if (voice === context && handlers.play) handlers.play(context.duration || 0)
  })
  if (handlers.progress) context.onTimeUpdate?.(() => {
    if (voice === context && context.duration > 0) handlers.progress(Math.min(1, context.currentTime / context.duration))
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
  const stop = () => {
    if (effect !== context) return
    effect = null
    destroy(context)
  }
  context.onEnded(stop)
  context.onError(stop)
  context.play()
}

function pauseAll(value) {
  paused = value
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
}

module.exports = { configure, music, speak, sound, pauseAll, stopVoice, stop }
