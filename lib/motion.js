const { mix, ease } = require('./math')

const neutral = { y: 0, x: 0, z: 0, turn: -.14, head: -.055, nod: .02, arm: .11, left: .19,
  elbow: .27, leftElbow: .28, leg: 0, blink: 1, smile: 0, focus: 0, mouth: .08, lamp: .55, jet: 0, stride: 0, lean: 0, reach: 0, antenna: 0 }

const clips = {
  Idle: Infinity, Greeting: 2.6, Happy: 1.65, Thinking: 2.8, Listening: 2.8,
  Speaking: 2, Celebrate: 2.45, Sleep: Infinity, Curious: 2.5, Fly: 2.2, Survey: 2.8, Shy: 2.3, Surprise: 1.6, Point: 1.8, Approach: 2.1, Launch: 2.2, Dance: 3.2, Clap: 2.05, Stretch: 2.8, Walk: 2.8, Inspect: 2.5, Prop: 2.35, Outfit: 2.4, Goodbye: 2.7, Charge: Infinity, Encourage: 2.6, Teaching: 3.2, Reading: 4.2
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
      pose.y += Math.sin(age * 6.2) > 0 ? Math.sin(age * 6.2) * .27 : Math.sin(age * 6.2) * .09;
      pose.leg = .22 + Math.cos(age * 6.2) * .20;
      pose.arm = .48 + Math.sin(age * 6.2 - .4) * .16; pose.left = .40 + Math.sin(age * 6.2 - .7) * .13
      pose.nod = Math.sin(age * 6.2 - .3) * .13; pose.antenna = Math.sin(age * 6.2 - .55) * .13; pose.smile = 1; break
    case 'Thinking':
      pose.head = .27; pose.nod = -.12; pose.elbow = 1.42;
      pose.focus = -.084; pose.lamp = .4 + Math.pow(Math.sin(age * 6), 2.) * .6; break
    case 'Listening':
      pose.nod = .16; pose.focus = -.02; pose.blink *= 1.12; pose.left = .26; break
    case 'Speaking':
      pose.elbow = .58 + Math.sin(age * 7.) * .21; pose.nod = Math.sin(age * 6.) * .08;
      pose.mouth = .28 + Math.abs(Math.sin(age * 15.)) * .62; pose.smile = .45; break
    case 'Encourage':
      pose.head -= .12; pose.nod = Math.sin(age*5.1)*.12; pose.left = .69
      pose.leftElbow = .92 + Math.sin(age*4.4)*.24; pose.smile = .82
      pose.mouth = .16 + Math.pow(Math.sin(age*11.3),2)*.38; pose.antenna = Math.sin(age*5)*.12; break
    case 'Teaching':
      pose.turn += .22; pose.left = 1.03; pose.leftElbow = .75 + Math.sin(age*3.8)*.14
      pose.head = .11; pose.lean = .10; pose.smile = .40; pose.focus = .052
      pose.mouth = .18 + Math.pow(Math.sin(age*13),2)*.51; pose.antenna = Math.sin(age*4.2)*.10; break
    case 'Reading':
      pose.nod = .18 + Math.sin(age*3.4)*.12; pose.head = Math.sin(age*2.1)*.10
      pose.left = .32; pose.arm = .36; pose.elbow = .80; pose.leftElbow = .85
      pose.focus = Math.sin(age*2)*.052; pose.smile = .42; pose.reach = .38
      pose.mouth = .13 + Math.pow(Math.sin(age*9.8),2)*.41; pose.antenna = Math.sin(age*3.5)*.10; break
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
    case 'Clap': {
      const clap = Math.pow(.5 + .5 * Math.sin(age * 16), 2)
      pose.reach = .65 + clap * .35; pose.elbow = pose.leftElbow = .54
      pose.arm = pose.left = .42; pose.nod = clap * .11; pose.smile = .98; pose.antenna = -.08 * clap
      break
    }
    case 'Stretch':
      pose.arm = pose.left = 1.46; pose.elbow = pose.leftElbow = 1.13
      pose.lean = -.19; pose.nod = -.17; pose.blink *= .21; pose.antenna = .14
      break
    case 'Walk': {
      const step = Math.PI * age * 3.4
      pose.stride = Math.sin(step) * .38; pose.leg = -.05; pose.lean = .07
      pose.y = -.19 + Math.abs(Math.sin(step)) * .11; pose.x = Math.sin(age * 1.25) * .64
      pose.arm = .25 + pose.stride * .35; pose.left = .25 - pose.stride * .35; pose.turn += .48
      break
    }
    case 'Inspect':
      pose.nod = .24; pose.head = Math.sin(age * 2.2) * .22
      pose.turn -= .32; pose.focus = -.058; pose.reach = .29; pose.lean = .14; break
    case 'Prop':
      pose.reach = .46 + Math.sin(age * 4.4) * .19; pose.left = .76; pose.leftElbow = 1.05
      pose.nod = .13; pose.smile = .78; pose.lean = .17; break
    case 'Outfit':
      pose.turn += Math.sin(age * 2.25) * .83; pose.arm = .82; pose.left = .86
      pose.elbow = .74; pose.leftElbow = .92; pose.smile = 1; pose.antenna = Math.sin(age*8)*.13
      break
    case 'Goodbye':
      pose.left = 1.13; pose.leftElbow = 1.48 + Math.sin(age * 10) * .48
      pose.arm = .43; pose.head = -.12; pose.smile = .93; pose.antenna = .08; break
    case 'Charge':
      pose.y = -.24 + Math.sin(time * 1.2) * .023; pose.lean = -.31
      pose.leg = .74; pose.arm = .22; pose.left = .20; pose.elbow = .61; pose.leftElbow = .63
      pose.nod = .22; pose.blink = .075; pose.lamp = .42 + Math.sin(time*1.5)*.23; break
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
