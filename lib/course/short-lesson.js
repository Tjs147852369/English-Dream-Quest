const progress = require('../progress')

const size = 5

function shortDeck(cards, state, keyOf = card => card.key) {
  const seen = card => state.words[keyOf(card)]
  return cards.slice().sort((a,b) =>
    Number(Boolean(seen(a)?.seen || seen(a)?.correct)) - Number(Boolean(seen(b)?.seen || seen(b)?.correct)) ||
    (seen(a)?.last || 0) - (seen(b)?.last || 0)
  ).slice(0,size)
}

function remember(state, key, card, visited) {
  if (visited.has(key)) return false
  visited.add(key)
  progress.learn(state,key)
  progress.describe(state,key,card)
  return true
}

function finishShort(state, topic, correct, attempts, at = Date.now()) {
  progress.complete(state,topic+'/short','lesson',correct,attempts,at,{stars:0})
  return progress.award(state,'short-lesson:'+topic+':'+progress.dayKey(at),1,at)
}

module.exports = { shortDeck, remember, finishShort }
