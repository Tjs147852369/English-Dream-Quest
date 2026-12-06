const { mix, ease } = require('./math')

// Face controls target the LED glyphs, independently of the body joint crossfade.
const faces = {
  Happy: { arch: 1, mouthCurve: -.027 },
  Excited: { arch: 1, squint: 1, mouthCurve: -.025, opening: .85 },
  Curious: { asymmetry: .17, mouthCurve: -.012 },
  Thinking: { asymmetry: .09, mouthCurve: .008 },
  Surprise: { wide: .26, round: 1, opening: .68 },
  Sleep: { closed: 1, mouthCurve: 0, dim: .54 },
  Listening: { wide: .08, mouthCurve: -.010 },
  Speaking: { mouthCurve: -.012 }
}
const faceAliases = {
  Greeting: 'Happy', Celebrate: 'Excited', Dance: 'Excited', Clap: 'Excited',
  Charge: 'Sleep', Teaching: 'Speaking', Reading: 'Speaking', Encourage: 'Speaking'
}
const faceDefaults = {
  arch: 0, squint: 0, asymmetry: 0, wide: 0, closed: 0,
  mouthCurve: -.010, round: 0, opening: 0, dim: 0
}
const faceChannels = Object.keys(faceDefaults)

const neutral = { y: 0, x: 0, z: 0, turn: -.14, head: -.055, nod: .02, arm: .11, left: .19,
  elbow: .27, leftElbow: .28, leg: 0, blink: 1, smile: 0, focus: 0, mouth: .08, lamp: .55, jet: 0, stride: 0, lean: 0, reach: 0, antenna: 0, breath: 0 }

const clips = {
  Idle: Infinity, Excited: 2.45, Blink: .245, Greeting: 2.6, Happy: 1.65, Thinking: 2.8, Listening: 2.8,
  Speaking: 2, Celebrate: 2.45, Sleep: Infinity, Curious: 2.5, Fly: 2.2, Survey: 2.8, Shy: 2.3, Surprise: 1.6, Point: 1.8, Approach: 2.1, Launch: 2.2, Dance: 3.2, Clap: 2.05, Stretch: 2.8, Walk: 2.8, Inspect: 2.5, Prop: 2.35, Outfit: 2.4, Goodbye: 2.7, Charge: Infinity, Encourage: 2.6, Teaching: 3.2, Reading: 4.2
}

function sample(pose, state, age, time, drift, blink) {
  Object.assign(pose,neutral)
  const settle=ease(Math.min(1,time/.55))
  pose.y = Math.sin(time * 1.48) * .081 + Math.sin(time*.69)*.013
  pose.turn += Math.sin(time * .77) * .052 + drift[0] * .24
  pose.head += Math.sin(time * 1.03) * .036 - drift[0] * .09
  pose.nod += drift[1] * .15 + Math.sin(time*.93+.8)*.018*settle
  pose.arm += Math.sin(time*1.46-.6)*.035*settle
  pose.left += Math.sin(time*1.46-.9)*.031*settle
  pose.leg = Math.sin(time*1.48+.85)*.036*settle
  pose.antenna = Math.sin(time*1.48-.92)*.023*settle || 0
  pose.breath = Math.sin(time*1.48-.52)*.009*settle || 0
  pose.blink = blink
  pose.lamp = .65 + Math.sin(time * 1.8) * .13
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
      pose.smile = .45; break
    case 'Encourage':
      pose.head -= .12; pose.nod = Math.sin(age*5.1)*.12; pose.left = .69
      pose.leftElbow = .92 + Math.sin(age*4.4)*.24; pose.smile = .82
      pose.antenna = Math.sin(age*5)*.12; break
    case 'Teaching':
      pose.turn += .22; pose.left = 1.03; pose.leftElbow = .75 + Math.sin(age*3.8)*.14
      pose.head = .11; pose.lean = .10; pose.smile = .40; pose.focus = .052
      pose.antenna = Math.sin(age*4.2)*.10; break
    case 'Reading':
      pose.nod = .18 + Math.sin(age*3.4)*.12; pose.head = Math.sin(age*2.1)*.10
      pose.left = .32; pose.arm = .36; pose.elbow = .80; pose.leftElbow = .85
      pose.focus = Math.sin(age*2)*.052; pose.smile = .42; pose.reach = .38
      pose.antenna = Math.sin(age*3.5)*.10; break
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
      pose.arm = pose.left = .61; break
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

const channels = Object.keys(neutral)
const angular = new Set(['turn','head','nod','arm','left','elbow','leftElbow','leg','lean','antenna'])

function createMotion({reusePose=false} = {}) {
  let state = 'Idle', start = 0, time = 0, duration = clips.Idle, blending = false
  let nextBlink = 2.4
  const current = {...neutral, ...faceDefaults}, source = {...current}, target = {...current}
  function change(name, seconds) {
    if (!Object.prototype.hasOwnProperty.call(clips,name)) return
    Object.assign(source,current)
    blending = true
    state = name
    start = time
    duration = seconds || clips[name]
  }
  return {
    play:change,
    update(now, drift, reduced = false) {
      time = now
      let age = now - start
      if (age >= duration) { change('Idle'); age=0 }
      if (now > nextBlink + .245) nextBlink = now + 2.8 + Math.random()*3.6
      const beat = state === 'Blink' ? age : now-nextBlink
      const blink = beat<0 ? 1 : beat<.092 ? mix(1,.055,ease(beat/.092)) : mix(.055,1,ease(Math.min(1,(beat-.092)/.153)))
      sample(target, state === 'Excited' ? 'Celebrate' : state, age, now, drift, blink)
      Object.assign(target, faceDefaults, faces[faceAliases[state] || state])
      if (reduced) {
        target.x*=.26; target.y*=.28; target.z=0; target.turn=-.14; target.antenna*=.25; target.breath*=.25
      }
      const weight = blending ? ease(Math.min(1,age/(state==='Idle'?.38:.29))) : 1
      const faceWeight = blending ? ease(Math.min(1, age / .20)) : 1
      if (weight===1) {
        blending=false
        Object.assign(current,target)
      } else {
        for (const key of channels) {
          let delta=target[key]-source[key]
          // For each single-axis joint, the shortest angular arc is the quaternion path.
          if (angular.has(key)) delta=Math.atan2(Math.sin(delta),Math.cos(delta))
          current[key]=source[key]+delta*weight
        }
      }
      for (const key of faceChannels) current[key] = mix(source[key], target[key], faceWeight)
      // Blink timing stays independent of the longer pose blend.
      current.blink = blink
      return reusePose ? current : {...current}
    }
  }
}

module.exports = { createMotion }
