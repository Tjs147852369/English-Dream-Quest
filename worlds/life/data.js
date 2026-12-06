const {vocabularyChapters}=require('../../lib/course/vocabulary')
const extra=vocabularyChapters(require('./vocabulary'),'daily',1)
const {defineCourse,token}=require('../../lib/course/engine')
const options=(...rows)=>rows.map(([id,en,zh])=>token(id,en,{zh}))
module.exports=defineCourse({
  id:'life',name:'生活星球',english:'Life Planet',site:'晨曦小镇',accent:'#bee6cf',tone:'#456373',
  preview:'/worlds/life/assets/sky.jpg',intro:'在学校问好，到街角买一杯牛奶。',
  chapters:[
    {id:'hello',label:'早上好 · 日常问候',level:1,cards:[
      ['morning','Good morning.','早上好。','Good morning, Lumi!',{glyph:'Morning'}],
      ['how','How are you?','你好吗？','How are you today?',{glyph:'How are you?'}],
      ['happy','I am happy.','我很开心。','I am happy to see you.',{glyph:'Happy'}],
      ['thanks','Thank you.','谢谢。','Thank you for your help.',{glyph:'Thank you'}],
      ['goodbye','See you later!','待会见！','See you later, Lumi!',{glyph:'See you'}]
    ]},
    {id:'home',label:'我们的家 · 家庭与用品',level:1,cards:[
      ['mom','Mom','妈妈','This is my mom.'],['dad','Dad','爸爸','This is my dad.'],['sister','Sister','姐姐或妹妹','This is my sister.'],['brother','Brother','哥哥或弟弟','Meet my brother.'],
      ['cup','Cup','杯子','This is my cup.'],['book','Book','书','Open your book.'],['bag','Bag','包','This is my bag.']
    ]},
    {id:'dress',label:'穿戴与动作 · 身体、衣物',level:1,cards:[
      ['head','Head','头','Touch your head.'],['eyes','Eyes','眼睛','Open your eyes.'],['hands','Hands','手','Wash your hands.'],['feet','Feet','脚','Look at your feet.'],
      ['hat','Hat','帽子','Put on your hat.'],['coat','Coat','外套','This is my coat.'],['shoes','Shoes','鞋子','Put on your shoes.'],
      ['jump','Jump','跳','Can you jump?'],['walk','Walk','走路','Let’s walk to school.'],['sit','Sit','坐','Sit down, please.']
    ]},
    {id:'shop',label:'街角商店 · 我要买东西',level:2,cards:[
      ['milk','I would like some milk.','我想要一些牛奶。','Could I have some milk, please?'],
      ['water','Can I have some water?','我可以喝一些水吗？','Water, please.'],
      ['bread','I would like some bread.','我想要一些面包。','Could I have some bread, please?'],
      ['much','How much is it?','它多少钱？','How much is this book?'],
      ['welcome','You’re welcome.','不客气。','You are welcome, little explorer!']
    ]}
  ,...extra],
  modes:[
    {id:'role',label:'小镇角色扮演',level:1,rounds:[
      ['morning','老师说 “Good morning!” 你怎么回应？','morning',['morning','thanks','goodbye'],'coach-morning'],
      ['happy','听 Lumi 的问题，选一句回答','happy',['thanks','happy','goodbye'],'coach-how'],
      ['thanks','收到礼物时，你会说什么？','thanks',['thanks','happy','how'],'coach-gift'],
      ['goodbye','离开公园，要怎么和朋友告别？','goodbye',['how','goodbye','thanks'],'coach-bye']
    ]},
    {id:'scene',label:'生活情景选择',level:1,rounds:[
      ['bag','上学装书，用哪个物品？','bag',['bag','cup','shoes']],
      ['coat','天气冷了，穿哪件衣服？','coat',['coat','cup','eyes']],
      ['cup','用什么盛水？','cup',['hat','cup','bag']],
      ['book','想读一个故事，你会打开什么？','book',['book','shoes','hands']]
    ]},
    {id:'listen',label:'听懂 Lumi 的指令',level:1,rounds:[
      ['head','听指令，做一做，然后选出对应的词','head',['head','feet','hands'],'act-head'],
      ['hat','听指令，做一做，然后选出对应的词','hat',['coat','hat','shoes'],'act-hat'],
      ['sit','听指令，做一做，然后选出对应的词','sit',['jump','sit','walk'],'act-sit'],
      ['hands','听指令，做一做，然后选出对应的词','hands',['eyes','hands','head'],'act-hands']
    ]},
    {id:'shop',label:'模拟购物',level:2,rounds:[
      ['milk','店员问你想喝什么。帮 Lumi 拿牛奶。','milk',options(['milk','Milk','牛奶'],['water','Water','水'],['bread','Bread','面包']),'shop-milk'],
      ['bread','面包和牛奶一起放进小购物篮。',['bread','milk'],options(['bread','Bread','面包'],['milk','Milk','牛奶'],['water','Water','水']),'shop-two'],
      ['much','你想知道价格，该如何问？','much',['much','welcome','happy'],'shop-cost']
    ]}
  ],
  prompts:{'coach-morning':'Good morning!','coach-how':'How are you?','coach-gift':'Here is a gift for you.',
    'coach-bye':'See you later!','act-head':'Touch your head.','act-hat':'Put on your hat.','act-sit':'Sit down, please.',
    'act-hands':'Wash your hands.','shop-milk':'I would like some milk, please.','shop-two':'Put bread and milk in the basket.',
    'shop-cost':'Ask how much it costs.'}
})
