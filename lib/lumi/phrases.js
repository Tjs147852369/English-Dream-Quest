const audio = require('../audio')
const progress = require('../progress')
const {phrases} = require('../worlds')
const speech = require('./settings')

function playPhrase(index, reward = false) {
    const phrase = phrases[index]
    if (!phrase) return
    if (reward && !progress.remaining(this.state)) {
      wx.showToast({ title: '今日学习时间已用完', icon: 'none' })
      return
    }
    if (this.data.pausedAudio) {
      wx.showToast({ title: '可在家长中心继续播放声音', icon: 'none' })
      return
    }
    let duration = 0
    this.onPhraseProgress?.(index,0)
    audio.music()
    const playing = audio.speak(phrase.audio, {
      rate:speech.load().settings.rate,
      play: seconds => {
        duration = seconds || duration
        if (this.scene) this.scene.play('Speaking', Math.max(1.15, seconds || 2))
      },
      progress: value => this.onPhraseProgress?.(index,value),
      end: () => {
        this.onPhraseProgress?.(-1,0)
        if (this.scene) this.scene.play(reward ? 'Celebrate' : 'Idle')
        if (reward) {
          progress.addTime(this.state, Math.ceil(duration || 1))
          const earned = progress.award(this.state, 'phrase:' + index)
          this.save()
          if (earned) {
            audio.sound('star')
            wx.showToast({ title: '收集了一颗星星！', icon: 'none' })
          }
        }
      },
      error: () => { this.onPhraseProgress?.(-1,0); wx.showToast({ title: '语音暂时无法播放', icon: 'none' }) }
    })
    if (!playing) this.onPhraseProgress?.(-1,0)
    if (!playing && reward) wx.showToast({ title: '请先在家长中心开启语音或调高音量', icon: 'none' })
  }

module.exports={playPhrase}
