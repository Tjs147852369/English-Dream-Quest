function performancePage() {
  function read() {
    const s=this.scene?.diagnostics()
    if(!s)return
    const number=value=>Number.isFinite(value)?value.toFixed(1):'—'
    this.setData({perfReadout:[
      number(s.fps)+' FPS · '+number(s.meanFrameMs)+' ms / 帧 · σ '+number(s.deviationMs)+' ms',
      s.css.join(' × ')+' CSS → '+s.buffer.join(' × ')+' px · DPR '+number(s.effectiveDpr)+' / '+s.deviceDpr,
      {low:'低',medium:'中',high:'高'}[s.quality]+'画质 · AA '+(s.antialias?'开':s.antialias===false?'关':'未知')+' · '+(s.samples ?? '—')+' samples',
      s.drawCalls+' 次绘制 · '+s.triangles+' 三角面 · GPU 网格 '+number(s.bufferBytes/1048576)+' MiB',
      'CPU 提交 '+number(s.meanCpuMs)+' ms · 网格加载 '+(s.clayLoadMs ?? '—')+' ms',
      s.atlasLoads+' 次地图加载 · '+s.surfaceResizes+' 次缓冲尺寸变更 · '+s.activeLoops+' 个 RAF',
      ...Object.entries(this.tabFrameTimes || {}).filter(([,times])=>times.length).map(([id,times])=>
        (id==='home'?'首页':'地图')+' '+times.length+' 次首帧提交 · '+Math.min(...times)+'–'+Math.max(...times)+' ms'),
      this.tabTimes?.length ? this.tabTimes.length+' 次导航 · 最近 '+this.tabUiMs+' ms · 范围 '+Math.min(...this.tabTimes)+'–'+Math.max(...this.tabTimes)+' ms' : ''
    ]})
  }
  return {
    togglePerformance() {
      if (wx.getAccountInfoSync?.()?.miniProgram?.envVersion!=='develop') return
      if (this.perfTimer) { this.stopPerformance(); return }
      read.call(this)
      this.perfTimer=setInterval(()=>read.call(this),1000)
    },
    stopPerformance() {
      if (!this.perfTimer) return
      clearInterval(this.perfTimer)
      this.perfTimer=null
      this.setData({perfReadout:[]})
    }
  }
}
module.exports = { performancePage }
