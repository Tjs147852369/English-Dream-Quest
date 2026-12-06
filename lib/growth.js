const { mastered }=require('./progress')
const catalog=[
  {id:'animals',name:'动物星球',full:60},
  {id:'fruit',name:'水果星球',full:40},
  {id:'rainbow',name:'彩虹星球',full:40},
  {id:'numbers',name:'数字星球',full:30},
  {id:'letters',name:'字母星球',full:60},
  {id:'life',name:'生活星球',full:70}
]

function growth(state) {
  const topics=Object.fromEntries(catalog.map(topic=>[topic.id,{...topic,learned:0,mastered:0}]))
  for(const [key,word] of Object.entries(state.words)) {
    if(!word.seen && !word.correct)continue
    const split=key.indexOf(':')
    const topic=topics[split<0?'animals':key.slice(0,split)]
    if(!topic)continue
    topic.learned++
    if(mastered(word))topic.mastered++
  }
  return {planets:Object.values(topics)}
}

module.exports={growth,catalog}
