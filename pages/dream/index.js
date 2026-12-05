const { createScene } = require('../../lib/scene')
const { worlds, phrases } = require('../../lib/worlds')
const progress = require('../../lib/progress')
const {mixin,lumiData}=require('../../lib/lumi/home')
const { growth, catalog }=require('../../lib/growth')
const audio = require('../../lib/audio')

const tabs = [
  { id: 'home', label: '梦境首页', icon: '/assets/home.svg' },
  { id: 'explore', label: '星空探险', icon: '/assets/explore.svg' },
  { id: 'play', label: '英语乐园', icon: '/assets/play.svg' },
  { id: 'cabin', label: '我的小屋', icon: '/assets/cabin.svg' }
]
const panels = {
  explore: ['星空探险', 'Dream Universe'],
  play: ['英语乐园', 'English Playground'],
  cabin: ['我的小屋', 'My Cabin'],
  stars: ['学习星星', 'My Stars'],
  parents: ['家长中心', 'Parents'],
  privacy: ['隐私与数据', 'Privacy & Data']
}
const gestures = ['Greeting', 'Curious', 'Fly', 'Happy', 'Thinking', 'Listening', 'Survey', 'Shy', 'Surprise', 'Approach', 'Clap', 'Stretch', 'Inspect', 'Goodbye']
const limits = [0, 5, 10, 15, 20, 30, 45, 60]
const qualityIds = ['low', 'medium', 'high']

function clamp(value, limit = 1) { return Math.max(-limit, Math.min(limit, value)) }

function position(touch) {
  if (!touch) return null
  const x = typeof touch.clientX === 'number' ? touch.clientX : touch.pageX
  const y = typeof touch.clientY === 'number' ? touch.clientY : touch.pageY
  return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null
}

Page({
  ...mixin(),
  data: {
    ...lumiData,
    tabs, worlds, phrases, phrase: phrases[0], stars: 0, activeTab: 'home', panel: '', panelTitle: '', panelEnglish: '',
    target: null, flight: '', pausedAudio: false, sceneFailed: false, mapFailed: false, mapReady: false, settings: {},
    stats: {}, courseTotal:catalog.reduce((sum,topic)=>sum+topic.full,0), shop: [], cabinDecor: false, limitLabels: limits.map(value => value ? value + ' 分钟' : '不限时'),
    difficulties:['萌芽启蒙','星光成长','梦境探索'], qualities: ['低', '中', '高'], limitIndex: 4, qualityIndex: 1,
    top: 26, bottom: 0, navTop: 77, capsuleSpace: 104, dialogueTop: 224, hitTop: 285, hitHeight: 283,
    sceneTop: 285, sceneBottom: 198, maskScene: false
  },

  onLoad() { this.updateLayout() },
  onReady() { this.ready = true; this.retryScene() },

  onShow() {
    this.visible = true
    this.setData({ pausedAudio: false })
    this.state = progress.load()
    this.refresh()
    const resume = () => {
      if (!this.visible || !this.scene) return
      if (this.data.panel === 'explore') this.openMap()
      this.layoutScene()
      this.syncGyroscope()
    }
    if (wx.nextTick) wx.nextTick(resume)
    else resume()
    this.armSleep()
  },

  onHide() {
    this.visible = false
    this.closeVoice()
    this.clearTuning()
    this.clearFlight()
    audio.stop()
    if (this.scene) {
      this.scene.pause()
      this.scene.home()
    }
    this.isMap = false
    if (this.data.mapReady) this.setData({ mapReady: false })
    this.syncGyroscope()
  },

  onUnload() {
    if (this.visible) this.onHide()
    this.ready = false
    if (this.scene) this.scene.dispose()
    this.scene = null
  },

  onResize() { this.updateLayout() },

  refresh() {
    const { settings, equipped, owned } = this.state
    const stats = progress.summary(this.state)
    const displayTime = stats.minutes ? stats.minutes + ' 分钟' : stats.seconds ? '不足 1 分钟' : '0 分钟'
    const current = this.data.target
    const topic = current ? growth(this.state).planets.find(planet=>planet.id===(current.route||current.id)) : null
    if (topic && current.learned!==topic.learned) this.setData({ target:{...current,learned:topic.learned} })
    const shop = progress.items.map(item => ({ ...item, owned: Boolean(owned[item.id]), active: equipped[item.slot] === item.id }))
    this.setData({ settings, stats, shop, stars: stats.stars, displayTime, cabinDecor: Boolean(equipped.cabin),
      qualityIndex: Math.max(0, qualityIds.indexOf(settings.quality)), limitIndex: Math.max(0, limits.indexOf(settings.limit)) })
    audio.configure(settings)
    this.refreshLumi()
    if (this.scene) this.scene.configure(settings, equipped)
  },

  save() {
    if (!progress.save(this.state)) wx.showToast({ title: '本机空间不足，进度暂时无法保存', icon: 'none' })
    this.refresh()
  },

  updateLayout() {
    const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()
    const capsule = wx.getMenuButtonBoundingClientRect()
    const { windowWidth: width, windowHeight: height } = info
    const hasCapsule = capsule && capsule.height > 0 && capsule.left > width * .55 && capsule.bottom < height
    const top = hasCapsule ? capsule.top : (info.statusBarHeight || 20) + 5
    const bottom = info.safeArea ? Math.min(64, Math.max(0, info.screenHeight - info.safeArea.bottom)) : 0
    const navTop = (hasCapsule ? capsule.bottom : top + 35) + (height < 690 ? 9 : 17)
    const brandHeight = Math.min(106, width * .126 + 43)
    const dialogueTop = Math.max(navTop + brandHeight, height * .25)
    const talking=this.data.voiceOpen
    const hitTop = talking ? navTop + (height < 690 ? 72 : 86) : dialogueTop + 72
    const hitBottom = height - bottom - (talking ? (height < 690 ? 304 : 331) : 206)
    this.setData({ top, bottom, navTop, capsuleSpace: hasCapsule ? width - capsule.left + 10 : 18,
      dialogueTop, hitTop, hitHeight: Math.max(0, hitBottom - hitTop) })
    this.viewport = { width, height, density: info.pixelRatio, hitTop, hitBottom, navTop, bottom }
    this.layoutScene()
  },

  layoutScene() {
    if (!this.viewport) return
    const {width, height, density, hitTop, hitBottom, navTop, bottom} = this.viewport
    const {panel, target, flight, voiceOpen, sceneFailed} = this.data
    const span = Math.max(28, Math.min((hitBottom - hitTop) * .86, width * 1.04, 450))
    const origin = hitTop + Math.max(0, hitBottom - hitTop - span) * .48 + span * .54
    const map = panel === 'explore'
    const sceneTop = Math.round(map ? navTop + 69 : flight ? navTop + 12 : hitTop)
    const sceneBottom = Math.round(bottom + (flight ? 107 : map ? (target ? 265 : 157) : voiceOpen ? (height < 690 ? 304 : 331) : 200))
    const covered = panel && !map || sceneFailed
    const maskScene = !!covered || height - sceneTop - sceneBottom < 30
    const stage = {span, origin, clip:{top:sceneTop, bottom:sceneBottom}}
    this.viewport.stage = stage
    if (this.data.sceneTop !== sceneTop || this.data.sceneBottom !== sceneBottom || this.data.maskScene !== maskScene) {
      this.setData({sceneTop, sceneBottom, maskScene})
    }
    if (this.scene && !maskScene) this.scene.resize(width, height, density, stage)
    if (this.scene && maskScene) this.scene.pause()
    else if (this.scene && this.visible) this.scene.resume()
  },

  retryScene() {
    if (!this.ready || this.scene || this.loadingScene) return
    this.loadingScene = true
    wx.createSelectorQuery().in(this).select('#dream-scene').fields({ node: true }).exec(result => {
      this.loadingScene = false
      if (!this.ready) return
      try {
        const canvas = result && result[0] && result[0].node
        if (!canvas || !canvas.requestAnimationFrame) throw new Error('WebGL canvas unavailable')
        const { width, height, density, stage } = this.viewport
        this.scene = createScene(canvas)
        this.scene.configure(this.state.settings, this.state.equipped)
        this.scene.resize(width, height, density, stage)
        this.setData({ sceneFailed: false })
        if (this.data.panel === 'explore') this.openMap()
        this.layoutScene()
        this.syncGyroscope()
      } catch (error) {
        console.warn('Dream scene:', error)
        if (this.scene) this.scene.dispose()
        this.scene = null
        this.setData({ sceneFailed: true })
        this.layoutScene()
      }
    })
  },

  syncGyroscope() {
    const settings = this.state && this.state.settings
    const enabled = this.visible && this.scene && !this.data.panel && settings.motion && !settings.reduced &&
      wx.startGyroscope && wx.onGyroscopeChange && wx.offGyroscopeChange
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
    } else if (!enabled && this.gyro) this.stopGyroscope(this.gyro)
  },

  stopGyroscope(handler) {
    if (this.gyro !== handler) return
    this.gyro = null
    wx.offGyroscopeChange(handler)
    if (wx.stopGyroscope) wx.stopGyroscope()
    if (this.scene) this.scene.tilt(0, 0)
  },

  trackTouch(event) {
    if (!this.scene || this.data.panel || this.data.flight) return
    const point = position(event.touches[0])
    if (!point) return
    const { width, height } = this.viewport
    this.scene.touch(clamp(point.x / width * 2 - 1), clamp(1 - point.y / height * 2))
  },

  resetTouch() { if (this.scene) this.scene.touch(0, 0) },

  sceneTap() { if (!this.data.panel) this.interact() },
  sceneStart(event) { if (this.data.panel === 'explore') this.mapStart(event) },
  sceneMove(event) { if (this.data.panel === 'explore') this.mapMove(event) },
  sceneEnd(event) { if (this.data.panel === 'explore') this.mapEnd(event) },

  mapStart(event) {
    if (this.data.flight) return
    this.mapTouch = position(event.touches[0])
    this.mapMoved = false
  },

  mapMove(event) {
    const next = position(event.touches[0]), previous = this.mapTouch
    if (this.data.flight || !this.scene || !previous || !next) return
    const dx = next.x - previous.x, dy = next.y - previous.y
    if (!this.mapMoved && Math.hypot(dx, dy) < 6) return
    if (!this.mapMoved && this.data.target) this.resetFocus()
    this.mapMoved = true
    this.mapTouch = next
    this.scene.orbit(dx, dy)
  },

  mapEnd(event) {
    if (!this.data.flight && this.scene && this.mapTouch && !this.mapMoved) {
      const point = position(event.changedTouches[0])
      if (point) this.selectPlanet(this.scene.pick(point.x, point.y))
    }
    this.mapCancel()
  },

  mapCancel() { this.mapTouch = null; this.mapMoved = false },

  clearTuning() { clearTimeout(this.sleepTimer); clearTimeout(this.gestureTimer) },

  armSleep() {
    clearTimeout(this.sleepTimer)
    if(this.data.voiceOpen)return
    if (!this.visible || this.data.panel || this.data.flight) return
    this.sleepTimer = setTimeout(() => { if (this.scene) this.scene.play('Sleep') }, 19000)
  },

  interact() {
    if(this.data.voiceOpen)return
    if (this.data.flight) return
    this.clearTuning()
    audio.music()
    audio.stopVoice()
    const choices = this.state.equipped.dance ? [...gestures,'Dance'] : gestures
    const shuffled = choices.filter(gesture => gesture !== this.lastGesture)
    const gesture = this.lastGesture ? shuffled[Math.floor(Math.random() * shuffled.length)] : 'Greeting'
    this.lastGesture = gesture
    const phrase = this.greetingIndex || 0
    this.greetingIndex = (phrase + 1) % phrases.length
    this.setData({ phrase: phrases[phrase] })
    if (this.scene) this.scene.play(gesture)
    if (this.state.settings.voice) this.gestureTimer = setTimeout(() => this.playPhrase(phrase), 1300)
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
    if (reward && !progress.remaining(this.state)) {
      wx.showToast({ title: '今日学习时间已用完', icon: 'none' })
      return
    }
    if (this.data.pausedAudio) {
      wx.showToast({ title: '可在家长中心继续播放声音', icon: 'none' })
      return
    }
    let duration = 0
    audio.music()
    const playing = audio.speak(phrase.audio, {
      play: seconds => {
        duration = seconds || duration
        if (this.scene) this.scene.play('Speaking', Math.max(1.15, seconds || 2))
      },
      end: () => {
        if (this.scene) this.scene.play(reward ? 'Celebrate' : 'Idle')
        if (reward) {
          progress.addTime(this.state, Math.ceil(duration || 1))
          const earned = progress.award(this.state, 'phrase:' + index)
          this.save()
          if (earned) {
            audio.sound('star')
            wx.showToast({ title: '收集了一颗星星！', icon: 'none' })
          }
        }
      },
      error: () => wx.showToast({ title: '语音暂时无法播放', icon: 'none' })
    })
    if (!playing && reward) wx.showToast({ title: '请先在家长中心开启语音或调高音量', icon: 'none' })
  },

  startAdventure() {
    this.closeVoice()
    if (this.data.flight || this.navigating) return
    this.clearTuning()
    this.resetTouch()
    this.setData({ flight: 'launch' })
    this.layoutScene()
    audio.music()
    audio.sound('flight')
    audio.speak('/assets/go.wav')
    if (this.scene) this.scene.launch()
    const duration = this.state.settings.reduced || !this.scene ? 310 : 2030
    this.flightTimer = setTimeout(() => this.finishFlight(), duration)
  },

  clearFlight() {
    clearTimeout(this.flightTimer)
    if (this.data.flight) this.setData({ flight: '' })
  },

  finishFlight() {
    const flight = this.data.flight
    this.clearFlight()
    if (flight === 'launch') {
      this.setPanel('explore', true)
    } else if (flight === 'landing') {
      this.layoutScene()
      const target=this.data.target
      if(target?.route) this.openPlanetCourse(target)
      else this.openLearning(false, true)
    }
  },

  openMap() {
    if (this.isMap || !this.scene) return
    try {
      this.scene.map()
      this.isMap = true
      if (this.data.target) this.scene.focus(this.data.target.id)
      this.setData({ mapFailed: false, mapReady: true })
    } catch (error) {
      console.warn('Dream map:', error)
      this.setData({ mapFailed: true, mapReady: false })
    }
  },

  openPanel(event) {
    if(this.data.flight || this.navigating)return
    const id=event.currentTarget.dataset.panel
    if(id==='cabin'){this.openPlanetCourse({route:'cabin',id:'cabin'});return}
    this.setPanel(id)
  },

  goHome() { this.setPanel('home') },

  setPanel(id, keepVoice = false) {
    this.closeVoice()
    const details = panels[id]
    if(id==='parents')this.refreshMic()
    if (id !== 'home' && !details) return
    this.clearTuning()
    this.clearFlight()
    if (!keepVoice) audio.stopVoice()
    this.resetTouch()
    this.mapCancel()
    this.setData({ panel: id === 'home' ? '' : id,
      panelTitle: details ? details[0] : '', panelEnglish: details ? details[1] : '',
      activeTab: tabs.some(tab => tab.id === id) ? id : 'home', target: null })
    if (id === 'explore') {
      if (this.isMap && this.scene) this.scene.focus('')
      else this.openMap()
    } else if (this.scene) {
      this.scene.home()
      this.scene.play('Idle')
      this.isMap = false
      if (this.data.mapReady) this.setData({ mapReady: false })
    }
    this.layoutScene()
    this.syncGyroscope()
    this.armSleep()
  },

  selectWorld(event) { this.selectPlanet(event.currentTarget.dataset.id) },

  selectPlanet(id) {
    if (this.data.flight) return
    const target = worlds.find(item => item.id === id)
    if (!target) return
    if (this.scene && this.isMap) this.scene.focus(id)
    audio.music()
    audio.sound('select')
    const topic=growth(this.state).planets.find(item=>item.id===(target.route||target.id))
    this.setData({ target:{...target,learned:topic?.learned||0} })
    this.layoutScene()
  },

  resetFocus() {
    if (this.data.flight) return
    if (this.scene) this.scene.focus('')
    this.setData({ target: null })
    this.layoutScene()
  },

  enterPlanet() {
    if (!this.data.target || !this.data.target.unlocked || this.data.flight || this.navigating) return
    this.setData({ flight: 'landing' })
    this.layoutScene()
    audio.music()
    audio.sound('flight')
    if (this.scene) this.scene.focus(this.data.target.id, true)
    this.flightTimer = setTimeout(() => this.finishFlight(), this.state.settings.reduced || !this.isMap ? 250 : 1010)
  },

  openPlanetCourse(target,review=false) {
    if(this.navigating || !target?.route) return
    this.navigating=true
    wx.navigateTo({url:'/worlds/'+target.route+'/index'+(review?'?review=1':''),
      fail:()=>{ if(this.scene) this.scene.focus(target.id);wx.showToast({title:'请再试一次',icon:'none'}) },
      complete:()=>{this.navigating=false} })
  },

  openAnimal() { this.openLearning(false, false) },
  openReview() {
    const key=progress.review(this.state,1)[0] || ''
    const route=key.includes(':') ? key.split(':')[0] : ''
    const destination=worlds.find(world=>world.route===route)
    if(destination)this.openPlanetCourse(destination,true)
    else this.openLearning(true,false)
  },

  openLearning(review, welcome) {
    if (this.navigating) return
    this.navigating = true
    wx.navigateTo({
      url: welcome ? '/learning/forest/index' : '/learning/planet/index?review=' + (review ? '1' : '0'),
      fail: () => {
        if (this.scene && this.data.target) this.scene.focus(this.data.target.id)
        wx.showToast({ title: '暂时无法进入，试一次吧', icon: 'none' })
      },
      complete: () => { this.navigating = false }
    })
  },

  practice(event) { this.playPhrase(Number(event.currentTarget.dataset.index), true) },

  trade(event) {
    const item = progress.items.find(entry => entry.id === event.currentTarget.dataset.id)
    if (!item) return
    const owned = this.state.owned[item.id]
    const ok = owned ? progress.equip(this.state, item) : progress.buy(this.state, item)
    if (!ok) return wx.showToast({ title: '再收集一些学习星星吧', icon: 'none' })
    this.save()
    if (!owned) audio.sound('star')
    if (this.scene) this.scene.play(item.slot === 'dance' && this.state.equipped.dance ? 'Dance' : 'Outfit')
  },

  changeSwitch(event) {
    const key = event.currentTarget.dataset.key
    if (!['voice','music','motion','reduced'].includes(key)) return
    this.state.settings[key] = event.detail.value
    this.save()
    this.syncGyroscope()
    if (key === 'music' && event.detail.value) audio.music()
  },

  pauseAudio() {
    const pausedAudio = !this.data.pausedAudio
    audio.pauseAll(pausedAudio)
    this.setData({ pausedAudio })
  },

  changeVolume(event) {
    const key = event.currentTarget.dataset.key === 'voiceVolume' ? 'voiceVolume' : 'volume'
    this.state.settings[key] = Math.max(0, clamp(Number(event.detail.value) / 100, 1))
    this.save()
  },

  changeDifficulty(event) {
    const difficulty=Number(event.detail.value)+1
    if(![1,2,3].includes(difficulty))return
    this.state.settings.difficulty=difficulty
    this.save()
  },

  changeQuality(event) {
    const value = qualityIds[Number(event.detail.value)]
    if (!value) return
    this.state.settings.quality = value
    this.save()
  },

  changeLimit(event) {
    const value = limits[Number(event.detail.value)]
    if (value === undefined) return
    this.state.settings.limit = value
    this.save()
  }
})
