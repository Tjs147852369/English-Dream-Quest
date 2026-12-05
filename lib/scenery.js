const { matrix } = require('./math')
const { append, sphere, solid } = require('./planets')

const shapes = { orb: sphere(9,14), box: solid(4,1), tube: solid(10,1), taper: solid(10,.35), cone: solid(12,0) }
const sage = [.42,.66,.40], foliage = [.24,.46,.36], wood = [.43,.29,.22]
const cream = [.91,.84,.67], lilac = [.62,.53,.79], mint = [.46,.76,.68], navy = [.29,.37,.58], amber = [.95,.70,.36]
const water = [.33,.66,.73], green = [.52,.72,.44]

function builder() {
  const mesh = { vertices: [], indices: [] }
  return {
    mesh,
    object(shape, color, x,y,z, sx,sy,sz, rx=0,ry=0,rz=0) {
      append(mesh, shapes[shape], matrix(x,y,z,rx,ry + (shape === 'box' ? Math.PI*.25 : 0),rz,sx,sy,sz),color)
    },
    surface(rows, columns, at) {
      const first = mesh.vertices.length / 9
      for (let row=0;row<=rows;row++) for (let col=0;col<=columns;col++) {
        const [x,y,z,color,n=[0,1,0]] = at(row/rows,col/columns)
        mesh.vertices.push(x,y,z,...n,...color)
        if (col<columns && row<rows) {
          const a=first+row*(columns+1)+col, b=a+columns+1
          mesh.indices.push(a,b,a+1,a+1,b,b+1)
        }
      }
    }
  }
}

function forest() {
  const terrain = builder(), props = builder(), stream = builder()
  const floor = (x,z) => -1.5 + .11*Math.sin(x*.83+z*.65) + .05*Math.sin(z*2+x*2)
  terrain.surface(29,30,(row,col)=>{
    const x=(col-.5)*24, z=4.8-row*24
    return [x,floor(x,z),z,sage.map((v,i)=>v + Math.sin(x*2.5+z)*.045 + Math.sin(z*.8)*.075*i)]
  })
  const { object }=props
  const hills=[[0,-10,4],[4.6,-6.1,3],[-4.8,-6.8,3.5],[0,-14,7],[5,-15,5],[-7,-14,5]]
  for (const [x,z,r] of hills) object('orb', z<-9?[.33,.49,.53]:green, x,-2.15,z,r,r*.93,r*.7)
  for (let i=0;i<26;i++) {
    const side=i%2?-1:1, z=4.4-i*.61, x=side*(2.5+(i%5)*.54+Math.sin(i*1.73)*.35), h=1.35+(i%5)*.26
    object('taper',wood,x,floor(x,z)+h*.47,z,.11,h*.61,.11,0,0,side*.09)
    object('orb',foliage,x,floor(x,z)+h,z,.75,h*.55,.63)
    object('orb',sage,x-.34,floor(x,z)+h*1.18,z-.12,.49,h*.37,.54)
    object('orb',green,x+.26,floor(x,z)+h*1.33,z-.06,.52,h*.41,.51)
  }
  const river = z=>.74+Math.sin(z*.53)*.62
  stream.surface(36,12,(row,col)=>{
    const z=5-row*15, x=river(z)+(col-.5)*(1.75+z*.12)
    return [x,-1.37+Math.sin(z*2.4+col*3)*.018,z,water.map((v,i)=>v+(Math.sin(row*63+col*19)*.13+.04)*i)]
  })
  stream.surface(15,8,(row,col)=>{
    const y=-1.38+row*3.05,x=.45+(col-.5)*1.06 + Math.sin(row*5)*.10
    return [x,y,-5.7+(-1.13*row**2),[.48,.74,.83],[0,.27,1]]
  })
  for (let j=0;j<14;j++) {
    const z=.31 +(j-7)*.038
    object('box', j%2===0?[.65,.43,.27]:[.69,.49,.31],1.10,-.98+(Math.sin(j*.31)+1)*.06,z,.98,.051,.035)
  }
  for(const z of [-.04,.76]) {
    object('box',wood,1.10,-.56,z,.98,.055,.052)
    for(const x of [.21,1.11,2.01]) object('tube',wood,x,-.77,z,.043,.28,.043)
  }
  for (let i=0;i<18;i++) {
    const x=Math.sin(i*4.23)*(1.7+i*.13),z=3.5-i*.54,y=floor(x,z)
    if (Math.abs(x-river(z))<.65) continue
    const hue=[lilac,cream,amber,[.84,.45,.50]][i%4]
    if (i%3===0) {
      object('tube',cream,x,y+.11,z,.043,.11,.044)
      object('orb',hue,x,y+.24,z,.14,.087,.15)
      object('orb',cream,x+.028,y+.311,z+.044,.026,.016,.021)
    } else {
      object('tube',foliage,x,y+.09,z,.014,.085,.013,0,0,.20)
      object('orb',hue,x-.02,y+.19,z,.066,.039,.061)
      object('orb',amber,x-.02,y+.216,z,.026,.020,.026)
      object('orb',foliage,x+.08,y+.063,z,.10,.04,.049,0,0,.26)
    }
  }
  return { solids:[terrain.mesh,props.mesh], fluid:stream.mesh }
}

function planetSet(type) {
  const landscape=builder(), props=builder()
  const {object}=props
  const styles={
    fruit:[[.60,.71,.46],[.41,.62,.41]],
    rainbow:[[.51,.54,.77],[.56,.62,.85]],
    numbers:[[.46,.54,.70],[.64,.64,.77]],
    letters:[[.32,.52,.64],[.39,.63,.73]],
    life:[[.50,.65,.54],[.59,.73,.56]]
  }
  const [base,peak]=styles[type]
  landscape.surface(17,19,(row,col)=>{
    const x=(col-.5)*30,z=5-row*27,y=-1.41+.065*Math.cos(x+z)
    const light=.5+.5*Math.sin(x*1.3+z*.41)
    return [x,y,z,base.map((v,i)=>v+(peak[i]-v)*light)]
  })
  for(let i=0;i<9;i++) {
    const x=(i-4)*2.3,z=-9+Math.sin(i*5)*2.5
    object('orb',peak,x,-1.67,z,2.6,1.53+Math.sin(i*2)*.6,2.7)
  }
  const tree=(x,z,index)=>{
    const top=(index%3)*.19
    object('taper',wood,x,-.62,z,.084,.90,.09)
    object('orb',sage,x,.46+top,z,.75,.79,.63)
    object('orb',foliage,x+.33,.56+top,z-.04,.51,.56,.52)
    if(type==='fruit') for(let i=0;i<4;i++) object('orb',i%2?amber:[.89,.43,.38],x+(i-1.6)*.22,.30+i*.13,z+.51,.135,.12,.13)
  }
  const house=(x,z,color,roof)=>{
    object('box',color,x,-.62,z,.62,.79,.61)
    object('cone',roof,x,.30,z,.89,.42,.82,0,Math.PI*.25)
    object('box',navy,x,-.93,z+.59,.19,.43,.053)
    for(const side of [-1,1]) object('box',amber,x+side*.33,-.44,z+.62,.14,.17,.044)
  }

  if(type==='fruit') {
    for(let i=0;i<12;i++) tree((i%2?-1:1)*(2.0+(i%5)*.63),2.6-i*.64,i)
    house(2.16,-2.22,cream,[.77,.43,.38])
    object('taper',wood,-1.73,-1.13,1.2,.63,.24,.50)
    for(let i=0;i<6;i++) object('orb',i%2?amber:[.84,.34,.42],-2.15+i*.16,-.87,1.25,.19,.19,.19)
    object('orb',[.86,.39,.38],.20,-.72,-1.1,.64,.61,.51)
    object('taper',wood,.24,-.08,-1.08,.071,.15,.073,0,0,-.18)
    object('orb',sage,.46,.03,-1.07,.25,.06,.12,0,0,.21)
  }
  if(type==='rainbow') {
    const bands=[[.90,.51,.55],amber,[.91,.82,.49],mint,[.48,.68,.89],lilac]
    for(let i=0;i<bands.length;i++) {
      const radius=2.08+i*.094
      props.surface(28,1,(row,col)=>{
        const theta=row*Math.PI, r=radius+col*.096
        return [Math.cos(theta)*r,Math.sin(theta)*r-.83,-1.7,bands[i],[0,.05,1]]
      })
    }
    for(let i=0;i<11;i++) object('orb',[.77,.76,.90],(i%2?-1:1)*(1.82+(i%4)*.48),-.68+(i%3)*.21,-1.93-(i%5)*.34,.64,.30,.48)
    for(const x of [-1.15,0,1.15]) {
      object('tube',cream,x,-.60,-3.35,.31,.84,.31)
      object('cone',lilac,x,.36,-3.35,.47,.37,.47)
    }
    object('box',mint,-1.9,-1.01,1.1,.37,.37,.36,0,.2,.10)
    object('orb',amber,1.6,-.98,.5,.42,.42,.40)
  }
  if(type==='numbers' || type==='letters') {
    for(let i=0;i<14;i++) {
      const x=(i%2?-1:1)*(1.4+(i%4)*.65), z=1.1-i*.53
      const h=.38+(i%5)*.15
      object('box',[mint,cream,lilac,amber][i%4],x,-1.37+h,z,.40,h,.36,0,i*.25)
      object('box',navy,x,-1.27+h*1.8,z+.31,.056,.11,.045)
    }
    for(let i=0;i<42;i++) {
      const a=i/42*Math.PI*2
      object('box',i%3?wood:cream,Math.sin(a)*3.0,-1.22,Math.cos(a)*2.7-1.80,.13,.048,.10,0,a)
    }
    if(type==='numbers') for(let i=0;i<4;i++) {
      const x=-1.5+i*.89
      object('box',[lilac,cream,mint,amber][i],x,-.88,1.18,.41,.28,.36)
      for(const offset of [-.24,.24]) object('tube',navy,x+offset,-1.20,1.45,.14,.069,.14,Math.PI*.5)
      object('box',cream,x,-.74,1.52,.24,.09,.025)
    }
    else for(let i=0;i<8;i++) object('orb',i%2?amber:mint,Math.sin(i*2.3)*2.26,.42+Math.sin(i*5)*.55,i*-.55,.085,.085,.085)
  }
  if(type==='life') {
    for(let i=0;i<7;i++)house((i%2?-1:1)*(1.63+(i%4)*.34),1.8-i*.91,[cream,mint,lilac][i%3],i%2?navy:[.81,.43,.43])
    for(let i=0;i<16;i++)object('box', i%4?navy:cream,.23,-1.30,2.1-i*.48,.77,.026,.23)
    object('box',cream,2.0,-.75,-2.03,.86,.60,.52)
    object('box',lilac,2.0,-.12,-2.03,.91,.10,.57)
    for(let i=0;i<5;i++)object('box',i%2?cream:amber,1.37+i*.31,-.46,-1.48,.15,.12,.14,0,0,.14)
    tree(-1.73,-3.28,2)
  }
  return {solids:[landscape.mesh,props.mesh]}
}

function createScenery(type, upload, {matte = false} = {}) {
  const model = type === 'forest' ? forest() : planetSet(type)
  const sceneMeshes = matte ? (type === 'forest' ? [] : model.solids.slice(1)) : model.solids
  return { solids:sceneMeshes.map(upload), fluid:model.fluid ? upload(model.fluid) : null }
}

const sceneryFragment = `
precision mediump float;
varying vec2 vUv;
void main() {
  vec2 uv=vUv;
  float ray=pow(max(0.,1.-length((uv-vec2(.66,.74))*vec2(1.25,.72))),4.);
  vec3 green=mix(vec3(.24,.41,.39),vec3(.62,.77,.69),smoothstep(.1,.91,uv.y));
  vec3 sky=green+ray*vec3(.34,.25,.12);
  gl_FragColor=vec4(sky,1.);
}
`

module.exports = { createScenery, sceneryFragment }
