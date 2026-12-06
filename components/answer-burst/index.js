const palette=['#a6e9cd','#d9c4fc','#b2e1ff','#ffbba7']
const particles=[
  [18,20,-15,-18],[77,17,15,-18],[86,55,17,2],
  [78,82,15,13],[20,83,-15,13],[12,51,-16,2],
  [28,15,-8,-13],[46,16,-3,-16],[58,18,6,-17],[70,24,15,-4],
  [84,69,11,7],[63,85,5,14],[47,83,-3,14],[28,77,-9,10],
  [16,72,-13,7],[13,31,-13,-9]
].map(([x,y,dx,dy],index)=>({
  index,x,y,dx,dy,star:index<6,color:palette[index%palette.length],spin:index%2===0?105:-105
}))

Component({
  options:{ virtualHost:true },
  data:{particles},
  methods:{finish(){this.setData({particles:[]})}}
})
