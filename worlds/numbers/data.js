const {vocabularyChapters}=require('../../lib/course/vocabulary')
const extra=vocabularyChapters(require('./vocabulary'),'number',1)
const {defineCourse,token}=require('../../lib/course/engine')
const names='One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve Thirteen Fourteen Fifteen Sixteen Seventeen Eighteen Nineteen Twenty'.split(' ')
const chinese='一 二 三 四 五 六 七 八 九 十 十一 十二 十三 十四 十五 十六 十七 十八 十九 二十'.split(' ')
const number=(n)=>String(n)
const digit=(n)=>token(number(n),number(n))
const cards=names.map((name,index)=>{
  const amount=index+1
  return [number(amount),name,chinese[index]+'（'+amount+'）',amount===1?'I see one star.':'I see '+name.toLowerCase()+' stars.',{amount,kind:'number'}]
})
const train=[1,3,5,8,10,13,16,18].map(start=>[
  number(start+1), '给数字列车排好顺序 · From '+start, [number(start),number(start+1),number(start+2)],
  [digit(start+2),digit(start),digit(start+1),digit(start+3<=20?start+3:start-1)], 'train-'+start
])
const treasure=[[3,7],[4,9],[8,6],[9,10],[12,16],[13,18],[17,15],[19,20]].map(([a,b])=>[
  number(Math.max(a,b)),'哪一组有更多星星？ · Which has more stars?',number(Math.max(a,b)),[digit(a),digit(b)],'more',{groups:[a,b]}
])
module.exports=defineCourse({
  id:'numbers',name:'数字星球',english:'Number Planet',site:'积木列车站',accent:'#dce2a8',tone:'#49577e',
  preview:'/worlds/numbers/assets/sky.jpg',intro:'数星星，开列车，看看哪边更多。',
  chapters:[{id:'one-ten',label:'数字 1–10',level:1,cards:cards.slice(0,10)},{id:'eleven-twenty',label:'数字 11–20',level:2,cards:cards.slice(10)},...extra],
  modes:[
    {id:'count',label:'星星计数',level:1,style:'count',kind:'number',maxAmount:20},
    {id:'pair',label:'听音配数字',level:1,style:'listenNumber',kind:'number'},
    {id:'train',label:'数字列车',level:2,ordered:true,rounds:train},
    {id:'more',label:'数量寻宝',level:2,rounds:treasure}
  ],
  prompts:{more:'Which group has more stars?',...Object.fromEntries(train.map(([_,prompt,,,voice])=>[voice,'Put the numbers in order. '+prompt.split('From ').pop()+'.']))}
})
