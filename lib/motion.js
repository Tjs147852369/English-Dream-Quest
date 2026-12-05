const { mix, ease } = require('./math')

const neutral = { y: 0, x: 0, z: 0, turn: -.14, head: -.055, nod: .02, arm: .11, left: .19,
  elbow: .27, leftElbow: .28, leg: 0, blink: 1, smile: 0, focus: 0, mouth: .08, lamp: .55, jet: 0 }

const clips = {
  Idle: Infinity, Greeting: 2.6, Happy: 1.65, Thinking: 2.8, Listening: 2.8,
  Speaking: 2, Celebrate: 2.45, Sleep: Infinity, Curious: 2.5, Fly: 2.2, Survey: 2.8, Shy: 2.3, Surprise: 1.6, Point: 1.8, Approach: 2.1, Launch: 2.2, Dance: 3.2
}

function sample(state, age, time, drift, blink) {
  const pose = { ...neutral, y: Math.sin(time * 1.55) * .088,
    turn: neutral.turn + Math.sin(time * .77) * .052 + drift[0] * .24,
    head: neutral.head + Math.sin(time * 1.03) * .036 - drift[0] * .09,
    nod: neutral.nod + drift[1] * .15, blink,
    arm: neutral.arm + Math.sin(time * 1.2) * .04, lamp: .65 + Math.sin(time * 1.8) * .13 }
  switch (state) {
    case 'Greeting':
      pose.left = .95; pose.leftElbow = 1.88 + Math.sin(age * 9) * .37;
      pose.arm = .58; pose.elbow = 1.24 + Math.sin(age * 8 + .9) * .21; pose.smile = .8; break
    case 'Happy':
      pose.y += Math.abs(Math.sin(age * 5.6)) * .28; pose.leg = .32;
      pose.arm = pose.left = .45; pose.smile = 1; break
    case 'Thinking':
      pose.head = .27; pose.nod = -.12; pose.elbow = 1.42;
      pose.focus = -.084; pose.lamp = .4 + Math.pow(Math.sin(age * 6), 2.) * .6; break
    case 'Listening':
      pose.nod = .16; pose.focus = -.02; pose.blink *= 1.12; pose.left = .26; break
    case 'Speaking':
      pose.elbow = .58 + Math.sin(age * 7.) * .21; pose.nod = Math.sin(age * 6.) * .08;
      pose.mouth = .28 + Math.abs(Math.sin(age * 15.)) * .62; pose.smile = .45; break
    case 'Celebrate':
      pose.y += Math.abs(Math.sin(age * 5.3)) * .38; pose.leg = .36;
      pose.left = pose.arm = 1.18; pose.leftElbow = pose.elbow = 1.45; pose.smile = 1; break
    case 'Sleep':
      pose.y *= .53; pose.head = -.17; pose.nod = .15; pose.blink = .06; pose.lamp = .25; break
    case 'Curious':
      pose.head = -.27; pose.nod = .11; pose.turn += .16; pose.focus = .075; break
    case 'Survey':
      pose.turn += Math.sin(age * 2.1) * .51; pose.head += Math.sin(age * 2.1) * .12; pose.focus = Math.sin(age * 2.1) * .078; break
    case 'Shy':
      pose.nod = .33; pose.head = -.21; pose.elbow = pose.leftElbow = 1.14; pose.blink *= .68; pose.smile = .9; break
    case 'Surprise':
      pose.y += Math.sin(Math.min(age,1.55)*2.03)*.25; pose.blink *= 1.27;
      pose.arm = pose.left = .61; pose.mouth = .72; break
    case 'Point':
      pose.turn += .30; pose.left = 1.20; pose.leftElbow = .65; pose.head = .17; pose.smile = .76; break
    case 'Approach':
      pose.y += Math.sin(Math.min(age,2)*1.57)*.16; pose.x += Math.sin(Math.min(age,2)*1.57)*.19;
      pose.z = Math.sin(Math.min(age,2)*1.57)*.78;
      pose.nod = -.13; pose.focus = .034; pose.smile = .48; break
    case 'Launch':
      pose.jet = ease(Math.max(0, Math.min(1, (age-.35)/.75)));
      pose.y += pose.jet*.36 - .11*Math.sin(age*4.3); pose.nod = -.24; pose.left = pose.arm = .44;
      pose.elbow = pose.leftElbow = .78; pose.smile = .98; pose.lamp = .95; pose.leg = .40; break
    case 'Dance':
      pose.arm = .58 + Math.sin(age*6)*.32; pose.left = .58 + Math.cos(age*6)*.32;
      pose.elbow = pose.leftElbow = 1.23; pose.turn += Math.sin(age*2.5)*.88;
      pose.y += Math.abs(Math.sin(age*5.4))*.24; pose.smile = 1; pose.jet = .42; break
    case 'Fly': {
      const phase = ease(Math.min(1, age / clips.Fly))
      pose.x = Math.sin(phase * Math.PI * 2) * .72
      pose.y += Math.sin(phase * Math.PI) * .38
      pose.turn += phase * Math.PI * 2
      pose.head += Math.sin(phase * Math.PI * 2) * .20
      pose.arm = pose.left = .56; pose.leg = .35; break
    }
  }
  return pose
}

function blend(a, b, weight) {
  const result = {}
  for (const key of Object.keys(b)) {
    let target = b[key]
    if (key === 'turn') {
      while (target - a[key] > Math.PI) target -= Math.PI * 2
      while (target - a[key] < -Math.PI) target += Math.PI * 2
    }
    result[key] = mix(a[key], target, weight)
  }
  return result
}

function createMotion() {
  let state = 'Idle', start = 0, time = 0, duration = clips.Idle
  let from = null, current = neutral, nextBlink = 2.4
  return {
    play(name, seconds) {
      if (!(name in clips)) return
      from = current
      state = name
      start = time
      duration = seconds || clips[name]
    },
    update(now, drift) {
      time = now
      let age = now - start
      if (age >= duration) {
        from = current
        state = 'Idle'
        start = now
        age = 0
      }
      if (now > nextBlink + .25) nextBlink = now + 2.8 + Math.random() * 3.6
      const blink = now < nextBlink ? 1 : 1 - Math.sin(Math.PI * Math.min(1, (now - nextBlink) / .24)) * .96
      const pose = sample(state, age, now, drift, blink)
      const weight = from ? ease(Math.min(1, age / .28)) : 1
      current = weight === 1 ? pose : blend(from, pose, weight)
      if (weight === 1) from = null
      return current
    }
  }
}

module.exports = { createMotion }
