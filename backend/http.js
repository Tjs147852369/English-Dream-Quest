'use strict'
const {URL}=require('node:url')

const MAX_FORM=16000*2*12+8192
const names=new Set(['requestId','topic','activity','scenario','turn','item','difficulty','format'])
const permitTypes=new Set(['application/octet-stream','audio/pcm','audio/l16','audio/wav'])

function parseForm(bytes,type) {
  const match=/^multipart\/form-data;\s*boundary=(?:"([a-zA-Z0-9'()+_,.\-:=?]{1,70})"|([a-zA-Z0-9'()+_,.\-:=?]{1,70}))$/i.exec(type||'')
  if(!match||bytes.length>MAX_FORM)throw Error('invalid-form')
  const boundary=Buffer.from('--'+(match[1]||match[2]))
  const delimiter=Buffer.concat([Buffer.from('\r\n'),boundary])
  const fields=Object.create(null)
  let offset=0
  while(offset<bytes.length) {
    if(!bytes.subarray(offset,offset+boundary.length).equals(boundary))throw Error('invalid-form')
    offset+=boundary.length
    if(bytes.toString('ascii',offset,offset+2)==='--') {
      const tail=bytes.toString('ascii',offset+2)
      if(tail!==''&&tail!=='\r\n')throw Error('invalid-form')
      if(!fields.audio)throw Error('invalid-form')
      return {...fields, turn:Number(fields.turn), difficulty:Number(fields.difficulty)}
    }
    if(bytes.toString('ascii',offset,offset+2)!=='\r\n')throw Error('invalid-form')
    offset+=2
    const endHeader=bytes.indexOf('\r\n\r\n',offset)
    if(endHeader<0||endHeader-offset>512)throw Error('invalid-form')
    const headers=bytes.toString('utf8',offset,endHeader)
    const disposition=/^content-disposition: form-data; name="([A-Za-z]+)"(?:; filename="[^"\r\n]{1,100}")?\r?$/im.exec(headers)
    const name=disposition?.[1]
    if(!name||Object.hasOwn(fields,name)||(!names.has(name)&&name!=='audio'))throw Error('invalid-form')
    const start=endHeader+4
    const end=bytes.indexOf(delimiter,start)
    if(end<0)throw Error('invalid-form')
    if(name==='audio') {
      const fileType=/^content-type:\s*([^\r\n]+)\r?$/im.exec(headers)?.[1]?.trim()
      if(fileType&&!permitTypes.has(fileType.toLowerCase()))throw Error('invalid-form')
      fields.audio=bytes.subarray(start,end)
    } else {
      if(end-start>128)throw Error('invalid-form')
      fields[name]=bytes.toString('utf8',start,end)
    }
    offset=end+2
  }
  throw Error('invalid-form')
}

function createHandler({service,authorizeHeader,audioStore,origin}={}) {
  if(!service?.exchange || !audioStore?.take || typeof authorizeHeader!=='function' ||
    !/^https:\/\/[a-z0-9.-]+$/i.test(origin||''))throw Error('voice-endpoint-not-configured')

  return async (req,res)=>{
    res.setHeader('Cache-Control','no-store')
    res.setHeader('X-Content-Type-Options','nosniff')
    const failed=(status,error)=>res.writeHead(status,{'Content-Type':'application/json'}).end(JSON.stringify({error}))
    const pathname=new URL(req.url,'http://localhost').pathname
    if(req.method==='GET'&&/^\/v1\/lumi\/audio\/[A-Za-z0-9_-]{16,110}$/.test(pathname)) {
      try {
        const voice=await audioStore.take(pathname.split('/').pop())
        if(!Buffer.isBuffer(voice)||voice.length>280000||!voice.length){failed(404,'audio-expired');return}
        res.writeHead(200,{'Content-Type':'audio/mpeg','Content-Length':voice.length}).end(voice,()=>voice.fill(0))
      }catch(_){failed(404,'audio-expired')}
      return
    }
    if(req.method!=='POST'||pathname!=='/v1/lumi/voice'){failed(404,'missing');return}
    const auth=req.headers.authorization
    let principal
    try{principal=await authorizeHeader(auth)}catch(_){}
    if(principal?.guardianVerified!==true||principal.voiceConsent!==true||principal.active===false||!Number.isFinite(principal.expiresAt)||principal.expiresAt<=Date.now()){
      failed(403,'guardian-required');return
    }
    const chunks=[]
    let size=0,body
    try {
      for await(const chunk of req) {
        if((size+=chunk.length)>MAX_FORM){chunk.fill(0);failed(413,'recording-too-large');return}
        chunks.push(chunk)
      }
      body=Buffer.concat(chunks,size)
      const input=parseForm(body,req.headers['content-type'])
      const result=await service.exchange(input,auth)
      if(result.audioToken){result.audio=origin+'/v1/lumi/audio/'+result.audioToken;delete result.audioToken}
      res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(result))
    }catch(error){
      const code=error.code||error.message
      const status=code==='quota'||code==='budget'?429:code==='duplicate'?409:code==='guardian-required'?403:
        code.startsWith('invalid-')?400:503
      failed(status,status===503?'voice-unavailable':code)
    }finally{
      for(const chunk of chunks)chunk.fill(0)
      if(body)body.fill(0)
    }
  }
}
module.exports={createHandler,parseForm}
