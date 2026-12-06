const {spelling}=require('./course/vocabulary')
const key = 'english-dream-quest:v2'
const legacyKey = 'english-dream-quest:v1'

const defaults = { voice: true, motion: true, reduced: false, music: true, volume: .85, voiceVolume: 1, quality: 'medium', limit: 20, difficulty: 1 }
const activeWord = id => !id.startsWith('stories:')

function read(name) {
  try { return wx.getStorageSync(name) || null } catch (_) { return null }
}

function load() {
  const saved = read(key)
  if (saved && saved.version === 2) {
    const {owned,equipped,room,...rest}=saved
    const legacySpentStars=Number.isFinite(saved.legacySpentStars) ? saved.legacySpentStars :
      Object.values(owned||{}).reduce((sum,cost)=>sum+(Number.isFinite(cost)&&cost>0?cost:0),0)
    const state={...rest,legacySpentStars,settings:{...defaults,...saved.settings}}
    if(owned!==undefined || equipped!==undefined || room!==undefined)save(state)
    return state
  }
  const legacy = read(legacyKey) || {}
  const rewards = {}
  const collected = Array.isArray(legacy.collected) ? legacy.collected : []
  collected.filter(index => Number.isInteger(index) && index >= 0 && index < 4)
    .forEach(index => { rewards['phrase:' + index] = 1 })
  const state = {
    version: 2, settings: { ...defaults, voice: legacy.voice !== false, motion: legacy.motion !== false },
    words: {}, days: {}, levels: {}, rewards, legacySpentStars:0, lastAt: 0
  }
  save(state)
  return state
}

function save(state) {
  try {
    wx.setStorageSync(key, state)
    return true
  } catch (error) {
    console.warn('Learning progress storage:', error)
    return false
  }
}

function dayKey(at) {
  const date = new Date(at)
  const pad = value => String(value).padStart(2, '0')
  return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate())
}

function day(state, at = Date.now()) {
  const id = dayKey(at)
  if (!state.days[id]) state.days[id] = { seconds: 0, attempts: 0, correct: 0, stars: 0, words: [], levels: 0 }
  return state.days[id]
}

function remaining(state, at = Date.now()) {
  const cap = state.settings.limit * 60
  if (!cap) return Infinity
  return Math.max(0, cap - (state.days[dayKey(at)]?.seconds || 0))
}

function addTime(state, seconds, at = Date.now()) {
  const gained = Math.min(Math.max(0, Math.floor(seconds)), remaining(state, at))
  if (gained) day(state, at).seconds += gained
  return gained
}

function stars(state) {
  return Object.values(state.rewards).reduce((sum, value) => sum + value, 0) -
    (state.legacySpentStars || 0)
}

function award(state, id, amount = 1, at = Date.now()) {
  if (state.rewards[id]) return 0
  state.rewards[id] = amount
  day(state, at).stars += amount
  return amount
}

function entry(state, id) {
  if (!state.words[id]) state.words[id] = { seen: 0, last: 0, attempts: 0, correct: 0, streak: 0, modes: {}, wrong: 0 }
  return state.words[id]
}

function learn(state, id, at = Date.now()) {
  const word = entry(state, id)
  word.seen += 1
  word.last = at
  state.lastAt = at
  const today = day(state, at)
  if (!today.words.includes(id)) today.words.push(id)
}

function describe(state,id,card) {
  const word=state.words[id]
  if(word && !word.en) Object.assign(word,{en:card.en,zh:card.zh,level:card.level||1})
  if(word && card.lexeme && !word.lexeme) word.lexeme=card.lexeme
}

function attempt(state, id, mode, correct, at = Date.now(), {stars = 1} = {}) {
  const word = entry(state, id)
  const today = day(state, at)
  word.attempts += 1
  today.attempts += 1
  word.last = state.lastAt = at
  if (correct) {
    word.correct += 1
    word.streak += 1
    word.modes[mode] = true
    today.correct += 1
    if (!today.words.includes(id)) today.words.push(id)
    return stars ? award(state, 'answer:' + mode + ':' + id, stars, at) : 0
  }
  word.wrong += 1
  word.streak = 0
  return 0
}

function complete(state, mode, level, correct, attempts, at = Date.now(), {stars = 2} = {}) {
  const id = mode + ':' + level
  const previous = state.levels[id]
  const best = previous && previous.attempts && previous.correct / previous.attempts > correct / Math.max(1, attempts)
  state.levels[id] = { at, correct: best ? previous.correct : correct, attempts: best ? previous.attempts : attempts }
  state.lastAt = at
  if (!previous) day(state, at).levels += 1
  return stars ? award(state, 'level:' + id, stars, at) : 0
}

function mastered(word) {
  return word.correct >= 3 && word.streak >= 2 && word.correct / word.attempts >= .75 && Object.keys(word.modes).length >= 2
}

function review(state, limit = 15, at = Date.now()) {
  const dayMs = 86400000
  return Object.entries(state.words).filter(([id,word])=>activeWord(id) && (!word.level || word.level<=(state.settings.difficulty||1))).map(([id, word]) => {
    const due = (at - word.last) / dayMs
    const ready = mastered(word)
    const interval = ready ? 7 : word.wrong && word.streak < 2 ? 0 : word.attempts ? 1 : 0
    const score = (due - interval) + (ready ? 0 : Math.min(word.wrong, 8) * 1.5) + (word.streak ? 0 : 1)
    return { id, due: due >= interval, score }
  }).filter(word => word.due).sort((a, b) => b.score - a.score).slice(0, limit).map(word => word.id)
}

function vocabularyIdentity(id,word) {
  if(word?.lexeme)return word.lexeme
  if(/^letters:[a-z]$/.test(id))return 'letter:'+id.slice(-1)
  return word?.en ? spelling(word.en) : id
}

function knowledge(state,id,at=Date.now()) {
  const word=state.words[id]
  if(!word || !(word.seen || word.attempts))return '尚未学习'
  if(mastered(word))return '已经掌握'
  if(review(state,Infinity,at).includes(id))return '需要复习'
  return '已经学习'
}

function summary(state, at = Date.now()) {
  const entries=Object.entries(state.words).filter(([id])=>activeWord(id))
  const words = entries.map(([,word])=>word)
  const unique = entries => new Set(entries.map(([id,word])=>vocabularyIdentity(id,word))).size
  const due=review(state,Infinity,at)
  const today = state.days[dayKey(at)] || {}
  const attempts = words.reduce((sum, word) => sum + word.attempts, 0)
  const correct = words.reduce((sum, word) => sum + word.correct, 0)
  const week = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(at)
    date.setDate(date.getDate() - (6 - index))
    const id = dayKey(date.getTime()), record = state.days[id] || {}
    return { id, label: id.slice(5).replace('-', '/'), minutes: Math.floor((record.seconds || 0) / 60),
      seconds: record.seconds || 0, words: unique((record.words || []).filter(activeWord).map(id=>[id,state.words[id]])), stars: record.stars || 0 }
  })
  const lastDate = state.lastAt ? new Date(state.lastAt) : null
  const time = lastDate ? [lastDate.getHours(), lastDate.getMinutes()].map(value => String(value).padStart(2,'0')).join(':') : ''
  return { stars: stars(state), learned: unique(entries.filter(([,word])=>word.seen>0 || word.correct>0)),
    mastered: unique(entries.filter(([,word])=>mastered(word))), review: unique(due.map(id=>[id,state.words[id]])),
    levels: Object.keys(state.levels).filter(id=>!id.startsWith('stories/')).length, attempts, accuracy: attempts ? Math.round(correct / attempts * 100) + '%' : '—',
    minutes: Math.floor((today.seconds || 0) / 60), seconds: today.seconds || 0, week,
    last: lastDate ? dayKey(state.lastAt) + ' ' + time : '暂无' }
}

module.exports = { load, save, day, dayKey, remaining, addTime, mastered, stars, award, learn, describe, attempt, complete, review, summary, knowledge, activeWord }
