function matrix(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const a = Math.cos(rx), b = Math.sin(rx)
  const c = Math.cos(ry), d = Math.sin(ry)
  const e = Math.cos(rz), f = Math.sin(rz)
  return [
    c * e * sx, (a * f + b * d * e) * sx, (b * f - a * d * e) * sx, 0,
    -c * f * sy, (a * e - b * d * f) * sy, (b * e + a * d * f) * sy, 0,
    d * sz, -b * c * sz, a * c * sz, 0,
    x, y, z, 1
  ]
}

function multiply(a, b) {
  const out = new Array(16)
  for (let column = 0; column < 16; column += 4) {
    for (let row = 0; row < 4; row++) {
      out[column + row] = a[row] * b[column] + a[row + 4] * b[column + 1] +
        a[row + 8] * b[column + 2] + a[row + 12] * b[column + 3]
    }
  }
  return out
}

function normalMatrix(m) {
  const cross = (a, b) => [
    m[a + 1] * m[b + 2] - m[a + 2] * m[b + 1],
    m[a + 2] * m[b] - m[a] * m[b + 2],
    m[a] * m[b + 1] - m[a + 1] * m[b]
  ]
  const x = cross(4, 8), y = cross(8, 0), z = cross(0, 4)
  const determinant = x[0] * m[0] + x[1] * m[1] + x[2] * m[2]
  return [...x, ...y, ...z].map(value => value / determinant)
}

function project(m, x, y, z) {
  const w = m[3] * x + m[7] * y + m[11] * z + m[15]
  return [
    (m[0] * x + m[4] * y + m[8] * z + m[12]) / w * .5 + .5,
    (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * .5 + .5
  ]
}

function mix(a, b, t) { return a + (b - a) * t }
function ease(t) { return t * t * (3 - 2 * t) }

module.exports = { matrix, multiply, normalMatrix, project, mix, ease }
