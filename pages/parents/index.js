const {mixin,lumiData}=require('../../lib/lumi/home')
const {safeInsets,leave}=require('../../lib/interface')
const {catalog}=require('../../lib/growth')
const progress=require('../../lib/progress')
const audio=require('../../lib/audio')

const limits=[0,5,10,15,20,30,45,60], qualityIds=['low','medium','high']

Page({
  ...mixin(),
  data:{...lumiData,top:85,bottom:0,privacy:false,settings:{},stats:{},pausedAudio:false,
    courseTotal:catalog.reduce((sum,topic)=>sum+topic.full,0),
    limitLabels:limits.map(value=>value ? value+' 分钟' : '不限时'),
    difficulties:['萌芽启蒙','星光成长','梦境探索'],qualities:['低','中','高']},
  onLoad(){this.setData(safeInsets(wx))},
  onResize(){this.setData(safeInsets(wx))},
  onShow(){this.visible=true;this.state=progress.load();this.refresh();this.refreshMic()},
  onHide(){this.visible=false;audio.stop();this.setData({pausedAudio:false})},
  onUnload(){this.visible=false;audio.stop()},
  finish(){if(this.data.privacy)this.setPanel('parents');else leave(wx)},
  setPanel(panel){this.setData({privacy:panel==='privacy'})},
  armSleep(){},
  toggleRecords(){this.setData({recordsOpen:!this.data.recordsOpen})},
  toggleAiDetails(){this.setData({aiDetails:!this.data.aiDetails})},
  togglePlayback(){this.setData({playbackOpen:!this.data.playbackOpen})},
  refresh(){
    const settings=this.state.settings, stats=progress.summary(this.state)
    const displayTime=stats.minutes ? stats.minutes+' 分钟' : stats.seconds ? '不足 1 分钟' : '0 分钟'
    this.setData({settings,stats,displayTime,qualityIndex:Math.max(0,qualityIds.indexOf(settings.quality)),
      limitIndex:Math.max(0,limits.indexOf(settings.limit))})
    audio.configure(settings)
    this.refreshLumi()
  },
  save(){
    if(!progress.save(this.state))wx.showToast({title:'设置暂时无法保存',icon:'none'})
    this.refresh()
  },
  changeSwitch(event) {
    const key = event.currentTarget.dataset.key
    if (!['voice','music','motion','reduced'].includes(key)) return
    this.state.settings[key] = event.detail.value
    this.save()
    if (key === 'music' && event.detail.value) audio.music()
  },

  pauseAudio() {
    const pausedAudio = !this.data.pausedAudio
    audio.pauseAll(pausedAudio)
    this.setData({ pausedAudio })
  },

  changeVolume(event) {
    const key = event.currentTarget.dataset.key === 'voiceVolume' ? 'voiceVolume' : 'volume'
    this.state.settings[key] = Math.max(0, Math.min(1,Number(event.detail.value) / 100))
    this.save()
  },

  changeDifficulty(event) {
    const difficulty=Number(event.detail.value)+1
    if(![1,2,3].includes(difficulty))return
    this.state.settings.difficulty=difficulty
    this.save()
  },

  changeQuality(event) {
    const value = qualityIds[Number(event.detail.value)]
    if (!value) return
    this.state.settings.quality = value
    this.save()
  },

  changeLimit(event) {
    const value = limits[Number(event.detail.value)]
    if (value === undefined) return
    this.state.settings.limit = value
    this.save()
  }
})
