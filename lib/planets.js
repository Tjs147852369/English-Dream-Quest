const { matrix, multiply, normalMatrix } = require('./math')

const profiles = [
  {id:'animals',position:[-.74,.56,.86],radius:.70},
  {id:'food',position:[-1.24,2.27,-.42],radius:.62},
  {id:'rainbow',position:[1.32,2.03,-.84],radius:.63},
  {id:'numbers',position:[1.52,.46,.29],radius:.60},
  {id:'daily',position:[-1.22,-1.02,-.51],radius:.59},
  {id:'letters',position:[1.02,-1.28,.08],radius:.61}
]
const ivory=[.91,.86,.78]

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

function createPlanets(atlas, upload, dispose) {
  const allocated=[]
  function create(data) {
    const mesh=upload(data)
    allocated.push(mesh)
    return mesh
  }
  try {
    const items=profiles.map(profile=>{
      const {body,motion}=atlas[profile.id]
      return {...profile,mesh:create(body),motion:motion?create(motion):null}
    })
    return {items,dispose(){allocated.splice(0).forEach(dispose)}}
  } catch (error) {
    allocated.forEach(dispose)
    throw error
  }
}

function clayAtlas() {
  if(typeof require.async!=='function' || typeof wx.base64ToArrayBuffer!=='function')return Promise.reject(Error('Map subpackage unavailable'))
  return require.async('../worlds/fruit/atlas/index.js').then(({decodeAtlas})=>decodeAtlas(value=>wx.base64ToArrayBuffer(value)))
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
