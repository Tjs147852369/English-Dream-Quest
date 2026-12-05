const {reply,screen}=require('./protocol')

const disabled = Object.freeze({ enabled:false })

// Used only when a first-party deployment supplies a trusted session token and an approved HTTPS origin.
function createOnline(api,{enabled=false,origin,getToken}={}) {
  if(!enabled || !/^https:\/\/[a-z0-9.-]+$/i.test(origin||'') || typeof getToken!=='function') {
    throw new Error('online service is disabled')
  }
  let pending,revision=0
  return {
    mode:'online',
    abort(){revision++;pending?.abort?.();pending=null},
    async exchange(input,stage=()=>{}) {
      if(!input.file)throw new Error('recording required')
      const generation=revision
      const token=await getToken()
      if(generation!==revision)throw new Error('cancelled')
      if(typeof token!=='string'||!token)throw new Error('voice session not authorized')
      stage('Recognizing')
      const response=await new Promise((resolve,reject)=>{
        pending=api.uploadFile({
          url:origin+'/v1/lumi/voice',name:'audio',filePath:input.file,timeout:13000,
          header:{Authorization:'Bearer '+token},formData:{
            requestId:input.requestId,topic:input.topic,activity:input.activity,scenario:input.scenario||'',
            turn:String(input.turn||0),item:input.item||'',difficulty:String(input.difficulty||1),
            format:'pcm_s16le'
          },
          success:result=>{
            if(result.statusCode!==200){reject(new Error('voice request failed'));return}
            try{resolve(JSON.parse(result.data))}catch(error){reject(error)}
          },fail:reject,complete:()=>{if(generation===revision)pending=null}
        })
      })
      stage('Thinking')
      const safe=reply(response,'online')
      const transcript=response.transcript ? screen(response.transcript) : {ok:false}
      if(safe.status==='ok' && transcript.ok)safe.transcript=transcript.text
      if(safe.status==='ok' && typeof response.audio==='string' && response.audio.startsWith(origin+'/v1/lumi/audio/')) {
        const suffix=response.audio.slice((origin+'/v1/lumi/audio/').length)
        if(/^[a-zA-Z0-9_-]{16,110}$/.test(suffix))safe.audio=response.audio
      }
      return safe
    }
  }
}

module.exports={createOnline,disabled}
