<div align="center">

# 英语梦游记

**English Dream Quest**

面向 4–8 岁儿童的轻量英语启蒙微信小程序。和原创机器人 Lumi 一起探索六颗星球，每轮看图听音、练三题，记录今天学会了什么。

[产品设计](docs/PRODUCT_DESIGN.md) · [PRD 和学习流程](docs/PRD.md) · [版本演进](docs/CHANGELOG.md) · [实测报告](docs/TEST_REPORT.md)

<img src="docs/screenshots/home.jpg" width="245" alt="梦境首页和 Lumi"> <img src="docs/screenshots/map.jpg" width="245" alt="六大主题星球"> <img src="docs/screenshots/word-card.jpg" width="245" alt="动物词卡和例句">

</div>

## 一次短课怎么完成

**选星球 → 看图听词 → 练三题 → 查看结果与获得的星星**

星空首页和六颗 3D 悬浮岛实时渲染，支持 360° 探索。每轮最多五个词，练习包括听音选择和图文连连看。正确答案使用轻柔音效、星星和彩带，下一题保留独立题音。家长可以查看本机学习记录，管理难度、时长和录音权限。六主题共有 **300 个课程位置**，其中 **283 项去重词汇、短语与字母**。 [完整词表](design/V5.6-vocabulary.csv)

## 微信运行画面

| 练一练 · 第三题 | 单词连连看 | 英语乐园 | 家长中心 |
| :---: | :---: | :---: | :---: |
| <img src="docs/screenshots/quiz.jpg" width="170" alt="第三题听音选择"> | <img src="docs/screenshots/match.jpg" width="170" alt="单词连连看"> | <img src="docs/screenshots/playground.jpg" width="170" alt="英语乐园"> | <img src="docs/screenshots/parents.jpg" width="170" alt="家长中心"> |

微信开发者工具内的历史或当前预览画面，用测试存档取景。家长中心保留 V5.3 历史布局，用于展示设置分区。 [答对反馈](docs/screenshots/correct-feedback.jpg) · [连连看真机问题与修复](docs/screenshots/match-before-after.jpg)

![Lumi 的十种 LED 表情，由实际 WebGL 渲染器输出](docs/screenshots/lumi-expressions.jpg)

**演示视频**　待补当前版真机录屏。 [90 秒演示分镜](portfolio/05-演示视频分镜.md)

## 产品决策与 AI 协作

先用动物课验证一条可完成的学习路径，再按主题扩展课程。迭代后期移除「我的小屋」、装备、童话星球和独立森林游戏，保留学习历史与积分。扩词增加内容覆盖，单轮时长仍由短学程控制。 [产品取舍](docs/PRODUCT_DESIGN.md) · [完整迭代](docs/CHANGELOG.md)

我定义了目标、关键路径、视觉参考和版本取舍，并用手机运行截图反馈问题。ChatGPT 对话用于梳理需求与验收，Codex 协作排查、实现和回归，ImageGen 用于概念与词卡图集，Blender 负责角色和地形模型制作。第三题无声、Canvas 遮挡和连连看裁切各有明确的复现步骤与独立测试。 [AI 协作与技术方案](docs/ARCHITECTURE.md) · [试用问题和验证](docs/TEST_REPORT.md)

## 技术与运行

原生微信小程序使用 WXML、WXSS 和 JavaScript。WebGL 绘制 Lumi 与星图，GLB 与动画状态机负责模型和动作，低画质和无 WebGL 时可降级。课程和口语使用按需分包，音频管理统一暂停、重播和释放，学习记录保存在本机。 [架构图](docs/ARCHITECTURE.md)

1. 克隆 GitHub 仓库。

   ~~~sh
   git clone https://github.com/Tjs147852369/English-Dream-Quest.git
   cd English-Dream-Quest
   ~~~
2. 在项目根目录复制游客版模板。如果已有本机配置，保留原文件。

   ~~~sh
   test -f project.config.json || cp project.config.example.json project.config.json
   ~~~

3. 安装并登录微信开发者工具，导入包含 app.json 的目录。使用游客模式本地编译，或在自己的本机配置中选择你的测试 AppID。具备项目权限后可通过「预览」扫码。
4. 运行回归测试需 Node.js 18 或更新版本。小程序运行无需 npm 依赖或线上账号服务。

   ~~~sh
   node --test tests/*.test.cjs
   ~~~

## 当前状态与边界

个人开发作品，经过微信开发工具整包编译和多轮预览体验，并有历史手机真机反馈。当前尚未正式公开发布运营。最近本地自动化 **58 项通过**，最近一次微信预览整包 **8578 KB**。真机、模拟器和本地回归的证据范围不同。 [测试口径](docs/TEST_REPORT.md)

课程、词音与跟读可离线使用。Lumi 的本机模拟标注「未识别录音」，真实语音识别、联网回复和发音评分尚未接入。项目没有可披露的线上运营数据。 [素材与许可](docs/ASSETS.md) · [v1.0.0 版本说明草稿](docs/RELEASE-v1.0.0.md)

<sub>English Dream Quest is a native WeChat Mini Program for short English-learning sessions, with an interactive 3D star map and the original companion robot Lumi. This portfolio build supports offline lessons and clearly labeled simulated voice interaction.</sub>
