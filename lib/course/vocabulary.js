const shared = require('./vocabulary-shared')
const images=Object.fromEntries(Object.values(shared).flatMap(item=>(item.senses || []).map(sense=>[sense,item.id])))

function spelling(text) {
  return text.normalize('NFKC').toLowerCase().replace(/[’‘]/g,"'").replace(/[.!?]+$/, '').trim()
}

function resources(en, kind, sense = '') {
  const key=spelling(en)
  if (kind==='letter') return {lexeme:'letter:'+key}
  const item=shared[key]
  return {lexeme:key, sharedVoice:item && !item.visualOnly && '/assets/vocab/'+item.id+'.mp3',
    sharedImage:images[sense] ? '/assets/vocab/'+images[sense]+'.jpg' : ''}
}

function vocabularyChapters(rows, kind, level=1) {
  const groups=new Map()
  for (const [label,id,en,zh,example,exampleZh,visual] of rows) {
    if (!groups.has(label)) groups.set(label,[])
    const art={kind,exampleZh}
    if(visual?.startsWith('color:')) { art.color=visual.slice(6); if(kind==='rainbow')art.kind='color' }
    else if(kind==='rainbow'){
      if(visual?.startsWith('shape:'))art.shape=visual.slice(6)
      else if(label==='平面形状')art.shape=id
      else art.vector=id
      art.kind=art.color?'color':art.shape?'shape':label==='立体形状'?'solid':'description'
    } else if(kind==='number' && id!=='dozen') art.amount=Number(id)
    else if(id==='dozen')art.vector=id
    else if(visual)art.picture=visual
    else if(kind==='cvc')art.glyph=en
    groups.get(label).push([id,en,zh,example,art])
  }
  return [...groups].map(([label,cards],index)=>({id:'vocab-'+index,label,level,cards}))
}

module.exports={spelling,resources,vocabularyChapters}
