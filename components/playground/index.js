const audio=require('../../lib/audio')
const {phrases}=require('../../lib/worlds')

Component({
  properties:{
    active:{type:Boolean,value:false,observer(active){if(!active && this.data.playing>=0)this.stopListening()}},
    reduced:Boolean,
    showChinese:{type:Boolean,value:true}
  },
  data:{phrases,playing:-1,played:0,listening:false},
  methods:{
    close(){
      if(!this.data.listening){this.triggerEvent('close');return}
      this.stopListening()
      this.setData({listening:false})
    },
    stopListening(){
      audio.stopVoice()
      this.onPhraseProgress(-1,0)
    },
    onPhraseProgress(index,value) {
      const played=Math.round(value*100)
      if(index!==this.data.playing || played!==this.data.played)this.setData({playing:index,played})
    },
    listen(event){
      const index=Number(event.currentTarget.dataset.index)
      if(index===this.data.playing){this.stopListening();return}
      this.triggerEvent('listen',{index})
    },
    jumpToPhrases(){this.setData({listening:true})},
    training(){this.triggerEvent('training')},
    games(){this.triggerEvent('games')}
  }
})
