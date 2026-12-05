const p = require('./protocol')
const {presets,turnFor} = require('./lessons')

const wait = ms => new Promise(resolve=>setTimeout(resolve,ms))

function local(cue,mode='offline',activity='word') {
  const item=presets[cue]||presets.welcome
  return p.reply({en:item[0],zh:item[1],action:item[2],emotion:item[3],cue,activity},mode)
}

function createMock({ delay=wait }={}) {
  return {
    mode:'mock',
    async exchange(input, stage=()=>{}) {
      stage('Recognizing')
      await delay(270)
      const turn=input.activity==='dialogue' ? turnFor(input.scenario,input.turn) : null
      // This fixture is deliberately independent of microphone bytes.
      const fixture = input.fixture || turn?.example || (input.topic==='home'?'Hello, Lumi!':'I am ready.')
      const screened=p.screen(fixture)
      if(!screened.ok)return p.blocked('mock')
      stage('Thinking')
      await delay(550)
      const cue=input.activity==='dialogue'?(turn && turn.index+1>=turn.total?'done':'curious'):
        input.activity==='story'?'read':'try'
      return {...local(cue,'mock',input.activity),sampleText:screened.text}
    }
  }
}

function offline(input) {
  const cue=input.activity==='story'?'read':input.activity==='dialogue'?'curious':'teach'
  return local(cue,'offline',input.activity)
}

module.exports={createMock,offline,local}
