const TAU = Math.PI * 2
const PITCH = .40
const clamp = (n, low, high) => Math.min(high, Math.max(low,n))
const wrap = n => (n % TAU + TAU) % TAU

// All gestures are measured in CSS pixels. The render loop consumes radians and seconds.
function createOrbit() {
  const view = {yaw:0,pitch:0,zoom:1}
  let vx=0, vy=0, session=null
  function stop() { vx=0; vy=0 }
  function start(points, now) {
    stop()
    if (!points.length) return
    if (!session) session = {anchor:points[0], moved:false, multi:false, distance:0, last:now, lastMove:now}
    if (points.length > 1) {
      session.multi = true
      session.distance = distance(points)
    }
  }
  function distance(points) {
    return Math.max(8, Math.hypot(points[1].x-points[0].x,points[1].y-points[0].y))
  }
  return {
    view,
    start,
    move(points, now, reduced, dragStart) {
      if (!session || !points.length) return
      const first = points[0]
      if (points.length > 1) {
        if (!session.multi) { start(points,now); dragStart(); return }
        if (!session.moved) { session.moved = true; dragStart() }
        const next = distance(points)
        view.zoom = clamp(view.zoom * session.distance / next, .70, 1.28)
        session.distance = next
        return
      }
      if (session.multi) return
      const dx=first.x-session.anchor.x, dy=first.y-session.anchor.y
      if (!session.moved && Math.hypot(dx,dy)<6) return
      if (!session.moved) { session.moved=true; dragStart() }
      const dt=clamp((now-session.last)/1000,.008,.060)
      const rate=reduced ? .75 : 1
      const yaw=dx*.0095*rate, pitch=-dy*.0045*rate
      view.yaw=wrap(view.yaw+yaw)
      view.pitch=clamp(view.pitch+pitch,-PITCH,PITCH)
      const weight=1-Math.exp(-dt*18)
      vx+=(clamp(yaw/dt,-4.2,4.2)-vx)*weight
      vy+=(clamp(pitch/dt,-1.55,1.55)-vy)*weight
      session.anchor=first
      session.last=session.lastMove=now
    },
    end(remaining, now, reduced) {
      if (!session || remaining) return false
      const tap = !session.moved && !session.multi
      if (tap || session.multi || reduced || now-session.lastMove>85) stop()
      session=null
      return tap
    },
    cancel() { session=null; stop() },
    stop,
    reset() { session=null; stop(); view.yaw=0; view.pitch=0; view.zoom=1 },
    step(dt, reduced) {
      if (session || reduced || (!vx && !vy)) return
      const decay=Math.exp(-5.5*dt), travel=(1-decay)/5.5
      view.yaw=wrap(view.yaw+vx*travel)
      view.pitch=clamp(view.pitch+vy*travel,-PITCH,PITCH)
      vx=Math.abs(vx*decay)>.018?vx*decay:0
      vy=Math.abs(vy*decay)>.018 && Math.abs(view.pitch)<PITCH?vy*decay:0
    }
  }
}

module.exports = { createOrbit }
