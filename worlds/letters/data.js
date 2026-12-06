const {vocabularyChapters}=require('../../lib/course/vocabulary')
const extra=vocabularyChapters(require('./vocabulary'),'cvc',2)
const {defineCourse,token}=require('../../lib/course/engine')

// Short US vowels and representative consonants. Q is explicitly taught in the common qu spelling.
const letters=[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ']
const sounds=['æ','b','k','d','ɛ','f','ɡ','h','ɪ','dʒ','k','l','m','n','ɑ','p','kw','ɹ','s','t','ʌ','v','w','ks','j','z']
const examples=['apple','bat','cat','dog','egg','fish','go','hat','in','jam','kite','leaf','map','nest','octopus','pig','quick','red','sun','top','up','van','web','box','yes','zebra']
const cards=letters.map((letter,i)=>[letter.toLowerCase(),letter,i===16?'字母 Q · 常见组合 qu':'字母 '+letter,
  (i===16?'Qu':letter)+' as in '+examples[i]+'.',
  {glyph:letter+'  '+letter.toLowerCase(),kind:'letter',sound:sounds[i],say:'Letter '+letter+'.'}])
const cvcRows=[['cat','Cat','猫'],['dog','Dog','狗'],['sun','Sun','太阳'],['hat','Hat','帽子'],['pig','Pig','猪'],['cup','Cup','杯子']]
const cvc=cvcRows.map(([id,en,zh])=>[id,en,zh,'I see '+(id==='sun'?'the':'a')+' '+id+'.',{kind:'cvc'}])
const caseRounds=letters.map((letter,i)=>{
  const lower=letter.toLowerCase(), options=[lower,letters[(i+7)%26].toLowerCase(),letters[(i+19)%26].toLowerCase()]
  return [lower,'为 '+letter+' 找到小写字母',lower,options.map(l=>token(l,l))]
})
const sequences=[0,3,6,9,12,15,18,21,23].map(i=>{
  const set=letters.slice(i,i+3),lower=set.map(l=>l.toLowerCase())
  return [lower[0],'从 '+set[0]+' 开始，按字母表排序',lower,[...set].reverse().map(l=>token(l.toLowerCase(),l))]
})
const spelling=[...cvcRows,...extra.flatMap(chapter=>chapter.cards)].map(([id])=>{
  const chars=[...new Set([...id,'x'])]
  return [id,'听单词，按顺序拼起来',[...id],chars.map(l=>token(l,l.toUpperCase())),id]
})

module.exports=defineCourse({
  id:'letters',name:'字母星球',english:'Alphabet Planet',site:'字母灯塔',accent:'#abe1f0',tone:'#375e78',
  preview:'/worlds/letters/assets/sky.jpg',intro:'听清字母名称，再听它在单词里的音。',
  chapters:[
    {id:'a-m',label:'大写与小写 · A–M',level:1,cards:cards.slice(0,13)},
    {id:'n-z',label:'大写与小写 · N–Z',level:1,cards:cards.slice(13)},
    {id:'short-vowels',label:'短元音 · CVC 拼读',level:2,cards:cvc}
  ,...extra],
  modes:[
    {id:'listen',label:'听音识字母名称',level:1,style:'listen',kind:'letter'},
    {id:'case',label:'字母配对',level:1,rounds:caseRounds},
    {id:'order',label:'安排字母队列',level:2,ordered:true,rounds:sequences},
    {id:'spell',label:'字母修复拼读',level:3,ordered:true,rounds:spelling}
  ]
})
