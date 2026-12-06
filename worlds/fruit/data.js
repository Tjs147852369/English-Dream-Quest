const {vocabularyChapters}=require('../../lib/course/vocabulary')
const extra=vocabularyChapters(require('./vocabulary'),'food',1)
const { defineCourse, token } = require('../../lib/course/engine')

const basket=[token('single','Single fruit',{zh:'单个篮'}),token('bunch','Bunch',{zh:'串串篮'}),token('pair','Pair',{zh:'成对篮'})]
const art=(picture)=>({picture,kind:'fruit'})
module.exports=defineCourse({
  id:'fruit',name:'水果星球',english:'Fruit Planet',site:'晨风果园',accent:'#ffd29a',tone:'#6c4c5d',preview:'/worlds/fruit/assets/sky.jpg',
  intro:'认水果，摘一篮，再调一杯果汁。',
  chapters:[
    { id:'orchard',label:'果园初见',level:1,cards:[
      ['apple','Apple','苹果','I like apples.',art('apple')],
      ['banana','Banana','香蕉','This is a banana.',art('banana')],
      ['orange','Orange','橙子','Can I have an orange?',art('orange')],
      ['grape','Grape','葡萄','These are grapes.',art('grape')],
      ['strawberry','Strawberry','草莓','I see a strawberry.',art('strawberry')],
      ['watermelon','Watermelon','西瓜','The watermelon is big.',art('watermelon')]
    ]},
    { id:'basket',label:'缤纷果篮',level:1,cards:[
      ['pear','Pear','梨','This is a pear.',art('pear')],
      ['peach','Peach','桃子','I like peaches.',art('peach')],
      ['mango','Mango','芒果','The mango is sweet.',art('mango')],
      ['pineapple','Pineapple','菠萝','This is a pineapple.',art('pineapple')],
      ['cherry','Cherry','樱桃','I have two cherries.',art('cherry')],
      ['lemon','Lemon','柠檬','The lemon is yellow.',art('lemon')]
    ]}
  ,...extra],
  modes:[
    { id:'pick',label:'果园采摘',level:1,prompt:'看一看，把正确的水果摘进篮子' },
    { id:'hear',label:'听音找水果',level:1,style:'listen' },
    { id:'sort',label:'整理果篮',level:1,rounds:[
      ['grape','看图：这篮水果如何摆放？','bunch',basket,null,{ showWord:true }],
      ['cherry','看图：这篮水果如何摆放？','pair',basket,null,{ showWord:true }],
      ['pineapple','看图：这篮水果如何摆放？','single',basket,null,{ showWord:true }],
      ['pear','看图：这篮水果如何摆放？','single',basket,null,{ showWord:true }]
    ]},
    { id:'juice',label:'果汁小屋',level:2,style:'juice',rounds:[
      ['apple','Apple and lemon',['apple','lemon'],['apple','lemon','pear','peach'],'recipe-one'],
      ['mango','Mango and orange',['mango','orange'],['mango','strawberry','orange','grape'],'recipe-two'],
      ['banana','Banana and strawberry',['banana','strawberry'],['pineapple','strawberry','banana','watermelon'],'recipe-three']
    ]}
  ],
  prompts:{'recipe-one':'Pick an apple and a lemon.','recipe-two':'Pick a mango and an orange.','recipe-three':'Pick a banana and a strawberry.'}
})
