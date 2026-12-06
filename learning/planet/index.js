const progress = require('../../lib/progress')
const audio = require('../../lib/audio')
const {stations}=require('../../lib/lumi/home')
const pronunciation=require('../../lib/lumi/settings')
const {shortDeck,remember,finishShort}=require('../../lib/course/short-lesson')
const { createScene } = require('../../lib/scene')
const { words, byId, categories } = require('../words')
const { modes, shuffled, levelWords, choices, letterTiles } = require('../games')

const clips = '/learning/assets/audio/'
const maxIdle = 45000

Page({
  data: {
    categories, modes, basicModes:modes.slice(0,2), short:false, more:false, practiceOnly:false, screen: 'hub', stars: 0, guideReady: false, word: words[0], wordIndex: 0, known: {}, stats: {},
    top: 33, bottom: 14, mode: null, step: 0, total: 0, phase: '', feedback: '',
    options: [], targets: [], pictures: [], matched: [], paired: {}, selected: '',
    tray: [], slots: [], gameWord: null, reward: 0, drag: null, limit: false, reduced: false,
    voice: true, pausedAudio: false, reviewIds: [], runningLevel: 1, help: false, animate: false, retryId: ''
  },

  onLoad(query) {
    const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()
    const capsule = wx.getMenuButtonBoundingClientRect()
    this.setData({
      top: capsule && capsule.height ? capsule.top : (info.statusBarHeight || 20) + 5,
      bottom: Math.max(8, info.safeArea ? info.screenHeight - info.safeArea.bottom : 8)
    })
    this.welcome = query && query.welcome === '1'
    this.reviewOnLoad = query && query.review === '1'
    this.learnOnLoad = this.routeLearn = query?.learn === '1'
    if(query?.practice==='1') this.setData({practiceOnly:true})
  },

  onShow() {
    this.state = progress.load()
    this.visible = true
    this.lastTick = Date.now()
    audio.configure(this.state.settings)
    const settings = this.state.settings
    this.speech = pronunciation.load().settings
    this.setData({ reduced: settings.reduced, voice: settings.voice && settings.volume > 0 && settings.voiceVolume > 0, pausedAudio: false })
    this.refresh()
    if (this.guide) {
      this.guide.configure(settings)
      this.guide.resume()
    }
    this.lastTick = Date.now()
    this.markActive()
    clearInterval(this.timer)
    this.timer = setInterval(() => this.tick(), 3000)
    if (this.welcome) {
      this.welcome = false
      audio.music('/assets/vocab/forest.mp3')
      if (!this.data.limit) this.say(clips + 'welcome.mp3')
    }
    if (this.learnOnLoad) {this.learnOnLoad=false;this.beginShort()}
    if (this.reviewOnLoad) {
      this.reviewOnLoad = false
      if (this.data.reviewIds.length) this.beginGame('listen', this.data.reviewIds)
    }
  },

  onReady() {
    wx.createSelectorQuery().in(this).select('#guide-lumi').fields({ node: true, size: true }).exec(result => {
      const item = result && result[0]
      if (!this.visible || !item || !item.node) return
      try {
        this.guide = createScene(item.node, { companion: true })
        this.guide.configure(this.state.settings)
        this.guide.resize(item.width, item.height, wx.getWindowInfo?.()?.pixelRatio || 1.5, { origin: item.height * .64, span: item.height * .85 })
        this.guide.resume()
        if (this.guideAction) this.guide.play(this.guideAction)
        this.setData({ guideReady: true })
      } catch (error) {
        console.warn('Lesson companion:', error)
      }
    })
  },

  onHide() {
    if (this.state) this.tick()
    this.visible = false
    clearInterval(this.timer)
    clearTimeout(this.animationTimer)
    if (this.guide) this.guide.pause()
    audio.stop()
  },

  onUnload() {
    if (this.visible) this.onHide()
    if (this.guide) this.guide.dispose()
    this.guide = null
  },

  markActive() {
    const now = Date.now()
    if (!this.lastTick || now - this.lastInteraction > maxIdle) this.lastTick = now
    this.lastInteraction = now
  },

  learning() {
    return this.data.screen === 'lesson' || (this.data.screen === 'game' && this.data.phase !== 'complete')
  },

  tick() {
    if (!this.visible || !this.state) return
    const now = Date.now(), last = this.lastTick || now
    const end = Math.min(now, (this.lastInteraction || last) + maxIdle)
    const seconds = Math.max(0, Math.min(6, Math.floor((end - last) / 1000)))
    if (seconds > 0) this.lastTick = last + seconds * 1000
    if (now - this.lastTick > maxIdle || !this.learning()) this.lastTick = now
    if (this.learning() && progress.addTime(this.state, seconds, now)) progress.save(this.state)
    const limit = progress.remaining(this.state, now) === 0
    if (limit !== this.data.limit) {
      if (limit) { audio.stop(); this.react('Sleep') }
      this.setData({ limit })
    }
  },

  refresh() {
    this.setData({
      stars: progress.stars(this.state), stats: { ...progress.summary(this.state), learned: words.filter(word=>this.state.words[word.id]?.seen || this.state.words[word.id]?.correct).length },
      reviewIds: progress.review(this.state, 300).filter(id=>byId[id]).slice(0,15), known: Object.fromEntries(words.filter(word => this.state.words[word.id]?.seen || this.state.words[word.id]?.correct).map(word => [word.id,true]))
    })
    this.tick()
  },

  save() {
    if (!progress.save(this.state)) wx.showToast({ title: '本机空间不足，进度暂时无法保存', icon: 'none' })
    this.refresh()
  },

  react(name) {
    this.guideAction = name
    if (this.guide) this.guide.play(name)
  },

  pauseAudio() {
    const pausedAudio = !this.data.pausedAudio
    audio.pauseAll(pausedAudio)
    this.setData({ pausedAudio })
  },

  say(path, options = {}) {
    audio.music('/assets/vocab/forest.mp3')
    return audio.speak(path, {
      play: seconds => { options.play?.(); if (!options.keepPose && this.guide) this.guide.play('Speaking', Math.max(1.15, seconds || 2)) },
      rate: this.speech?.rate,
      end: options.end,
      error: () => { options.error?.(); wx.showToast({ title: '语音稍后可重试', icon: 'none' }) }
    })
  },

  back() {
    if (this.data.screen !== 'hub') { this.hub(); return }
    wx.navigateBack({ fail: () => wx.reLaunch({ url: '/pages/dream/index' }) })
  },

  hub() {
    this.tick()
    this.clearDrag()
    audio.stopVoice()
    this.react('Idle')
    this.lessonDeck=null
    this.setData({ screen: 'hub', short:false, phase: '', feedback: '', animate: false })
    this.refresh()
  },

  trainWithLumi(){stations(wx,'animals','word',this.data.word?.id)},

  toggleMore() { this.setData({more:!this.data.more}) },

  beginShort() {
    if(this.data.screen!=='hub')return
    this.tick()
    if(this.data.limit)return
    const pool=this.currentCategory ? words.filter(word=>word.category===this.currentCategory) : words
    this.lessonDeck=shortDeck(pool,this.state,card=>card.id)
    this.visited=new Set()
    this.openLesson()
    this.setData({short:true,lessonSize:this.lessonDeck.length,lessonChinese:this.speech?.chinese!==0})
    this.showWord(0)
  },

  selectTopic(event) {
    this.currentCategory=event.currentTarget.dataset.category || null
    this.beginShort()
  },
  continueLearning(){this.hub();this.beginShort()},

  rememberShort(word) {
    if(remember(this.state,word.id,word,this.visited)) {
      progress.save(this.state)
      this.setData({knowledge:progress.knowledge(this.state,word.id)})
    }
  },

  advanceShort() {
    if(this.data.screen!=='lesson' || !this.data.short)return
    this.tick()
    if(this.data.limit)return
    this.rememberShort(this.data.word)
    if(this.data.wordIndex+1<this.lessonDeck.length){this.showWord(this.data.wordIndex+1);return}
    this.beginGame('listen',this.lessonDeck.map(card=>card.id))
  },

  openLesson() {
    this.tick()
    if (this.data.limit) return
    this.lastTick = Date.now()
    this.markActive()
    this.react('Point')
    this.setData({ screen: 'lesson', short:false, feedback: '', animate: false })
  },

  pickLesson(event) {
    const index = Number(event.currentTarget.dataset.index)
    if (Number.isInteger(index) && words[index] && !this.data.limit) this.showWord(index)
  },

  shiftLesson(event) {
    const offset = Number(event.currentTarget.dataset.offset)
    const index = this.data.wordIndex + offset
    if ((this.data.short?this.lessonDeck:words)[index] && !this.data.limit) this.showWord(index)
  },

  showWord(index) {
    audio.stopVoice()
    const word=(this.data.short?this.lessonDeck:words)[index]
    if(word)this.setData({wordIndex:index,word,knowledge:progress.knowledge(this.state,word.id),animate:false})
  },

  teach(event) {
    if (this.data.limit) return
    if (this.data.pausedAudio) return wx.showToast({ title: '点顶部按钮继续播放', icon: 'none' })
    const word = this.data.word
    const lesson = event.currentTarget.dataset.kind === 'line'
    if (!lesson) audio.sound('animal')
    this.animateAnimal()
    if (!this.data.voice) {
      if(this.data.short){this.rememberShort(word);return}
      if (!this.state.words[word.id]?.seen) { progress.learn(this.state, word.id); this.save() }
      return
    }
    this.say(lesson ? word.lineAudio : word.wordAudio, { end: () => {
      if(this.data.short){this.rememberShort(word);return}
      progress.learn(this.state, word.id)
      progress.describe(this.state,word.id,word)
      this.save()
    } })
  },

  animateAnimal() {
    clearTimeout(this.animationTimer)
    if (!this.data.reduced) this.setData({ animate: true })
    this.animationTimer = setTimeout(() => this.setData({ animate: false }), 610)
  },

  startGame(event) { this.beginGame(event.currentTarget.dataset.mode) },

  startReview() {
    const ids = this.data.reviewIds
    if (ids.length) this.beginGame('listen', ids)
  },

  beginGame(id, reviewIds = []) {
    this.tick()
    if (this.data.limit) return
    const mode = modes.find(item => item.id === id)
    if (!mode) return
    const max = Math.ceil(words.length/3)
    const levels = Array.from({ length: max }, (_, index) => index + 1)
    const lastPlayed = level => this.state.levels[id + ':' + level]?.at || 0
    const level = this.data.short ? (this.state.settings.difficulty || 1) : levels.sort((a,b) => lastPlayed(a) - lastPlayed(b) || a-b)[0]
    this.sessionReview = reviewIds.length > 0
    const due=reviewIds.length ? reviewIds : this.data.reviewIds
    const learned=words.filter(word=>this.state.words[word.id]?.seen || this.state.words[word.id]?.correct)
    const preferred=due.map(key=>byId[key]).filter(Boolean)
    this.practicePool=this.data.short ? this.lessonDeck : learned.length>=3 ? learned : words
    this.targets = levelWords(id, level, preferred, this.practicePool)
    if(!this.targets.length)return
    this.session = { correct: 0, attempts: 0, reward: 0 }
    this.lastTick = Date.now()
    this.setData({ screen: 'game', mode, runningLevel: level, matchingPrompt:false, total: this.targets.length, step: 0,
      phase: 'question', selected: '', matched: [], paired: {}, feedback: '', reward: 0, help: false,
      retryId: '', targets: this.targets, pictures: id === 'match' ? shuffled(this.targets) : [] })
    if (id === 'match') this.react('Point')
    else this.showRound(0, true)
  },

  showRound(step, prompt) {
    audio.stopAnswerSound()
    const word = this.targets[step], mode = this.data.mode.id
    const matchingPrompt=this.data.short && this.targets.length>1 && step===this.targets.length-1
    const tiles = mode === 'spell' ? letterTiles(word, this.data.runningLevel) : []
    this.setData({ step, matchingPrompt, gameWord: word, phase: 'question', feedback: '', retryId: '', help: false,promptActive:false,
      options: mode === 'spell' ? [] : choices(word, this.data.runningLevel, this.practicePool),
      tray: tiles, slots: mode === 'spell' ? Array.from({ length: word.en.length }, (_, position) => ({ position, letter: '' })) : [] })
    audio.stopVoice()
    if (prompt) this.prompt()
  },

  prompt() {
    if (this.data.limit || this.data.pausedAudio || this.data.phase==='complete' || !this.data.gameWord) return
    const word = this.data.gameWord, mode = this.data.mode.id
    audio.stopAnswerSound()
    this.react('Listening')
    const clear=()=>this.setData({promptActive:false})
    clear()
    this.say(mode === 'rescue' ? word.rescueAudio : word.wordAudio,
      {play:()=>this.setData({promptActive:true}),end:clear,error:clear})
  },

  showHint() { this.setData({ help: !this.data.help }) },

  chooseAnswer(event) {
    if (this.data.phase !== 'question' || this.data.limit) return
    const id = event.currentTarget.dataset.id
    const word = this.data.gameWord
    if (word && this.data.options.some(item => item.id === id)) this.grade(word, id === word.id, id)
  },

  grade(word, correct, choice, matching = false) {
    const mode = this.data.mode.id
    this.setData({promptActive:false})
    const practice = this.data.matchingPrompt ? 'match' : mode
    const reward = progress.attempt(this.state, word.id, practice, correct, Date.now(), {stars:this.data.short?0:1})
    this.session.attempts += 1
    if (correct) {
      this.session.correct += 1
      this.session.reward += reward
      const success = mode === 'rescue' ? '动物救援成功！' : mode === 'spell' ? '字母零件已装好！' : '太棒了！你找对了。'
      this.setData({ retryId: '', phase: matching ? 'question' : 'correct', reward: this.session.reward,
        feedback: success + (reward ? '获得 1 颗星星。' : '') })
      this.react('Celebrate')
      if(!this.data.short)this.animateAnimal()
      if (this.data.short) {
        audio.stopVoice()
        audio.sound('correct')
      } else {
        audio.sound(reward ? 'star' : 'correct')
        this.say('/assets/great.wav', { keepPose: true })
      }
    } else {
      this.setData({ retryId: choice || '', feedback: '再试一次。听听 Lumi 怎么说。' })
      this.react('Thinking')
      this.say(mode === 'rescue' ? word.rescueAudio : word.wordAudio, { keepPose: true })
    }
    this.save()
  },

  selectMatch(event) {
    if (this.data.limit || this.data.phase !== 'question') return
    const id = event.currentTarget.dataset.id
    if (this.data.matched.includes(id) || !byId[id]) return
    this.setData({ selected: id, retryId: '', feedback: '现在选择对应的动物。' })
  },

  matchPicture(event) { this.match(this.data.selected, event.currentTarget.dataset.id) },

  match(from, to) {
    if (this.data.limit || this.data.phase !== 'question' || !from || !to ||
        !this.data.targets.some(word => word.id === from) || !this.data.pictures.some(word => word.id === to) ||
        this.data.matched.includes(from) || this.data.matched.includes(to)) return
    const correct = from === to
    this.grade(byId[from], correct, to, true)
    if (!correct) return
    const matched = this.data.matched.concat(from)
    this.setData({ matched, ['paired.' + from]: true, step: matched.length, selected: '' })
    if (matched.length === this.targets.length) this.complete()
  },

  chooseLetter(event) { this.placeLetter(Number(event.currentTarget.dataset.index)) },

  placeLetter(index) {
    if (this.data.limit || this.data.phase !== 'question') return
    const tile = this.data.tray.find(item => item.index === index)
    if (!tile || tile.used) return
    const word = this.data.gameWord
    const position = this.data.slots.findIndex(slot => !slot.letter)
    if (position < 0) return
    if (tile.letter !== word.en[position].toUpperCase()) {
      this.grade(word, false, String(tile.index))
      return
    }
    const slots = this.data.slots.slice()
    slots[position] = { position, letter: tile.letter }
    this.setData({ slots, retryId: '', feedback: '', tray: this.data.tray.map(item => item.index === index ? { ...item, used: true } : item) })
    if (position === slots.length - 1) this.grade(word, true)
  },

  next() {
    if (this.data.limit || this.data.phase !== 'correct') return
    const step = this.data.step + 1
    if (step < this.targets.length) this.showRound(step, true)
    else this.complete()
  },

  complete() {
    if (this.data.phase === 'complete' || this.data.limit) return
    this.tick()
    if (this.data.limit) return
    audio.stopVoice()
    const session = this.session
    const level = this.sessionReview ? 'review' : this.data.runningLevel
    const reward = this.data.short ? finishShort(this.state,'animals',session.correct,session.attempts)
      : progress.complete(this.state, this.data.mode.id, level, session.correct, session.attempts)
    this.setData({ phase: 'complete', reward: session.reward + reward,
      scoreText: session.correct + ' / ' + session.attempts, cleared: session.correct })
    this.react('Celebrate')
    if (reward) audio.sound('star')
    this.save()
  },

  dragStart(event) {
    if (this.data.limit || this.data.phase !== 'question') return
    const touch = event.touches[0], { id, index, label } = event.currentTarget.dataset
    if (!touch) return
    const x = touch.clientX, y = touch.clientY
    if (!Number.isFinite(x) || !Number.isFinite(y)) return
    const gesture = { x, y, id, index, label, rects: [], moved: false }
    this.gesture = gesture
    wx.createSelectorQuery().in(this).selectAll(id ? '.match-target' : '.letter-drop').boundingClientRect(rects => {
      if (this.gesture === gesture) gesture.rects = rects || []
    }).exec()
  },

  dragMove(event) {
    const gesture = this.gesture, touch = event.touches[0]
    if (!gesture || !touch) return
    const x = touch.clientX, y = touch.clientY
    if (!gesture.moved && Math.hypot(x-gesture.x,y-gesture.y) < 8) return
    gesture.moved = true
    this.setData({ drag: { x, y, label: gesture.label } })
  },

  dragEnd(event) {
    const gesture = this.gesture, point = event.changedTouches[0]
    this.clearDrag()
    if (!gesture || !gesture.moved || !point) return
    const match = gesture.rects.find(rect => rect && rect.left <= point.clientX && rect.right >= point.clientX &&
      rect.top <= point.clientY && rect.bottom >= point.clientY)
    if (!match) return
    if (gesture.id && match.dataset) this.match(gesture.id, match.dataset.id)
    else this.placeLetter(Number(gesture.index))
  },

  clearDrag() {
    this.gesture = null
    if (this.data.drag) this.setData({ drag: null })
  }
})
