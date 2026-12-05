const shaders = require('./shaders')
const { multiply, normalMatrix, matrix, project, mix, ease } = require('./math')
const { createLumi } = require('./lumi')
const {character}=require('./lumi/character')
const {readSkin, jointPalette, skinVertex} = require('./lumi/skin')
const { createScenery, sceneryFragment } = require('./scenery')
const { createMotion } = require('./motion')
const { createPlanets, clayAtlas, planetVertex, planetFragment, clayFragment } = require('./planets')

const { profiles, surface, createGovernor } = require('./render-quality')
const { createOrbit } = require('./orbit-control')

function createScene(canvas, { companion = false, characterFactory, environment, matte = false } = {}) {
  const gl = canvas.getContext('webgl', {alpha:true,antialias:true})
  if (!gl) throw new Error('WebGL unavailable')
  const resources = { buffers: [], programs: [], shaders: [] }
  const bufferBytes = new Map()
  const dimensions = gl.getParameter(gl.MAX_VIEWPORT_DIMS)
  const bufferLimit = gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) || 2048
  const limits = {width:dimensions?.[0] || 2048,height:dimensions?.[1] || 2048,buffer:bufferLimit}
  const aa = gl.getContextAttributes?.()?.antialias ?? null
  const derivatives = gl.getExtension('OES_standard_derivatives')
  const modelFragment = derivatives ? '#extension GL_OES_standard_derivatives : enable\n#define EYE_FILTER\n' + shaders.modelFragment : shaders.modelFragment
  const governor = createGovernor(), orbit = createOrbit()
  const hud = { count:0, ms:0, squares:0, late:0, cpu:0 }
  let recent = {}, nextFrame = null, resetOrbit = false
  let drawCalls = 0, triangles = 0, bufferWidth = 1, bufferHeight = 1, cssHeight = 1
  let width = 1, height = 1, pixels = 1, stage = { origin: 0, span: 1 }
  let viewportHeight = 1, viewportOffset = 0
  let frame = null, last = null, time = 0, running = false, disposed = false
  let touch = [0, 0], tilt = [0, 0]
  const drift = [0, 0]
  let ratio = 1, quality = profiles.medium, reduced = false, equipped = {}
  let world = null, planetPass = null, clayPass = null, orbitPass = null, mode = 'home', focus = ''
  const hits = []
  let clayLoadMs = null, hitCount = 0, samples = null
  const mapCamera = [0, 0, 10.7], mapOrbit = {yaw:0,pitch:0,zoom:1}, orbitTint = [0,0]
  let flight = null, arrival = false, roomState = {}
  const roomPosition = [.48,.74], roomHit = {x:0,y:0,radius:0}
  let roomWalk = null, roomAngle = -.16, roomHeading = -.16, lampLevel=1
  let sampleFrames = 0, sampleMs = 0, frameWork = 0, uploadMs = null

  function releaseBuffer(handle) {
    gl.deleteBuffer(handle)
    resources.buffers.splice(resources.buffers.indexOf(handle), 1)
    bufferBytes.delete(handle)
  }

  function releaseMesh(mesh) {
    releaseBuffer(mesh.vertex)
    releaseBuffer(mesh.index)
  }

  function compile(type, source) {
    const shader = gl.createShader(type)
    resources.shaders.push(shader)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader))
    return shader
  }

  function program(vertex, fragment, attributes, uniforms) {
    const handle = gl.createProgram()
    resources.programs.push(handle)
    gl.attachShader(handle, compile(gl.VERTEX_SHADER, vertex))
    gl.attachShader(handle, compile(gl.FRAGMENT_SHADER, fragment))
    gl.linkProgram(handle)
    if (!gl.getProgramParameter(handle, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(handle))
    const attr = {}, uniform = {}
    for (const key of attributes.split(' ')) attr[key] = gl.getAttribLocation(handle, 'a' + key)
    for (const key of uniforms.split(' ')) uniform[key] = gl.getUniformLocation(handle, 'u' + key)
    return { handle, attr, uniform }
  }

  function buffer(target, data) {
    const handle = gl.createBuffer()
    if (!handle) throw new Error('WebGL buffer unavailable')
    resources.buffers.push(handle)
    gl.bindBuffer(target, handle)
    gl.bufferData(target, data, gl.STATIC_DRAW)
    bufferBytes.set(handle, data.byteLength)
    return handle
  }

  function mesh(data) {
    const vertex = buffer(gl.ARRAY_BUFFER, data.vertices instanceof Float32Array ? data.vertices : new Float32Array(data.vertices))
    try {
      return { vertex, index: buffer(gl.ELEMENT_ARRAY_BUFFER, data.indices instanceof Uint16Array ? data.indices : new Uint16Array(data.indices)), count: data.indices.length }
    } catch (error) {
      releaseBuffer(vertex)
      throw error
    }
  }

  function starField() {
    const stars = []
    let state = 2843
    const random = () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0
      return state / 4294967296
    }
    for (const [count, depth, size] of [[260, .10, 1.7], [170, .22, 2.3], [255, .43, 2.6], [200, .72, 4.2], [155, .91, 6.4]]) {
      for (let i = 0; i < count; i++) {
        const x = random() * 2.08 - 1.04, y = random() * 2.07 - 1.04
        const dim = y < -.52 ? .46 : 1
        stars.push(x, y, depth, (.55 + Math.pow(random(), 2) * 1.06) * size, random(), (.31 + random() * .69) * dim)
      }
    }
    return { buffer: buffer(gl.ARRAY_BUFFER, new Float32Array(stars)), count: stars.length / 6 }
  }

  function release() {
    for (const handle of resources.buffers) gl.deleteBuffer(handle)
    for (const handle of resources.programs) gl.deleteProgram(handle)
    for (const handle of resources.shaders) gl.deleteShader(handle)
  }

  let sky, details, stars, model, quad, field, lumi, set, setSky, shadowPass, skinPass, skinned
  let skinUnavailable = !!characterFactory
  const motion = createMotion({reusePose:true})
  try {
    let skySource = shaders.skyFragment
    const precision = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT)
    if (precision && precision.precision) skySource = skySource.replace('mediump', 'highp')
    if (environment) {
      quad = buffer(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]))
      setSky = program(shaders.screenVertex, sceneryFragment, 'Position', 'Cabin')
      planetPass = program(planetVertex, planetFragment, 'Position Normal Tint', 'Camera Model Normal Eye Selected Opacity')
      set = createScenery(environment, mesh, {matte})
      if (environment==='cabin' && matte) shadowPass=program(shaders.screenVertex,shaders.roomShadowFragment,'Position','Place Strength')
    } else if (!companion) {
      sky = program(shaders.screenVertex, skySource, 'Position', 'Aspect Time Drift SkyMode Quality')
      details = program(shaders.screenVertex, shaders.detailFragment, 'Position', 'Aspect Time Drift Hover Scale')
      stars = program(shaders.starVertex, shaders.starFragment, 'Position Seed', 'Drift Time Pixels Flight')
      quad = buffer(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]))
      field = starField()
    }
    model = program(shaders.modelVertex, modelFragment, 'Position Normal', 'Camera Model Normal Color Material Eye')
    lumi = character(characterFactory || (upload => createLumi(upload, {refined:true,compact:true})), mesh)
  } catch (error) {
    release()
    throw error
  }
  const attributes = new Set()
  function attribute(location, size, stride, offset) {
    if (location < 0) return
    if (!attributes.has(location)) { gl.enableVertexAttribArray(location); attributes.add(location) }
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, stride, offset)
  }

  function use(pass, vertex) {
    for (const index of attributes) gl.disableVertexAttribArray(index)
    attributes.clear()
    gl.useProgram(pass.handle)
    gl.bindBuffer(gl.ARRAY_BUFFER, vertex)
  }

  function screen(pass) {
    use(pass, quad)
    attribute(pass.attr.Position, 2, 0, 0)
    if (pass.uniform.Aspect) gl.uniform1f(pass.uniform.Aspect, width / height)
    if (pass.uniform.Time) gl.uniform1f(pass.uniform.Time, time)
    if (pass.uniform.Drift) gl.uniform2fv(pass.uniform.Drift, drift)
  }

  function perspective(depth, scale, origin, x, y) {
    const near = .1, far = 50
    const projection = [
      scale * height / width, 0, 0, 0, 0, scale, 0, 0,
      0, -(1 - origin / height * 2), -(far + near) / (far - near), -1,
      0, 0, -2 * far * near / (far - near), 0
    ]
    return { clip: multiply(projection, matrix(-x, -y, -depth)), eye: [x, y, depth] }
  }

  function homeView(travel) {
    const depth = 7.4 - travel * 1.35
    const scale = 7.4 * stage.span / (height * 1.45)
    return perspective(depth, scale, stage.origin, drift[0] * -.26, drift[1] * -.17 + travel * 1.52)
  }

  function loadSkin() {
    if (skinUnavailable || skinned || quality === profiles.low) return
    const batches = []
    const started = Date.now()
    try {
      const bytes = wx.base64ToArrayBuffer(require('./lumi/model-data'))
      const skin = readSkin(bytes)
      if (!skinPass) skinPass = program(skinVertex, modelFragment, 'Position Normal Joint', 'Camera Joints[0] Color Material Eye')
      for (const part of skin.meshes) batches.push({ object: mesh(part), material: part.material })
      skinned = { skin, batches, palette:new Float32Array(skin.joints.length * 16) }
      uploadMs = Date.now() - started
    } catch (error) {
      batches.forEach(batch => releaseMesh(batch.object))
      skinUnavailable = true
      console.warn('[Lumi] GLB unavailable, using procedural rendering:', error.message)
    }
  }

  const overlays = [], transforms = {}
  function storeOverlay(...args) { overlays.push(args) }
  function storeJoint(name, _, transform) { transforms[name] = transform }
  function drawModel(view, pose, mount) {
    loadSkin()
    const useSkin = skinned && quality !== profiles.low
    if (useSkin) {
      overlays.length = 0
      lumi.draw(storeOverlay, pose, reduced ? 0 : time, mount, equipped, storeJoint, true)
      use(skinPass, null)
      gl.uniformMatrix4fv(skinPass.uniform.Camera, false, view.clip)
      gl.uniformMatrix4fv(skinPass.uniform['Joints[0]'], false, jointPalette(skinned.skin, transforms, skinned.palette))
      gl.uniform3fv(skinPass.uniform.Eye, view.eye)
      for (const {object, material} of skinned.batches) {
        gl.bindBuffer(gl.ARRAY_BUFFER, object.vertex)
        attribute(skinPass.attr.Position, 3, 28, 0)
        attribute(skinPass.attr.Normal, 3, 28, 12)
        attribute(skinPass.attr.Joint, 1, 28, 24)
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, object.index)
        const color = equipped.shell && material[1] === 0 && material[0][0] > .8 ? [.72,.94,.89] : material[0]
        gl.uniform3fv(skinPass.uniform.Color, color)
        gl.uniform1f(skinPass.uniform.Material, material[1])
        elements(object.count)
      }
    }
    use(model, null)
    gl.uniformMatrix4fv(model.uniform.Camera, false, view.clip)
    gl.uniform3fv(model.uniform.Eye, view.eye)
    let active = null
    const drawPart = (object, material, transform) => {
      if (active !== object) {
        active = object
        gl.bindBuffer(gl.ARRAY_BUFFER, object.vertex)
        attribute(model.attr.Position, 3, 24, 0)
        attribute(model.attr.Normal, 3, 24, 12)
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, object.index)
      }
      gl.uniformMatrix4fv(model.uniform.Model, false, transform)
      gl.uniformMatrix3fv(model.uniform.Normal, false, normalMatrix(transform))
      gl.uniform3fv(model.uniform.Color, material[0])
      gl.uniform1f(model.uniform.Material, material[1])
      elements(object.count)
    }
    if (useSkin) overlays.forEach(args => drawPart(...args))
    else lumi.draw(drawPart, pose, reduced ? 0 : time, mount, equipped)
  }

  function elements(count) {
    drawCalls++
    triangles += count / 3
    gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0)
  }

  function quadDraw() {
    drawCalls++
    triangles += 2
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }

  const planetNormal = new Float32Array(9)
  function drawPlanetBatch(pass, batch, modelMatrix) {
    gl.bindBuffer(gl.ARRAY_BUFFER,batch.vertex)
    attribute(pass.attr.Position,3,36,0)
    attribute(pass.attr.Normal,3,36,12)
    attribute(pass.attr.Tint,3,36,24)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,batch.index)
    gl.uniformMatrix4fv(pass.uniform.Model,false,modelMatrix)
    // Every planet batch uses uniform scale. The shader normalizes the transformed normal.
    for(let col=0;col<3;col++) {
      for(let row=0;row<3;row++)planetNormal[col*3+row]=modelMatrix[col*4+row]
    }
    gl.uniformMatrix3fv(pass.uniform.Normal,false,planetNormal)
    elements(batch.count)
  }

  function drawMap(dt, pose) {
    orbit.step(dt,reduced)
    const rate = reduced ? 1 : 1 - Math.exp(-dt * 6)
    const follow = resetOrbit ? rate : 1
    const delta = orbit.view.yaw - mapOrbit.yaw
    const turn = Math.atan2(Math.sin(delta), Math.cos(delta))
    mapOrbit.yaw = (mapOrbit.yaw + turn*follow) % (Math.PI*2)
    mapOrbit.pitch = mix(mapOrbit.pitch, orbit.view.pitch, follow)
    mapOrbit.zoom = mix(mapOrbit.zoom, orbit.view.zoom, follow)
    if (Math.abs(turn)<.001 && Math.abs(mapOrbit.pitch-orbit.view.pitch)<.001 && Math.abs(mapOrbit.zoom-orbit.view.zoom)<.001) resetOrbit=false
    const a = Math.cos(mapOrbit.yaw), b = Math.sin(mapOrbit.yaw)
    const c = Math.cos(mapOrbit.pitch), d = Math.sin(mapOrbit.pitch)
    let selected
    for (const planet of world.items) {
      const [x,y,z] = planet.position
      const radial = z*a-x*b
      planet.x = x*a+z*b
      planet.y = (y-.68)*c-radial*d+.36
      planet.z = (y-.68)*d+radial
      if (planet.id === focus) selected=planet
    }
    const x=selected?.x || 0, y=selected?.y || 0, z=selected?.z || 0
    mapCamera[0] = mix(mapCamera[0], x * (arrival ? .99 : .84), rate)
    mapCamera[1] = mix(mapCamera[1], y * .79, rate)
    const destination = selected ? z + (arrival ? 2.3 : Math.max(5.8, selected.radius * 6.2)) : 10.7 * mapOrbit.zoom
    mapCamera[2] = mix(mapCamera[2],destination,selected ? rate : 1-Math.exp(-dt*13))
    const area = Math.min(1.85, width / height * 3.58)
    const view = perspective(mapCamera[2], area, height * .485, mapCamera[0], mapCamera[1])
    const useClay = Boolean(world.items[0].clay)
    const halo = selected ? project(view.clip,x,y,z) : orbitTint
    const haloEdge = selected ? project(view.clip,x+selected.radius*1.3,y,z) : orbitTint
    gl.disable(gl.DEPTH_TEST)
    gl.enable(gl.BLEND)
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
    screen(orbitPass)
    gl.uniform1f(orbitPass.uniform.Time, reduced || governor.effect ? 0 : time)
    gl.uniform3f(orbitPass.uniform.Halo,halo[0],halo[1],(haloEdge[0]-halo[0])*width/height)
    quadDraw()
    gl.disable(gl.BLEND)
    gl.enable(gl.DEPTH_TEST)
    const pass=useClay ? clayPass : planetPass
    use(pass, null)
    gl.uniformMatrix4fv(pass.uniform.Camera, false, view.clip)
    gl.uniform3fv(pass.uniform.Eye, view.eye)
    gl.uniform1f(pass.uniform.Opacity,1)
    let activeHits = 0
    for (const planet of world.items) {
      const {x:px,y:py,z:pz,radius,mesh} = planet
      const depth = view.eye[2]-pz
      if (depth < .7) continue
      const center = project(view.clip, px, py, pz), edge = project(view.clip, px + radius * 1.65, py, pz)
      const span = edge[0]-center[0]
      if (center[0]+span<0 || center[0]-span>1 || center[1]+span*width/height<(stage.clip?.bottom || 0)/height ||
        center[1]-span*width/height>1-(stage.clip?.top || 0)/height) continue
      const spin = (reduced ? 0 : (time % (Math.PI * 2 / .082)) * .082) + (planet.position[0]>0 ? -.16 : .11)
      const transform = matrix(px,py,pz,useClay?.43:-.09,spin,0,radius,radius,radius)
      gl.uniform1f(pass.uniform.Selected, focus === planet.id ? 1 : 0)
      drawPlanetBatch(pass,mesh,transform)
      if (planet.motion) {
        const hover=reduced?0:Math.sin(time*2.1+px)*.038
        drawPlanetBatch(pass,planet.motion,multiply(transform,matrix(0,hover,0)))
      }
      const hit=hits[activeHits] || (hits[activeHits]={})
      hit.id=planet.id; hit.x=center[0]*width; hit.y=(1-center[1])*height
      hit.size=Math.max(22,span*width*.77); hit.depth=depth
      activeHits++
    }
    hitCount = activeHits
    const companion = perspective(7.6, 1.81, height * (arrival ? .57 : .70), .15, 0)
    const scale = .26
    drawModel(companion, pose, matrix(-1.18 + (arrival ? .62 : 0),0,0,0,0,.10,scale,scale,scale))
  }

  function drawEnvironment(pose, dt) {
    const room = environment === 'cabin'
    gl.disable(gl.DEPTH_TEST)
    gl.disable(gl.BLEND)
    if(matte) {
      gl.clearColor(0,0,0,0)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.enable(gl.BLEND)
      gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
    } else {
      gl.clear(gl.DEPTH_BUFFER_BIT)
      use(setSky,quad)
      attribute(setSky.attr.Position,2,0,0)
      gl.uniform1f(setSky.uniform.Cabin,room ? 1 : 0)
      quadDraw()
    }

    gl.enable(gl.DEPTH_TEST)
    if (room && matte) { drawCabin(pose,dt); return }
    const view = perspective(8.8,Math.min(2.8,width/height*2.55),height*.545,drift[0]*-.52,.36+drift[1]*.15)
    use(planetPass,null)
    gl.uniformMatrix4fv(planetPass.uniform.Camera,false,view.clip)
    gl.uniform3fv(planetPass.uniform.Eye,view.eye)
    gl.uniform1f(planetPass.uniform.Selected,room && roomState.lampOn===false ? -.51 : .34)
    const entries=[...(set.fluid ? [...set.solids,set.fluid] : set.solids).map(object=>({object,id:''})),
      ...set.extras.filter(entry=>equipped[entry.id])]
    for (const {object,id} of entries) {
      gl.uniform1f(planetPass.uniform.Opacity,!matte || id ? 1 : object === set.fluid ? .17 : .13)
      const shift = object === set.fluid && !reduced ? Math.sin(time * 2.1)*.027 : 0
      const transform = matrix(id && roomState.layout==='right' ? (id==='pillow'?-.72:1.48) : 0,shift,0)
      gl.bindBuffer(gl.ARRAY_BUFFER,object.vertex)
      attribute(planetPass.attr.Position,3,36,0)
      attribute(planetPass.attr.Normal,3,36,12)
      attribute(planetPass.attr.Tint,3,36,24)
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,object.index)
      gl.uniformMatrix4fv(planetPass.uniform.Model,false,transform)
      gl.uniformMatrix3fv(planetPass.uniform.Normal,false,normalMatrix(transform))
      elements(object.count)
    }
    gl.disable(gl.BLEND)
    drawModel(view,pose,matrix(-1.12,-.47,2.38,0,0,0,.48,.48,.48))
  }

  function updateCabin() {
    if (!roomWalk) return
    const fraction = Math.min(1,(time-roomWalk.time)/roomWalk.duration)
    const t = reduced ? 1 : ease(fraction)
    roomPosition[0] = mix(roomWalk.x,roomWalk.to[0],t)
    roomPosition[1] = mix(roomWalk.y,roomWalk.to[1],t)
    if (t===1) {
      roomHeading=roomWalk.heading
      motion.play(roomWalk.action)
      roomWalk=null
    }
  }

  function drawCabin(pose, dt) {
    const scale=2.45, origin=height*.53, depth=8.8, z=2.38, distance=depth-z
    const view=perspective(depth,scale,origin,0,0)
    const x=(roomPosition[0]-.5)*2*distance*width/(scale*height)
    const y=(origin/height-roomPosition[1])*2*distance/scale
    roomAngle=mix(roomAngle,roomHeading,reduced?1:1-Math.exp(-dt*6))
    lampLevel=mix(lampLevel,roomState.lampOn===false?0:1,reduced?1:1-Math.exp(-dt*4))
    use(planetPass,null)
    gl.uniformMatrix4fv(planetPass.uniform.Camera,false,view.clip)
    gl.uniform3fv(planetPass.uniform.Eye,view.eye)
    gl.uniform1f(planetPass.uniform.Selected,mix(-.5,.36,lampLevel))
    gl.uniform1f(planetPass.uniform.Opacity,1)
    for (const extra of set.extras) {
      if (!equipped[extra.id]) continue
      const shift=roomState.layout==='right'?(extra.id==='pillow'?-.72:1.48):0
      drawPlanetBatch(planetPass,extra.object,matrix(shift,0,0))
    }
    const size=.70
    const baseY=roomPosition[1]+.167
    gl.disable(gl.DEPTH_TEST)
    screen(shadowPass)
    gl.uniform3f(shadowPass.uniform.Place,roomPosition[0],1-baseY,width/height)
    gl.uniform1f(shadowPass.uniform.Strength,roomWalk ? .25 : .38)
    quadDraw()
    gl.disable(gl.BLEND)
    gl.enable(gl.DEPTH_TEST)
    drawModel(view,pose,matrix(x,y,z,0,roomAngle,0,size,size,size))
    roomHit.x=roomPosition[0]*width; roomHit.y=(roomPosition[1]-.018)*height
    roomHit.radius=Math.max(32,height*.178)
  }

  function drawFrame(dt) {
    const damping = 1 - Math.exp(-dt * 5)
    drift[0] = mix(drift[0], reduced ? 0 : .19 * Math.sin(time * .23) + touch[0] * .63 + tilt[0] * .48, damping)
    drift[1] = mix(drift[1], reduced ? 0 : .13 * Math.sin(time * .26) + touch[1] * .55 + tilt[1] * .34, damping)
    const move = flight && !reduced ? ease(Math.max(0, Math.min(1, (time-flight.start-.49)/1.48))) : 0
    if (environment==='cabin') updateCabin()
    const pose = motion.update(time, drift, reduced)
    if (roomWalk) pose.x=0
    const clock = reduced ? 0 : time

    gl.viewport(0, viewportOffset, bufferWidth, viewportHeight)
    if (environment) {
      drawEnvironment(pose, dt)
      return
    }
    if (companion) {
      gl.clearColor(0,0,0,0)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.enable(gl.DEPTH_TEST)
      drawModel(homeView(move), pose)
      return
    }
    if(mode==='map' && world) {
      gl.clearColor(0,0,0,0)
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
      drawMap(dt,pose)
      return
    }
    gl.disable(gl.DEPTH_TEST)
    gl.disable(gl.BLEND)
    gl.clear(gl.DEPTH_BUFFER_BIT)
    const view = homeView(move)
    screen(sky)
    gl.uniform1f(sky.uniform.Time, clock)
    gl.uniform1f(sky.uniform.SkyMode, mode === 'map' ? 1 : move * .68)
    gl.uniform1f(sky.uniform.Quality, Math.max(0,quality.sky-governor.effect))
    quadDraw()

    gl.enable(gl.BLEND)
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
    if (mode === 'home') {
      screen(details)
      gl.uniform1f(details.uniform.Time, clock)
      gl.uniform2fv(details.uniform.Hover, project(view.clip, pose.x, -1.19 + pose.y * .16, 0))
      gl.uniform1f(details.uniform.Scale, stage.span / height / .35)
      quadDraw()
    }

    use(stars, field.buffer)
    attribute(stars.attr.Position, 3, 24, 0)
    attribute(stars.attr.Seed, 3, 24, 12)
    gl.uniform1f(stars.uniform.Time, clock)
    gl.uniform1f(stars.uniform.Pixels, pixels)
    gl.uniform1f(stars.uniform.Flight, move + (arrival && !reduced ? .31 : 0))
    gl.uniform2fv(stars.uniform.Drift, drift)
    drawCalls++
    gl.drawArrays(gl.POINTS, 0, Math.min(field.count, Math.round(quality.stars*(governor.effect?.69:1))))

    gl.enable(gl.DEPTH_TEST)
    gl.disable(gl.BLEND)
    const scale = 1 - .72 * move
    const mount = matrix(move * 1.11, move * 3.05, -move * 2.4, -.23 * move, -.51 * move, .24 * move, scale,scale,scale)
    drawModel(view, pose, mount)
  }

  function draw(timestamp) {
    const now = Number.isFinite(timestamp) ? timestamp : Date.now()
    frame = null
    if (!running) return
    frame = canvas.requestAnimationFrame(draw)
    const interval = 1000 / quality.fps
    if (last !== null && now-last > 300) { last = null; nextFrame = null }
    if (nextFrame !== null && now+.8 < nextFrame) return
    const elapsed = last === null ? 0 : Math.max(0, now-last)
    const dt = Math.min(.06, elapsed / 1000)
    time += dt
    last = now
    nextFrame = nextFrame === null || now-nextFrame >= interval ? now+interval : nextFrame+interval
    const began = Date.now()
    drawCalls = triangles = 0
    drawFrame(dt)
    if (!elapsed) return
    const cpu = Date.now()-began
    sampleFrames++; sampleMs+=elapsed; frameWork+=cpu
    hud.count++; hud.ms+=elapsed; hud.squares+=elapsed*elapsed; hud.cpu+=cpu
    if (elapsed>interval*1.48) hud.late++
    if (hud.ms<1100) return
    const average = hud.ms/hud.count
    recent = { fps:1000/average, meanFrameMs:average,
      deviationMs:Math.sqrt(Math.max(0,hud.squares/hud.count-average*average)),
      meanCpuMs:hud.cpu/hud.count }
    if (governor.sample(quality, average, hud.late/hud.count, hud.cpu/hud.count, hud.ms)) resolution()
    clearWindow()
  }

  function clearWindow() { hud.count=hud.ms=hud.squares=hud.late=hud.cpu=0 }

  function resolution() {
    const size = surface(width,height,stage.clip,ratio,quality,governor.scale,limits)
    if (canvas.width !== size.width) canvas.width = size.width
    if (canvas.height !== size.height) canvas.height = size.height
    bufferWidth = gl.drawingBufferWidth || size.width
    bufferHeight = gl.drawingBufferHeight || size.height
    cssHeight = size.visible
    pixels = bufferWidth/width
    viewportHeight = Math.max(1,Math.round(size.fullHeight*bufferHeight/size.height))
    viewportOffset = Math.round(size.offset*bufferHeight/size.height)
    if (samples === null && typeof gl.SAMPLES === 'number') samples=gl.getParameter(gl.SAMPLES)
  }

  function home() {
    mode = 'home'
    resolution()
    hitCount = 0
    flight = null
    if (world) world.dispose()
    world = null
  }

  function pause() {
    running = false
    last = nextFrame = null
    orbit.cancel()
    clearWindow()
    recent = {}
    if (frame !== null) canvas.cancelAnimationFrame(frame)
    frame = null
  }

  return {
    resize(w, h, density, layout) {
      width = w; height = h; stage = layout; ratio = density
      resolution()
    },
    configure(settings, accessories) {
      const next = profiles[settings.quality] || profiles.medium
      if (quality !== next) { sampleFrames = sampleMs = frameWork = 0; governor.reset(); clearWindow(); recent={}; nextFrame=null }
      quality = next
      if (quality === profiles.low && skinned) {
        skinned.batches.forEach(batch => releaseMesh(batch.object))
        skinned = null
      }
      reduced = settings.reduced === true
      equipped = accessories || {}
      resolution()
    },
    decorate(state) { roomState=state || {} },
    approachFurniture(id, to, action) {
      if (!to || id==='lumi') {
        roomWalk=null
        roomHeading=-.18
        motion.play(action || 'Greeting')
        return
      }
      const heading=id==='window'?2.85:id==='bed'?.38:-.40
      if (reduced || Math.hypot(to[0]-roomPosition[0],to[1]-roomPosition[1])<.045) {
        roomWalk=null; roomHeading=heading
        motion.play(action)
        return
      }
      const duration=id==='bed'?.95:.78
      roomWalk={x:roomPosition[0],y:roomPosition[1],to,action,heading,time,duration}
      roomHeading=to[0]>=roomPosition[0] ? .84 : -.84
      motion.play('Walk',duration+.20)
    },
    pickLumi(x,y) {
      return Math.hypot((x-roomHit.x)*1.12,y-roomHit.y)<roomHit.radius
    },
    diagnostics() {
      return {renderer:skinned ? 'glb' : 'procedural',
        quality:Object.keys(profiles).find(key => profiles[key] === quality),
        ...recent, deviceDpr:ratio, effectiveDpr:pixels, css:[width,cssHeight], buffer:[bufferWidth,bufferHeight],
        viewport:[0,viewportOffset,bufferWidth,viewportHeight], antialias:aa,samples, derivativeEyeFilter:!!derivatives,
        drawCalls, triangles, buffers:bufferBytes.size, bufferBytes:[...bufferBytes.values()].reduce((sum,bytes)=>sum+bytes,0),
        targetFps:quality.fps, effectReduced:governor.effect>0,
        camera:mode==='map'?{...mapOrbit}:undefined,
        canvas:[canvas.width,canvas.height], frames:sampleFrames, elapsedMs:Math.round(sampleMs),
        framesPerSecond:sampleMs ? Math.round(sampleFrames * 1000 / sampleMs * 10) / 10 : null,
        meanSubmitMs:sampleFrames ? Math.round(frameWork / sampleFrames * 10) / 10 : null,
        skinUploadMs:uploadMs,clayLoadMs,clay:world?.items[0]?.clay===true}
    },
    home,
    map() {
      if (!planetPass) planetPass = program(planetVertex, planetFragment, 'Position Normal Tint', 'Camera Model Normal Eye Selected Opacity')
      if (!clayPass) clayPass = program(planetVertex,clayFragment,'Position Normal Tint','Camera Model Normal Eye Selected Opacity')
      if (!orbitPass) orbitPass=program(shaders.screenVertex,shaders.orbitFragment,'Position','Aspect Time Drift Halo')
      if (!world) {
        const current = createPlanets(mesh,releaseMesh)
        world=current
        const began=Date.now()
        clayAtlas()?.then(atlas=>{
          if(disposed || world!==current)return
          current.useClay(atlas)
          clayLoadMs=Date.now()-began
        }).catch(error=>console.warn('[Map] Clay geometry unavailable:',error.message))
      }
      mode = 'map'
      resolution()
      flight = null
      focus = ''
      arrival = false
      mapCamera[0]=mapCamera[1]=0; mapCamera[2]=10.7*mapOrbit.zoom
    },
    focus(id, entering = false) {
      if (id) orbit.stop()
      focus = id
      arrival = entering
      if (entering) motion.play('Launch')
      else if (id) motion.play('Point')
    },
    startOrbit(points, now) {
      if (resetOrbit) Object.assign(orbit.view,mapOrbit)
      resetOrbit=false
      orbit.start(points,now)
    },
    moveOrbit(points, now, dragStart) { orbit.move(points,now,reduced,dragStart) },
    endOrbit(remaining, now) { return orbit.end(remaining,now,reduced) },
    cancelOrbit() { orbit.cancel() },
    resetOrbit() { orbit.reset(); resetOrbit=true },
    pick(x,y) {
      let best
      for (let i=0;i<hitCount;i++) {
        const hit=hits[i]
        if ((!best || hit.depth<best.depth) && Math.hypot(x-hit.x,y-hit.y)<hit.size) best=hit
      }
      return best?.id
    },
    launch() {
      flight = { start: time }
      motion.play('Launch')
    },
    resume() {
      if (running || disposed) return
      running = true
      frame = canvas.requestAnimationFrame(draw)
    },
    pause,
    dispose() { pause(); home(); disposed = true; release() },
    play: motion.play,
    touch(x, y) { touch = [x, y] },
    tilt(x, y) { tilt = [x, y] }
  }
}

module.exports = { createScene }
