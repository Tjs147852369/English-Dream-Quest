const {createScene}=require('../../lib/scene')
const {items,scenarios,getScenario,turnFor}=require('../../lib/lumi/lessons')
const protocol=require('../../lib/lumi/protocol')
const profile=require('../../lib/lumi/settings')
const {createSession,initial}=require('../../lib/lumi/session')
const progress=require('../../lib/progress')
const audio=require('../../lib/audio')

const modes=[
  {id:'word',name:'单词跟读',caption:'听一个词，再试着读一遍。'},
  {id:'sentence',name:'句子跟读',caption:'听整句，也可以放慢语速。'},
  {id:'dialogue',name:'情景对话',caption:'带着任务练习两轮英语。'},
  {id:'story',name:'英语绘本',caption:'听原创故事，找找藏在画里的线索。'}
]
const topics={home:'星光训练舱',animals:'动物星球',fruit:'水果星球',rainbow:'彩虹星球',numbers:'数字星球',
  letters:'字母星球',stories:'童话星球',life:'生活星球'}
const styleNames={word:'Teaching',sentence:'Speaking',dialogue:'Speaking',story:'Reading'}
const phonemes=[{id:'c',label:'/k/'},{id:'a',label:'/æ/'},{id:'t',label:'/t/'}]
const storyChoices=[
  {id:'lantern',name:'一盏灯笼'},{id:'flower',name:'一朵星星花'},{id:'hat',name:'一顶帽子'}
]

Page({
  data:{
    modes,scenarios,phonemes,storyChoices,top:30,bottom:10,topic:'home',topicName:topics.home,guide:false,
    mode:'word',lesson:null,pos:0,total:0,indexLabel:'',screen:'hub',slow:false,chinese:false,spoken:false,practiced:false,
    localPlaying:false,ended:false,storyFound:false,storyQuestion:false,feedback:'',stationEnabled:true,
    scenario:null,turn:null,dialogChoices:[],dialogReady:false,voice:{...initial},prefs:{},today:{},plan:null,
    limit:false,reduced:false
  },

  onLoad(query={}) {
    const info=wx.getWindowInfo?wx.getWindowInfo():wx.getSystemInfoSync()
    const capsule=wx.getMenuButtonBoundingClientRect()
    const topic=protocol.context(query.topic)
    this.entry=protocol.activities.includes(query.mode)?query.mode:''
    this.focus=/^[a-z0-9-]{1,36}$/i.test(query.focus||'')?query.focus:''
    this.setData({lite:query.lite==='1',modes:query.lite==='1'?modes.slice(0,2):modes,top:capsule?.height?capsule.top:(info.statusBarHeight||20)+5,
      bottom:Math.max(8,info.safeArea?info.screenHeight-info.safeArea.bottom:8),topic,topicName:topics[topic]})
  },

  onShow() {
    this.visible=true
    this.learning=progress.load()
    this.refresh()
    audio.configure(this.learning.settings)
    if(this.scene){this.scene.configure(this.learning.settings,this.learning.equipped);this.scene.resume()}
    if(!this.voiceFlow)this.voiceFlow=createSession({api:wx,config:()=>profile.load(),
      audio:{play:(file,handlers)=>audio.speak(file,{rate:handlers.rate,play:handlers.start,end:handlers.end,error:handlers.error}),stopVoice:audio.stopVoice},
      paint:voice=>{if(this.visible)this.setData({voice})},
      animate:(name,duration)=>this.scene?.play(name,duration),
      changed:()=>{if(this.visible)this.refresh()},
      answer:result=>{if(this.visible&&this.data.mode==='dialogue'&&result.mode==='mock'){
        this.setData({dialogReady:true,feedback:'模拟样例已演示，可以进入下一轮。'})
      }}
    })
    if(this.entry){const mode=this.entry;this.entry='';this.selectMode(mode)}
  },

  onReady() {
    wx.createSelectorQuery().in(this).select('#training-lumi').fields({node:true,size:true}).exec(results=>{
      const stage=results?.[0]
      if(!this.visible||!stage?.node||!stage.height)return
      try {
        this.scene=createScene(stage.node,{companion:true})
        this.scene.configure(this.learning.settings,this.learning.equipped)
        this.scene.resize(stage.width,stage.height,wx.getWindowInfo?.()?.pixelRatio || 1.5,{origin:stage.height*.63,span:stage.height*.91})
        this.scene.resume()
        this.scene.play('Curious')
        this.setData({guide:true})
      } catch (_) {this.setData({guide:false})}
    })
  },

  onHide() {
    this.visible=false
    this.voiceFlow?.cancel()
    this.stopClip()
    audio.stop()
    this.scene?.pause()
    this.setData({voice:{...initial}})
  },
  onUnload(){if(this.visible)this.onHide();this.scene?.dispose();this.scene=null},

  refresh() {
    this.lumi=profile.load()
    const plan=profile.reviewPlan(this.learning,this.lumi)
    this.setData({prefs:this.lumi.settings,today:plan.today,plan,stationEnabled:this.lumi.settings.practice,
      reduced:!!this.learning.settings.reduced,limit:progress.remaining(this.learning)===0})
  },
  permit() {
    if(!profile.load().settings.practice){
      wx.showToast({title:'口语练习已由家长暂停',icon:'none'});return false
    }
    if(!progress.remaining(this.learning)){this.setData({limit:true});return false}
    return true
  },
  quit() {
    wx.navigateBack({fail:()=>wx.reLaunch({url:'/pages/dream/index'})})
  },
  hub() {
    this.voiceFlow.cancel()
    this.stopClip()
    this.setData({screen:'hub',ended:false,storyQuestion:false,feedback:''})
    this.scene?.play('Curious')
  },
  chooseMode(event){this.selectMode(event.currentTarget.dataset.id)},
  selectMode(mode) {
    if(!protocol.activities.includes(mode)||!this.permit())return
    this.voiceFlow?.cancel()
    this.stopClip()
    if(mode==='dialogue'){
      const scene=getScenario('',this.data.topic)
      this.setData({screen:'practice',mode,scenario:scene,ended:false})
      this.prepareTurn(0)
    } else {
      this.deck=items(this.data.topic,mode,this.learning.settings.difficulty||1)
      this.setData({screen:'practice',mode,total:this.deck.length,ended:false})
      const start=this.deck.findIndex(card=>card.id===this.focus)
      this.focus=''
      this.show(Math.max(0,start))
    }
  },
  show(pos) {
    const lesson=this.deck?.[pos]
    if(!lesson)return
    this.voiceFlow?.cancel()
    this.stopClip()
    this.setData({lesson,pos,indexLabel:(pos+1)+' / '+this.deck.length,spoken:false,practiced:false,storyFound:false,
      storyQuestion:false,feedback:'',chinese:this.data.prefs.chinese===2})
    this.scene?.play(this.data.mode==='story'?'Reading':'Point')
  },
  shift(event){if(this.permit()&&!this.data.voice.busy)this.show(this.data.pos+Number(event.currentTarget.dataset.delta))},
  slow(){this.setData({slow:!this.data.slow})},
  showChinese(){this.setData({chinese:!this.data.chinese})},
  stopClip(){
    this.clipVersion=(this.clipVersion||0)+1
    audio.stopVoice()
    if(this.data.localPlaying)this.setData({localPlaying:false})
  },
  hear(event={}) {
    if(!this.permit()||this.data.voice.busy)return
    const phoneme=event.currentTarget?.dataset?.phoneme
    const clip=phoneme&&phonemes.some(item=>item.id===phoneme) ? '/speech/assets/phoneme-'+phoneme+'.mp3' : this.data.lesson?.audio
    if(!clip)return
    this.stopClip()
    const token=this.clipVersion
    let duration=0
    this.setData({localPlaying:true})
    const end=()=>{
      if(!this.visible||token!==this.clipVersion)return
      this.setData({localPlaying:false,spoken:true})
      if(duration){
        progress.addTime(this.learning,Math.ceil(duration))
        progress.save(this.learning)
      }
      this.scene?.play('Idle')
    }
    const started=audio.speak(clip,{rate:this.data.slow ? .75 :(this.data.prefs.rate||1),play:seconds=>{
      duration=seconds
      this.scene?.play(styleNames[this.data.mode],Math.max(1,seconds||1.7))
    },end,error:()=>{end();wx.showToast({title:'这段语音可重听',icon:'none'})}})
    if(!started)end()
  },

  input(){
    return {topic:this.data.topic,activity:this.data.mode,item:this.data.lesson?.id,
      difficulty:this.learning.settings.difficulty||1,scenario:this.data.scenario?.id,turn:this.data.turn?.index||0}
  },
  mic(){
    if(this.voiceFlow.state.recording){this.voiceFlow.stop();return}
    if(!this.permit())return
    this.stopClip()
    audio.stop()
    void this.voiceFlow.record(this.input())
  },
  simulate(){
    if(!this.permit()||this.voiceFlow.state.busy)return
    this.stopClip()
    void this.voiceFlow.demo(this.input())
  },
  preset() {
    if(!this.permit()||this.voiceFlow.state.busy)return
    this.stopClip()
    this.voiceFlow.preset(this.input(),this.data.mode==='story'?'read':'teach')
  },
  voiceCancel(){this.voiceFlow.cancel();this.stopClip()},
  finishReading() {
    if(!this.permit()||this.data.practiced||this.data.voice.busy)return
    this.setData({practiced:true,feedback:'Great try! 已记录自练一次。'})
    this.count('practice')
    this.voiceFlow.preset(this.input(),'try')
  },
  count(type) {
    const prefs=profile.load()
    if(profile.record(prefs,{type})&&profile.save(prefs))this.refresh()
  },
  pickScenario(event) {
    if(!this.permit())return
    const scene=scenarios.find(item=>item.id===event.currentTarget.dataset.id)
    if(!scene)return
    this.voiceFlow.cancel()
    this.stopClip()
    this.setData({scenario:scene,ended:false})
    this.prepareTurn(0)
  },
  prepareTurn(index) {
    const turn=turnFor(this.data.scenario.id,index)
    if(!turn)return
    const valid={id:'fit',label:turn.example}
    const alternates=['Good night, moon.','This is my hat.','Please open the book.']
    const other={id:'different',label:alternates[(index+this.data.scenario.id.length)%alternates.length]}
    this.setData({turn,lesson:turn,pos:index,indexLabel:(index+1)+' / '+turn.total,ended:false,spoken:false,dialogReady:false,
      dialogChoices:index%2?[other,valid]:[valid,other],feedback:'',chinese:this.data.prefs.chinese===2})
  },
  chooseReply(event) {
    if(!this.permit() || this.data.dialogReady || this.data.voice.busy || this.data.ended)return
    if(event.currentTarget.dataset.id!=='fit'){
      this.setData({feedback:'再听一遍，想想 Lumi 正在问什么。'})
      this.scene?.play('Encourage')
      return
    }
    this.setData({dialogReady:true,feedback:'这句话适合这个情景！'})
    this.scene?.play('Happy')
  },
  nextTurn() {
    if(!this.permit()||!this.data.dialogReady||this.data.ended||this.data.voice.busy)return
    this.voiceFlow.cancel()
    this.stopClip()
    const turn=this.data.turn
    if(turn.index+1<turn.total){this.prepareTurn(turn.index+1);return}
    this.setData({ended:true,feedback:'两轮任务完成。See you next time!'})
    this.count('dialogue')
    this.voiceFlow.preset(this.input(),'goodbye')
  },
  discover(){
    if(!this.permit()||!this.data.lesson?.art)return
    this.setData({storyFound:true})
    this.scene?.play('Reading')
  },
  question(){
    if(this.data.mode==='story'&&this.permit()&&!this.data.ended)this.setData({storyQuestion:true,feedback:''})
  },
  chooseStory(event) {
    if(this.data.ended || !this.data.storyQuestion || !this.permit())return
    if(event.currentTarget.dataset.id==='flower') {
      this.setData({ended:true,feedback:'答对了，是一朵星星花。'})
      this.count('story')
      this.voiceFlow.preset(this.input(),'done')
    } else {
      this.setData({feedback:'再看一眼最后一幅画，找找植物开出了什么。'})
      this.scene?.play('Encourage')
    }
  }
})
