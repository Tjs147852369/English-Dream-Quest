const { authorize,nativeRecorder,removeFile }=require('./recorder')
const {createMock,offline,local}=require('./service')
const profile=require('./settings')
const {motion}=require('./protocol')

const states = {
  Idle:'准备好了',Consent:'等待麦克风授权',Recording:'Lumi 正在听',Recognizing:'语音转文字',
  Thinking:'Lumi 在想一想',Speaking:'Lumi 正在说',Blocked:'换一个英语话题',
  Offline:'离线英语练习'
}
const initial = { phase:'Idle', label:states.Idle, busy:false, recording:false, loudness:0, measured:false,
  engine:'',en:'',zh:'',message:'',retry:false,activity:'word',sampleText:'',transcript:'',assessment:'' }

function createSession({api, audio, paint, animate, config, changed=()=>{}, answer=()=>{},
  service=createMock(), now=Date.now, recorder=()=>nativeRecorder(api), privacy=stillActive=>authorize(api,stillActive)}) {
  let view={...initial}, version=0, active=null, capture=null, settleTimer
  function set(phase,patch={}) {
    const busy=['Consent','Recording','Recognizing','Thinking','Speaking'].includes(phase)
    const recording=phase==='Recording'
    view={...view,phase,label:phase==='Recognizing'&&service.mode==='mock'?'模拟识别中':states[phase],
      busy,recording,...(recording?{}:{loudness:0,measured:false}),...patch}
    paint(view)
  }
  function endActive() {
    clearTimeout(settleTimer)
    if(!active)return
    const session=active
    active=null
    if(session.started && session.submitted) {
      profile.record(session.settings,{type:'turn',seconds:Math.min(session.maxSeconds,(now()-session.started)/1000),
        mode:session.mode||'mock'})
      profile.save(session.settings,api)
      changed()
    }
  }
  function cancel(reset=true) {
    version++
    service.abort?.()
    endActive()
    if(capture){capture.cancel();capture=null}
    audio.stopVoice()
    if(reset){set('Idle',{loudness:0,measured:false,engine:'',en:'',zh:'',message:'',retry:false,sampleText:'',transcript:'',assessment:''});animate('Idle')}
  }
  function show(result,token,announce) {
    if(token!==version)return
    const isMock=result.mode==='mock'
    const isOffline=result.mode==='offline'
    const reject=result.status==='blocked'
    const engine=isMock?'模拟交互 · 未识别录音':isOffline?'离线预设':'已连接语音服务'
    if(active)active.mode=result.mode
    const phase=reject?'Blocked':isOffline?'Offline':'Idle'
    const patch={engine,en:result.en,zh:config().settings.chinese===0?'':result.zh,
      mood:result.emotion,activity:result.activity,loudness:0,measured:false,
      sampleText:result.sampleText||'',transcript:result.transcript||'',assessment:result.assessment?.feedback||'',
      message:announce || (isMock?'使用固定教学样例，未生成发音评分。':''),retry:!!announce}
    let finished=false
    const onEnd=()=>{
      if(token!==version || finished)return
      finished=true
      set(phase,patch)
      animate(motion[result.action]||'Idle')
      endActive()
      if(!reject)answer(result)
    }
    set('Speaking',patch)
    animate(motion[result.action]||'Idle')
    const clip=result.audio || '/assets/lumi/cue-'+result.cue+'.mp3'
    const playing=audio.play(clip,{
      rate:config().settings.rate, start:duration=>{
        if(token!==version)return
        set('Speaking',patch)
        const clipState=['Reading','Teaching','Goodbye','Encourage'].includes(result.action)?motion[result.action]:'Speaking'
        animate(clipState,Math.max(1,duration||1.7))
      },
      end:onEnd,error:onEnd
    })
    if(!playing)onEnd()
    else if(!active && !finished)settleTimer=setTimeout(onEnd,9000)
  }
  async function process(input,token) {
    const file=input.file
    if(token!==version){removeFile(api,file);return}
    capture=null
    if(active)active.submitted=true
    set('Recognizing',{measured:false,loudness:0})
    let response, announce=''
    const remote=service.mode==='online'
    if(!remote)removeFile(api,file)
    try {
      const {file:temporary,millis,bytes,...lesson}=input
      const payload=remote?input:lesson
      response=await service.exchange(payload,step=>{
        if(token===version){set(step);animate(step==='Thinking'?'Thinking':'Listening')}
      })
    } catch (_) {
      response=offline(input)
      announce='连接暂不可用，已切换离线练习。'
    } finally {
      if(remote)removeFile(api,file)
    }
    show(response,token,announce)
  }
  async function record(input) {
    if(view.busy)return false
    const settings=config(), allowed=profile.status(settings)
    if(!settings.settings.ai || !settings.settings.practice || settings.settings.voiceConsent!==profile.policy) {
      set('Blocked',{message:'录音需要由监护人在家长中心开启。',engine:'',retry:false})
      return false
    }
    if(!allowed.canRecord) {
      set('Blocked',{message:'今天的互动额度已用完，可以继续离线练习。',engine:'',retry:false})
      return false
    }
    const token=++version
    input={...input,requestId:'lumi-'+now()+'-'+Math.random().toString(36).slice(2,13)}
    set('Consent',{engine:service.mode==='online'?'':'模拟交互 · 未识别录音',message:'',en:'',zh:'',
      sampleText:'',transcript:'',assessment:'',retry:false})
    try {await privacy(()=>token===version)}catch(_){
      if(token===version)set('Blocked',{message:'麦克风或微信隐私权限未就绪。可以继续离线练习。',retry:true})
      return false
    }
    if(token!==version)return false
    const latest=config()
    if(!profile.status(latest).canRecord){set('Blocked',{message:'家长设置已变更，请重新确认。'});return false}
    const maxSeconds=Math.min(12,profile.status(latest).remaining)
    const activeSeconds=Math.min(24,profile.status(latest).remaining)
    capture=recorder()
    if(!capture){set('Offline',{message:'当前设备无法录音，可以试试离线练习。',engine:'离线预设'});return false}
    active={settings:latest,maxSeconds:activeSeconds,started:0,submitted:false}
    const started=capture.start({
      start() {
        if(token!==version)return
        clearTimeout(settleTimer)
        active.started=now()
        set('Recording',{loudness:0,measured:false})
        animate('Listening')
        settleTimer=setTimeout(()=>{
          if(token!==version)return
          cancel(false)
          set('Offline',{message:'互动已结束，可以重试或离线练习。',retry:true})
        },activeSeconds*1000)
      },
      volume(loudness) { if(token===version && view.recording)set('Recording',{loudness,measured:true}) },
      end(result) {
        if(token!==version){removeFile(api,result.file);return}
        if(!result.file || (result.millis!==undefined && result.millis<300)){
          removeFile(api,result.file)
          cancel()
          set('Idle',{message:'录音太短，再试一次吧。',retry:true})
          return
        }
        void process({...input,...result},token)
      },
      error() {
        if(token!==version)return
        cancel(false)
        set('Offline',{message:'录音中断，可以重试或离线练习。',engine:'离线预设',retry:true})
      }
    },maxSeconds*1000)
    if(!started){active=null;capture=null;set('Offline',{message:'暂时无法录音，可以继续离线练习。',engine:'离线预设',retry:true});return false}
    if(view.phase==='Consent')settleTimer=setTimeout(()=>{
      if(token!==version || view.phase!=='Consent')return
      cancel(false)
      set('Offline',{message:'麦克风未能启动，可以重试或离线练习。',engine:'离线预设',retry:true})
    },3500)
    return true
  }
  async function demo(input) {
    if(view.busy)return false
    const settings=config()
    if(!settings.settings.ai || !settings.settings.practice || !profile.status(settings).canRecord) {
      // A demo uses no microphone. It still honors the adult AI and daily limit settings.
      const quota=profile.status(settings)
      if(!settings.settings.ai||!settings.settings.practice||quota.turns>=quota.limit||quota.remaining<=0) {
        set('Blocked',{message:'家长中心可以开启模拟交互，离线示范仍可使用。',engine:'',retry:false})
        return false
      }
    }
    const token=++version
    active={settings,started:now(),submitted:true,maxSeconds:12}
    settleTimer=setTimeout(()=>{if(token===version)cancel()},12000)
    set('Recognizing',{engine:'模拟交互 · 无麦克风输入',en:'',zh:'',message:'',retry:false})
    await process(input,token)
    return true
  }
  function preset(input,cue) {
    if(view.busy)return false
    const token=++version
    show(cue?local(cue,'offline',input.activity):offline(input),token)
    return true
  }
  return {record,demo,preset,cancel,stop(){if(view.recording&&capture)capture.stop()},get state(){return view}}
}

module.exports={initial,createSession}
