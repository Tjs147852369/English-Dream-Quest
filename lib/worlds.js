const worlds = [
  { id: 'animals', unlocked: true, name: '动物星球', english: 'Animal Planet', topic: '动物单词', hue: 166 },
  { id: 'food', route: 'fruit', count:12, unlocked:true, name: '水果星球', english: 'Fruit Planet', topic: '水果与食物', hue: 18 },
  { id: 'rainbow', route:'rainbow', count:15, unlocked:true, name: '彩虹星球', english: 'Rainbow Planet', topic: '颜色与形状', hue: 303 },
  { id: 'numbers', route:'numbers', count:20, unlocked:true, name: '数字星球', english: 'Number Planet', topic: '数字与数量', hue: 44 },
  { id: 'stories', route:'stories', count:8, unlocked:true, name: '童话星球', english: 'Fairy Tale Planet', topic: '英语故事', hue: 267 },
  { id: 'letters', route:'letters', count:32, unlocked:true, name: '字母星球', english: 'Alphabet Planet', topic: '字母与自然拼读', hue: 200 },
  { id: 'daily', route:'life', count:27, unlocked:true, name: '生活星球', english: 'Life Planet', topic: '日常英语情景对话', hue: 142 }
]

const phrases = [
  { en: 'Hello, little explorer!', zh: '小小探险家，准备好开启今天的英语梦境了吗？', audio: '/assets/hello.wav' },
  { en: 'Are you ready?', zh: '准备好了吗？', audio: '/assets/ready.wav' },
  { en: 'Let’s explore the stars!', zh: '我们一起去探索星空吧！', audio: '/assets/stars.wav' },
  { en: 'Great job!', zh: '你做得真棒！', audio: '/assets/great.wav' }
]

module.exports = { worlds, phrases }
