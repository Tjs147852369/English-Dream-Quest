const { createScene } = require('./scene')
const audio = require('./audio')
const progress = require('./progress')

function environmentPage(environment) {
  return {
    onLoad() {
      const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()
      const capsule = wx.getMenuButtonBoundingClientRect()
      this.density = info.pixelRatio
      this.width = info.windowWidth
      this.setData({ top: capsule?.height ? capsule.top : (info.statusBarHeight || 20) + 5,
        bottom: Math.max(8, info.safeArea ? info.screenHeight - info.safeArea.bottom : 8) })
    },
    onReady() {
      this.ready = true
      this.mountEnvironment()
    },
    onShow() {
      this.visible = true
      this.state = progress.load()
      this.refreshEnvironment()
      this.mountEnvironment()
    },
    onHide() {
      this.visible = false
      clearTimeout(this.animalTimer)
      this.setData({ drawing: false, animated: '' })
      if (this.scene) this.scene.dispose()
      this.scene = null
      audio.stop()
    },
    onUnload() {
      if (this.visible) this.onHide()
      this.ready = false
    },
    refreshEnvironment() {
      const settings = this.state.settings
      this.setData({ reduced: settings.reduced, stars: progress.stars(this.state) })
      audio.configure(settings)
      if (this.scene) this.scene.configure(settings,this.state.equipped)
    },
    mountEnvironment() {
      if (!this.visible || !this.ready || this.scene || this.mounting || (this.data.view && this.data.view!=='hub')) return
      this.mounting = true
      wx.createSelectorQuery().in(this).select('#environment').fields({ node:true,size:true }).exec(result => {
        this.mounting = false
        const canvas = result?.[0]
        if (!this.visible || !this.ready || (this.data.view && this.data.view!=='hub') || !canvas?.node || !canvas.height) return
        try {
          this.scene = createScene(canvas.node,{ environment, matte:environment==='forest'||environment==='cabin'||!!this.data.course?.preview })
          this.scene.configure(this.state.settings,this.state.equipped)
          this.scene.resize(canvas.width,canvas.height,this.density,{ origin:canvas.height*.63,span:canvas.height*.93 })
          this.scene.decorate(this.state.room)
          if(!this.data.view || this.data.view==='hub')this.scene.resume()
          this.setData({ drawing:true })
        } catch (error) {
          console.warn(environment + ' scene:',error)
          if (this.scene) this.scene.dispose()
          this.scene = null
        }
      })
    },
    sceneryTouch(event) {
      const touch = event.touches?.[0]
      if (!this.scene || !touch || this.data.reduced || !Number.isFinite(touch.clientX)) return
      this.scene.touch(Math.max(-1,Math.min(1,touch.clientX/this.width*2-1)),0)
    },
    sceneryReset() { if (this.scene) this.scene.touch(0,0) },
    back() {
      wx.navigateBack({ fail: () => wx.reLaunch({ url:'/pages/dream/index' }) })
    }
  }
}

module.exports = { environmentPage }
