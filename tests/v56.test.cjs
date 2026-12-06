const assert=require('node:assert/strict')
const {statSync}=require('node:fs')
const {test}=require('node:test')
const progress=require('../lib/progress')
const {makeRounds,unlocked}=require('../lib/course/engine')
const {words}=require('../learning/words')
const {choices}=require('../learning/games')

const courses=['fruit','rainbow','numbers','letters','life'].map(id=>require('../worlds/'+id+'/data'))
const cards=[...words,...courses.flatMap(course=>course.cards)]
const state=()=>({words:{},days:{},levels:{},rewards:{'old-earned':22},settings:{difficulty:1}})

test('six catalogs preserve unique curriculum IDs and every word can show art and play its own example',()=>{
  assert.deepEqual([words.length,...courses.map(course=>course.cards.length)],[60,40,40,30,60,70])
  assert.equal(new Set(cards.map(card=>card.planet+'/'+card.id)).size,300)
  assert.equal(new Set(cards.map(card=>card.lexeme)).size,283)
  for(const card of cards) {
    assert(card.en && card.zh && card.category && card.example && card.exampleZh && card.level<=3,card.key)
    assert(card.image || card.color || card.shape || Number.isInteger(card.amount) || card.glyph,card.key)
    for(const file of [card.voice,card.exampleVoice,card.image,card.head].filter(Boolean)) {
      assert(statSync('.'+file).size>200,file)
    }
  }
  const repeats=Object.groupBy(cards,card=>card.lexeme)
  for(const group of Object.values(repeats)) assert.equal(new Set(group.map(card=>card.voice)).size,1)
  assert.equal(courses[2].byId['40'].en,'Forty')
  assert.equal(courses[2].byId['0'].amount,0)
  assert(!courses[3].byId.a.voice.endsWith('-sound.mp3'))
})

test('new cards generate distinct and graded choices with the right audio at every study level',()=>{
  for(const course of courses)for(let difficulty=1;difficulty<=3;difficulty++){
    const eligible=unlocked(course,difficulty).flatMap(chapter=>chapter.cards)
    for(const card of eligible){
      const [round]=makeRounds(course,{style:'listen'},difficulty,[card.key])
      assert.equal(round.voice,card.voice)
      assert.deepEqual(round.correct,[card.id])
      assert.equal(new Set(round.choices.map(choice=>choice.id)).size,3)
    }
  }
  for(const animal of words) {
    const picked=choices(animal,1,words.filter(card=>card.category===animal.category))
    assert.equal(new Set(picked.map(card=>card.id)).size,3)
    assert(picked.some(card=>card===animal))
  }
})

test('cross-subject counts consolidate duplicate English while preserving old stars and per-topic history',()=>{
  const saved=state(), animal=words[0], alphabet=courses[3].byId.cat
  assert.equal(progress.knowledge(saved,animal.id),'尚未学习')
  progress.learn(saved,animal.id)
  progress.describe(saved,animal.id,animal)
  progress.learn(saved,alphabet.key)
  progress.describe(saved,alphabet.key,alphabet)
  assert.equal(progress.summary(saved).learned,1)
  assert.equal(progress.summary(saved).mastered,0)
  assert.equal(progress.stars(saved),22)
  assert.equal(saved.words[animal.id].seen,1)
  assert.equal(saved.words[alphabet.key].seen,1)
  for(const mode of ['study','listen','listen'])progress.attempt(saved,animal.id,mode,true,Date.now(),{stars:0})
  assert.equal(progress.knowledge(saved,animal.id),'已经掌握')
  assert.equal(progress.summary(saved).mastered,1)
})
