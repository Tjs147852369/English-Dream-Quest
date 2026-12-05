const shaders = require('./shaders')
const { multiply, normalMatrix, matrix, project, mix, ease } = require('./math')
const { createLumi } = require('./lumi')
const {character}=require('./lumi/character')
const {readSkin, jointPalette, skinVertex} = require('./lumi/skin')
const { createScenery, sceneryFragment } = require('./scenery')
const { createMotion } = require('./motion')
const { createPlanets, clayAtlas, planetVertex, planetFragment, clayFragment } = require('./planets')

const qualities = {
  low: { ratio: .76, width: 400, height: 760, sky: 0, stars: 430, fps: 30 },
  medium: { ratio: 1.2, width: 600, height: 1000, sky: 1, stars: 885, fps: 40 },
  high: { ratio: 1.55, width: 760, height: 1280, sky: 2, stars: 1800, fps: 60 }
}

function createScene(canvas, { companion = false, characterFactory, environment, matte = false } = {}) {
  const gl = canvas.getContext('webgl', {alpha:true,antialias:true})
  if (!gl) throw new Error('WebGL unavailable')
  const resources = { buffers: [], programs: [], shaders: [] }
  let width = 1, height = 1, pixels = 1, stage = { origin: 0, span: 1 }
  let viewportHeight = 1, viewportOffset = 0
  let frame = null, last = null, time = 0, running = false, disposed = false
  let touch = [0, 0], tilt = [0, 0], drift = [0, 0]
  let ratio = 1, quality = qualities.medium, reduced = false, equipped = {}
  let world = null, planetPass = null, clayPass = null, orbitPass = null, mode = 'home', focus = '', hits = []
  let clayLoadMs = null
  let orbit = [0, 0], aim = [0, 0], mapCamera = [0, 0, 10.7]
  let flight = null, arrival = false, roomState = {}
  let roomFocus = '', roomOffset = 0
  let sampleFrames = 0, sampleMs = 0, frameWork = 0, uploadMs = null

  function releaseBuffer(handle) {
    gl.deleteBuffer(handle)
    resources.buffers.splice(resources.buffers.indexOf(handle), 1)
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
    return handle
  }

  function mesh(data) {
    const vertex = buffer(gl.ARRAY_BUFFER, new Float32Array(data.vertices))
    try {
      return { vertex, index: buffer(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(data.indices)), count: data.indices.length }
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

  let sky, details, stars, model, quad, field, lumi, set, setSky, skinPass, skinned
  let skinUnavailable = !!characterFactory
  const motion = createMotion()
  try {
    let skySource = shaders.skyFragment
    const precision = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT)
    if (precision && precision.precision) skySource = skySource.replace('mediump', 'highp')
    if (environment) {
      quad = buffer(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]))
      setSky = program(shaders.screenVertex, sceneryFragment, 'Position', 'Cabin')
      planetPass = program(planetVertex, planetFragment, 'Position Normal Tint', 'Camera Model Normal Eye Selected Opacity')
      set = createScenery(environment, mesh, {matte})
    } else if (!companion) {
      sky = program(shaders.screenVertex, skySource, 'Position', 'Aspect Time Drift SkyMode Quality')
      details = program(shaders.screenVertex, shaders.detailFragment, 'Position', 'Aspect Time Drift Hover Scale')
      stars = program(shaders.starVertex, shaders.starFragment, 'Position Seed', 'Drift Time Pixels Flight')
      quad = buffer(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]))
      field = starField()
    }
    model = program(shaders.modelVertex, shaders.modelFragment, 'Position Normal', 'Camera Model Normal Color Material Eye')
    lumi = character(characterFactory || (upload => createLumi(upload, {refined:true,compact:true})), mesh)
  } catch (error) {
    release()
    throw error
  }
  const attributes = new Set()
  function attribute(location, size, stride, offset) {
    if (location < 0) return
    gl.enableVertexAttribArray(location)
    attributes.add(location)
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
    gl.uniform1f(pass.uniform.Aspect, width / height)
    gl.uniform1f(pass.uniform.Time, time)
    gl.uniform2fv(pass.uniform.Drift, drift)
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
    if (skinUnavailable || skinned || quality === qualities.low) return
    const batches = []
    const started = Date.now()
    try {
      const bytes = wx.base64ToArrayBuffer(require('./lumi/model-data'))
      const skin = readSkin(bytes)
      if (!skinPass) skinPass = program(skinVertex, shaders.modelFragment, 'Position Normal Joint', 'Camera Joints[0] Color Material Eye')
      for (const part of skin.meshes) batches.push({ object: mesh(part), material: part.material })
      skinned = { skin, batches, palette:new Float32Array(skin.joints.length * 16) }
      uploadMs = Date.now() - started
    } catch (error) {
      batches.forEach(batch => releaseMesh(batch.object))
      skinUnavailable = true
      console.warn('[Lumi] GLB unavailable, using procedural rendering:', error.message)
    }
  }

  function drawModel(view, pose, mount) {
    loadSkin()
    const useSkin = skinned && quality !== qualities.low
    const overlays = []
    if (useSkin) {
      const transforms = {}
      lumi.draw((...args) => overlays.push(args), pose, reduced ? 0 : time, mount, equipped,
        (name, _, transform) => { transforms[name] = transform }, true)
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
        gl.drawElements(gl.TRIANGLES, object.count, gl.UNSIGNED_SHORT, 0)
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
      gl.drawElements(gl.TRIANGLES, object.count, gl.UNSIGNED_SHORT, 0)
    }
    if (useSkin) overlays.forEach(args => drawPart(...args))
    else lumi.draw(drawPart, pose, reduced ? 0 : time, mount, equipped)
  }

  function drawMap(dt, pose) {
    const rate = reduced ? 1 : 1 - Math.exp(-dt * 4.8)
    orbit = orbit.map((angle, i) => mix(angle, aim[i], rate))
    const rotation = matrix(0, -.32, 0, orbit[1], orbit[0], 0)
    const planets = world.items.map(planet => {
      const m = multiply(rotation, matrix(...planet.position))
      return { ...planet, center: [m[12], m[13], m[14]] }
    })
    const selected = planets.find(planet => planet.id === focus)
    const [x,y,z] = selected ? selected.center : [0,0,0]
    const destination = selected
      ? [x * (arrival ? .99 : .84), y * .79, z + (arrival ? 2.3 : Math.max(4.4, selected.radius * 6.2))]
      : [0,0,10.7]
    mapCamera = mapCamera.map((value,i) => mix(value,destination[i],rate))
    const area = Math.min(1.85, width / height * 3.58)
    const view = perspective(mapCamera[2], area, height * .485, mapCamera[0], mapCamera[1])
    const useClay = Boolean(world.items[0].clay)
    const halo = selected ? project(view.clip,x,y,z) : [0,0]
    const haloEdge = selected ? project(view.clip,x+selected.radius*1.3,y,z) : [0,0]
    gl.disable(gl.DEPTH_TEST)
    gl.enable(gl.BLEND)
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
    screen(orbitPass)
    gl.uniform1f(orbitPass.uniform.Time, reduced ? 0 : time)
    gl.uniform3f(orbitPass.uniform.Halo,halo[0],halo[1],(haloEdge[0]-halo[0])*width/height)
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
    gl.disable(gl.BLEND)
    gl.enable(gl.DEPTH_TEST)
    const pass=useClay ? clayPass : planetPass
    use(pass, null)
    gl.uniformMatrix4fv(pass.uniform.Camera, false, view.clip)
    gl.uniform3fv(pass.uniform.Eye, view.eye)
    gl.uniform1f(pass.uniform.Opacity,1)
    hits = []
    for (const planet of planets) {
      const [px, py, pz] = planet.center
      if (view.eye[2] - pz < .7) continue
      const { radius, mesh } = planet
      const spin = (reduced ? 0 : (time % (Math.PI * 2 / .082)) * .082) + orbit[0]*.73 + (px>0 ? -.16 : .11)
      const transform = matrix(px,py,pz,useClay?.43:-.09,spin,px*.028,radius,radius,radius)
      gl.uniform1f(pass.uniform.Selected, focus === planet.id ? 1 : 0)
      function drawBatch(batch,placement){
        gl.bindBuffer(gl.ARRAY_BUFFER,batch.vertex)
        attribute(pass.attr.Position,3,36,0)
        attribute(pass.attr.Normal,3,36,12)
        attribute(pass.attr.Tint,3,36,24)
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,batch.index)
        gl.uniformMatrix4fv(pass.uniform.Model,false,placement)
        gl.uniformMatrix3fv(pass.uniform.Normal,false,normalMatrix(placement))
        gl.drawElements(gl.TRIANGLES,batch.count,gl.UNSIGNED_SHORT,0)
      }
      drawBatch(mesh,transform)
      if(planet.motion){
        const hover=reduced?0:Math.sin(time*2.1+px)*.038
        drawBatch(planet.motion,multiply(transform,matrix(0,hover,0)))
      }
      const center = project(view.clip, px, py, pz), edge = project(view.clip, px + radius * 1.2, py, pz)
      hits.push({ id: planet.id, x: center[0]*width, y: (1-center[1])*height,
        size: Math.max(22,(edge[0]-center[0])*width), depth: view.eye[2]-pz })
    }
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
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
    }

    gl.enable(gl.DEPTH_TEST)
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
      gl.drawElements(gl.TRIANGLES,object.count,gl.UNSIGNED_SHORT,0)
    }
    gl.disable(gl.BLEND)
    if (room) {
      const target = {bed:.85, lamp:-.63, window:.20}[roomFocus] || 0
      roomOffset = mix(roomOffset, target, reduced ? 1 : 1 - Math.exp(-dt * 2.9))
    }
    const turn = room && roomFocus === 'window' ? roomOffset * -2.35 : 0
    drawModel(view,pose,matrix(room?-.39 + roomOffset:-1.12,-.47,2.38,0,turn,0,.48,.48,.48))
  }

  function drawFrame(dt) {
    const damping = 1 - Math.exp(-dt * 5)
    drift = [
      mix(drift[0], reduced ? 0 : .19 * Math.sin(time * .23) + touch[0] * .63 + tilt[0] * .48, damping),
      mix(drift[1], reduced ? 0 : .13 * Math.sin(time * .26) + touch[1] * .55 + tilt[1] * .34, damping)
    ]
    const move = flight && !reduced ? ease(Math.max(0, Math.min(1, (time-flight.start-.49)/1.48))) : 0
    const pose = motion.update(time, drift)
    if (reduced) { pose.x *= .26; pose.y *= .28; pose.z = 0; pose.turn = -.14 }
    const view = homeView(move)
    const clock = reduced ? 0 : time

    gl.viewport(0, viewportOffset, canvas.width, viewportHeight)
    if (environment) {
      drawEnvironment(pose, dt)
      return
    }
    if (companion) {
      gl.clearColor(0,0,0,0)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.enable(gl.DEPTH_TEST)
      drawModel(view, pose)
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
    screen(sky)
    gl.uniform1f(sky.uniform.Time, clock)
    gl.uniform1f(sky.uniform.SkyMode, mode === 'map' ? 1 : move * .68)
    gl.uniform1f(sky.uniform.Quality, quality.sky)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)

    gl.enable(gl.BLEND)
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
    if (mode === 'home') {
      screen(details)
      gl.uniform1f(details.uniform.Time, clock)
      gl.uniform2fv(details.uniform.Hover, project(view.clip, pose.x, -1.19 + pose.y * .16, 0))
      gl.uniform1f(details.uniform.Scale, stage.span / height / .35)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    }

    use(stars, field.buffer)
    attribute(stars.attr.Position, 3, 24, 0)
    attribute(stars.attr.Seed, 3, 24, 12)
    gl.uniform1f(stars.uniform.Time, clock)
    gl.uniform1f(stars.uniform.Pixels, pixels)
    gl.uniform1f(stars.uniform.Flight, move + (arrival && !reduced ? .31 : 0))
    gl.uniform2fv(stars.uniform.Drift, mode === 'map' ? orbit : drift)
    gl.drawArrays(gl.POINTS, 0, Math.min(field.count, quality.stars))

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
    if (last !== null && now - last < 1000 / quality.fps - 1) return
    const elapsed = last === null ? 0 : Math.max(0, now - last)
    const dt = Math.min(.1, elapsed / 1000)
    time += dt
    last = now
    const began = Date.now()
    drawFrame(dt)
    if (elapsed > 0) {
      sampleFrames++
      sampleMs += elapsed
      frameWork += Date.now() - began
    }
  }

  function resolution() {
    const boost=mode==='map' && quality!==qualities.low ? 1.12 : 1
    pixels = Math.min(ratio || 1, quality.ratio*boost, quality.width/width, quality.height*boost/height)
    const w = Math.max(1, Math.round(width * pixels))
    viewportHeight = Math.max(1, Math.round(height * pixels))
    const bottom = Math.round((stage.clip?.bottom || 0) * pixels)
    const top = Math.round((stage.clip?.top || 0) * pixels)
    viewportOffset = bottom * -1
    const h = Math.max(1, viewportHeight - top - bottom)
    if (canvas.width !== w) canvas.width = w
    if (canvas.height !== h) canvas.height = h
  }

  function home() {
    mode = 'home'
    resolution()
    hits = []
    flight = null
    if (world) world.dispose()
    world = null
  }

  function pause() {
    running = false
    last = null
    if (frame !== null) canvas.cancelAnimationFrame(frame)
    frame = null
  }

  return {
    resize(w, h, density, layout) {
      width = w; height = h; stage = layout; ratio = density
      resolution()
    },
    configure(settings, accessories) {
      const next = qualities[settings.quality] || qualities.medium
      if (quality !== next) sampleFrames = sampleMs = frameWork = 0
      quality = next
      if (quality === qualities.low && skinned) {
        skinned.batches.forEach(batch => releaseMesh(batch.object))
        skinned = null
      }
      reduced = settings.reduced === true
      equipped = accessories || {}
      resolution()
    },
    decorate(state) { roomState=state || {} },
    approachFurniture(id) { roomFocus = id },
    diagnostics() {
      return {renderer:skinned ? 'glb' : 'procedural',
        quality:Object.keys(qualities).find(key => qualities[key] === quality),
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
      aim = orbit = [0,0]
      mapCamera = [0,0,10.7]
    },
    focus(id, entering = false) {
      focus = id
      arrival = entering
      if (entering) motion.play('Launch')
      else if (id) motion.play('Point')
    },
    orbit(dx, dy) {
      aim = [Math.max(-1.0, Math.min(1.0, aim[0] + dx * .006)), Math.max(-.65, Math.min(.65, aim[1] + dy * .005))]
    },
    pick(x,y) {
      return hits.filter(hit => Math.hypot(x-hit.x,y-hit.y) < hit.size).sort((a,b) => a.depth-b.depth)[0]?.id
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
