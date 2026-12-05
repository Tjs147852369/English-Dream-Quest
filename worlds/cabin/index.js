const { environmentPage }=require('../../lib/environment-page')
const {growth,roomItems}=require('../../lib/growth')
const progress=require('../../lib/progress')
const audio=require('../../lib/audio')
const {performancePage}=require('../../lib/performance-page')
const {roomLayout}=require('./layout')
const ambience='/worlds/cabin/assets/ambience.mp3'
const base=environmentPage('cabin')
const store=[...progress.items,...roomItems]
const wardrobeItems=['cape','antenna','shell']
const actions={
  window:{name:'看星星',action:'Survey',message:'Lumi 正在数窗外的星星。'},
  bed:{name:'充电床',action:'Charge',message:'晚安，Lumi 在充电。'},
  lamp:{name:'星星灯',action:'Prop',message:'星星灯换了一种光线。'},
  lumi:{name:'和 Lumi 挥手',action:'Greeting',message:'Hello, little explorer!'}
}

Page({
  ...base,
  ...performancePage(),
  data:{top:33,bottom:12,drawing:false,reduced:false,stars:0,sheet:'',tab:'prizes',message:'',
    lampOn:true,layout:'left',store:[],growth:{planets:[],missions:[]},collection:[],collectionTitle:'',
    roomFrame:{w:330,h:338,y:180},spots:[],roomIconRoot:'/worlds/cabin/assets/',
    tools:[{id:'wardrobe',label:'换装'}],
    sheetTitles:{wardrobe:'Lumi 换装',furniture:'小屋家具',book:'星球图鉴',wall:'探索成就'}
  },

  onLoad(){
    base.onLoad.call(this)
    this.onResize()
  },

  onResize(){
    const info=wx.getWindowInfo?wx.getWindowInfo():wx.getSystemInfoSync()
    const frame=roomLayout(info.windowWidth,info.windowHeight,this.data.top,this.data.bottom)
    this.roomFrame=frame
    this.density=info.pixelRatio
    this.setData({roomFrame:frame,spots:frame.spots})
    if (this.scene) this.scene.resize(frame.w,frame.h,this.density,{origin:frame.h*.63,span:frame.h*.93})
  },

  onHide(){
    this.stopPerformance()
    base.onHide.call(this)
  },

  tapRoom(event){
    if (event.target.dataset.id) return
    const x=event.detail.x, y=event.detail.y, frame=this.roomFrame
    if (!frame || !Number.isFinite(x) || !Number.isFinite(y)) return
    if (this.scene?.pickLumi(x-frame.x,y-frame.y)) this.interact('lumi')
  },

  tapLumi(){ this.interact('lumi') },

  refreshEnvironment(sheet=this.data.sheet){
    base.refreshEnvironment.call(this)
    const {owned,equipped}=this.state
    const group=sheet==='furniture'?[...roomItems,progress.items.find(item=>item.id==='cabin')]
      : progress.items.filter(item=>wardrobeItems.includes(item.id) && owned[item.id])
    this.setData({growth:sheet==='wall'||sheet==='book'?growth(this.state):this.data.growth,lampOn:this.state.room?.lampOn!==false,layout:this.state.room?.layout || 'left',
      store:group.map(item=>({...item,owned:!!owned[item.id],active:equipped[item.slot]===item.id}))})
    this.updateRoom()
  },

  updateRoom(){
    if(this.scene) this.scene.decorate(this.state.room||{})
  },

  furniture(event){ this.interact(event.currentTarget.dataset.id) },

  interact(id){
    const activity=actions[id]
    if (!activity) return
    audio.music(ambience)
    audio.sound('select')
    if (id==='lamp') {
      this.state.room={...this.state.room,lampOn:!this.data.lampOn}
      progress.save(this.state)
      this.refreshEnvironment()
    }
    if (id==='lumi') audio.speak('/assets/hello.wav')
    if (id==='window') audio.speak('/assets/stars.wav')
    const floor=this.roomFrame?.spots.find(spot=>spot.id===id)?.floor
    this.scene?.approachFurniture(id,floor,activity.action)
    this.setData({message:activity.message})
  },

  showSheet(event) {
    const sheet=event.currentTarget.dataset.id
    if(!['wardrobe','furniture','book','wall'].includes(sheet))return
    this.setData({sheet,tab:sheet==='book'?'catalog':'prizes',collection:[],collectionTitle:''})
    this.refreshEnvironment(sheet)
    audio.music(ambience)
    this.scene?.pause()
  },

  bookBack() { this.setData({tab:this.data.sheet==='book'?'catalog':'prizes',collectionTitle:'',collection:[]}) },

  closeSheet(){this.setData({sheet:'',collection:[],collectionTitle:''});this.scene?.resume()},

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
