function optionPresentation(choices, course, englishOptions, difficulty) {
  const entries = choices.map(option => {
    const glyph = option.glyph || option.en
    const letter = course === 'letters' && /^[a-z]$/i.test(option.en || '')
    const amount = course === 'numbers' && (Number.isFinite(option.amount) || /^\d+$/.test(option.en || ''))
    const label = letter ? option.en : amount ? String(option.amount ?? option.en) :
      (englishOptions ? option.en : option.zh || glyph)
    return {...option,label,large:Boolean(letter || amount),
      subtitle:!letter && !amount && englishOptions && difficulty===1 ? option.zh : ''}
  })
  const longest=entries.reduce((size,option)=>Math.max(size,option.label?.length || 0,option.subtitle?.length || 0),0)
  return {choices:entries,columns:longest>17?1:entries.length===3 && longest<=8?3:2}
}

module.exports={optionPresentation}
