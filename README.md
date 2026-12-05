# 英语梦游记 · English Dream Quest V5

## 运行与真机验证

这是原有的原生微信小程序。用微信开发者工具导入本目录，选择基础库 3.7.3 或兼容版本，V5 在工具基础库 3.18.2 验证预览编译，再点「编译」。无需 npm 依赖、账号系统或服务端。

1. 从[微信官方页面](https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html)安装开发者工具，用拥有项目开发权限的微信账号登录。
2. 本地查看可先用当前游客配置。真机预览时，在导入界面选择自己的小程序 AppID，并确认当前账号已添加为项目开发成员。
3. 点「预览」，用 iOS 和 Android 微信扫码。检查拖动地图、陀螺仪、学习音轨、锁屏切回、画质切换和无 WebGL 降级。仅在启用命令行 CI 预览或上传时，需要另在微信公众平台配置 CI 凭据。密钥保留在本机环境。 [微信官方 CI 说明](https://github.com/wechat-miniprogram/miniprogram-ci-dist)
4. 用开发者工具的包体分析和真机调试核对最终包体、场景恢复与低端设备性能。

自动化检查使用 Node.js 18 或以上版本。

```sh
node --test tests/*.test.cjs
```

## 课程与素材

七颗星球共有 129 个词句或绘本画面，以及 27 种小游戏。字母课程单独播放字母名称和代表性字母音，Q 在常见的 qu 组合中示范。短元音和 CVC 的顺序参考系统拼读中先学习辅音和短元音的做法。课程为本项目自编。 [UFLI 拼读范围与顺序](https://ufli.education.ufl.edu/wp-content/uploads/2022/01/UFLI-Scope-and-Sequence-5-21-2.pdf)

语音使用 Piper 的美式英语 LJSpeech 模型离线生成。字母音通过显式 IPA 音素序列单独合成。发布前仍需由英语教师或配音人员听审，尤其核对孤立塞音和短元音。背景音和提示音为本项目合成。 [Piper 音色说明](https://huggingface.co/rhasspy/piper-voices/blob/main/en/en_US/ljspeech/medium/MODEL_CARD)

主要美术使用内置 ImageGen，按以下提示制作并分切为项目内资源。

| 资源目录 | 生成提示 |
| --- | --- |
| `learning/assets/animals/` | 5×3 无字图集，15 只可辨认动物的全身肖像，柔软 3D 材质和浅鼠尾草背景 |
| `learning/assets/forest/` | 金色树隙光、瀑布、溪流和木桥的低视角童话森林。互动动物沿用原图，猫尾、狗尾、兔耳、鱼鳍和鸟翼从各自的原插画分层 |
| `worlds/fruit/assets/` | 4×3 无字水果图集，奶油背景。另一张为清晨果园，含巨型苹果、篮子和暖灯果汁小屋 |
| `worlds/rainbow/assets/`、`worlds/numbers/assets/`、`worlds/letters/assets/`、`worlds/life/assets/` | 统一画风的四格场景图，依次为虹桥城堡、数字轨道城市、字母广场和微型生活小镇 |
| `worlds/stories/assets/` | 两行各四格的原创绘本，红狐狸 Mira 和蓝鸟 Pip 在月色森林里种下一颗星星花，并找回湖边灯笼的光 |
| `worlds/cabin/assets/` | 暖金室内光、紫蓝软装、星空圆窗、专属充电床和书架的原创宇宙卧室 |

## 渲染与数据

- 首页与星球地图实时绘制。学习场景和小屋采用原创绘景、实时 3D 道具和同一套 Lumi 模型。无 WebGL 时保留插画、课程和触摸交互。
- 每颗星球和小屋各有分包。离开 3D 场景释放环境缓冲区，切到后台停止音频和绘制。低、中、高画质沿用同一课程入口。预览截图和测试不计入运行包。
- 保留 V1 迁移规则及 V2 存储键。新增字段按需写入本地记录。答题、完成关卡和主动学习决定成长记录。每日任务可略过。
- 中、高画质使用内置轻量 GLB，骨骼矩阵由现有状态机驱动。面罩表情、发光部件和装备分别挂载到现有角色关节。低画质使用程序化模型，无 WebGL 时显示同款角色的透明渲染图。

## 交付预览

[首页与 Lumi](previews/v5-home.jpg) · [首页前后对比](previews/v5-home-comparison.jpg) · [星图](previews/v5-map.jpg) · [七颗星球](previews/v5-planets.jpg) · [梦境小屋](previews/v5-scene-cabin.jpg)

[Blender 母版](design/Lumi-V5.glb) · [多角度与表情](previews/v5-lumi-views.jpg) · [骨骼飞行动画](previews/v5-lumi-flight.gif) · [V5 验收和英语教师审核清单](design/V5-验收记录.md)

预览来自本地浏览器的完整交互测试，画面里的积分与进度属于测试会话。图片已在打包配置中排除。

## V4 Lumi 语音陪练

首页「和 Lumi 说」进入轻量语音交互。七颗星球的「和 Lumi 开口练习」进入相应主题的训练舱。离线课内包含单词、句子、六个双轮情景和一篇分三档句长的原创故事。慢速播放使用微信音频组件的播放速率。

默认模拟 AI 和录音关闭。家长可完成确认、开启本机模拟或单独同意录音，并设置日期额度、语速和中文辅助。本机仅保存练习计数、授权设置和原课程记录。录音要求额外通过微信隐私及麦克风权限。在模拟模式中，语音文件不会上传或用来推断孩子说了什么。

[语音架构、API 配置、供应商候选和费用](backend/README.md)

V4 的 [Lumi 骨骼原型](design/Lumi-rig-preview.glb) 随源码保留，包含 13 个关节和 14 个动作。V5 母版与运行时接入见上方交付。

[首页入口](previews/v4-home.jpg) · [模拟录音](previews/v4-recording.jpg) · [模拟回复与动画](previews/v4-speaking.jpg) · [训练舱](previews/v4-station.jpg)
