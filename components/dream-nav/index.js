const tabs=[
  {id:'home',label:'梦境首页',icon:'home'},
  {id:'explore',label:'星空探险',icon:'explore'},
  {id:'play',label:'英语乐园',icon:'play'},
  {id:'cabin',label:'我的小屋',icon:'cabin'}
]
Component({
  properties:{active:{type:String,value:'home'}},
  data:{tabs},
  methods:{pick(e){this.triggerEvent('pick',{id:e.currentTarget.dataset.id})}}
})
