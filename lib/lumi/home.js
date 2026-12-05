const audio=require('../audio')
const progress=require('../progress')
const profile=require('./settings')
const {context,safeActivity}=require('./protocol')
const {createSession,initial}=require('./session')

const minutes=[4,8,12,15]
const rates=[.75,.85,1]
const ratio=['仅英文','简短中文辅助','中英双语']
const frequency=['舒缓 · 12 轮/日','常规 · 24 轮/日']

const lumiData={
  voiceOpen:false,lumiVoice:{...initial},lumiPrefs:{},lumiPlan:null,lumiStats:{},
  lumiMinutes:minutes.map(value=>value+' 分钟'),lumiSpeeds:['慢速','适中','标准'],
  lumiRatio:ratio,lumiFrequency:frequency,lumiMinuteIndex:1,lumiSpeedIndex:2,
  micPermission:'未检查'
}

function stations(api,topic,mode,item) {
  const modeQuery=mode?'&mode='+safeActivity(mode):''
  const itemQuery=/^[a-z0-9-]{1,36}$/i.test(item||'')?'&focus='+item:''
  api.navigateTo({url:'/speech/station/index?topic='+context(topic)+modeQuery+itemQuery})
}

function guardian(api,after) {
  const first=8+Math.floor(Math.random()*14),second=6+Math.floor(Math.random()*9)
  api.showModal({ title:'请监护人确认',content:first+' × '+second+' = ?',editable:true,
    placeholderText:'请由监护人输入答案',confirmText:'继续',success:result=>{
      if(!result.confirm)return
      if(String(result.content||'').trim()!==String(first*second)){
        api.showToast({title:'请由监护人重新确认',icon:'none'});return
      }
      after()
    } })
}

function mixin() {
  return {
    refreshLumi() {
      const prefs=profile.load()
      this.lumiPrefs=prefs
      const plan=profile.reviewPlan(this.state,prefs)
      this.setData({lumiPrefs:prefs.settings,lumiStats:plan.today,lumiPlan:plan,
        lumiMinuteIndex:Math.max(0,minutes.indexOf(prefs.settings.minutes)),lumiSpeedIndex:Math.max(0,rates.indexOf(prefs.settings.rate))})
    },
    initLumi() {
      if(this.voiceSession)return
      this.voiceSession=createSession({api:wx,audio:{play:(file,handlers)=>audio.speak(file,{
        rate:handlers.rate,play:handlers.start,end:handlers.end,error:handlers.error}),stopVoice:audio.stopVoice},
      paint:voice=>this.setData({lumiVoice:voice}),animate:(name,seconds)=>this.scene?.play(name,seconds),
      config:()=>profile.load(),changed:()=>{if(this.visible)this.refreshLumi()}})
    },
    openVoice() {
      if(this.data.flight || this.data.panel)return
      this.clearTuning()
      audio.stopVoice()
      this.initLumi()
      this.setData({voiceOpen:true})
      this.updateLayout()
      if(this.scene)this.scene.play('Curious')
    },
    closeVoice() {
      if(this.voiceSession&&this.data.voiceOpen)this.voiceSession.cancel()
      if(this.data.voiceOpen) {
        this.setData({voiceOpen:false})
        if(this.visible)this.updateLayout()
      }
      if(this.visible)this.armSleep()
    },
    openTraining(event) {
      this.closeVoice()
      const dataset=event?.currentTarget?.dataset||{}
      stations(wx,dataset.topic||'home',dataset.mode)
    },
    voiceRecord() {
      this.initLumi()
      if(this.voiceSession.state.recording){this.voiceSession.stop();return}
      if(!progress.remaining(this.state)){
        wx.showToast({title:'今天的学习时间已用完',icon:'none'});return
      }
      audio.stop()
      void this.voiceSession.record({topic:'home',activity:'word',item:'hello',difficulty:this.state.settings.difficulty||1})
    },
    voiceDemo() {
      this.initLumi()
      if(!progress.remaining(this.state))return
      void this.voiceSession.demo({topic:'home',activity:'word',item:'hello',difficulty:this.state.settings.difficulty||1})
    },
    voiceOffline() {
      this.initLumi()
      this.voiceSession.preset({topic:'home',activity:'word'},'welcome')
    },
    voiceCancel(){this.voiceSession?.cancel()},
    openParentVoice() { this.closeVoice();this.setPanel('parents');this.refreshMic() },
    refreshMic() {
      if(!wx.getSetting)return
      wx.getSetting({success:result=>{
        if(!this.visible)return
        const state=result.authSetting?.['scope.record']
        this.setData({micPermission:state===true?'系统已允许':state===false?'系统已拒绝':'系统未申请'})
      }})
    },
    openMicSettings() {
      guardian(wx,()=>wx.openSetting?.({success:()=>this.refreshMic()}))
    },
    updateLumiSetting(event) {
      const name=event.currentTarget.dataset.key,value=event.detail.value
      const mapping={minutes,rates,rate:rates,chinese:[0,1,2],frequency:['gentle','regular']}
      const result=['ai','practice'].includes(name)?value===true:mapping[name]?.[Number(value)]
      if(result===undefined)return
      const apply=()=>{
        const saved=profile.load()
        saved.settings[name]=result
        if(name==='ai'&&!result)saved.settings.voiceConsent=0
        if(!profile.save(saved)){wx.showToast({title:'设置暂时无法保存',icon:'none'});return}
        this.voiceSession?.cancel()
        this.refreshLumi()
      }
      // The native switch changes immediately, so refresh its controlled value until the guardian approves.
      this.refreshLumi()
      guardian(wx,apply)
    },
    consentVoice() {
      const current=profile.load()
      if(current.settings.voiceConsent===profile.policy) {
        guardian(wx,()=>{
          const saved=profile.load()
          saved.settings.voiceConsent=0
          profile.save(saved)
          this.voiceSession?.cancel()
          this.refreshLumi()
        })
        return
      }
      guardian(wx,()=>wx.showModal({title:'授权本机模拟录音',
        content:'确认你是孩子的监护人，并允许主动按键录音。模拟模式不会识别或上传录音，临时文件会在用完后删除。你可随时撤回授权。',
        confirmText:'同意录音',success:result=>{
          if(!result.confirm)return
          const saved=profile.load()
          saved.settings.ai=true
          saved.settings.voiceConsent=profile.policy
          if(profile.save(saved))this.refreshLumi()
        }}))
    },
    eraseLearning() {
      guardian(wx,()=>wx.showModal({title:'删除本机学习资料',
        content:'将清除本机课程、口语记录、积分、装备和家长授权。删除后无法恢复。',
        confirmText:'删除',confirmColor:'#c34954',success:result=>{
          if(!result.confirm)return
          try {
            this.voiceSession?.cancel()
            profile.erase()
            this.state=progress.load()
            this.refresh()
            wx.showToast({title:'本机记录已清除',icon:'none'})
          } catch (_) {wx.showToast({title:'记录暂时无法全部清除',icon:'none'})}
        }}))
    },
    privacyLumi() {this.closeVoice();this.setPanel('privacy')},
    wxPrivacy() {
      if(wx.openPrivacyContract)wx.openPrivacyContract({fail:()=>wx.showToast({title:'微信隐私指引尚未配置',icon:'none'})})
    }
  }
}

module.exports={mixin,lumiData,stations,guardian}
