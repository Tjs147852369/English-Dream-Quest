'use strict'
const http=require('node:http')
const {simulated}=require('./voice')

// The dev-only endpoint accepts synthetic text. It cannot accept child recordings.
const app=http.createServer(async(req,res)=>{
  res.setHeader('content-type','application/json; charset=utf-8')
  res.setHeader('cache-control','no-store')
  if(req.method!=='POST'||req.url!=='/v1/lumi/mock') {res.writeHead(404).end('{}');return}
  if(!/^application\/json\b/.test(req.headers['content-type']||'')) {res.writeHead(415).end('{}');return}
  let text=''
  try {
    for await(const bytes of req) {
      text+=bytes
      if(text.length>600){res.writeHead(413).end('{}');return}
    }
    const input=JSON.parse(text)
    if(!input||typeof input!=='object'||Object.keys(input).some(key=>!['activity','sample'].includes(key))) {
      res.writeHead(400).end('{}');return
    }
    res.end(JSON.stringify(simulated(input)))
  } catch (_) {res.writeHead(400).end('{}')}
})
if(require.main===module)app.listen(4764,'127.0.0.1',()=>console.log('Local synthetic-only mock on 127.0.0.1:4764'))
module.exports=app
