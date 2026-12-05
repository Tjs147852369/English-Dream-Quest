/* Export the same rendered character and animation poses that the mini program uses. */
const fs=require('node:fs')
const {createLumi}=require('../lib/lumi')
const {createMotion}=require('../lib/motion')
const {emotionActions,sockets}=require('../lib/lumi/character')
const out=process.argv[2]
if(!out)throw Error('Pass an intermediate JSON path.')
const model=createLumi(mesh=>mesh)
const initial=createMotion().update(0,[0,0])
const parts=[],joints={}
model.draw((mesh,material,matrix,joint)=>parts.push({mesh,material,matrix,joint}),initial,0,undefined,{},(name,parent,matrix)=>{
  joints[name]={parent,matrix}
})
const animations={}
for(const [code,action] of Object.entries(emotionActions)){
  const controller=createMotion(),frames=[]
  controller.update(0,[0,0])
  controller.play(action)
  for(let frame=0;frame<=36;frame++){
    const t=frame/18, matrices={}
    model.draw(()=>{},controller.update(t,[0,0]),t,undefined,{},(name,_,transform)=>{matrices[name]=transform})
    frames.push(matrices)
  }
  animations[code]=frames
}
fs.writeFileSync(out,JSON.stringify({parts,joints,animations,sockets}))
