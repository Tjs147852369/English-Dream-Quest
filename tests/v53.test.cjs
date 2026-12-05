const {test}=require('node:test')
const assert=require('node:assert/strict')
const {coursePage}=require('../lib/course/page')
const {shortDeck,finishShort}=require('../lib/course/short-lesson')
const {words}=require('../learning/words')
const progress=require('../lib/progress')
const {unlocked}=require('../lib/course/engine')
const topics=['fruit','rainbow','letters','numbers','stories','life']

let animal
global.Page=definition=>{animal=definition}
require('../learning/planet/index')
delete global.Page

function setup(definition) {
  const storage=new Map()
  global.wx={
    getStorageSync:key=>storage.get(key),
    setStorageSync:(key,value)=>storage.set(key,value),
    showToast(){},
    createInnerAudioContext:()=>({
      destroy(){},play(){},pause(){},onEnded(){},onError(){},onPlay(){}
    })
  }
  const page={...definition,data:structuredClone(definition.data),
    visible:true,state:progress.load(),speech:{chinese:1,rate:1},
    setData(patch){Object.assign(this.data,patch)}}
  page.state.settings.limit=0
  return page
}

test('each of the existing six world courses has the same three-card listen and picture-pairing flow',()=>{
  for(const id of topics) {
    const course=require('../worlds/'+id+'/data')
    const page=setup(coursePage(course))
    page.reloadCourse()
    page.beginShort()
    assert.equal(page.data.view,'lesson',id)
    assert.equal(page.data.length,3,id)
    for(let i=0;i<3;i++)page.advanceShort()
    assert.equal(page.data.view,'play',id)
    assert.equal(page.data.total,3,id)
    assert(page.rounds.slice(0,2).every(item=>item.listen),id)
    assert.equal(page.rounds[2].listen,false,id)
    assert(page.rounds.every(round=>page.visited.has(round.word.key)),id)
    assert(page.rounds.every(round=>round.choices.length===3 && round.choices.some(choice=>choice.id===round.correct[0])),id)
    for(let i=0;i<3;i++) {
      page.pick({currentTarget:{dataset:{id:page.data.question.correct[0]}}})
      page.next()
    }
    assert.equal(page.data.done,true,id)
    assert.equal(page.data.earned,1,id)
    assert.equal(progress.stars(page.state),1,id)
    assert.equal(progress.summary(page.state).attempts,3,id)
    assert.equal(progress.summary(page.state).mastered,0,id)
  }
  delete global.wx
})

test('animal learning keeps existing images and rewards only after the recorded sessions finish',()=>{
  const page=setup(animal)
  page.beginShort()
  assert.equal(page.data.screen,'lesson')
  assert.equal(page.data.word.id,'cat')
  for(let i=0;i<3;i++)page.advanceShort()
  assert.equal(page.data.screen,'game')
  assert.equal(page.data.total,3)
  const incorrect=page.data.options.find(word=>word.id!==page.data.gameWord.id)
  page.chooseAnswer({currentTarget:{dataset:{id:incorrect.id}}})
  assert.equal(page.session.attempts,1)
  assert.equal(progress.stars(page.state),0)
  for(let i=0;i<3;i++) {
    assert.equal(page.data.matchingPrompt,i===2)
    page.chooseAnswer({currentTarget:{dataset:{id:page.data.gameWord.id}}})
    page.next()
  }
  assert.equal(page.data.phase,'complete')
  assert.equal(page.data.reward,1)
  assert.equal(progress.summary(page.state).learned,3)
  assert.equal(progress.summary(page.state).attempts,4)
  assert.equal(progress.summary(page.state).mastered,0)
  delete global.wx
})

test('the next short lesson prioritizes unseen eligible words and keeps the reward capped per planet and day',()=>{
  const page=setup(animal)
  const keys=shortDeck(words,page.state,word=>word.id).map(word=>word.id)
  keys.forEach(key=>progress.learn(page.state,key))
  const next=shortDeck(words,page.state,word=>word.id)
  assert(next.every(word=>!keys.includes(word.id)))
  const curriculum=require('../worlds/letters/data')
  assert(shortDeck(unlocked(curriculum,1).flatMap(chapter=>chapter.cards),page.state).every(word=>word.level===1))
  const at=new Date(2026,11,5,12).getTime()
  assert.equal(finishShort(page.state,'animals',3,3,at),1)
  assert.equal(finishShort(page.state,'animals',3,3,at),0)
  assert.equal(finishShort(page.state,'fruit',3,3,at),1)
  assert.equal(finishShort(page.state,'animals',3,3,at+86400000),1)
  assert.equal(progress.stars(page.state),3)
  delete global.wx
})
