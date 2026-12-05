const { dayKey, mastered }=require('./progress')
const catalog=[
  {id:'animals',name:'动物星球',full:15},
  {id:'fruit',name:'水果星球',full:12},
  {id:'rainbow',name:'彩虹星球',full:15},
  {id:'numbers',name:'数字星球',full:20},
  {id:'letters',name:'字母星球',full:32},
  {id:'stories',name:'童话星球',full:8},
  {id:'life',name:'生活星球',full:27}
]

function growth(state,at=Date.now()) {
  const topics=Object.fromEntries(catalog.map(topic=>[topic.id,{...topic,learned:0,mastered:0,levels:0,book:[]}]))
  for(const [key,word] of Object.entries(state.words)) {
    if(!word.seen && !word.correct)continue
    const split=key.indexOf(':')
    const topic=topics[split<0?'animals':key.slice(0,split)]
    if(!topic)continue
    const id=key.slice(split+1)
    const ready=mastered(word)
    topic.learned++
    if(ready)topic.mastered++
    topic.book.push({key,en:word.en||id[0].toUpperCase()+id.slice(1),zh:word.zh||'',ready})
  }
  for(const level of Object.keys(state.levels)) {
    const index=level.indexOf('/')
    const topic=topics[index<0?'animals':level.slice(0,index)]
    if(topic)topic.levels++
  }
  const planets=Object.values(topics).map(topic=>({...topic,badge:topic.learned>=3&&topic.levels>=1}))
  const learned=planets.reduce((sum,topic)=>sum+topic.learned,0)
  const badges=planets.filter(topic=>topic.badge).length
  const cleared=planets.reduce((sum,topic)=>sum+topic.levels,0)
  const today=state.days[dayKey(at)]||{}
  return { planets,badges,learned,cleared,level:1+Math.floor((learned+cleared*2)/9),
    missions:[{id:'learn',name:'认识或练习 3 个词',current:Math.min(3,today.words?.length||0),target:3},
      {id:'play',name:'完成 1 个新的游戏关卡',current:Math.min(1,today.levels||0),target:1}] }
}

const roomItems=[
  {id:'planetModel',name:'环纹星球模型',slot:'model',cost:4,tone:'#c3b7f9'},
  {id:'pillow',name:'暖金云朵靠枕',slot:'pillow',cost:3,tone:'#ffe3b2'},
  {id:'books',name:'梦境绘本套装',slot:'books',cost:5,tone:'#aee8d4'}
]

module.exports={growth,catalog,roomItems}
