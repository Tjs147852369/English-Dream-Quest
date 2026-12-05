const audio=require('../../lib/audio')
const progress=require('../../lib/progress')
const {phrases}=require('../../lib/worlds')
const {playPhrase}=require('../../lib/lumi/phrases')
const {stations}=require('../../lib/lumi/home')
const {safeInsets,leave}=require('../../lib/interface')
const {catalog}=require('../../lib/growth')

Page({
  data:{phrases,top:80,bottom:0,playing:-1,played:0,review:false,reduced:false},
  onLoad(){this.onResize()},
  onResize(){this.setData(safeInsets(wx))},
  onShow(){
    this.state=progress.load()
    this.setData({review:progress.review(this.state,1).length>0,reduced:this.state.settings.reduced})
    audio.configure(this.state.settings)
  },
  onHide(){audio.stop();this.setData({playing:-1,played:0})},
  onUnload(){audio.stop()},
  close(){leave(wx)},
  playPhrase,
  save(){
    if(!progress.save(this.state))wx.showToast({title:'本机空间不足，进度暂时无法保存',icon:'none'})
  },
  onPhraseProgress(index,value) {
    const played=Math.round(value*100)
    if(index!==this.data.playing || played!==this.data.played)this.setData({playing:index,played})
  },
  listen(event){
    const index=Number(event.currentTarget.dataset.index)
    if(index===this.data.playing){audio.stopVoice();this.onPhraseProgress(-1,0);return}
    this.playPhrase(index,true)
  },
  jumpToPhrases(){this.setData({scrollTarget:''},()=>this.setData({scrollTarget:'phrases'}))},
  training(){stations(wx,'home')},
  games(){wx.navigateTo({url:'/learning/planet/index?review=0'})},
  map(){
    wx.navigateBack({success:()=>getCurrentPages().slice(-1)[0]?.setPanel?.('explore'),
      fail:()=>wx.reLaunch({url:'/pages/dream/index?panel=explore'})})
  },
  nav(event){
    const {id}=event.detail
    if(id==='home')this.close()
    if(id==='explore')this.map()
    if(id==='cabin')wx.navigateTo({url:'/worlds/cabin/index'})
  },
  review(){
    const key=progress.review(this.state,1)[0]
    const topic=key && catalog.find(entry=>key.startsWith(entry.id+':'))
    wx.navigateTo({url:topic && topic.id!=='animals' ? '/worlds/'+topic.id+'/index?review=1' : '/learning/planet/index?review=1'})
  }
})
