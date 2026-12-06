const { words } = require('./words')

const modes = [
  { id: 'listen', name: '星空听音寻宝', rule: '听 Lumi 说单词，选出你听到的动物。', icon: '✧' },
  { id: 'match', name: '单词连连看', rule: '先选单词再点图片，也可以把单词拖到图片上。', icon: '↔' },
  { id: 'rescue', name: '动物救援行动', rule: 'Lumi 接到救援任务。听清指令，找到需要帮助的动物。', icon: '♡' },
  { id: 'spell', name: '字母修复计划', rule: '飞船缺了字母零件。听单词，点选或拖入字母修复飞船。', icon: 'Aa', advanced: true }
]

function shuffled(list) {
  const copy = list.slice()
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

function levelWords(mode, level, review, pool=words) {
  const start=((level-1)*3)%pool.length
  const rotated=pool.slice(start).concat(pool.slice(0,start))
  return [...new Map([...review,...rotated].map(word=>[word.id,word])).values()].slice(0,3)
}

function choices(target, level, pool=words) {
  const available=[...new Map([...pool,...words].map(word=>[word.id,word])).values()]
  const eligible=new Set(pool.map(word=>word.id))
  const distance=word=>Number(eligible.has(word.id))*2+Number(word.category===target.category)
  const others=shuffled(available.filter(word=>word.id!==target.id))
    .sort((a,b)=>distance(b)-distance(a)).slice(0,2)
  return shuffled([target,...others])
}

function letterTiles(word, level) {
  const letters = word.en.toUpperCase().split('')
  const others = shuffled('ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').filter(letter => !letters.includes(letter)))
  return shuffled(letters.concat(others.slice(0, level === 1 ? 1 : 2))
    .map((letter, index) => ({ letter, index, used: false })))
}

module.exports = { modes, shuffled, levelWords, choices, letterTiles }
