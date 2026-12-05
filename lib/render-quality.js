const profiles = {
  low: { dpr: 1, floor: .92, area: 520000, fps: 30, stars: 460, sky: 0 },
  medium: { dpr: 1.5, floor: 1.16, area: 1000000, fps: 30, stars: 800, sky: 1 },
  high: { dpr: 2, floor: 1.43, area: 1650000, fps: 60, stars: 1040, sky: 2 }
}

function surface(width, height, clip, deviceDpr, profile, scale, limits) {
  const top = clip?.top || 0, bottom = clip?.bottom || 0
  const visible = Math.max(1, height - top - bottom)
  const dpr = Math.min(deviceDpr || 1, profile.dpr * scale, Math.sqrt(profile.area / (width * visible)),
    limits.width / width, limits.height / height, limits.buffer / visible, limits.buffer / width)
  const w = Math.max(1, Math.round(width * dpr))
  const h = Math.max(1, Math.round(visible * dpr))
  return { width:w, height:h, dpr:w / width, fullHeight:Math.max(1, Math.round(height * h / visible)),
    offset:-Math.round(bottom * h / visible), visible }
}

function createGovernor() {
  let scale = 1, effect = 0, slow = 0, good = 0, cooldown = 0
  return {
    reset() { scale = 1; effect = slow = good = cooldown = 0 },
    get scale() { return scale },
    get effect() { return effect },
    sample(profile, average, late, cpu, elapsed) {
      cooldown = Math.max(0, cooldown - elapsed)
      const budget = 1000 / profile.fps
      const overloaded = average > budget * 1.13 || late > .24 || cpu > budget * .75
      const healthy = average < budget * 1.06 && late < .08 && cpu < budget * .42
      slow = overloaded ? slow + elapsed : 0
      good = healthy ? good + elapsed : 0
      if (cooldown) return false
      const previous = scale
      if (slow >= 2200) {
        if (!effect) effect = 1
        else scale = Math.max(profile.floor / profile.dpr, Math.round((scale - .08) * 100) / 100)
        slow = good = 0
        cooldown = 3300
      } else if (good >= 7500) {
        if (scale < 1) scale = Math.min(1, Math.round((scale + .06) * 100) / 100)
        else effect = 0
        slow = good = 0
        cooldown = 4800
      }
      return previous !== scale
    }
  }
}

module.exports = { profiles, surface, createGovernor }
