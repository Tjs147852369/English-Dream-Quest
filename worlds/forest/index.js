const { environmentPage } = require('../../lib/environment-page')
const progress = require('../../lib/progress')
const audio = require('../../lib/audio')
const {stations}=require('../../lib/lumi/home')
const {resources}=require('../../lib/course/vocabulary')
const byId=Object.fromEntries([['cat','猫'],['dog','狗'],['rabbit','兔子'],['bird','鸟'],['fish','鱼']].map(([id,zh])=>{
  const en=id[0].toUpperCase()+id.slice(1)
  return [id,{id,en,zh,wordAudio:resources(en,'animal').sharedVoice}]
}))

const lines = {
  cat:'The cat is sleeping.', dog:'The dog is wagging its tail.', rabbit:'The rabbit can hop.',
  bird:'The bird can fly.', fish:'The fish is swimming.'
}
const spots = [
  { id:'cat', x:42,y:62, size:80 },
  { id:'dog', x:54,y:73, size:84 },
  { id:'rabbit', x:31,y:76, size:76 },
  { id:'bird', x:24,y:36, size:60 },
  { id:'fish', x:78,y:65, size:67 }
].map(spot=>({ ...spot, word:byId[spot.id].en, label:byId[spot.id].zh, art:'/worlds/forest/assets/'+spot.id+'.png' }))

Page({
  ...environmentPage('forest'),
  data: { spots, selected:null, top:33,bottom:14,stars:0,drawing:false,reduced:false,animated:'' },

  meet(event) {
    const id=event.currentTarget.dataset.id, word=byId[id]
    if (!word || !spots.some(spot=>spot.id===id)) return
    if (!progress.remaining(this.state)) {
      wx.showToast({ title:'今天的探险时间到了', icon:'none' })
      return
    }
    clearTimeout(this.animalTimer)
    const restart = this.data.animated === id
    this.setData({ selected:{...word, action:lines[id]}, animated:restart?'':id,showAction:false },()=>{
      if (restart && this.visible && this.data.selected?.id === id) this.setData({animated:id})
    })
    this.animalTimer=setTimeout(()=>this.setData({ animated:'' }),990)
    if (this.scene) this.scene.play(id==='bird'?'Inspect':'Point')
    audio.music('/assets/vocab/forest.mp3')
    audio.sound('animal')
    this.followVoice(word,word.wordAudio)
  },

  followVoice(word,path) {
    let duration=1
    const saveVisit=()=>{
      if(!this.visible || !progress.remaining(this.state))return
      progress.learn(this.state,word.id)
      progress.describe(this.state,word.id,word)
      progress.addTime(this.state,Math.max(1,Math.ceil(duration || 1)))
      progress.save(this.state)
    }
    const played=audio.speak(path,{play:seconds=>{duration=seconds},end:saveVisit,
      error:()=>wx.showToast({title:'点动物重试发音',icon:'none'})})
    if(!played)saveVisit()
  },

  hearAction() {
    const word=this.data.selected
    if(!word)return
    if(!progress.remaining(this.state)){wx.showToast({title:'今天的探险时间到了',icon:'none'});return}
    this.setData({showAction:true})
    audio.music('/assets/vocab/forest.mp3')
    this.followVoice(word,'/worlds/forest/assets/'+word.id+'-action.mp3')
  },

  trainWithLumi(){stations(wx,'animals','word',this.data.selected?.id)},

  lessons() { wx.navigateTo({ url:'/learning/planet/index' }) }
})
