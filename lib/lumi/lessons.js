const words = {
  home:['hello','apple','cat'], animals:['cat','dog','bird'], fruit:['apple','banana','orange'],
  rainbow:['red','blue','circle'], numbers:['one','three','five'], letters:['cat','sun','cup'],
  stories:['bird','star','hello'], life:['hello','milk','school']
}

const script = {
  hello:['Hello!','你好！'], apple:['Apple','苹果'], cat:['Cat','猫'], dog:['Dog','狗'], bird:['Bird','鸟'],
  banana:['Banana','香蕉'],orange:['Orange','橙子'],red:['Red','红色'],blue:['Blue','蓝色'],
  circle:['Circle','圆形'],one:['One','一'],three:['Three','三'],five:['Five','五'],sun:['Sun','太阳'],cup:['Cup','杯子'],
  star:['Star','星星'],milk:['Milk','牛奶'],school:['School','学校'],
  apples:['I like apples.','我喜欢苹果。'], mydog:['This is my dog.','这是我的狗。'],
  fly:['The little bird can fly.','小鸟会飞。'], orbit:['We see three bright stars.','我们看见三颗明亮的星星。'],
  find:['Find the blue circle.','找到蓝色的圆形。'], saycat:['Listen to cat. Then say cat slowly.','先听 cat，再慢慢跟读。'],
  schoolhello:['Hello, it is nice to meet you.','你好，很高兴认识你。'],
  helloQ:['Hello, explorer! Can you say hello?','你好，探险家！向我问声好吧。'],
  howQ:['How are you today?','你今天感觉怎么样？'],
  shopQ:['Welcome to the fruit shop. What would you like?','欢迎来到水果店，你想要什么？'],
  shopMore:['Would you like an apple or a banana?','你想要一个苹果还是一根香蕉？'],
  animalQ:['Look at this little animal. What is it?','看这只小动物，它是什么？'],
  animalCan:['What can the bird do?','小鸟会做什么？'],
  menuQ:['Welcome! What would you like to drink?','欢迎！你想喝什么？'],
  menuEnd:['Here is your drink. What do you say?','给你饮料。你会说什么？'],
  schoolQ:['A new friend waves. What do you say?','新朋友向你挥手，你会说什么？'],
  schoolEnd:['You are ready to play. Ask your friend to join you.','准备好玩耍啦，邀请朋友一起吧。'],
  spaceQ:['Look up. Can you find the bright star?','抬头看，能找到那颗亮星吗？'],
  spaceEnd:['Three stars are near the ship. Count with me.','飞船旁有三颗星，跟我一起数。'],
  shortA:['Mira sees a seed.','米拉看见一颗种子。'],
  shortB:['Pip gives it water.','皮普给种子浇水。'],
  shortC:['A star flower grows.','一朵星星花长出来。'],
  midA:['Mira finds a tiny golden seed.','米拉发现了一颗小小的金种子。'],
  midB:['Pip gives the seed a drop of water.','皮普给种子浇了一滴水。'],
  midC:['A bright star flower opens in the night.','一朵明亮的星星花在夜里绽放。'],
  longA:['One quiet evening, Mira finds a golden seed beside the path.','一个宁静的傍晚，米拉在小路旁发现一颗金种子。'],
  longB:['Pip brings water and waits while the moon rises.','皮普带来水，等到月亮升起来。'],
  longC:['A star flower opens, and its light guides Pip home.','星星花开了，它的光指引皮普回家。']
}
const rows = id => ({id,en:script[id][0],zh:script[id][1],audio:'/speech/assets/'+id+'.mp3'})

const presets = {
  welcome:['Hello, little explorer! Ready to learn?','你好，小小探险家。准备好了吗？','Curious','curious'],
  try:['Great try! Listen and say it with me.','真棒，先听一遍，再跟我一起说。','Encourage','warm'],
  again:['Let’s try again. Take your time.','我们再试一次，慢慢来。','Teaching','warm'],
  done:['Well done, little explorer!','干得好，小小探险家！','Celebrate','happy'],
  curious:['What can you see? Let’s look together.','你看见了什么？我们一起找吧。','Curious','curious'],
  teach:['Listen first. Then say it with me.','先听一遍，再跟我一起说。','Teaching','calm'],
  read:['Let’s read a little story together.','我们一起读个小故事吧。','Reading','calm'],
  goodbye:['See you next time, explorer!','下次再见，小小探险家！','Goodbye','happy'],
  blocked:['Let’s try an English adventure.','我们继续英语探险吧。','Encourage','warm']
}

const scenarios = [
  {id:'greet',name:'和 Lumi 打招呼',goal:'问好并回应问候',turns:[['helloQ',['hello','hi','你好'],'Hello, Lumi!'],['howQ',['happy','good','fine','开心'],'I am happy.']]},
  {id:'fruit',name:'水果商店',goal:'用英语选择水果',turns:[['shopQ',['apple','banana','orange','苹果','香蕉','橙子'],'I would like an apple.'],['shopMore',['apple','banana','苹果','香蕉'],'A banana, please.']]},
  {id:'animals',name:'动物星球',goal:'介绍动物和动作',turns:[['animalQ',['cat','猫'],'It is a cat.'],['animalCan',['fly','飞'],'The bird can fly.']]},
  {id:'meal',name:'在餐厅点餐',goal:'点饮料并道谢',turns:[['menuQ',['milk','water','牛奶','水'],'Milk, please.'],['menuEnd',['thank','谢谢'],'Thank you.']]},
  {id:'school',name:'学校的新朋友',goal:'认识朋友并邀请对方',turns:[['schoolQ',['hello','hi','你好'],'Hello! Nice to meet you.'],['schoolEnd',['play','一起玩'],'Let’s play!']]},
  {id:'space',name:'太空探险任务',goal:'找到星星并计数',turns:[['spaceQ',['star','星星'],'I see a star.'],['spaceEnd',['three','三'],'One, two, three.']]}
]

const focus = {home:'greet',animals:'animals',fruit:'fruit',rainbow:'space',numbers:'space',letters:'greet',stories:'space',life:'meal'}

function items(topic, mode, difficulty) {
  if (mode==='word') return (words[topic]||words.home).map(rows)
  if (mode==='sentence') {
    const base={animals:'mydog',fruit:'apples',rainbow:'find',numbers:'orbit',letters:'saycat',life:'schoolhello',stories:'fly'}[topic] || 'hello'
    const ids = difficulty===1 ? ['hello',base,'apples','mydog'] : difficulty===2 ? [base,'apples','mydog','fly'] : [base,'fly','orbit','schoolhello']
    return [...new Set(ids)].map(rows)
  }
  const prefix=difficulty===1?'short':difficulty===2?'mid':'long'
  return ['A','B','C'].map((part,index)=>({...rows(prefix+part),art:'/speech/assets/story-'+index+'.jpg',
    detail:['找到种子','给种子浇水','看看开了什么花'][index]}))
}

function getScenario(id,topic='home') {
  return scenarios.find(item=>item.id===id) || scenarios.find(item=>item.id===focus[topic]) || scenarios[0]
}
function turnFor(id,index) {
  const scene=scenarios.find(item=>item.id===id)
  const turn=scene?.turns[index]
  if(!turn)return null
  const [prompt,keywords,example]=turn
  return { ...rows(prompt), keywords, example, index, total:scene.turns.length }
}

module.exports={ script,presets,items,scenarios,getScenario,turnFor }
