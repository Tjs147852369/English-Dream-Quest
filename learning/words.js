const records = [
  ['Cat', '猫', 'This is a cat.', 'The cat is cute.', 'Find the cat.'],
  ['Dog', '狗', 'This is a dog.', 'The dog can run.', 'Where is the dog?'],
  ['Rabbit', '兔子', 'This is a rabbit.', 'The rabbit can hop.', 'Where is the rabbit?'],
  ['Bear', '熊', 'This is a bear.', 'The bear is big.', 'Help the bear.'],
  ['Lion', '狮子', 'This is a lion.', 'The lion has a mane.', 'Find the lion.'],
  ['Tiger', '老虎', 'This is a tiger.', 'The tiger has stripes.', 'Where is the tiger?'],
  ['Elephant', '大象', 'This is an elephant.', 'The elephant has a long trunk.', 'Help the elephant.'],
  ['Monkey', '猴子', 'This is a monkey.', 'The monkey can climb.', 'Find the monkey.'],
  ['Panda', '熊猫', 'This is a panda.', 'The panda eats bamboo.', 'Where is the panda?'],
  ['Duck', '鸭子', 'This is a duck.', 'The duck can swim.', 'Help the duck.'],
  ['Bird', '鸟', 'This is a bird.', 'The bird can fly.', 'Help the little bird.'],
  ['Fish', '鱼', 'This is a fish.', 'The fish lives in water.', 'Find the fish.'],
  ['Giraffe', '长颈鹿', 'This is a giraffe.', 'The giraffe has a long neck.', 'Where is the giraffe?'],
  ['Fox', '狐狸', 'This is a fox.', 'The fox has a big tail.', 'Help the fox.'],
  ['Penguin', '企鹅', 'This is a penguin.', 'The penguin can swim.', 'Find the penguin.']
]

const {resources}=require('../lib/course/vocabulary')
const additions=require('./vocabulary')
const basics=['猫很可爱。','狗会跑。','兔子会蹦。','熊很大。','狮子有鬃毛。','老虎有条纹。','大象有长鼻子。','猴子会攀爬。','熊猫吃竹子。','鸭子会游泳。','鸟会飞。','鱼生活在水里。','长颈鹿的脖子很长。','狐狸有一条大尾巴。','企鹅会游泳。']
const groups=['家中伙伴','家中伙伴','家中伙伴','森林伙伴','草原与远方','森林伙伴','草原与远方','森林伙伴','森林伙伴','水边动物','会飞的朋友','水边动物','草原与远方','森林伙伴','海洋伙伴']
const words = [...records.map(([en,zh,first,example,rescue],index)=>({
  id:en.toLowerCase(),en,zh,first,firstZh:'这是一'+({猫:'只猫',狗:'只狗',兔子:'只兔子',熊:'头熊',狮子:'头狮子',老虎:'只老虎',大象:'头大象',猴子:'只猴子',熊猫:'只熊猫',鸭子:'只鸭子',鸟:'只鸟',鱼:'条鱼',长颈鹿:'只长颈鹿',狐狸:'只狐狸',企鹅:'只企鹅'}[zh])+'。',example,rescue,exampleZh:basics[index],category:groups[index],legacy:true
})),...additions.map(([category,id,en,zh,example,exampleZh])=>({
  category,id,en,zh,example,exampleZh,rescue:'Find the '+en.toLowerCase()+'.'
}))].map((word,index)=>{
  const {id,en,legacy}=word
  const dir='/learning/assets/'
  const shared=resources(en,'animal','animals-'+id)
  const head=shared.sharedImage || dir+'heads/'+id+'.jpg'
  const wordAudio=shared.sharedVoice || dir+'audio/'+id+'-word.mp3'
  const lineAudio=dir+'audio/'+id+'-line.mp3'
  return {...word,index,key:id,planet:'animals',level:1,lexeme:shared.lexeme,second:word.example,
    head,image:legacy?dir+'animals/'+id+'.jpg':head,wordAudio,lineAudio,
    voice:wordAudio,exampleVoice:lineAudio,rescueAudio:dir+'audio/'+id+'-rescue.mp3'}
})

const byId=Object.fromEntries(words.map(word=>[word.id,word]))
const categories=[...new Set(words.map(word=>word.category))]
module.exports={words,byId,categories}
