/* Export the same rendered character and animation poses that the mini program uses. */
const fs=require('node:fs')
const {createLumi}=require('../lib/lumi')
const {createMotion}=require('../lib/motion')
const {emotionActions,sockets}=require('../lib/lumi/character')
const out=process.argv[2]
if(!out)throw Error('Pass an intermediate JSON path.')
const compact=process.argv.includes('--compact')
const expression=process.argv.find(arg=>arg.startsWith('--pose='))?.split('=')[1]
const model=createLumi(mesh=>mesh,{refined:true,compact})
const portrait=createMotion()
portrait.update(0,[0,0])
if(expression)portrait.play(expression)
const stillTime=expression ? .63 : 0
const initial=portrait.update(stillTime,[0,0])
const parts=[],joints={}
model.draw((mesh,material,matrix,joint,overlay)=>{
  if(!compact || !overlay) parts.push({mesh,material,matrix,joint})
},initial,stillTime,undefined,{},(name,parent,matrix)=>{
  joints[name]={parent,matrix}
})
const animations={}
const actions={...emotionActions,Flight:'Launch',Clap:'Clap',Shy:'Shy',Stretch:'Stretch',Walk:'Walk',Rest:'Sleep',Look:'Survey',Outfit:'Outfit',Prop:'Prop'}
for(const [code,action] of Object.entries(expression || compact ? {} : actions)){
  const controller=createMotion(),frames=[]
  controller.update(0,[0,0])
  controller.play(action)
  for(let frame=0;frame<=54;frame++){
    const t=frame/18, matrices={}
    model.draw(()=>{},controller.update(t,[0,0]),t,undefined,{},(name,_,transform)=>{matrices[name]=transform})
    frames.push(matrices)
  }
  animations[code]=frames
}
fs.writeFileSync(out,JSON.stringify({parts,joints,animations,sockets}))
