const { createScene } = require('../../lib/scene')
const { worlds, phrases } = require('../../lib/worlds')

const tabs = [
  { id: 'home', label: '梦境首页', icon: '/assets/home.svg' },
  { id: 'explore', label: '星空探险', icon: '/assets/explore.svg' },
  { id: 'play', label: '英语乐园', icon: '/assets/play.svg' },
  { id: 'cabin', label: '我的小屋', icon: '/assets/cabin.svg' }
]

const panels = {
  explore: ['星空探险', 'Star Map'],
  play: ['英语乐园', 'English Playground'],
  cabin: ['我的小屋', 'My Cabin'],
  stars: ['学习星星', 'My Stars'],
  parents: ['家长中心', 'Parents']
}

const gestures = ['Greeting', 'Curious', 'Fly', 'Happy', 'Thinking', 'Listening']
const settingsKey = 'english-dream-quest:v1'

function safeRead() {
  try { return wx.getStorageSync(settingsKey) || {} } catch (_) { return {} }
}

function clamp(value, limit = 1) {
  return Math.max(-limit, Math.min(limit, value))
}

Page({
  data: {
    tabs, worlds, phrases, phrase: phrases[0], stars: 0, activeTab: 'home',
    panel: '', panelTitle: '', panelEnglish: '', world: null,
    voice: true, motion: true, sceneFailed: false,
    top: 26, bottom: 0, navTop: 77, capsuleSpace: 104,
    dialogueTop: 224, hitTop: 285, hitHeight: 283
  },

  onLoad() {
    const saved = safeRead()
    this.collected = new Set(Array.isArray(saved.collected)
      ? saved.collected.filter(index => Number.isInteger(index) && phrases[index]) : [])
    this.setData({ stars: this.collected.size, voice: saved.voice !== false, motion: saved.motion !== false })
    this.updateLayout()
  },

  onReady() {
    this.ready = true
    this.retryScene()
  },

  onShow() {
    this.visible = true
    if (this.scene) this.scene.resume()
    this.syncGyroscope()
    this.armSleep()
  },

  onHide() {
    this.visible = false
    this.clearTuning()
    this.stopAudio()
    if (this.scene) this.scene.pause()
    this.syncGyroscope()
  },

  onUnload() {
    this.onHide()
    this.ready = false
    if (this.scene) this.scene.dispose()
    this.scene = null
  },

  onResize() { this.updateLayout() },

  updateLayout() {
    const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()
    const capsule = wx.getMenuButtonBoundingClientRect()
    const { windowWidth: width, windowHeight: height } = info
    const hasCapsule = capsule && capsule.height > 0 && capsule.left > width * .55
    const top = hasCapsule ? capsule.top : (info.statusBarHeight || 20) + 5
    const bottom = Math.max(0, info.safeArea ? info.screenHeight - info.safeArea.bottom : 0)
    const navTop = (hasCapsule ? capsule.bottom : top + 35) + (height < 690 ? 9 : 17)
    const brandHeight = Math.min(109, width * .126 + 44)
    const dialogueTop = Math.max(navTop + brandHeight, height * .284)
    const hitTop = dialogueTop + 61
    const hitBottom = height - bottom - 174
    const span = Math.max(70, Math.min(hitBottom - hitTop, width * 1.02, 450))
    const origin = hitTop + (hitBottom - hitTop - span) * .48 + span * .615
    this.viewport = { width, height, density: info.pixelRatio, stage: { span, origin } }
    this.setData({
      top, bottom, navTop, capsuleSpace: hasCapsule ? width - capsule.left + 10 : 18,
      dialogueTop, hitTop, hitHeight: Math.max(58, hitBottom - hitTop)
    })
    if (this.scene) this.scene.resize(width, height, info.pixelRatio, { span, origin })
  },

  retryScene() {
    if (!this.ready || this.scene || this.loadingScene) return
    this.loadingScene = true
    wx.createSelectorQuery().in(this).select('#dream-scene').fields({ node: true }).exec(result => {
      this.loadingScene = false
      if (!this.ready) return
      try {
        const canvas = result && result[0] && result[0].node
        if (!canvas) throw new Error('Canvas unavailable')
        const { width, height, density, stage } = this.viewport
        this.scene = createScene(canvas)
        this.scene.resize(width, height, density, stage)
        if (this.visible) this.scene.resume()
        this.setData({ sceneFailed: false })
        this.syncGyroscope()
      } catch (error) {
        console.warn('Dream scene:', error)
        if (this.scene) this.scene.dispose()
        this.scene = null
        this.setData({ sceneFailed: true })
      }
    })
  },

  syncGyroscope() {
    const enabled = this.visible && this.scene && this.data.motion && wx.startGyroscope && wx.onGyroscopeChange
    if (enabled && !this.gyro) {
      const reading = [0, 0]
      const handler = ({ x, y }) => {
        if (this.gyro !== handler || !this.scene) return
        reading[0] = clamp(reading[0] * .967 + (y || 0) * .15)
        reading[1] = clamp(reading[1] * .967 + (x || 0) * .15)
        this.scene.tilt(reading[0], reading[1])
      }
      this.gyro = handler
      wx.onGyroscopeChange(handler)
      wx.startGyroscope({ interval: 'ui', fail: () => this.stopGyroscope(handler) })
    } else if (!enabled && this.gyro) {
      this.stopGyroscope(this.gyro)
    }
  },

  stopGyroscope(handler) {
    if (this.gyro !== handler) return
    this.gyro = null
    if (wx.offGyroscopeChange) wx.offGyroscopeChange(handler)
    if (wx.stopGyroscope) wx.stopGyroscope()
    if (this.scene) this.scene.tilt(0, 0)
  },

  trackTouch(event) {
    const touch = event.touches[0]
    if (!touch || !this.scene || this.data.panel) return
    const { width, height } = this.viewport
    const x = typeof touch.clientX === 'number' ? touch.clientX : touch.pageX
    const y = typeof touch.clientY === 'number' ? touch.clientY : touch.pageY
    if (Number.isFinite(x) && Number.isFinite(y)) {
      this.scene.touch(clamp(x / width * 2 - 1), clamp(1 - y / height * 2))
    }
  },

  resetTouch() { if (this.scene) this.scene.touch(0, 0) },

  clearTuning() {
    clearTimeout(this.sleepTimer)
    clearTimeout(this.gestureTimer)
  },

  armSleep() {
    clearTimeout(this.sleepTimer)
    if (!this.visible || this.data.panel) return
    this.sleepTimer = setTimeout(() => {
      if (this.scene) this.scene.play('Sleep')
    }, 19000)
  },

  interact() {
    if (!this.scene) return
    this.clearTuning()
    this.stopAudio()
    const choices = gestures.filter(gesture => gesture !== this.lastGesture)
    const gesture = this.lastGesture ? choices[Math.floor(Math.random() * choices.length)] : 'Greeting'
    this.lastGesture = gesture
    const phrase = this.greetingIndex || 0
    this.greetingIndex = (phrase + 1) % phrases.length
    this.setData({ phrase: phrases[phrase] })
    this.scene.play(gesture)
    if (this.data.voice) this.gestureTimer = setTimeout(() => this.playPhrase(phrase), 1650)
    this.armSleep()
  },

  speak() {
    this.clearTuning()
    this.playPhrase(phrases.findIndex(phrase => phrase.audio === this.data.phrase.audio))
    this.armSleep()
  },

  playPhrase(index, reward = false) {
    const phrase = phrases[index]
    if (!phrase) return
    this.stopAudio()
    if (!this.data.voice) {
      if (reward) wx.showToast({ title: '请先在家长中心开启语音', icon: 'none' })
      return
    }
    const audio = wx.createInnerAudioContext()
    this.audio = audio
    audio.src = phrase.audio
    audio.onPlay(() => {
      if (this.audio === audio && this.scene) this.scene.play('Speaking', Math.max(1.25, audio.duration || 2))
    })
    audio.onEnded(() => {
      if (this.audio !== audio) return
      this.stopAudio()
      if (this.scene) this.scene.play(reward ? 'Celebrate' : 'Idle')
      if (reward && !this.collected.has(index)) {
        this.collected.add(index)
        this.setData({ stars: this.collected.size })
        this.save()
        wx.showToast({ title: '收集了一颗星星！', icon: 'none' })
      }
    })
    audio.onError(() => {
      if (this.audio !== audio) return
      this.stopAudio()
      wx.showToast({ title: '语音暂时无法播放', icon: 'none' })
    })
    audio.play()
  },

  stopAudio() {
    if (!this.audio) return
    const audio = this.audio
    this.audio = null
    audio.destroy()
  },

  startAdventure() {
    this.setPanel('explore')
    this.playPhrase(2)
  },

  openPanel(event) { this.setPanel(event.currentTarget.dataset.panel) },
  goHome() { this.setPanel('home') },

  setPanel(id, world) {
    const details = world ? [world.name, world.english] : panels[id]
    if (id !== 'home' && !details) return
    this.clearTuning()
    this.stopAudio()
    this.resetTouch()
    this.setData({
      panel: id === 'home' ? '' : id,
      panelTitle: details ? details[0] : '',
      panelEnglish: details ? details[1] : '',
      activeTab: world ? 'explore' : tabs.some(tab => tab.id === id) ? id : 'home',
      world: world || null
    })
    if (this.scene) this.scene.play('Idle')
    this.armSleep()
  },

  selectWorld(event) {
    const world = worlds.find(item => item.id === event.currentTarget.dataset.id)
    if (world) this.setPanel('world', world)
  },

  practice(event) { this.playPhrase(Number(event.currentTarget.dataset.index), true) },

  toggleVoice(event) {
    const voice = event.detail.value
    if (!voice) this.stopAudio()
    this.setData({ voice })
    this.save()
  },

  toggleMotion(event) {
    this.setData({ motion: event.detail.value })
    this.syncGyroscope()
    this.save()
  },

  save() {
    try {
      wx.setStorageSync(settingsKey, { collected: Array.from(this.collected), voice: this.data.voice, motion: this.data.motion })
    } catch (error) {
      console.warn('Dream preferences:', error)
    }
  }
})
