const { matrix, multiply } = require('./math')

const pearl = [[.88, .94, 1], 0]
const ivory = [[.92, .947, .99], 0]
const marine = [[.08, .48, .91], 1]
const deepBlue = [[.08, .19, .43], 1]
const seal = [[.10, .15, .25], 0]
const glass = [[.023, .043, .075], 2]
const cyan = [[.30, .91, 1], 3]
const eyeCyan = [[.39, .96, 1], 4]
const lowGlow = [[.13, .48, .76], 3]
const gold = [[1, .73, .37], 3]

function signedPower(x, p) { return Math.sign(x) * Math.pow(Math.abs(x), p) }

// The helmet and visor have flatter sides than a sphere and share their own curved profiles.
function surface(verticalPower, horizontalPower, taper, rows, columns, arc = 2, start = 0) {
  const vertices = [], indices = []
  for (let row = 0; row <= rows; row++) {
    const latitude = Math.PI * (row / rows - .5)
    const h = Math.cos(latitude), v = Math.sin(latitude)
    const y = signedPower(v, verticalPower), width = 1 + y * taper
    for (let column = 0; column <= columns; column++) {
      const longitude = Math.PI * (start + arc * column / columns)
      const c = Math.cos(longitude), s = Math.sin(longitude)
      const x = signedPower(h, verticalPower) * signedPower(c, horizontalPower)
      const z = signedPower(h, verticalPower) * signedPower(s, horizontalPower)
      const nx = signedPower(h, 2 - verticalPower) * signedPower(c, 2 - horizontalPower)
      const nz = signedPower(h, 2 - verticalPower) * signedPower(s, 2 - horizontalPower)
      const ny = signedPower(v, 2 - verticalPower) - taper * (nx * x + nz * z) / width
      vertices.push(x * width, y, z * width, nx / width, ny, nz / width)
      if (row < rows && column < columns) {
        const i = row * (columns + 1) + column
        const next = i + columns + 1
        indices.push(i, i + 1, next, i + 1, next + 1, next)
      }
    }
  }
  return { vertices, indices }
}

// The bezel and visor meet at common rings. Inset glass remains continuous across the face.
function facePlate(profile, columns) {
  const vertices = [], indices = []
  profile.forEach(([radius, z, slope], row) => {
    for (let col = 0; col <= columns; col++) {
      const angle = col / columns * Math.PI * 2
      const x = Math.cos(angle), y = Math.sin(angle)
      vertices.push(radius * .69 * signedPower(x,.72), -.034 + radius * .497 * signedPower(y,.72), z,
        slope * signedPower(x,1.28), slope * 1.39 * signedPower(y,1.28), 1)
      if (row < profile.length - 1 && col < columns) {
        const i = row * (columns + 1) + col
        const next = i + columns + 1
        indices.push(i, next, i + 1, i + 1, next, next + 1)
      }
    }
  })
  return { vertices, indices }
}

function tube(points, radius) {
  const vertices = [], indices = []
  const sides = 10
  points.forEach((p, i) => {
    const before = points[Math.max(0, i - 1)], after = points[Math.min(i + 1, points.length - 1)]
    const dx = after[0] - before[0], dy = after[1] - before[1]
    const length = Math.hypot(dx, dy)
    for (let j = 0; j <= sides; j++) {
      const angle = Math.PI * 2 * j / sides
      const nx = Math.cos(angle) * -dy / length, ny = Math.cos(angle) * dx / length
      const nz = Math.sin(angle)
      vertices.push(p[0] + nx * radius, p[1] + ny * radius, p[2] + nz * radius, nx, ny, nz)
      if (i < points.length - 1 && j < sides) {
        const k = i * (sides + 1) + j
        indices.push(k, k + 1, k + sides + 1, k + 1, k + sides + 2, k + sides + 1)
      }
    }
  })
  return { vertices, indices }
}

function badge() {
  const vertices = [0, 0, .13, 0, 0, 1], indices = []
  for (let i = 0; i < 8; i++) {
    const angle = Math.PI * i / 4
    const radius = i % 2 ? .31 : 1
    vertices.push(radius * Math.cos(angle), radius * Math.sin(angle), 0, 0, 0, 1)
    indices.push(0, i + 1, (i + 1) % 8 + 1)
  }
  return { vertices, indices }
}

function curves(steps, fn) {
  return Array.from({ length: steps + 1 }, (_, i) => fn(i / steps))
}

function createLumi(upload, { refined = false, compact = false } = {}) {
  const detail = (rows, columns) => compact ? [Math.max(8, Math.round(rows * .46)), Math.max(12, Math.round(columns * .46))] : [rows, columns]
  const meshes = {
    round: upload(surface(1, 1, 0, ...detail(16, 24))),
    torso: upload(surface(.81, .84, -.13, ...detail(22, 30))),
    helm: upload(surface(refined ? .69 : .75, .75, -.035, ...detail(32, 48))),
    visor: upload(surface(.60, .64, .045, ...detail(32, 48))),
    boot: upload(surface(.72, .79, -.07, ...detail(15, 24))),
    antenna: upload(tube(curves(24, t => [.12 + .25 * t, .57 + .37 * Math.sin(t * 1.91), -.04]), .029)),
    eyeArc: upload(tube(curves(14, t => [t * 2 - 1, Math.sin(t * Math.PI) * .73, 0]), .17)),
    badge: upload(badge())
  }
  if (refined) {
    const segments = compact ? 32 : 80
    const shellDetail = compact ? [14, 18] : [32, 42]
    meshes.helmFront = upload(surface(.69, .75, -.035, ...shellDetail, 1, 0))
    meshes.helmBack = upload(surface(.69, .75, -.035, ...shellDetail, 1, 1))
    meshes.trim = upload(facePlate([[.922,.543,.33],[.971,.515,.53],[1,.473,.83],[.986,.419,1.1],
      [.954,.344,1.8],[.883,.252,2.3],[.808,.181,2.3]],segments))
    meshes.gasket = upload(facePlate([[.892,.558,.21],[.922,.543,.33]],segments))
    meshes.glazing = upload(facePlate([[0,.689,0],[.28,.686,.11],[.47,.677,.20],[.60,.664,.32],
      [.70,.645,.45],[.77,.623,.56],[.825,.598,.65],[.892,.558,.73]],segments))
  }
  const branch = (parent, ...transform) => multiply(parent, matrix(...transform))

  function draw(drawMesh, pose, time, mount, equipped = {}, rig, overlaysOnly = false) {
    const shell = equipped.shell ? [[.65,.93,.86],0] : pearl
    const ceramic = equipped.shell ? [[.76,.94,.89],0] : ivory
    const thrust = equipped.jets ? [[1,.68,.35],3] : cyan
    const squash = 1 + Math.sin(time * 2.05) * .014
    const local = matrix(pose.x, pose.y, pose.z, pose.lean, pose.turn, pose.head * .21, 1, squash, 1)
    const root = mount ? multiply(mount, local) : local
    const joints = rig ? new WeakMap() : null
    function bind(transform,name,parent) {
      if(joints){joints.set(transform,name);rig(name,parent,transform)}
      return transform
    }
    bind(root,'Body',null)
    let overlay = false
    function part(parent, mesh, material, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
      if (overlaysOnly && !overlay) return
      drawMesh(meshes[mesh], material, branch(parent, x, y, z, rx, ry, rz, sx, sy, sz), joints?.get(parent), overlay)
    }

    overlay = true
    if (equipped.cape) {
      part(root, 'boot', [[.49,.35,.78],0], 0, -.35, -.47, .50,.47,.08, -.23,0,Math.sin(time*2)*.09)
      part(root, 'badge', gold, 0, -.57, -.553, .19,.069,.11,0,Math.PI)
    }
    if (equipped.pack) {
      part(root, 'visor', [[.30,.52,.79],1], 0,-.21,-.45,.32,.31,.16)
      part(root, 'badge', cyan, 0,-.20,-.621,.14,.14,.08,0,Math.PI)
    }
    overlay = false
    // Two swept pearl nacelles frame the back, with blue inlays and glowing exhausts.
    for (const side of [-1, 1]) {
      const jet = bind(branch(root, side * .44, -.19, -.34, -.29, side * .24, side * .37),'Jet.'+(side<0?'L':'R'),'Body')
      part(jet, 'boot', marine, 0, 0, 0, .235, .43, .22)
      part(jet, 'boot', pearl, side * .047, .034, -.038, .185, .365, .20)
      part(jet, 'boot', deepBlue, 0, -.34, .012, .166, .087, .164)
      if (refined) {
        part(jet, 'boot', deepBlue, side * .058, -.035, -.197, .09, .216, .038, 0, 0, side * -.12)
        part(jet, 'boot', marine, side * .063, -.038, -.228, .057, .16, .032, 0, 0, side * -.12)
      }
      overlay = true
      part(jet, 'round', thrust, 0, -.388, .012, .102, .04 + pose.jet*.065, .105)
      if (pose.jet > .02) {
        part(jet, 'round', thrust, 0, -.42 - pose.jet*.21, .012, .066, .06 + pose.jet*.22, .066)
        part(jet, 'round', [[.67,.89,1],3], 0, -.44 - pose.jet*.35, .012, .025, .05 + pose.jet*.16, .023)
      }
      part(jet, 'round', lowGlow, side * .064, -.039, refined ? -.259 : -.20, .017, .112, .015)
      overlay = false
    }

    part(root, 'torso', shell, 0, -.25, 0, .53, .49, .35)
    part(root, 'visor', deepBlue, 0, -.22, .275, .29, .27, .115)
    part(root, 'visor', marine, 0, -.205, .342, .252, .223, .071)
    part(root, 'badge', cyan, 0, -.18, .42, .112, .135, .08, 0, 0, .16)
    part(root, 'round', gold, .131, -.295, .409, .020, .020, .012)
    part(root, 'round', seal, 0, .20, 0, .224, .125, .221)
    if (refined) {
      part(root, 'boot', marine, 0, -.195, -.313, .267, .29, .137)
      part(root, 'boot', pearl, 0, -.19, -.405, .198, .226, .088)
      part(root, 'badge', gold, 0, -.17, -.496, .057, .073, .04, 0, Math.PI)
    }

    for (const side of [-1, 1]) {
      const suffix=side<0?'.L':'.R'
      const shoulder=bind(branch(root, side * .43, -.105, .012, -pose.reach * .82, side * pose.reach * -.63,
        side * ((side === 1 ? pose.left : pose.arm) - pose.reach * .48)), 'Shoulder'+suffix,'Body')
      const flex = side === 1 ? pose.leftElbow : pose.elbow
      part(shoulder, 'round', seal, 0, -.015, 0, .168, .158, .171)
      part(shoulder, 'boot', ceramic, side * .039, -.027, .035, .154,.128,.156, -.16,0,side*.24)
      part(shoulder, 'round', ivory, side * .072, -.168, 0, .166, .24, .177, -.14, 0, side * .25)
      const elbow = bind(branch(shoulder, side * .08, -.328, .043, -flex * .33, 0, side * flex),'Wrist'+suffix,'Shoulder'+suffix)
      part(elbow, 'round', marine, 0, -.012, 0, .148, .1, .142)
      part(elbow, 'boot', pearl, -.016 * side, -.151, .019, .157, .179, .152)
      part(elbow, 'round', marine, 0, -.203, .113, .121, .104, .061)
      part(elbow, 'round', cyan, side * .031, -.193, .168, .049, .017, .012)
      part(elbow, 'round', ivory, -side * .109, -.121, .088, .064, .084, .067, .1, 0, -side * .52)
      if (refined) {
        for (let i = 0; i < 3; i++) {
          part(elbow, 'boot', ceramic, side * (.048 - i * .058), -.278 + i * .009, .098,
            .045, .046 - i * .004, .055, .29, 0, side * (i - 1) * .10)
        }
      }

      const hip = bind(branch(root, side * .258, -.592, .006, pose.leg + side * (.045 + pose.stride), 0, side * .20),'Hip'+suffix,'Body')
      part(hip, 'round', seal, 0, -.013, 0, .148, .14, .15)
      part(hip, 'round', pearl, 0, -.161, .027, .156, .202, .162, -.25)
      const ankle = bind(branch(hip, 0, -.303, .066, -.27 - pose.leg * .47 + side * pose.stride * .33),'Foot'+suffix,'Hip'+suffix)
      part(ankle, 'boot', marine, 0, -.011, .017, .145, .096, .173)
      part(ankle, 'boot', ceramic, 0, -.133, .076, .148, .133, .198, .21)
      part(ankle, 'boot', deepBlue, 0, -.213, .092, .134, .05, .176)
      part(ankle, 'round', cyan, 0, -.215, .218, .074, .024, .035)
      if (refined) part(ankle, 'boot', marine, 0, -.193, -.053, .109, .041, .069)
    }

    const head = bind(branch(root, 0, .672, .013, pose.nod, 0, pose.head),'Head','Body')
    if (refined) {
      part(head, 'helmBack', marine, 0, .015, -.055, .765,.612,.577)
      part(head, 'helmFront', ceramic, 0, .015, -.055, .765,.612,.529)
      part(head, 'trim', [[.57,.69,.86],1], 0,0,0,1,1,1)
      part(head, 'gasket', seal, 0,0,0,1,1,1)
      part(head, 'glazing', glass, 0,0,0,1,1,1)
      part(head, 'boot', deepBlue, 0, .121, -.609, .214, .135, .047)
      part(head, 'boot', marine, 0, .125, -.645, .146, .051, .029)
      part(head, 'round', cyan, 0, .123, -.671, .081, .013, .010)
    } else {
      part(head, 'helm', marine, 0, .007, -.064, .77, .607, .579)
      part(head, 'helm', ceramic, 0, .015, .052, .758, .598, .551)
      part(head, 'visor', [[.57,.69,.86],1], 0, -.034, .285, .692,.501,.362)
      part(head, 'visor', seal, 0, -.035, .314, .678, .488, .359)
      part(head, 'visor', glass, 0, -.035, .339, .644, .452, .352)
    }

    for (const side of [-1, 1]) {
      part(head, 'round', deepBlue, side * .734, -.015, -.019, .104, .240, .211)
      part(head, 'round', marine, side * .791, -.015, -.016, .086, .197, .181)
      part(head, 'round', pearl, side * .838, -.015, -.015, .056, .132, .121)
      part(head, 'round', cyan, side * .886, -.015, -.013, .018, .073, .071)
      overlay = true
      const x = side * .245 + pose.focus
      const eyeHeight = Math.max(.008, .121 * pose.blink * (1 - pose.smile * .52))
      const faceZ = refined ? .692 - .024 * Math.abs(x) : .692 - .043 * Math.abs(x)
      part(head, 'round', lowGlow, x, -.022, faceZ, .126, eyeHeight * 1.03, .017, 0, -side * .12)
      part(head, 'round', eyeCyan, x, -.018, faceZ + .012, .112, eyeHeight * (1 - pose.smile * .81), .016, 0, -side * .12)
      if (pose.smile > .15 && pose.blink > .24) {
        part(head, 'eyeArc', cyan, x, -.012, faceZ + .024, .099, .079 * pose.smile, .029, 0, -side * .12)
      }
      for (let i = 0; i < 2; i++) {
        part(head, 'round', lowGlow, side * (.383 + i * .046), -.158, .651 - i * .014, .013, .014, .008)
      }
      overlay = false
    }
    overlay = true
    part(head, 'round', lowGlow, 0, -.203, .685, .071, .016 + pose.mouth * .057, .014)
    part(head, 'eyeArc', cyan, 0, -.194, .697, .050, .018, .018, 0, 0, Math.PI)
    overlay = false
    part(head, 'round', marine, .124, .568, -.038, .12, .065, .112)
    const antenna = bind(branch(head, 0, 0, 0, 0, 0, Math.sin(time * 2.2) * .047 + pose.antenna),'Antenna','Head')
    part(antenna, 'antenna', ivory, 0, 0, 0, 1, 1, 1)
    const lamp = [equipped.antenna ? [1,.53 + pose.lamp*.27,.53] : [.27 + pose.lamp*.18,.63 + pose.lamp*.33,.98], 3]
    part(antenna, 'round', marine, .367, .911, -.04, .115, .115, .115)
    overlay = true
    part(antenna, 'round', lamp, .376, .932, .006, .095, .098, .091)
    part(antenna, 'round', gold, .35, .99, .056, .035, .022, .013)

    return root
  }
  return { draw }
}

module.exports = { createLumi }
