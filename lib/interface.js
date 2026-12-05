function safeInsets(api) {
  const info = api.getWindowInfo ? api.getWindowInfo() : api.getSystemInfoSync()
  const menu = api.getMenuButtonBoundingClientRect?.()
  return {
    top: menu?.height > 0 ? menu.bottom + 9 : (info.statusBarHeight || 20) + 26,
    bottom: Math.max(0, Math.min(64, info.safeArea ? info.screenHeight - info.safeArea.bottom : 0))
  }
}
function leave(api) {
  api.navigateBack({fail:()=>api.reLaunch({url:'/pages/dream/index'})})
}
module.exports={safeInsets,leave}
