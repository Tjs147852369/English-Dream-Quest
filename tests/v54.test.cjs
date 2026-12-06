const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const music=require('../lib/audio')
const progress=require('../lib/progress')
const {coursePage}=require('../lib/course/page')
const {makeRounds,unlocked}=require('../lib/course/engine')
const {optionPresentation}=require('../lib/course/quiz-ui')
const {words}=require('../learning/words')
const courses=['fruit','rainbow','numbers','letters','life'].map(id=>require('../worlds/'+id+'/data'))
const root=path.join(__dirname,'..')
let animal
global.Page=page=>{animal=page}
require('../learning/planet/index')
delete global.Page

function nativeFixture(def) {
  music.stop()
  const store=new Map(), tracks=[]
  global.wx={
    getStorageSync:key=>store.get(key),
    setStorageSync:(key,value)=>store.set(key,value),
    showToast(){},
    createInnerAudioContext(){
      const clip={plays:0,pauses:0,destroyed:false,duration:1,
        destroy(){this.destroyed=true},
        play(){this.plays++;this.played?.()},
        pause(){this.pauses++},
        onEnded(event){this.ended=event},
        onError(event){this.failed=event},
        onPlay(event){this.played=event}}
      tracks.push(clip)
      return clip
    }
  }
  const page={...def,data:structuredClone(def.data),state:progress.load(),visible:true,speech:{chinese:1,rate:1},
    setData(change){Object.assign(this.data,change)}}
  page.state.settings.limit=0
  music.configure(page.state.settings)
  return {page,store,tracks}
}

test('all reachable course prompts map to existing matching audio, and all animal portraits exist',()=>{
  function file(url){assert(typeof url==='string' && fs.statSync(root+url).size>1000,url)}
  for(const word of words){file(word.wordAudio);file(word.rescueAudio);file(word.head)}
  for(const course of courses)for(let diff=1;diff<=3;diff++){
    const pool=unlocked(course,diff).flatMap(chapter=>chapter.cards)
    for(const card of pool) {
      const [round]=makeRounds(course,{style:'listen'},diff,[card.key])
      assert.equal(round.voice,card.voice)
      file(round.voice)
    }
    for(const mode of course.modes.filter(item=>item.level<=diff))for(let offset=0;offset<Math.max(pool.length,mode.rounds?.length||0);offset++){
      for(const round of makeRounds(course,mode,diff,null,offset))file(round.voice)
    }
  }
})

test('third question uses its own native audio context, repeats, pauses, and releases on completion for all six planets',()=>{
  for(const definition of [animal,...courses.map(coursePage)]){
    const {page,tracks}=nativeFixture(definition)
    const animalPage=definition===animal
    if(!animalPage)page.reloadCourse()
    page.beginShort()
    for(let step=0;step<5;step++)page.advanceShort()
    const question=()=>animalPage?page.data.gameWord:page.data.question.word
    function correct(){
      const before=tracks.length
      const option=question().id
      const event={currentTarget:{dataset:{id:option}}}
      const answer=()=>animalPage?page.chooseAnswer(event):page.pick(event)
      answer()
      const [effect,...other]=tracks.slice(before)
      assert.equal(effect.src,'/assets/correct.wav')
      assert.deepEqual(other,[])
      const attempts=animalPage?page.session.attempts:page.attempts
      const stars=progress.stars(page.state)
      answer()
      assert.equal(animalPage?page.session.attempts:page.attempts,attempts)
      assert.equal(progress.stars(page.state),stars)
      page.next()
      assert(effect.destroyed, 'the answer effect must stop before the next prompt')
    }
    correct();correct()
    const desired=animalPage?question().wordAudio:question().voice
    const active=()=>tracks.filter(clip=>clip.src===desired && !clip.destroyed).at(-1)
    const initial=active()
    assert(initial,desired)
    assert.equal(initial.plays,1)
    const prompt=()=>animalPage?page.prompt():page.playPrompt()
    const pause=()=>animalPage?page.pauseAudio():page.toggleAudio()
    prompt()
    assert(initial.destroyed,desired)
    const replay=active()
    assert(replay && replay!==initial,desired)
    pause()
    assert.equal(replay.pauses,1)
    const before=tracks.length
    prompt()
    assert.equal(tracks.length,before)
    pause()
    assert.equal(replay.plays,2)
    correct()
    assert(replay.destroyed,desired)
    assert(!active(),desired)
    assert(animalPage?page.data.phase==='complete':page.data.done)
    music.stop()
  }
  delete global.wx
})

test('old equipment does not render or debit twice, and retired story records do not appear in live totals',()=>{
  const {store}=nativeFixture(animal)
  const old={...progress.load(),legacySpentStars:undefined,owned:{cape:3,pillow:4},equipped:{cape:'cape'},room:{lampOn:false},
    rewards:{'phrase:0':4,'level:stories/read:1':8},words:{},levels:{'stories/read:1':{}},days:{}}
  progress.learn(old,'cat')
  progress.learn(old,'stories:seed')
  store.set('english-dream-quest:v2',old)
  const migrated=progress.load()
  assert.equal(progress.stars(migrated),5)
  assert.equal(progress.stars(progress.load()),5)
  assert.equal(migrated.equipped,undefined)
  assert.equal(migrated.room,undefined)
  assert(migrated.words['stories:seed'])
  assert.equal(progress.summary(migrated).learned,1)
  assert.deepEqual(progress.review(migrated).filter(key=>key.startsWith('stories:')),[])
  assert.equal(progress.summary(migrated).levels,0)
  delete global.wx
})

test('option presentation uses plain glyphs and reduces columns for longer text',()=>{
  const alphabet=require('../worlds/letters/data')
  const letters=optionPresentation(['w','d','k'].map(letter=>alphabet.byId[letter]),'letters',false,1)
  assert.deepEqual(letters.choices.map(item=>item.label),['W','D','K'])
  assert.equal(letters.columns,3)
  assert(letters.choices.every(choice=>choice.large && !choice.subtitle))
  assert.equal(optionPresentation([{en:'w',id:'w'}],'letters',true,1).choices[0].label,'w')
  assert.equal(optionPresentation([{en:'Thank you for helping me today.'}],'life',true,2).columns,1)
  assert.equal(optionPresentation([{en:'Three',amount:3}],'numbers',false,1).choices[0].label,'3')
  for(const removed of ['cabin','stories']) {
    assert(!require('../app.json').subpackages.some(pkg=>pkg.root==='worlds/'+removed))
    assert(!fs.existsSync(path.join(root,'worlds',removed)))
  }
})
