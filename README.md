# 四季航迹 · 空中田野志

跟随白鸟，沿八条水彩航线飞过河流、牧场和水田。穿过三个观测光圈，手帐就会收录一张当时的风景明信片。切换到「影像放映」可以观看对应的原片。

## 游戏宣传片

90 秒 · 720p · 中文字幕。播放器默认静音，点击音量图标可听到中文旁白和配乐。

https://github.com/user-attachments/assets/7cb1b8b3-f37d-4839-83fe-a8f28db24e5f

[下载 1080p 原片（MP4，67.3 MiB）](https://github.com/1byteone/seasonal-flight-atlas/raw/refs/heads/main/docs/screenshots/seasonal-flight-trailer.mp4) · [可编辑离线版（HTML）](public/trailer/index.html) · [宣传片制作说明](docs/trailer.md)

## 游戏画面

![自由飞行桌面版](docs/screenshots/flight-desktop.png)

[白鸟动作与变焦演示](docs/screenshots/flight-motion.mp4) · [近景](docs/screenshots/flight-close.png) · [手帐邮票](docs/screenshots/flight-stamps.png) · [手机预览](docs/screenshots/flight-mobile.png) · [线上演示](https://seasonal-flight-atlas.vercel.app) · [GitHub](https://github.com/1byteone/seasonal-flight-atlas)

线上演示取决于当前部署版本。本地体验最新代码可运行以下命令。

```bash
npm ci
npm run dev
```

## 飞行与收集

| 操作 | 效果 |
| --- | --- |
| 方向键或 WASD | 转向并飞行，松开后减速 |
| 按住 Shift 和方向键 | 拍翼加速 |
| 鼠标滚轮、双指捏合、加减键或地图下方的 − 和 + | 缩放至 60% 至 300%，暂停期间也可用 |
| 点击百分比或按 0 | 恢复 100% |
| 点击地图或轻触光圈 | 飞向指定位置 |
| 按住地图拖动 | 持续控制方向 |
| 持续滑翔 | 自动向北，手动转向后松开恢复 |
| 空格、Esc 或暂停按钮 | 暂停或继续 |
| 相机 | 随时拍照，按当前取景下载带航线邮票、地点、日期与里程的 PNG |
| 重新起飞 | 重置当前航线的飞行进度，保留手帐 |

- 光圈在屏幕外时，沿箭头飞行或直接轻触箭头。错过目标后继续向北，新的观测点会出现。
- 同一条航线可反复收集，每三个观测点更新该航线的明信片。请先下载想保留的旧卡片。
- 手帐使用当前浏览器的 localStorage。切换航线会保留本次会话中的飞行位置和缩放倍率，刷新页面会重置飞行位置、里程与倍率。
- 「影像放映」保留 6 段原视频、8 个章节、缩略图悬停预览、进度拖动、暂停、重播和章节连播。左右方向键可切换章节。
- 点击顶栏的场记板图标观看宣传片。返回游戏会恢复原先的飞行或播放状态。顶栏还可切换音乐、查看飞行指南及访问仓库。

## 地图与素材

[地图生成说明](docs/flight-art.md) 记录了画面分层、区块拼接和素材制作方法。运行时资源已经包含在仓库中，正常开发和构建无需 FFmpeg。

| 目录 | 用途 |
| --- | --- |
| `public/atlas/` | 影片与海报 |
| `public/flight/` | 原片取样的精灵图集、纸边、纹理、缩略图，以及动作插图、印章和航线邮票 |
| `scripts/flight-assets.mjs` | 使用 FFmpeg 从影片重新生成素材 |
| `src/flight/` | 地形、飞行模拟、交互、渲染与明信片 |
| `src/components/` | 放映播放器、航线预览与飞行仪表 |
| `src/data/atlasScenes.ts` | 航线名称、地点、片段边界与故事 |
| `public/assets/audio/` | 本地配乐与授权清单 |

## 测试与构建

使用 Node.js 22.19 或更新版本可运行已有测试。前端使用 React、TypeScript、Canvas 2D 与 Vite，构建结果在 `dist/`。项目保留了 Vercel 配置。

```bash
npm test
npm run build
npm run preview
```

## 配乐

[音乐来源与授权清单](public/assets/audio/music-manifest.json) 中列有 Yoiyami、Cleyton Kauffman 和 Kevin MacLeod 的配乐。Kevin MacLeod 的 [Meditation Impromptu 03](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100161) 与 [Avec Soin](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100860) 使用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 授权。
