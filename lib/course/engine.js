const {resources,spelling}=require('./vocabulary')
const {exampleTranslation}=require('./vocabulary-examples')

function shuffle(values, random = Math.random) {
  const copy = values.slice()
  for (let i = copy.length - 1; i > 0; i--) {
    const next = Math.floor(random() * (i + 1))
    ;[copy[i], copy[next]] = [copy[next], copy[i]]
  }
  return copy
}

function defineCourse(spec) {
  const base = '/worlds/' + spec.id + '/assets/'
  let ordinal=0
  const chapters = spec.chapters.map(chapter => ({
    ...chapter,
    cards: chapter.cards.map(row => {
      const [id, en, zh, example, art] = row
      const record=resources(en,art?.kind, spec.id+'-'+id)
      const exampleZh=art?.exampleZh || exampleTranslation(spec.id,id,ordinal,example)
      ordinal++
      const vector=art?.vector || (spec.id==='life' && id==='much' ? id : '')
      const localArt=art?.picture || (spec.id==='life' ? id : spec.id==='letters' && art?.kind==='cvc' && !art.color ? id : '')
      return { id, key: spec.id+':'+id, en, zh, example, exampleZh, planet:spec.id, category:chapter.label,
        level:chapter.level, ...art, lexeme:record.lexeme,
        voice:record.sharedVoice || base+id+'.mp3', exampleVoice:example?base+id+'-example.mp3':'',
        image:record.sharedImage || (vector ? base+vector+'.svg' : localArt ? base+localArt+'.jpg' : '') }
    })
  }))
  const cards=chapters.flatMap(chapter=>chapter.cards)
  return { ...spec, chapters, cards, byId:Object.fromEntries(cards.map(card=>[card.id,card])),
    ambience:base+'ambience.mp3', fullCount:cards.length }
}

function unlocked(course, difficulty) {
  return course.chapters.filter(chapter=>chapter.level<=difficulty)
}

function token(id,en,extra={}) { return { id,en,...extra } }

function roundFrom(course, entry) {
  const [word, prompt, correct, choices, voice, visual] = entry
  return { word:course.byId[word], prompt, scripted:true, englishOptions:course.id==='life'||course.id==='letters', correct:typeof correct==='string'?[correct]:correct,
    choices:choices.map(choice=>typeof choice==='string'?course.byId[choice]:choice),
    voice:voice?(course.prompts?.[voice] ? '/worlds/'+course.id+'/assets/'+voice+'.mp3' : course.byId[voice]?.voice || '/worlds/'+course.id+'/assets/'+voice+'.mp3'):course.byId[word].voice,
    listen:!!voice && !visual?.showWord, hint:voice ? (course.prompts?.[voice] || course.byId[voice]?.en) : '', ...visual }
}

function makeRounds(course, mode, difficulty, reviewIds, offset = 0) {
  const available=unlocked(course,difficulty).flatMap(chapter=>chapter.cards)
  const ids=new Set(available.map(card=>card.id))
  const canOffer = card=>(!mode.kind || card.kind===mode.kind) && (!mode.maxAmount || card.amount<=mode.maxAmount)
  if(mode.rounds && !reviewIds?.length) {
    const prompts=mode.rounds.filter(([word])=>ids.has(word))
    return shuffle(prompts.slice(offset%Math.max(1,prompts.length)).concat(prompts.slice(0,offset%Math.max(1,prompts.length))).slice(0,3))
      .map(prompt=>roundFrom(course,prompt))
  }
  const pool=available.filter(canOffer)
  const focused=reviewIds?.length ? pool.filter(card=>reviewIds.includes(card.key)) : pool
  if (!focused.length) return []
  const start = offset % focused.length
  const deck=(reviewIds?.length ? focused.slice().sort((a,b)=>reviewIds.indexOf(a.key)-reviewIds.indexOf(b.key)) : focused.slice(start).concat(focused.slice(0,start))).slice(0,3)
  return deck.map((card,index)=>{
    const options=shuffle(pool.filter(item=>item.id!==card.id && spelling(item.en)!==spelling(card.en)))
      .sort((a,b)=>Number(b.category===card.category)-Number(a.category===card.category)).slice(0,2)
    const clue=mode.style==='count'?card.amount:mode.style==='shape'?card.shape:null
    const isCount=mode.style==='count' || mode.style==='listenNumber'
    const choices=shuffle([card,...options]).map(option=>isCount ? token(option.id,String(option.amount)) : option)
    return { word:card, correct:[card.id], choices, voice:card.voice, clue,
      prompt:(mode.style==='listen' || mode.style==='listenNumber') ? '听英语，选择正确答案' : isCount ? '数一数，选择正确的数量' :
        mode.style==='shape' ? '选一个可以放进轮廓的形状' : (mode.prompt||'选择与英语相符的图案'),
      hint:mode.style==='shape' ? card.en : mode.hint,
      listen:mode.style==='listen' || mode.style==='listenNumber' }
  })
}

function grade(round, selected, ordered = false) {
  if (selected.length !== round.correct.length) return false
  return ordered ? selected.every((item,index)=>item===round.correct[index])
    : selected.every(item=>round.correct.includes(item)) && new Set(selected).size===selected.length
}

module.exports={ defineCourse, unlocked, token, makeRounds, grade, shuffle }
