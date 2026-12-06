const { createScene } = require('../../lib/scene')
const { worlds, phrases } = require('../../lib/worlds')
const progress = require('../../lib/progress')
const {mixin,lumiData}=require('../../lib/lumi/home')
const {playPhrase}=require('../../lib/lumi/phrases')
const audio = require('../../lib/audio')
const {performancePage}=require('../../lib/performance-page')

const gestures = ['Greeting', 'Curious', 'Fly', 'Happy', 'Thinking', 'Listening', 'Survey', 'Shy', 'Surprise', 'Approach', 'Clap', 'Stretch', 'Inspect', 'Goodbye']

function clamp(value, limit = 1) { return Math.max(-limit, Math.min(limit, value)) }

function position(touch) {
  if (!touch) return null
  const x = typeof touch.clientX === 'number' ? touch.clientX : touch.pageX
  const y = typeof touch.clientY === 'number' ? touch.clientY : touch.pageY
  return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null
}

Page({
  ...mixin(),
  ...performancePage(),
  data: {
    ...lumiData,
    worlds, phrases, phrase: phrases[0], stars: 0, activeTab: 'home', panel: '', playVisited:false, skyVisited:false,
    target: null, flight: '', pausedAudio: false, sceneFailed: false, mapFailed: false, mapReady: false, settings: {},
    top: 26, bottom: 0, navTop: 77, capsuleSpace: 104, dialogueTop: 224, hitTop: 285, hitHeight: 283,
    voiceSpace:299, sceneTop: 285, sceneBottom: 198, sceneHeight: 1, maskScene: false, sceneSync: true
  },

  onLoad(options) { this.updateLayout(); if(options?.panel === 'explore')this.setPanel('explore') },
  onReady() { this.ready = true; this.retryScene() },

  onShow() {
    this.visible = true
    this.setData({ pausedAudio: false })
    this.state = progress.load()
    this.refresh()
    const resume = () => {
      if (!this.visible || !this.scene) return
      this.layoutScene()
      if (this.data.panel === 'explore') this.openMap()
      this.syncGyroscope()
    }
    if (!this.scene) this.retryScene()
    if (wx.nextTick) wx.nextTick(resume)
    else resume()
    this.armSleep()
  },

  onHide() {
    this.visible = false
    this.pendingFrame=null
    this.committedGeometry=null
    this.stopPerformance()
    this.closeVoice()
    this.clearTuning()
    this.clearFlight()
    audio.stop()
    this.scene?.pause()
    this.onPhraseProgress(-1,0)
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
    const {settings}=this.state
    this.setData({settings,stars:progress.stars(this.state)})
    audio.configure(settings)
    this.refreshLumi()
    this.scene?.configure(settings)
  },

  save() {
    if (!progress.save(this.state)) wx.showToast({ title: '本机空间不足，进度暂时无法保存', icon: 'none' })
    this.refresh()
  },

  updateLayout(patch = {}, afterLayout) {
    const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()
    const capsule = wx.getMenuButtonBoundingClientRect()
    const { windowWidth: width, windowHeight: height } = info
    const hasCapsule = capsule && capsule.height > 0 && capsule.left > width * .55 && capsule.bottom < height
    const top = hasCapsule ? capsule.top : (info.statusBarHeight || 20) + 5
    const bottom = info.safeArea ? Math.min(64, Math.max(0, info.screenHeight - info.safeArea.bottom)) : 0
    const navTop = (hasCapsule ? capsule.bottom : top + 35) + (height < 690 ? 9 : 17)
    const brandHeight = Math.min(106, width * .126 + 43)
    const dialogueTop = Math.max(navTop + brandHeight, height * .25)
    const talking=patch.voiceOpen ?? this.data.voiceOpen
    const hitTop = talking ? navTop + (height < 690 ? 72 : 86) : dialogueTop + 56
    const voiceSpace = height < 690 ? 284 : 299
    const hitBottom = height - bottom - (talking ? voiceSpace : 206)
    const layout = { top, bottom, navTop, capsuleSpace: hasCapsule ? width - capsule.left + 10 : 18,
      dialogueTop, hitTop, voiceSpace, hitHeight: Math.max(0, hitBottom - hitTop) }
    this.viewport = { width, height, density: info.pixelRatio, hitTop, hitBottom, navTop, bottom, voiceSpace }
    this.layoutScene({...layout,...patch}, afterLayout)
  },

  layoutScene(patch = {}, afterLayout) {
    if (!this.viewport) return
    const {width, height, density, hitTop, hitBottom, navTop, bottom, voiceSpace} = this.viewport
    const {panel, flight, voiceOpen, sceneFailed} = {...this.data,...patch}
    const span = Math.max(28, Math.min((hitBottom - hitTop) * .86, width * 1.04, 450))
    const origin = hitTop + Math.max(0, hitBottom - hitTop - span) * .48 + span * .568
    const map = panel === 'explore'
    const sceneTop = Math.round(map ? navTop + 69 : flight ? navTop + 12 : hitTop)
    // Keep native WebGL outside the details sheet in both map states.
    const sceneBottom = Math.round(bottom + (flight ? 107 : map ? 263 : voiceOpen ? voiceSpace : 200))
    const covered = panel && !map || sceneFailed
    const maskScene = !!covered || height - sceneTop - sceneBottom < 30
    const stage = {span, origin, clip:{top:sceneTop, bottom:sceneBottom}}
    const sceneHeight = Math.max(1,height-sceneTop-sceneBottom)
    const scene=this.scene
    const geometry=[width,height,density,sceneTop,sceneBottom,panel].join(':')
    const changes = {...patch,sceneTop,sceneBottom,sceneHeight,maskScene}
    for(const key of Object.keys(changes))if(changes[key]===this.data[key])delete changes[key]
    const after = () => { if(this.visible)afterLayout?.() }
    if (!scene || maskScene || !this.visible) {
      this.pendingFrame=null
      scene?.pause()
      if(Object.keys(changes).length)this.setData(changes,after)
      else after()
      return
    }
    if (this.committedScene===scene && this.committedGeometry===geometry && !this.pendingFrame) {
      scene.resize(width,height,density,stage)
      scene.resume()
      if(Object.keys(changes).length)this.setData(changes,after)
      else after()
      return
    }
    const transition={}
    this.pendingFrame=transition
    scene.pause()
    // Commit the native view bounds before refreshing its drawing buffer and projection.
    // Reveal only after the renderer has submitted a frame using those exact bounds.
    this.setData({...changes,sceneSync:true},()=>{
      if(this.pendingFrame!==transition || !this.visible || this.scene!==scene)return
      after()
      if(this.pendingFrame!==transition)return
      scene.resize(width,height,density,stage)
      scene.paintFirstFrame()
      if(this.tabStarted && !this.tabStarted.painted) {
        const timing=this.tabStarted
        timing.painted = true
        const bucket=this.tabFrameTimes ||= {home:[],explore:[]}
        if(bucket[timing.id])bucket[timing.id]=[...bucket[timing.id].slice(-23),Date.now()-timing.started]
      }
      this.committedScene=scene
      this.committedGeometry=geometry
      this.pendingFrame=null
      this.setData({sceneSync:false},()=>{
        if(this.visible && this.scene===scene && !this.data.maskScene && !this.pendingFrame)scene.resume()
      })
    })
  },


  retryScene() {
    if (!this.ready || !this.visible || this.scene || this.loadingScene) return
    this.loadingScene = true
    wx.createSelectorQuery().in(this).select('#dream-scene').fields({ node: true }).exec(result => {
      this.loadingScene = false
      if (!this.ready) return
      try {
        const canvas = result && result[0] && result[0].node
        if (!canvas || !canvas.requestAnimationFrame) throw new Error('WebGL canvas unavailable')
        this.scene = createScene(canvas)
        this.scene.configure(this.state.settings)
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
  mapStart(event) {
    if (this.data.flight || !this.scene) return
    const points = (event.touches || []).slice(0,2).map(position).filter(Boolean)
    if (points.length === 1) this.mapTapAllowed = !this.scene.isMapRestoring()
    this.scene.startOrbit(points, Date.now())
  },

  mapMove(event) {
    if (this.data.flight || !this.scene) return
    this.scene.moveOrbit((event.touches || []).slice(0,2).map(position).filter(Boolean), Date.now(),
      () => this.clearPlanetFocus())
  },

  mapEnd(event) {
    if (this.data.flight || !this.scene) return
    const remaining = event.touches?.length || 0
    const tap = this.scene.endOrbit(remaining, Date.now()) && this.mapTapAllowed
    if (!remaining) this.mapTapAllowed = false
    if (tap) {
      const point = position(event.changedTouches?.[0])
      if (point) this.selectPlanet(this.scene.pick(point.x, point.y))
    }
  },

  mapCancel() {
    this.mapTapAllowed = false
    this.scene?.cancelOrbit()
  },
  resetMapView() {
    if (this.data.flight) return
    if (this.data.target) this.resetFocus()
    this.scene?.resetOrbit()
  },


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
    const choices = gestures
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

  playPhrase,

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
      else this.openLearning(false,false)
    }
  },

  async openMap() {
    if (this.isMap || !this.visible || !this.scene || this.mapTicket) return
    const scene=this.scene, ticket={}
    this.mapTicket=ticket
    try {
      const load = scene.map()
      if (!scene.hasMap()) await load
      if (this.mapTicket !== ticket) return
      this.isMap = true
      if (this.data.panel === 'explore') {
        if (this.data.target) scene.focus(this.data.target.id)
        this.setData({mapReady:true,mapFailed:false})
      }

    } catch(error) {
      if(this.mapTicket!==ticket)return
      console.warn('Dream map:',error.message)
      this.isMap=false
      if(this.data.panel==='explore')this.setData({mapFailed:true,mapReady:false})
    } finally {
      if (this.mapTicket===ticket)this.mapTicket=null
    }
  },

  openPanel(event) {
    if(this.data.flight || this.navigating)return
    const id=event.detail?.id || event.currentTarget.dataset.panel
    this.setPanel(id)
  },

  goHome() { this.setPanel('home') },

  setPanel(id, keepVoice = false) {
    if (id === 'parents') {
      if (this.navigating) return
      this.closeVoice()
      this.navigating = true
      wx.navigateTo({url:'/pages/parents/index',complete:()=>{this.navigating=false}})
      return
    }
    if (!['home','explore','play'].includes(id) || id === this.data.activeTab) return
    const started = Date.now()
    const transition = {}
    this.tabTransition = transition
    this.tabStarted = {id,started}
    const previous = this.data.activeTab
    this.closeVoice(false)
    this.clearTuning()
    this.clearFlight()
    if (!keepVoice) audio.stopVoice()
    this.resetTouch()
    this.mapCancel()
    if (id === 'play') {
      this.scene?.pause()
    } else if (id === 'home') {
      this.mapTicket = null
      this.scene?.home()
      this.scene?.play('Idle')
      this.isMap = false
    }
    this.updateLayout({panel:id === 'home' ? '' : id, activeTab:id, skyVisited:id !== 'home' || this.data.skyVisited,
      ...(id === 'play' ? {playVisited:true} : {target:previous === 'play' ? this.data.target : null}),
      ...(id === 'explore' ? {mapReady:!!this.scene?.hasMap(),mapFailed:false} : {})
    }, () => {
      if (this.tabTransition !== transition || !this.visible) return
      this.tabUiMs = Date.now() - started
      this.tabTimes = [...(this.tabTimes || []).slice(-45), this.tabUiMs]
      if (id === 'explore') {
        if (this.isMap) this.scene?.focus(this.data.target?.id || '')
        else if (!this.mapTicket) this.openMap()
      }
    })
    this.syncGyroscope()
    this.armSleep()
  },

  listenInPlay(event){ this.playPhrase(event.detail.index,true) },
  onPhraseProgress(index,value){
    if(this.data.playVisited)this.selectComponent('#dream-playground')?.onPhraseProgress(index,value)
  },
  playTraining(){
    if (this.navigating) return
    this.navigating = true
    wx.navigateTo({url:'/speech/station/index?topic=home&lite=1',complete:()=>{this.navigating=false}})
  },
  playGames(){
    if (this.navigating) return
    this.navigating = true
    wx.navigateTo({url:'/learning/planet/index?practice=1',complete:()=>{this.navigating=false}})
  },

  selectWorld(event) { this.selectPlanet(event.currentTarget.dataset.id) },

  selectPlanet(id) {
    if (this.data.flight || this.data.panel !== 'explore' || this.scene?.isMapRestoring()) return
    const target = worlds.find(item => item.id === id)
    if (!target) return
    if (this.scene && this.isMap) this.scene.focus(id)
    audio.music()
    audio.sound('select')
    this.setData({target})
  },

  keepPlanetSheetTouch() {},

  resetFocus() {
    if (!this.data.target || this.data.flight) return
    this.mapCancel()
    this.clearPlanetFocus()
  },

  clearPlanetFocus() {
    if (!this.data.target) return
    this.scene?.focus('')
    this.setData({target:null})
  },

  enterPlanet() {
    if (!this.data.target || this.data.flight || this.navigating) return
    const target=this.data.target
    audio.sound('select')
    if(target.route)this.openPlanetCourse(target,false,true)
    else this.openLearning(false,true)
  },

  openPlanetCourse(target,review=false,learn=false) {
    if(this.navigating || !target?.route) return
    this.navigating=true
    const query=review?'?review=1':learn?'?learn=1':''
    wx.navigateTo({url:'/worlds/'+target.route+'/index'+query,
      fail:()=>{ if(this.scene) this.scene.focus(target.id);wx.showToast({title:'请再试一次',icon:'none'}) },
      complete:()=>{this.navigating=false} })
  },

  openAnimal() { this.openLearning(false) },
  openReview() {
    const key=progress.review(this.state,1)[0] || ''
    const route=key.includes(':') ? key.split(':')[0] : ''
    const destination=worlds.find(world=>world.route===route)
    if(destination)this.openPlanetCourse(destination,true)
    else this.openLearning(true)
  },

  openLearning(review, learn=false) {
    if (this.navigating) return
    this.navigating = true
    wx.navigateTo({
      url: '/learning/planet/index?' + (learn ? 'learn=1' : 'review=' + (review ? '1' : '0')),
      fail: () => {
        if (this.scene && this.data.target) this.scene.focus(this.data.target.id)
        wx.showToast({ title: '暂时无法进入，试一次吧', icon: 'none' })
      },
      complete: () => { this.navigating = false }
    })
  },

})
