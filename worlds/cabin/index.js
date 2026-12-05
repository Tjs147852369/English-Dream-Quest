const { environmentPage }=require('../../lib/environment-page')
const {growth,roomItems}=require('../../lib/growth')
const progress=require('../../lib/progress')
const audio=require('../../lib/audio')
const ambience='/worlds/cabin/assets/ambience.mp3'
const base=environmentPage('cabin')
const store=[...progress.items,...roomItems]
const actions={
  window:{name:'看星星',action:'Survey',message:'Lumi 正在数窗外的星星。'},
  bed:{name:'充电床',action:'Charge',message:'晚安，Lumi 在充电。'},
  lamp:{name:'星星灯',action:'Prop',message:'星星灯换了一种光线。'},
  lumi:{name:'和 Lumi 挥手',action:'Greeting',message:'Hello, little explorer!'}
}

Page({
  ...base,
  data:{top:33,bottom:12,drawing:false,reduced:false,stars:0,sheet:'',tab:'prizes',message:'',
    lampOn:true,layout:'left',store:[],growth:{planets:[],missions:[]},collection:[],collectionTitle:'',
    spots:[{id:'window',label:'看星星',x:51,y:36},{id:'bed',label:'充电床',x:76,y:64},
      {id:'lamp',label:'星星灯',x:21,y:65},{id:'lumi',label:'向 Lumi 挥手',x:49,y:76}]
  },

  refreshEnvironment(){
    base.refreshEnvironment.call(this)
    const {owned,equipped}=this.state
    this.setData({growth:growth(this.state),lampOn:this.state.room?.lampOn!==false,layout:this.state.room?.layout || 'left',
      store:store.map(item=>({...item,owned:!!owned[item.id],active:equipped[item.slot]===item.id}))})
    this.updateRoom()
  },

  updateRoom(){
    if(this.scene) this.scene.decorate(this.state.room||{})
  },

  furniture(event){
    const id=event.currentTarget.dataset.id, activity=actions[id]
    if(!activity)return
    audio.music(ambience)
    audio.sound('select')
    if(id==='lamp') {
      this.state.room={...this.state.room,lampOn:!this.data.lampOn}
      progress.save(this.state)
      this.refreshEnvironment()
    }
    if(id==='lumi')audio.speak('/assets/hello.wav')
    if(this.scene) {
      this.scene.approachFurniture(id)
      this.scene.play(activity.action)
    }
    this.setData({message:activity.message})
  },

  showSheet(event) {
    const sheet=event.currentTarget.dataset.id
    if(!['wardrobe','wall'].includes(sheet))return
    this.setData({sheet,tab:'prizes',collection:[],collectionTitle:''})
    audio.music(ambience)
  },

  closeSheet(){this.setData({sheet:'',collection:[],collectionTitle:''})},

  back(){
    if(this.data.sheet){this.closeSheet();return}
    base.back.call(this)
  },

  trade(event) {
    const item=store.find(item=>item.id===event.currentTarget.dataset.id)
    if(!item)return
    const owned=this.state.owned[item.id]
    if(!(owned?progress.equip(this.state,item):progress.buy(this.state,item))){
      wx.showToast({title:'再收集一些学习星星吧',icon:'none'});return
    }
    progress.save(this.state)
    this.refreshEnvironment()
    audio.sound(owned?'select':'star')
    if(this.scene)this.scene.play('Outfit')
    this.setData({message:owned?'Lumi 已换好装饰。':'新的装饰已摆放。'})
  },

  place(event) {
    const layout=event.currentTarget.dataset.side
    if(layout!=='left' && layout!=='right')return
    this.state.room={...this.state.room,layout}
    progress.save(this.state)
    this.refreshEnvironment()
    if(this.scene)this.scene.play('Prop')
  },

  chooseBook(event){
    const topic=this.data.growth.planets.find(topic=>topic.id===event.currentTarget.dataset.id)
    if(topic)this.setData({collectionTitle:topic.name,collection:topic.book,tab:'book'})
  }
})
