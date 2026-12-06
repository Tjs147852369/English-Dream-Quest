const {vocabularyChapters}=require('../../lib/course/vocabulary')
const extra=vocabularyChapters(require('./vocabulary'),'rainbow',1)
const { defineCourse, token }=require('../../lib/course/engine')
const color=(color)=>({color,kind:'color'})
const shape=(shape)=>({shape,kind:'shape'})
const pattern=(...colors)=>({pattern:colors,showWord:false})
module.exports=defineCourse({
  id:'rainbow',name:'彩虹星球',english:'Rainbow Planet',site:'云上彩虹桥',accent:'#e5b9f6',tone:'#5a4f79',preview:'/worlds/rainbow/assets/sky.jpg',
  intro:'给云朵上色，拼好彩虹桥。',
  chapters:[
    {id:'colors',label:'彩虹色谱',level:1,cards:[
      ['red','Red','红色','The apple is red.',color('#ed7574')],['blue','Blue','蓝色','The sky is blue.',color('#80acf1')],
      ['yellow','Yellow','黄色','The sun is yellow.',color('#f5d080')],['green','Green','绿色','The leaf is green.',color('#86c8a1')],
      ['purple','Purple','紫色','I see a purple flower.',color('#b391dd')],['orange','Orange','橙色','This is orange.',color('#f2aa72')],
      ['pink','Pink','粉色','The flower is pink.',color('#f2abc6')],['white','White','白色','The cloud is white.',color('#f7f3e9')],
      ['black','Black','黑色','The cat is black.',color('#28314b')],['brown','Brown','棕色','The bear is brown.',color('#ac7d69')]
    ]},
    {id:'shapes',label:'形状城堡',level:1,cards:[
      ['circle','Circle','圆形','This is a circle.',shape('circle')],['square','Square','正方形','This is a square.',shape('square')],
      ['triangle','Triangle','三角形','It has three sides.',shape('triangle')],['star','Star','星形','I see a star.',shape('star')],
      ['heart','Heart','心形','This is a heart.',shape('heart')]
    ]}
  ,...extra],
  modes:[
    { id:'paint',label:'给云朵上色',level:1,kind:'color',style:'paint',prompt:'按英文提示为云朵选颜色' },
    { id:'puzzle',label:'城堡形状拼图',level:1,kind:'shape',style:'shape' },
    { id:'repair',label:'彩虹图案修复',level:2,style:'pattern',rounds:[
      ['blue','看图案，选下一块颜色','blue',['blue','yellow','red'],null,pattern('#ed7574','#80acf1','#ed7574')],
      ['purple','看图案，选下一块颜色','purple',['purple','green','orange'],null,pattern('#86c8a1','#b391dd','#86c8a1')],
      ['yellow','看图案，选下一块颜色','yellow',['yellow','white','pink'],null,pattern('#f5d080','#f5d080','#f2abc6')],
      ['white','看图案，选下一块颜色','white',['yellow','white','pink'],null,pattern('#f2abc6','#f7f3e9','#f2abc6')]
    ]},
    { id:'find',label:'听音找颜色',level:1,kind:'color',style:'listen' }
  ]
})
