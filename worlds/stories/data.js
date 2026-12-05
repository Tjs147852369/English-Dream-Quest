const {defineCourse,token}=require('../../lib/course/engine')
const panel=(id,en,zh,object)=>[id,en,zh,null,{picture:id,story:true,object}]
const words=(...pairs)=>pairs.map(([id,en,zh])=>token(id,en,{zh}))
module.exports=defineCourse({
  id:'stories',name:'童话星球',english:'Fairy Tale Planet',site:'星光图书馆',accent:'#ead3f4',tone:'#5b497a',
  preview:'/worlds/stories/assets/seed-1.jpg',intro:'听两本原创小绘本，找回种子和灯光。',
  chapters:[
    {id:'seed',label:'Mira and the Moon Seed',level:1,cards:[
      panel('seed-1','Mira finds a golden seed.','米拉发现一颗金色的种子。','种子'),
      panel('seed-2','Mira plants the seed.','米拉把种子种在土里。','嫩芽'),
      panel('seed-3','Pip brings water for the seed.','皮普带来水，给种子浇水。','水滴'),
      panel('seed-4','A star flower opens.','一朵星星形状的花开了。','星星花')
    ]},
    {id:'lantern',label:'Pip’s Star Lantern',level:1,cards:[
      panel('light-1','Pip carries a lantern by the lake.','皮普提着灯笼走在湖边。','灯笼'),
      panel('light-2','The wind blows. The lantern goes dark.','风吹过，灯笼熄灭了。','芦苇'),
      panel('light-3','Mira brings a little star.','米拉带来一颗小星星。','小星星'),
      panel('light-4','Mira and Pip walk home together.','米拉和皮普一起走回家。','回家的路')
    ]}
  ],
  modes:[
    {id:'recall',label:'听故事找画面',level:1,style:'listen'},
    {id:'order',label:'故事画面排队',level:2,ordered:true,rounds:[
      ['seed-3','按事件顺序排序 · The Moon Seed',['seed-1','seed-2','seed-3'],['seed-2','seed-3','seed-1','light-3']],
      ['light-3','按事件顺序排序 · The Star Lantern',['light-1','light-2','light-3'],['light-3','light-1','light-2','seed-4']]
    ]},
    {id:'meaning',label:'故事侦探',level:3,rounds:[
      ['seed-1','What does Mira find?','seed',words(['seed','A seed','一颗种子'],['shell','A shell','一个贝壳'],['book','A book','一本书']),'ask-seed',{showWord:true}],
      ['seed-3','What does Pip bring?','water',words(['water','Water','水'],['milk','Milk','牛奶'],['soup','Soup','汤']),'ask-water',{showWord:true}],
      ['light-2','What goes dark in the wind?','lantern',words(['lantern','The lantern','灯笼'],['moon','The moon','月亮'],['sun','The sun','太阳']),'ask-dark',{showWord:true}],
      ['light-4','Who walks home with Pip?','mira',words(['bear','A bear','熊'],['mira','Mira','米拉'],['duck','A duck','鸭子']),'ask-home',{showWord:true}]
    ]}
  ],
  prompts:{'ask-seed':'What does Mira find?','ask-water':'What does Pip bring?',
    'ask-dark':'What goes dark in the wind?','ask-home':'Who walks home with Pip?'}
})
