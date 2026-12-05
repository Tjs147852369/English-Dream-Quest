const shaders = require('./shaders')
const { multiply, normalMatrix, matrix, project, mix } = require('./math')
const { createLumi } = require('./lumi')
const { createMotion } = require('./motion')

function createScene(canvas) {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: true, depth: true })
  if (!gl) throw new Error('WebGL unavailable')
  const resources = { buffers: [], programs: [], shaders: [] }
  let width = 1, height = 1, pixels = 1, stage = { origin: 0, span: 1 }
  let frame = null, last = null, time = 0, running = false, disposed = false
  let touch = [0, 0], tilt = [0, 0], drift = [0, 0]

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
    resources.buffers.push(handle)
    gl.bindBuffer(target, handle)
    gl.bufferData(target, data, gl.STATIC_DRAW)
    return handle
  }

  function mesh(data) {
    return {
      vertex: buffer(gl.ARRAY_BUFFER, new Float32Array(data.vertices)),
      index: buffer(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(data.indices)),
      count: data.indices.length
    }
  }

  function starField() {
    const stars = []
    let state = 2843
    const random = () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0
      return state / 4294967296
    }
    for (const [count, depth, size] of [[660, .16, 2.2], [246, .42, 3.55], [68, .86, 5.7]]) {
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

  let sky, details, stars, model, quad, field, lumi
  const motion = createMotion()
  try {
    let skySource = shaders.skyFragment
    const precision = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT)
    if (precision && precision.precision) skySource = skySource.replace('mediump', 'highp')
    sky = program(shaders.screenVertex, skySource, 'Position', 'Aspect Time Drift')
    details = program(shaders.screenVertex, shaders.detailFragment, 'Position', 'Aspect Time Drift Hover Scale')
    stars = program(shaders.starVertex, shaders.starFragment, 'Position Seed', 'Drift Time Pixels')
    model = program(shaders.modelVertex, shaders.modelFragment, 'Position Normal', 'Camera Model Normal Color Material Eye')
    quad = buffer(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]))
    field = starField()
    lumi = createLumi(mesh)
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

  function camera() {
    const depth = 7.4
    const scale = depth * stage.span / (height * 1.45)
    const near = .1, far = 40
    const projection = [
      scale * height / width, 0, 0, 0, 0, scale, 0, 0,
      0, -(1 - stage.origin / height * 2), -(far + near) / (far - near), -1,
      0, 0, -2 * far * near / (far - near), 0
    ]
    const eye = [drift[0] * -.26, drift[1] * -.17, depth]
    return { clip: multiply(projection, matrix(-eye[0], -eye[1], -eye[2])), eye }
  }

  function draw(now) {
    frame = null
    if (!running) return
    const dt = last === null ? 0 : Math.min(.07, Math.max(0, (now - last) / 1000))
    time += dt
    last = now
    const ease = 1 - Math.exp(-dt * 5)
    drift = [
      mix(drift[0], .19 * Math.sin(time * .23) + touch[0] * .63 + tilt[0] * .48, ease),
      mix(drift[1], .13 * Math.sin(time * .26) + touch[1] * .55 + tilt[1] * .34, ease)
    ]
    const pose = motion.update(time, drift)
    const view = camera()

    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.disable(gl.DEPTH_TEST)
    gl.disable(gl.BLEND)
    gl.clear(gl.DEPTH_BUFFER_BIT)
    screen(sky)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)

    gl.enable(gl.BLEND)
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
    screen(details)
    gl.uniform2fv(details.uniform.Hover, project(view.clip, pose.x, -1.19 + pose.y * .16, 0))
    gl.uniform1f(details.uniform.Scale, stage.span / height / .35)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)

    use(stars, field.buffer)
    attribute(stars.attr.Position, 3, 24, 0)
    attribute(stars.attr.Seed, 3, 24, 12)
    gl.uniform1f(stars.uniform.Time, time)
    gl.uniform1f(stars.uniform.Pixels, pixels)
    gl.uniform2fv(stars.uniform.Drift, drift)
    gl.drawArrays(gl.POINTS, 0, field.count)

    gl.enable(gl.DEPTH_TEST)
    gl.disable(gl.BLEND)
    use(model, null)
    gl.uniformMatrix4fv(model.uniform.Camera, false, view.clip)
    gl.uniform3fv(model.uniform.Eye, view.eye)
    lumi.draw((object, material, transform) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, object.vertex)
      attribute(model.attr.Position, 3, 24, 0)
      attribute(model.attr.Normal, 3, 24, 12)
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, object.index)
      gl.uniformMatrix4fv(model.uniform.Model, false, transform)
      gl.uniformMatrix3fv(model.uniform.Normal, false, normalMatrix(transform))
      gl.uniform3fv(model.uniform.Color, material[0])
      gl.uniform1f(model.uniform.Material, material[1])
      gl.drawElements(gl.TRIANGLES, object.count, gl.UNSIGNED_SHORT, 0)
    }, pose, time)

    frame = canvas.requestAnimationFrame(draw)
  }

  function pause() {
    running = false
    last = null
    if (frame !== null) canvas.cancelAnimationFrame(frame)
    frame = null
  }

  return {
    resize(w, h, density, layout) {
      width = w; height = h; stage = layout
      pixels = Math.min(density || 1, 1.42, 680 / w, 1200 / h)
      const pixelWidth = Math.max(1, Math.round(w * pixels))
      const pixelHeight = Math.max(1, Math.round(h * pixels))
      if (canvas.width !== pixelWidth) canvas.width = pixelWidth
      if (canvas.height !== pixelHeight) canvas.height = pixelHeight
    },
    resume() {
      if (running || disposed) return
      running = true
      frame = canvas.requestAnimationFrame(draw)
    },
    pause,
    dispose() { pause(); disposed = true; release() },
    play: motion.play,
    touch(x, y) { touch = [x, y] },
    tilt(x, y) { tilt = [x, y] }
  }
}

module.exports = { createScene }
