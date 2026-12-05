Component({
  properties: {
    label: {type:String,value:'关闭'},
    back: Boolean
  },
  methods: {
    dismiss() { this.triggerEvent('close') }
  }
})
