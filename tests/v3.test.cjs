const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { test } = require('node:test')
const { makeRounds, grade, unlocked } = require('../lib/course/engine')
const { createScenery } = require('../lib/scenery')
const { createMotion } = require('../lib/motion')
const { createLumi } = require('../lib/lumi')

const root = path.resolve(__dirname, '..')
const courses = ['fruit','rainbow'].map(id => require('../worlds/'+id+'/data'))

test('fruit and rainbow media, difficulty gates and activity answers match the real course content', () => {
  assert.deepEqual(courses.map(course => course.cards.length),[12,15])
  for(const course of courses) {
    assert.equal(unlocked(course,1).length,2)
    assert.equal(new Set(course.cards.map(card=>card.key)).size,course.cards.length)
    for(const card of course.cards) {
      for(const media of [card.voice,card.exampleVoice,card.image].filter(Boolean)) assert(fs.existsSync(root+media),media)
    }
    for(const mode of course.modes) {
      const rounds=makeRounds(course,mode,3)
      assert(rounds.length > 0,mode.id)
      for(const round of rounds) {
        assert(round.word,mode.id)
        assert(round.correct.every(id=>round.choices.some(choice=>choice.id===id)))
        assert(grade(round,round.correct,mode.ordered))
        assert(!grade(round,[]))
      }
    }
  }
  const juice=courses[0].modes.find(mode=>mode.id==='juice')
  const [recipe]=makeRounds(courses[0],juice,2)
  assert.equal(juice.level,2)
  assert(grade(recipe,[...recipe.correct].reverse()))
  assert(!grade(recipe,[recipe.correct[0],recipe.correct[0]]))
})

test('3D forest and new destinations are valid indexed meshes with different scenery', () => {
  const sizes=[]
  for(const id of ['forest','fruit','rainbow','cabin']) {
    const loaded=[]
    const scene=createScenery(id,mesh=>{
      const size=mesh.vertices.length/9
      assert(Number.isInteger(size)&&size<65536)
      assert(mesh.vertices.every(Number.isFinite))
      assert(mesh.indices.every(vertex=>vertex>=0&&vertex<size))
      loaded.push(size)
      return mesh
    })
    assert.equal(scene.solids.length,2)
    sizes.push(loaded.join(','))
  }
  assert.equal(new Set(sizes).size,sizes.length)
})

test('new Lumi poses animate limbs and begin with continuity through the shared character interface', () => {
  const model=createLumi(mesh => mesh)
  for(const name of ['Clap','Stretch','Walk','Inspect','Prop','Outfit','Goodbye','Charge']) {
    const motion=createMotion(), start=motion.update(0,[0,0])
    motion.play(name)
    assert.deepEqual(motion.update(0,[0,0]),start)
    const pose=motion.update(.79,[0,0])
    assert(Object.values(pose).every(Number.isFinite))
    assert.notDeepEqual([pose.left,pose.reach,pose.stride,pose.lean,pose.nod],[start.left,start.reach,start.stride,start.lean,start.nod])
    let draws=0
    model.draw((mesh,material,transform)=>{
      draws++
      assert(transform.every(Number.isFinite))
      assert(mesh.indices.length>0 && material.length===2)
    },pose,.79)
    assert(draws>45)
  }
})

test('all planetary curricula have real media, coherent prompts and playable activity definitions', () => {
  const names=['fruit','rainbow','numbers','letters','stories','life']
  const counts=[12,15,20,32,8,27]
  const manifest=require('../app.json')
  const available=manifest.subpackages.map(pkg=>pkg.root)
  const worlds=require('../lib/worlds').worlds
  for(const [index,id] of names.entries()) {
    const course=require('../worlds/'+id+'/data')
    assert(available.includes('worlds/'+id))
    assert.equal(course.cards.length,counts[index])
    assert.equal(worlds.find(world=>world.route===id).count,counts[index])
    assert(fs.existsSync(root+course.ambience))
    for(const card of course.cards) {
      for(const media of [card.voice,card.exampleVoice,card.image].filter(Boolean)) assert(fs.statSync(root+media).size>1200,media)
    }
    for(const mode of course.modes) {
      for(let difficulty=mode.level;difficulty<=3;difficulty++) {
        const rounds=makeRounds(course,mode,difficulty)
        assert(rounds.length > 0,id+'/'+mode.id)
        for(const round of rounds) {
          assert(round.word && round.choices.every(Boolean))
          assert(round.correct.every(answer=>round.choices.some(choice=>choice.id===answer)))
          assert(grade(round,round.correct,mode.ordered))
          if(round.voice) assert(fs.existsSync(root+round.voice),round.voice)
        }
      }
    }
  }
})

test('phoneme recordings and letter names are independent, with age-adjustable spelling', () => {
  const letters=require('../worlds/letters/data')
  const alphabet=letters.cards.filter(card=>card.sound)
  assert.equal(alphabet.length,26)
  assert.equal(letters.byId.q.sound,'kw')
  assert.equal(letters.byId.a.sound,'æ')
  assert.equal(letters.modes.find(mode=>mode.id==='spell').level,3)
  for(const card of alphabet) {
    const name=fs.readFileSync(root+card.voice)
    const sound=fs.readFileSync(root+'/worlds/letters/assets/'+card.id+'-sound.mp3')
    assert(name.length>1200 && sound.length>1000,card.id)
    assert.notDeepEqual(name,sound,card.id)
  }
})

test('room badges and daily tasks depend on learning and completions', () => {
  const { growth, roomItems }=require('../lib/growth')
  const progress=require('../lib/progress')
  const state={words:{},levels:{},rewards:{},days:{},owned:{},equipped:{},settings:{difficulty:1}}
  progress.day(state).seconds=600
  assert.equal(growth(state).badges,0)
  assert.equal(growth(state).missions[0].current,0)
  for(const id of ['apple','banana','orange'])progress.learn(state,'fruit:'+id)
  progress.complete(state,'fruit/pick',1,3,3)
  const result=growth(state)
  assert.equal(result.badges,1)
  assert.equal(result.planets.find(topic=>topic.id==='fruit').book.length,3)
  assert.deepEqual(result.missions.map(task=>task.current),[3,1])
  const planet=roomItems.find(item=>item.slot==='model')
  assert.equal(progress.buy(state,planet),false)
  progress.award(state,'test-credit',4)
  assert(progress.buy(state,planet))
  assert.equal(state.equipped.model,'planetModel')
  assert(!progress.buy(state,planet))
})

test('all runtime packages stay below two megabytes of source and media', () => {
  const manifest=require('../app.json')
  const size=filename=>{
    const stat=fs.statSync(filename)
    return stat.isDirectory() ? fs.readdirSync(filename).reduce((total,name)=>total+size(path.join(filename,name)),0) : stat.size
  }
  const all=manifest.subpackages.map(pkg=>size(path.join(root,pkg.root)))
  const main=['app.js','app.json','app.wxss','sitemap.json','assets','lib','pages'].reduce((sum,file)=>sum+size(path.join(root,file)),0)
  assert.equal(all.length,9)
  assert(manifest.subpackages.some(pkg=>pkg.root==='speech'))
  assert([main,...all].every(value=>value<2_000_000))
})
