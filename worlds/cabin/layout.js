// Coordinates measured on the source artwork (820 × 616). Placement and hit targets
// share the same centered cover transform as the WXML aspectFill image.
const artWidth=820, artHeight=616
const objects=[
  {id:'window',label:'看星星',artX:390,artY:208, floor:[418,382]},
  {id:'lamp',label:'星星灯',artX:159,artY:281, floor:[262,415]},
  {id:'bed',label:'充电床',artX:654,artY:326, floor:[580,397]}
]
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value))
function roomLayout(width,height,nav,safe) {
  const w=Math.max(1,Math.min(width-24,650))
  const header=nav+121, footer=safe+80
  const available=Math.max(1,height-header-footer)
  const h=Math.round(Math.min(w*1.025,available))
  const y=Math.round(header+(available-h)*.51)
  const scale=Math.max(w/artWidth,h/artHeight)
  const left=(w-artWidth*scale)/2, top=(h-artHeight*scale)/2
  const localX=x=>left+x*scale, localY=y=>top+y*scale
  const spots=objects.map(({id,label,artX,artY,floor})=>({
    id,label,x:Math.round(clamp(localX(artX),25,Math.max(25,w-25))),
    y:Math.round(clamp(localY(artY),25,Math.max(25,h-36))),
    floor:[clamp(localX(floor[0])/w,.24,.77),clamp(localY(floor[1])/h,.50,.76)]
  }))
  return {w,h,x:(width-w)/2,y,spots}
}
module.exports={ roomLayout }
