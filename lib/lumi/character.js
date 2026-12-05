const {motion}=require('./protocol')

// The model adapter takes the same softened pose as the native mesh renderer.
const sockets=Object.freeze({
  cape:'Body',pack:'Body',shell:'Body',antenna:'Antenna',jets:['Jet.L','Jet.R'],
  effect:'Body',gaze:'Head'
})

function character(factory,upload) {
  const adapter=factory(upload)
  if(typeof adapter?.draw!=='function')throw new Error('Lumi model adapter needs draw()')
  return adapter
}

module.exports={character,sockets,emotionActions:motion,expressionFields:['blink','smile','focus','mouth','lamp','jet']}
