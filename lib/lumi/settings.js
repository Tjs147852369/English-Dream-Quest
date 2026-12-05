const key='english-dream-quest:lumi:v4'
const policy=1
const defaults={ ai:false, practice:true, voiceConsent:0, minutes:8, rate:1, chinese:1, frequency:'gentle' }
const {dayKey,review,summary}=require('../progress')
const {growth}=require('../growth')

function load(api=wx) {
  try {
    const saved=api.getStorageSync(key)
    if(saved && typeof saved==='object')return {settings:{...defaults,...saved.settings},days:saved.days||{}}
  } catch (_) {}
  return {settings:{...defaults},days:{}}
}
function save(state,api=wx) {
  try {api.setStorageSync(key,state);return true} catch (_) {return false}
}
function daily(state,at=Date.now()) {
  const id=dayKey(at)
  const oldest=dayKey(at-34*86400000)
  for(const date of Object.keys(state.days))if(date<oldest)delete state.days[date]
  return state.days[id] ||= { turns:0,seconds:0,practice:0,dialogs:0,stories:0,offline:0,mock:0,online:0 }
}
function status(state, at=Date.now()) {
  const data=daily(state,at)
  const limit=state.settings.frequency==='gentle'?12:24
  return { ...data, limit, remaining:Math.max(0,state.settings.minutes*60-data.seconds),
    canRecord:state.settings.ai && state.settings.practice && state.settings.voiceConsent===policy &&
      data.turns<limit && data.seconds<state.settings.minutes*60 }
}
function record(state,{type,seconds=0,mode='offline'},at=Date.now()) {
  const data=daily(state,at)
  if(type==='turn') {
    if(data.turns >= status(state,at).limit)return false
    data.turns++
    data.seconds=Math.min(state.settings.minutes*60,data.seconds+Math.max(0,Math.ceil(seconds)))
    if(['mock','online','offline'].includes(mode))data[mode]++
  } else if(type==='practice')data.practice++
  else if(type==='dialogue')data.dialogs++
  else if(type==='story')data.stories++
  else return false
  return true
}
function erase(api=wx) {
  for(const name of [key,'english-dream-quest:v1','english-dream-quest:v2'])api.removeStorageSync(name)
}

function reviewPlan(learning,lumi,at=Date.now()) {
  const stats=summary(learning,at), profile=growth(learning,at), due=review(learning,8,at)
  const focus=due[0]
  const recent=Object.entries(learning.words).filter(([,word])=>word.seen||word.attempts)
    .sort(([,a],[,b])=>b.last-a.last).slice(0,3)
  const hard=Object.entries(learning.words).filter(([,word])=>word.wrong>0).sort(([,a],[,b])=>b.wrong-a.wrong).slice(0,3)
  const topic=focus ? (focus.includes(':')?focus.split(':')[0]:'animals') :
    [...profile.planets].sort((a,b)=>a.learned/a.full-b.learned/b.full)[0].id
  const weekStart=dayKey(at-6*86400000)
  const weekDays=Object.entries(learning.days).filter(([date])=>date>=weekStart&&date<=dayKey(at)).map(([,record])=>record)
  const weeklyAttempts=weekDays.reduce((sum,record)=>sum+(record.attempts||0),0)
  const weeklyCorrect=weekDays.reduce((sum,record)=>sum+(record.correct||0),0)
  const voiceDays=Object.entries(lumi.days).filter(([date])=>date>=weekStart&&date<=dayKey(at)).map(([,record])=>record)
  const weekPractice=voiceDays.reduce((sum,record)=>sum+(record.practice||0),0)
  const names = records => records.map(([id,word])=>({id,text:word.en||id.split(':').pop()}))
  return { topic,planet:profile.planets.find(planet=>planet.id===topic)?.name || '动物星球',
    learned:stats.learned,mastered:stats.mastered,completed:stats.levels,level:learning.settings.difficulty||1,
    due:due.length,recent:names(recent),hard:names(hard),
    task:due.length?'先复习 '+Math.min(3,due.length)+' 个到期词，再听一句英语。':'先听 2 个英语词，再跟 Lumi 读 1 句。',
    week:weeklyAttempts ? '近七天答对 '+weeklyCorrect+' / '+weeklyAttempts+' 题，口语自练 '+weekPractice+' 次。先重听常错词，再放进一个新句子。' :
      '从短音频开始。可先体验一次跟读和一次听音选择，再根据完成记录调整。',
    today:status(lumi,at) }
}

module.exports={key,policy,load,save,daily,status,record,erase,reviewPlan}
