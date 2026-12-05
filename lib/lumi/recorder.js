const controllers = new WeakMap()

function authorize(api,stillActive=()=>true) {
  return new Promise((resolve,reject)=>{
    if(typeof api.requirePrivacyAuthorize!=='function'||typeof api.authorize!=='function') {
      reject(new Error('privacy-unavailable'));return
    }
    api.requirePrivacyAuthorize({
      success:()=>{
        if(!stillActive()){reject(new Error('cancelled'));return}
        api.authorize({scope:'scope.record',success:resolve,fail:()=>reject(new Error('microphone-denied'))})
      },
      fail:()=>reject(new Error('privacy-denied'))
    })
  })
}

function rms(buffer) {
  if(!(buffer instanceof ArrayBuffer) || buffer.byteLength<2)return 0
  const view=new DataView(buffer)
  let power=0
  const count=Math.floor(buffer.byteLength/2), step=Math.max(1,Math.floor(count/1000))
  let samples=0
  for(let index=0;index<count;index+=step) {
    const sample=view.getInt16(index*2,true)/32768
    power+=sample*sample
    samples++
  }
  return Math.min(1,Math.sqrt(power/samples)*3.5)
}

function removeFile(api,file) {
  if(!file||typeof api.getFileSystemManager!=='function')return
  try {api.getFileSystemManager().unlink?.({filePath:file,fail:()=>{}})} catch (_) {}
}

function nativeRecorder(api) {
  if(!api.getRecorderManager)return null
  const manager=api.getRecorderManager()
  if(controllers.has(manager))return controllers.get(manager)
  let active=null,frameAt=0
  manager.onStart(()=>{
    const capture=active
    if(!capture)return
    capture.started=true
    if(capture.cancelled)manager.stop()
    else capture.handlers.start()
  })
  manager.onStop(result=>{
    const capture=active
    active=null
    if(!capture || capture.cancelled){removeFile(api,result.tempFilePath);return}
    capture.handlers.end({file:result.tempFilePath,millis:result.duration,bytes:result.fileSize})
  })
  manager.onError(()=>{
    const capture=active
    active=null
    if(capture&&!capture.cancelled)capture.handlers.error()
  })
  manager.onInterruptionBegin?.(()=>{
    if(!active)return
    const capture=active
    capture.cancelled=true
    if(capture.started)manager.stop()
    capture.handlers.error()
  })
  manager.onFrameRecorded?.(({frameBuffer})=>{
    const now=Date.now()
    if(active?.started && !active.cancelled && now-frameAt>=80) {
      frameAt=now
      active.handlers.volume(rms(frameBuffer))
    }
  })
  const controller={
    start(handlers,maxMs) {
      if(active)return false
      active={handlers,started:false,cancelled:false}
      try {manager.start({duration:maxMs,sampleRate:16000,numberOfChannels:1,format:'PCM',frameSize:4})}
      catch (_) {active=null;return false}
      return true
    },
    stop() { if(active?.started && !active.cancelled)manager.stop() },
    cancel() {
      if(!active)return
      active.cancelled=true
      if(active.started)manager.stop()
    }
  }
  controllers.set(manager,controller)
  return controller
}

module.exports={authorize,nativeRecorder,removeFile,rms}
