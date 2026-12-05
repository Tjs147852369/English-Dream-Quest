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

const words = records.map(([en, zh, first, second, rescue], index) => {
  const id = en.toLowerCase()
  const dir = '/learning/assets/'
  return { id, en, zh, first, second, rescue, index, image: dir + 'animals/' + id + '.jpg',
    head:dir + 'heads/' + id + '.jpg', wordAudio: dir + 'audio/' + id + '-word.mp3',
    lineAudio: dir + 'audio/' + id + '-line.mp3',
    rescueAudio: dir + 'audio/' + id + '-rescue.mp3' }
})

module.exports = { words, byId: Object.fromEntries(words.map(word => [word.id, word])) }
