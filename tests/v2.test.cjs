const assert = require('node:assert/strict')
const { test } = require('node:test')
const fs = require('node:fs')
const path = require('node:path')
const progress = require('../lib/progress')
const { words } = require('../learning/words')
const { createMotion } = require('../lib/motion')
const { createPlanets } = require('../lib/planets')

const root = path.resolve(__dirname, '..')
const stateKey = 'english-dream-quest:v2'
const legacyKey = 'english-dream-quest:v1'
let storage
let recordings
let lastPage
let now
let dropTargets

global.Page = definition => { lastPage = definition }
global.wx = {
  getWindowInfo: () => ({ windowWidth: 390, windowHeight: 844, screenHeight: 844, safeArea: { bottom: 810 } }),
  getMenuButtonBoundingClientRect: () => ({ height: 32, top: 33, bottom: 65, left: 291 }),
  getStorageSync: key => storage.has(key) ? structuredClone(storage.get(key)) : undefined,
  setStorageSync: (key, value) => storage.set(key, structuredClone(value)),
  createInnerAudioContext() {
    const context = { onPlay(fn) { this.start = fn }, onEnded(fn) { this.end = fn },
      onError(fn) { this.error = fn }, play() { this.start?.() }, pause() {}, destroy() { this.destroyed = true } }
    recordings.push(context)
    return context
  },
  createSelectorQuery() {
    return { in() { return this }, selectAll() { return this }, boundingClientRect(fn) { this.rects = fn; return this },
      exec() { this.rects(dropTargets) } }
  },
  showToast() {}
}
require('../learning/planet/index')
const definition = lastPage

function page() {
  const vm = { ...definition, data: structuredClone(definition.data) }
  vm.setData = patch => {
    for (const [key, value] of Object.entries(patch)) {
      const parts = key.split('.')
      let target = vm.data
      for (const part of parts.slice(0, -1)) target = target[part] ||= {}
      target[parts.at(-1)] = value
    }
  }
  vm.onLoad({})
  vm.onShow()
  return vm
}

function event(dataset, details = {}) { return { currentTarget: { dataset }, ...details } }

function reset() {
  storage = new Map()
  recordings = []
  dropTargets = []
  now = Date.now()
}

test('migrates V1 settings and phrase rewards, and purchases only debit once', () => {
  reset()
  storage.set(legacyKey, { collected: [0, 0, 1, 3, 9], voice: false, motion: true })
  const state = progress.load()
  assert.equal(progress.stars(state), 3)
  assert.equal(state.settings.voice, false)
  const antenna = progress.items.find(item => item.id === 'antenna')
  assert(progress.buy(state, antenna))
  assert.equal(progress.stars(state), 1)
  assert.equal(progress.buy(state, antenna), false)
  progress.equip(state, antenna)
  progress.save(state)
  const reopened = progress.load()
  assert.equal(reopened.owned.antenna, 2)
  assert.equal(reopened.equipped.antenna, undefined)
  assert.equal(progress.award(reopened, 'phrase:1'), 0)
})

test('records browsing separately from mastery and prioritizes mistakes for review', () => {
  reset()
  const state = progress.load()
  for (let i = 0; i < 5; i++) progress.learn(state, 'cat', now)
  assert.equal(progress.summary(state, now).learned, 1)
  assert.equal(progress.summary(state, now).mastered, 0)
  assert.equal(progress.attempt(state, 'dog', 'listen', false, now), 0)
  assert.equal(progress.review(state, 2, now)[0], 'dog')
  progress.attempt(state, 'cat', 'listen', true, now)
  progress.attempt(state, 'cat', 'rescue', true, now)
  progress.attempt(state, 'cat', 'match', true, now)
  assert.equal(progress.summary(state, now).mastered, 1)
  assert(!progress.review(state, 15, now).includes('cat'))
  assert(progress.review(state, 15, now + 8*86400000).includes('cat'))
})

test('plays lesson audio and completes listen, rescue, drag matching, and spelling', () => {
  reset()
  const vm = page()
  try {
    vm.openLesson()
    vm.teach(event({ kind: 'word' }))
    const pronunciation = recordings.findLast(context => context.src === '/learning/assets/audio/cat-word.mp3')
    assert(pronunciation)
    assert.equal(vm.data.stats.learned, 0)
    pronunciation.end()
    assert.equal(vm.data.stats.learned, 1)
    assert.equal(vm.data.stats.mastered, 0)

    for (const mode of ['listen', 'rescue']) {
      vm.hub()
      vm.beginGame(mode)
      assert(recordings.some(record => record.src === vm.data.gameWord[mode === 'rescue' ? 'rescueAudio' : 'wordAudio']))
      const wrong = vm.data.options.find(word => word.id !== vm.data.gameWord.id)
      const stars = vm.data.stars
      vm.chooseAnswer(event({ id: wrong.id }))
      assert.equal(vm.data.phase, 'question')
      assert.equal(vm.data.stars, stars)
      assert(vm.data.feedback.includes('再试'))
      for (let round = 0; round < vm.data.total; round++) {
        vm.chooseAnswer(event({ id: vm.data.gameWord.id }))
        assert.equal(vm.data.phase, 'correct')
        vm.next()
      }
      assert.equal(vm.data.phase, 'complete')
      assert.equal(vm.data.scoreText, '5 / 6')
      assert(vm.data.reward > 0)
    }

    vm.hub()
    vm.beginGame('match')
    const first = vm.data.targets[0]
    dropTargets = [{ left: 58, right: 101, top: 57, bottom: 101, dataset: { id: first.id } }]
    vm.dragStart(event({ id: first.id, label: first.en }, { touches: [{ clientX: 2, clientY: 5 }] }))
    vm.dragMove(event({}, { touches: [{ clientX: 72, clientY: 74 }] }))
    vm.dragEnd(event({}, { changedTouches: [{ clientX: 72, clientY: 74 }] }))
    assert(vm.data.paired[first.id])
    for (const word of vm.data.targets.slice(1)) {
      vm.selectMatch(event({ id: word.id }))
      vm.matchPicture(event({ id: word.id }))
    }
    assert.equal(vm.data.phase, 'complete')

    vm.hub()
    vm.beginGame('spell')
    for (let round = 0; round < vm.data.total; round++) {
      for (const letter of vm.data.gameWord.en.toUpperCase()) {
        const tile = vm.data.tray.find(item => item.letter === letter && !item.used)
        vm.chooseLetter(event({ index: tile.index }))
      }
      assert.equal(vm.data.phase, 'correct')
      vm.next()
    }
    assert.equal(vm.data.phase, 'complete')
    assert.equal(vm.data.stats.levels, 4)
    assert.equal(progress.load().levels['spell:1'].correct, 5)
    assert.equal(progress.load().levels['listen:1'].attempts, 6)
    assert(vm.data.stats.attempts >= 20)
  } finally { vm.onUnload() }
})

test('daily time limit blocks lesson and game entry', () => {
  reset()
  const state = progress.load()
  state.settings.limit = 5
  progress.day(state).seconds = 300
  progress.save(state)
  const vm = page()
  try {
    assert.equal(vm.data.limit, true)
    vm.openLesson()
    vm.beginGame('rescue')
    assert.equal(vm.data.screen, 'hub')
  } finally { vm.onUnload() }
})

test('planet batches fit WebGL 1 indices and release all seven meshes', () => {
  const released = []
  const universe = createPlanets(mesh => {
    assert.equal(mesh.vertices.length % 9, 0)
    const vertices = mesh.vertices.length / 9
    assert(vertices < 65536)
    assert(mesh.indices.every(index => index >= 0 && index < vertices))
    return mesh
  }, mesh => released.push(mesh))
  assert.equal(universe.items.length, 7)
  assert.equal(new Set(universe.items.map(item => item.id)).size, 7)
  universe.dispose()
  assert.equal(released.length, 7)
})

test('every motion clip yields finite poses and begins from its current pose', () => {
  const clips = ['Idle','Greeting','Happy','Thinking','Listening','Speaking','Celebrate','Sleep',
    'Curious','Fly','Survey','Shy','Surprise','Point','Approach','Launch','Dance']
  for (const clip of clips) {
    const motion = createMotion()
    const first = motion.update(0,[0,0])
    motion.play(clip)
    assert.deepEqual(motion.update(0,[0,0]),first)
    for (let frame = 1; frame <= 180; frame++) {
      assert(Object.values(motion.update(frame/60,[.1,-.1])).every(Number.isFinite), clip)
    }
  }
})

test('each animal has a distinct JPEG and three packaged MP3 clips', () => {
  assert.equal(words.length, 15)
  assert.equal(new Set(words.map(word => word.id)).size, 15)
  for (const word of words) {
    const image = fs.readFileSync(root + word.image)
    assert.equal(image.readUInt16BE(0), 0xffd8)
    for (const audio of [word.wordAudio, word.lineAudio, word.rescueAudio]) {
      const bytes = fs.readFileSync(root + audio)
      assert.equal(bytes.toString('ascii',0,3), 'ID3')
      assert(bytes.length > 2000)
    }
  }
})
