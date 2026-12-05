const { matrix, multiply, normalMatrix } = require('./math')

const profiles = [
  { id: 'animals', position: [-.23, .50, .80], radius: .70, base: [.22,.53,.39], peak: [.55,.75,.42], sea: [.16,.46,.62] },
  { id: 'food', position: [-1.28, 2.32, -.45], radius: .62, base: [.54,.33,.44], peak: [.95,.57,.37], sea: [.37,.32,.48] },
  { id: 'rainbow', position: [1.39, 2.15, -.88], radius: .63, base: [.43,.51,.77], peak: [.71,.68,.93], sea: [.34,.48,.71] },
  { id: 'numbers', position: [1.58, .54, .10], radius: .60, base: [.51,.38,.67], peak: [.73,.57,.80], sea: [.32,.30,.58] },
  { id: 'stories', position: [-1.44, -.83, -.75], radius: .62, base: [.31,.26,.55], peak: [.56,.52,.76], sea: [.24,.25,.46] },
  { id: 'letters', position: [.71, -1.42, .25], radius: .61, base: [.23,.47,.61], peak: [.47,.73,.79], sea: [.19,.37,.53] },
  { id: 'daily', position: [-1.82, .70, -.52], radius: .55, base: [.46,.49,.42], peak: [.70,.71,.48], sea: [.30,.48,.58] }
]

const leaf = [.24,.56,.40], lightLeaf = [.44,.70,.44], wood = [.47,.36,.28]
const gold = [.91,.66,.39], ivory = [.91,.86,.78], rose = [.92,.47,.51]
const blue = [.44,.74,.90], violet = [.70,.58,.91], dark = [.23,.24,.38]

function sphere(rows, columns, terrain) {
  const vertices = [], indices = []
  for (let row = 0; row <= rows; row++) {
    const latitude = Math.PI * (row / rows - .5)
    const y = Math.sin(latitude)
    for (let column = 0; column <= columns; column++) {
      const longitude = column / columns * 2 * Math.PI
      const x = Math.cos(latitude) * Math.cos(longitude)
      const z = Math.cos(latitude) * Math.sin(longitude)
      const part = terrain ? terrain(x, y, z) : { scale: 1, color: ivory }
      vertices.push(x * part.scale,y * part.scale,z * part.scale,x,y,z,...part.color)
      if (row < rows && column < columns) {
        const a = row * (columns + 1) + column, b = a + columns + 1
        indices.push(a,a+1,b,a+1,b+1,b)
      }
    }
  }
  return { vertices, indices }
}

function solid(sides, top) {
  const vertices = [], indices = []
  for (let side = 0; side < sides; side++) {
    const base = vertices.length / 9
    const a = side / sides * Math.PI * 2, b = (side + 1) / sides * Math.PI * 2
    const nx = Math.cos((a + b) * .5), nz = Math.sin((a + b) * .5)
    for (const [angle, y, radius] of [[a,-1,1],[b,-1,1],[a,1,top],[b,1,top]]) {
      vertices.push(Math.cos(angle) * radius,y,Math.sin(angle) * radius,nx,(1-top)*.4,nz,...ivory)
    }
    indices.push(base,base+1,base+2,base+1,base+3,base+2)
    for (const [y,r] of [[1,top],[-1,1]]) {
      const i = vertices.length / 9
      for (const [angle, radius] of [[0,0],[a,r],[b,r]]) vertices.push(Math.cos(angle)*radius,y,Math.sin(angle)*radius,0,y,0,...ivory)
      indices.push(i,i+1,i+2)
    }
  }
  return { vertices, indices }
}

const shapes = { orb: sphere(9, 13), block: solid(4, 1), cylinder: solid(12, 1), cone: solid(9, 0) }

function append(target, source, transform, tint) {
  const m = transform
  const offset = target.vertices.length / 9
  const normals = normalMatrix(m)
  for (let i = 0; i < source.vertices.length; i += 9) {
    const [x,y,z,a,b,c,r,g,h] = source.vertices.slice(i, i + 9)
    const u = normals[0]*a + normals[3]*b + normals[6]*c, v = normals[1]*a + normals[4]*b + normals[7]*c, w = normals[2]*a + normals[5]*b + normals[8]*c
    const length = Math.hypot(u,v,w) || 1
    target.vertices.push(m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],
      m[2]*x+m[6]*y+m[10]*z+m[14],u/length,v/length,w/length,
      tint ? tint[0] : r,tint ? tint[1] : g,tint ? tint[2] : h)
  }
  for (const index of source.indices) target.indices.push(offset + index)
}

const glyphs = {
  A: ['010','101','111','101','101'], B: ['110','101','110','101','110'], C: ['111','100','100','100','111'],
  1: ['010','110','010','010','111'], 2: ['111','001','111','100','111'], 3: ['111','001','111','001','111']
}

function model(profile, variant) {
  const batch = { vertices: [], indices: [] }
  const terrain = (x,y,z) => {
    const region = Math.sin(x*6 + z*3 + variant) * Math.cos(y*5 - z*2) + .25 * Math.sin(x*14 + y*11)
    const ocean = region < -.29
    const t = Math.max(0, Math.min(1, (region+.36)*.7))
    return {
      scale: ocean ? .978 : 1 + Math.max(0,region)*.045,
      color: ocean ? profile.sea : profile.base.map((component,i) => component + (profile.peak[i] - component)*t)
    }
  }
  append(batch,sphere(25,36,terrain),matrix())
  function patch(latitude, longitude) {
    const x = Math.cos(latitude)*Math.sin(longitude), y = Math.sin(latitude), z = Math.cos(latitude)*Math.cos(longitude)
    const ground = terrain(x,y,z).scale - .03
    return matrix(x*ground,y*ground,z*ground,Math.PI*.5-latitude,0,-longitude)
  }
  function at(base, shape, color, x,y,z, sx,sy,sz, rx=0,ry=0,rz=0) {
    append(batch, shapes[shape], multiply(base,matrix(x,y,z,rx,ry,rz,sx,sy,sz)),color)
  }
  function tree(base, height = 1, hue = leaf, pine = false) {
    at(base,'cylinder',wood,0,.10*height,0,.031,.13*height,.031)
    at(base,pine ? 'cone':'orb',hue,0,.25*height,0,.115,.17*height,.115)
    if (!pine) at(base,'orb',lightLeaf,-.04,.305*height,.02,.074,.078,.081)
  }
  function fruit(base, color, stretch = 1) {
    at(base,'orb',color,-.048,.144,0,.105*stretch,.13,.11)
    at(base,'orb',color,.048,.144,0,.105*stretch,.13,.11)
    at(base,'cylinder',wood,0,.279,0,.017,.043,.017,0,0,-.22)
    at(base,'orb',leaf,.054,.30,0,.067,.022,.034,0,0,.31)
  }
  function building(base, wall, roof) {
    at(base,'block',wall,0,.105,0,.16,.135,.17,0,Math.PI*.25)
    at(base,'cone',roof,0,.305,0,.179,.093,.179,0,Math.PI*.25)
    at(base,'block',dark,0,.062,.113,.043,.071,.024,0,Math.PI*.25)
    at(base,'block',gold,.074,.145,.113,.030,.033,.021,0,Math.PI*.25)
  }
  function strawberry(base) {
    at(base,'orb',[.86,.21,.37],0,.128,0,.096,.139,.083,0,0,.23)
    at(base,'orb',leaf,-.039,.249,0,.076,.023,.043,0,0,.23)
    for (const [x,y,z] of [[-.06,.13,.066],[-.021,.09,.082],[.034,.15,.077],[-.032,.188,.072],[.051,.208,.056]]) {
      at(base,'orb',gold,x,y,z,.010,.014,.010)
    }
  }
  function orange(base) {
    at(base,'orb',[.96,.57,.27],0,.121,0,.128,.127,.12)
    at(base,'orb',lightLeaf,.043,.249,0,.064,.023,.03,0,0,.28)
  }
  function letter(base, char, color) {
    glyphs[char].forEach((row,r) => [...row].forEach((bit,c) => {
      if (bit === '1') at(base,'block',color,(c-1)*.069,.09+(4-r)*.067,.03,.054,.035,.042,0,Math.PI*.25)
    }))
  }
  switch (profile.id) {
    case 'animals':
      for (let i=0; i<19; i++) tree(patch(.13 + Math.sin(i*2.1)*.52, i*.73),.72+(i%4)*.16,i%2?leaf:lightLeaf,i%3===0)
      for (let i=0; i<5; i++) at(patch(-.40+(i%3)*.32,i*1.39),'cone',i%2?wood:lightLeaf,0,.10,0,.20,.20,.17)
      for (const [lat,lon] of [[.33,-.22],[-.15,2.19],[.14,4.03]]) {
        const base = patch(lat,lon)
        at(base,'orb',ivory,0,.092,0,.076,.078,.107)
        at(base,'orb',ivory,0,.16,.057,.064,.061,.070)
        for (const side of [-1,1]) {
          at(base,'orb',ivory,side*.036,.244,.053,.023,.071,.024,0,0,side*.17)
          at(base,'orb',dark,side*.031,.172,.109,.013,.015,.013)
        }
      }
      break
    case 'food':
      for (let i=0; i<9; i++) {
        const base = patch(.24 + Math.sin(i*2.2)*.43,i*.81)
        if (i%3 === 0) fruit(base,rose)
        else if (i%3 === 1) orange(base)
        else strawberry(base)
      }
      for (let i=0; i<5; i++) tree(patch(-.32,i*1.37),.7)
      for (let i=0; i<7; i++) at(patch(.54, 1.45),'orb',gold,(i-3)*.06,.16+Math.pow((i-3)*.042,2)*5,.015,.058,.058,.055)
      break
    case 'rainbow':
      for (let i=0; i<12; i++) at(patch(Math.sin(i*2)*.73,i*.65),'orb',[ivory,blue,violet,rose][i%4],0,.045,0,.17,.09,.12)
      for (const lon of [.13,2.49,4.40]) {
        const base=patch(.41,lon)
        for (let band=0; band<5; band++) for (let i=0;i<=15;i++) {
          const angle=i*Math.PI/15, radius=.29+band*.036
          at(base,'orb',[blue,lightLeaf,gold,rose,violet][band],Math.cos(angle)*radius,.03+Math.sin(angle)*radius,0,.052,.043,.045)
        }
        at(base,'block',gold,-.39,.128,.02,.092,.10,.084,0,.66,.18)
      }
      break
    case 'numbers':
    case 'letters': {
      const chars=profile.id==='numbers'?'123':'ABC'
      for (let i=0;i<6;i++) {
        const base=patch(.33+Math.sin(i*2)*.4,i*1.07)
        letter(base,chars[i%3],[gold,ivory,blue][i%3])
        at(base,'block',violet,0,.033,0,.22,.076,.14,0,.79)
      }
      for (let i=0;i<48;i++) {
        const angle=i/48*Math.PI*2
        at(matrix(0,0,0,.25,0,.23),'orb',i%8===0?gold:blue,Math.cos(angle)*1.31,0,Math.sin(angle)*1.31,.041,.026,.041)
      }
      break
    }
    case 'stories':
      for (let i=0;i<12;i++) tree(patch(-.32+Math.sin(i*1.65)*.44,i*.61),.73,i%2?violet:leaf,true)
      for (const lon of [.20,2.42,4.39]) {
        const base=patch(.44,lon)
        at(base,'block',ivory,0,.15,0,.22,.19,.16,0,.79)
        for (const [x,h] of [[-.20,.26],[0,.38],[.19,.27]]) {
          at(base,'cylinder',ivory,x,h/2,.04,.078,h/2,.078)
          at(base,'cone',violet,x,h+.07,.04,.101,.115,.101)
          at(base,'orb',gold,x,h+.19,.04,.024,.024,.024)
        }
      }
      break
    case 'daily':
      for (let i=0;i<13;i++) building(patch(.43+Math.sin(i*2.3)*.61,i*.77),[ivory,blue,gold][i%3],i%2?rose:violet)
      for (let i=0;i<24;i++) at(patch(-.18,i/24*2*Math.PI),'block',i%3===0?ivory:dark,0,.022,0,.125,.035,.10,0,.79)
      for (const lon of [.12,3.26]) {
        const campus = patch(.68,lon)
        at(campus,'block',ivory,0,.13,0,.29,.14,.20,0,.79)
        at(campus,'block',rose,0,.279,0,.32,.043,.21,0,.79)
        at(campus,'cylinder',gold,0,.207,.151,.043,.04,.039,Math.PI*.5)
        for (const side of [-1,1]) at(campus,'block',blue,side*.12,.146,.154,.048,.051,.018,0,.79)
        at(campus,'cylinder',wood,.21,.37,0,.012,.14,.012)
        at(campus,'block',rose,.265,.463,0,.079,.037,.022,0,.79)
      }
      break
  }
  return batch
}

function createPlanets(upload, dispose) {
  const meshes = []
  try {
    profiles.forEach((profile, index) => meshes.push(upload(model(profile,index))))
  } catch (error) {
    meshes.forEach(dispose)
    throw error
  }
  const items = profiles.map((profile,index) => ({ ...profile, mesh: meshes[index], motion:null }))
  return {
    items,
    useClay(atlas) {
      const created = []
      try {
        const incoming = items.map(({id}) => {
          const {body,motion}=atlas[id]
          const mesh=upload(body)
          created.push(mesh)
          const prop=motion ? upload(motion) : null
          if(prop)created.push(prop)
          return {mesh,motion:prop,clay:true}
        })
        items.forEach((item,index) => {
          dispose(item.mesh)
          if(item.motion)dispose(item.motion)
          Object.assign(item,incoming[index])
        })
      } catch (error) {
        created.forEach(dispose)
        throw error
      }
    },
    dispose() { items.forEach(({mesh,motion})=>{dispose(mesh);if(motion)dispose(motion)}) }
  }
}

function clayAtlas() {
  if(typeof require.async!=='function' || typeof wx.base64ToArrayBuffer!=='function')return null
  return require.async('../worlds/cabin/atlas/index.js').then(({decodeAtlas})=>decodeAtlas(value=>wx.base64ToArrayBuffer(value)))
}

const planetVertex = `
attribute vec3 aPosition;
attribute vec3 aNormal;
attribute vec3 aTint;
uniform mat4 uCamera;
uniform mat4 uModel;
uniform mat3 uNormal;
varying vec3 vTint;
varying vec3 vNormal;
varying vec3 vWorld;
void main() {
  vec4 position = uModel * vec4(aPosition, 1.);
  gl_Position = uCamera * position;
  vWorld = position.xyz;
  vNormal = uNormal * aNormal;
  vTint = aTint;
}`

const planetFragment = `
precision mediump float;
uniform vec3 uEye;
uniform float uSelected;
uniform float uOpacity;
varying vec3 vTint;
varying vec3 vNormal;
varying vec3 vWorld;
void main() {
  vec3 n = normalize(vNormal);
  vec3 eye = normalize(uEye - vWorld);
  float light = max(0., dot(n,normalize(vec3(-.58,.72,.67))));
  float rim = pow(1. - max(0.,dot(n,eye)),3.);
  float warm = max(0.,dot(n,normalize(vec3(.65,-.52,.33))));
  vec3 color = vTint * (.36 + .65 * light) + warm * vec3(.17,.085,.045) + rim * vec3(.08,.15,.21);
  color += uSelected * vec3(.034,.056,.048);
  gl_FragColor = vec4(color,uOpacity);
}`

const clayFragment = `
precision mediump float;
uniform vec3 uEye;
uniform float uSelected;
uniform float uOpacity;
varying vec3 vTint;
varying vec3 vNormal;
varying vec3 vWorld;
void main(){
  vec3 n=normalize(vNormal), eye=normalize(uEye-vWorld);
  vec3 key=normalize(vec3(-.47,.78,.68));
  float diffuse=dot(n,key)*.5+.5;
  float hem=dot(n,vec3(0.,1.,0.))*.5+.5;
  float rim=pow(1.-max(0.,dot(n,eye)),3.);
  float satin=pow(max(dot(n,normalize(key+eye)),0.),18.);
  float fine=sin(vWorld.x*144.+sin(vWorld.z*147.))*sin(vWorld.y*122.);
  vec3 color=vTint*(.66+.25*diffuse+.13*hem)+satin*vec3(.075,.061,.043)+rim*vec3(.08,.071,.064);
  color+=fine*.009+uSelected*vec3(.02,.041,.045);
  gl_FragColor=vec4(clamp(color,0.,1.),uOpacity);
}`

module.exports = { createPlanets, clayAtlas, planetVertex, planetFragment, clayFragment, append, sphere, solid }
