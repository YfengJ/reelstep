<div align="center">

<img src="public/icon.svg" width="64" alt="">

# Reelstep

**把录屏做成可以点的教程。分享一个 HTML 文件，断网也能打开。**

[在线使用](https://yfengj.github.io/reelstep/#zh) · [体验八步教程](https://yfengj.github.io/reelstep/guide-zh.html) · [下载离线编辑器](https://github.com/YfengJ/reelstep/releases/latest/download/reelstep.html) · [English](README.md)

[![用 Reelstep 制作富士山明信片，选择配色、盖邮戳、完成](docs/postcard.gif)](https://yfengj.github.io/reelstep/#zh)

*这张 GIF 由 Reelstep 直接导出。[打开首页，亲手点一下试试。](https://yfengj.github.io/reelstep/#zh)*

</div>

录了一段操作视频，发给同事之后，对方还得来回暂停找按钮。用 Reelstep，把录屏拖进浏览器，它会挑出操作之间相对稳定的画面。点出下一步该按的位置，补一句说明，就能把整套流程做成可以跟着点的交互演示。

**交付文件也是工程文件。** 对方双击 HTML 即可按自己的节奏操作，用方向键翻页、自动播放，或者打印成 PDF。下次改文案，把同一个 HTML 拖回编辑器即可。无需注册、浏览器扩展、后端或 API 密钥。

## 一分钟上手

1. [打开编辑器](https://yfengj.github.io/reelstep/#zh)，点击「编辑这个示例」。也可以直接录屏、粘贴截图，或导入一段视频或多张截图。
2. 浏览提取的步骤。点画面放置热点，在底部写说明，按回车进入下一步。缺了画面可以从原视频补选。
3. 用「遮挡」盖住敏感区域。账号名一直显示在同一个位置时，可以勾选「同步到所有步骤」再画框。分享前逐步预览。
4. 点击「导出」。计划以后继续编辑时，请保留 HTML 文件。

| 格式 | 交付内容 | 使用场景 |
| --- | --- | --- |
| 交互式 HTML | 单文件播放器，支持热点、键盘、自动播放和打印 | 产品演示、培训、离线交接 |
| Markdown | 含 README.md 和带标记的 PNG 截图的 ZIP 包 | GitHub、Wiki、团队文档 |
| GIF | 带字幕和鼠标移动的无声循环动图 | PR、聊天、发布帖 |

[![编辑器中的四步明信片教程](docs/editor.jpg)](https://yfengj.github.io/reelstep/guide-zh.html)

## 让 Playwright 测试顺手生成文档

**已有测试记录**可以直接把带截图的单页面 Playwright `trace.zip` 拖进[编辑器](https://yfengj.github.io/reelstep/#zh)。热点根据真实点击坐标放置。截图有时差时，点「附近截图」更换画面。导出只包含选中的重新编码图片，请检查图片里可见的敏感信息。

**需要精确控制截图时机**，把 [reelstep.mjs](https://github.com/YfengJ/reelstep/releases/latest/download/reelstep.mjs) 放在已有测试脚本旁边，用现有的 Playwright 页面就能开始，无需安装额外运行依赖。

```js
import { reelstep } from './reelstep.mjs'

const demo = reelstep(page, { title: '发布文章', lang: 'zh' })
await demo.click(page.getByRole('button', { name: '发布' }), '点击发布')
await page.getByText('发布成功').waitFor()
await demo.step('文章已上线')
await demo.save('publish.html')
```

`demo.click` 会在真正点击之前截图并标记目标。只想截图时，可以用 `demo.step(说明, 可选目标)`。界面更新后重新执行即可刷新文档。项目自己的[中文教程](https://yfengj.github.io/reelstep/guide-zh.html)就由[这段脚本](examples/walkthrough.mjs)生成。[查看完整接入示例](docs/playwright.md)。

## 文件与隐私

- 画面分析、图片处理和文件生成都在当前浏览器进行。应用没有埋点、外部字体请求或上传接口。断网使用时，直接打开[离线编辑器](https://github.com/YfengJ/reelstep/releases/latest/download/reelstep.html)。
- 编辑状态仅保存在当前标签页内存中，关闭前请导出。HTML 包含选中的图片、标题、说明、热点、配色和播放器，不含原视频、音轨和编辑历史。
- 遮挡在导出时直接写入图片像素，重新打开也无法移除。固定位置的遮挡不会跟随移动的内容，请逐一检查每张画面、标题和说明。
- HTML 可以执行脚本，请只双击打开可信来源的文件。编辑器重新导入时只读取数据块，不会运行导入文件中的脚本。

## 工作原理与限制

[画面分析算法](src/scenes.ts)比较缩略图的颜色变化，合并稳定画面，过滤短暂过渡。局部变化比较集中时会建议一个热点。视频没有可靠的真实点击事件，建议位置需要人来确认，操作说明也由作者填写。

录制时在每个动作后稍停片刻。滚动、快速操作或持续动画可能导致漏选或多选。可以调整「重新识别」的灵敏度，或点击胶片按钮手动补帧。

- 每次可导入一段浏览器能解码的录屏，最长 10 分钟，或最多 60 张截图。浏览器导入的画面长边最高为 1920 像素。自动提取最多 30 步，手动可扩展到 60 步。
- 可编辑 HTML 的大小上限为 96 MiB。大文件可能占用较多手机内存。
- 录屏需要浏览器支持并授权。手机上可以先用系统录屏，再导入。建议使用支持 CSS 容器单位的新版浏览器。
- 每步是一张静态图和一个可选热点。演示按顺序播放，不包含真实应用、音频或分支逻辑。

## 本地运行

使用 Node.js 22.13 或更高版本和 npm。

```sh
git clone https://github.com/YfengJ/reelstep.git
cd reelstep
npm ci
npm run dev
```

执行 `npm run build` 构建网站、离线编辑器和 Playwright 工具。如需完整自托管，继续执行 `npx playwright install chromium --only-shell` 和 `npm run guide` 生成中英文教程，再把 `dist/` 部署到 HTTPS 静态站点。[开发与测试](CONTRIBUTING.md) · [反馈问题](https://github.com/YfengJ/reelstep/issues/new/choose)

## 许可

采用 [MIT 许可](LICENSE)。示例明信片由[项目代码](src/example.ts)绘制。第三方许可随离线编辑器一起打包，也可查看 [licenses.txt](https://yfengj.github.io/reelstep/licenses.txt)。
