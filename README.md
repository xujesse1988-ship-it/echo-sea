# 回声之海

一个可以直接打开的三维海底世界。米拉驾驶外婆留下的潜艇“海螺号”，带着走失的小鲸噗噜，去找回散落在海底的五段回声。

**怎么玩**：双击 `index.html`，不需要联网，也不需要服务器。需要支持 WebGL2 的新版 Chrome、Edge、Safari 或 Firefox。

| 操作 | 键盘和鼠标 | 触屏 | 手柄 |
| --- | --- | --- | --- |
| 前进、转向 | W A S D，或按住鼠标朝那边开 | 按住屏幕，朝手指方向开 | 左摇杆，右扳机前进 |
| 垂直上浮、下沉 | E、Q | 手指往上、往下 | 右肩键、左肩键 |
| 鸣响声呐 | 空格，或鼠标右键 | 金色喇叭按钮 | A |
| 加速 | Shift | 螺旋桨按钮 | B |
| 海图、图鉴、漂流瓶、设置 | M、J、L、Esc | 顶部按钮 | |
| 隐藏界面（截图用） | H | | |

进度自动存在浏览器里。

## 目录

- `index.html`：成品，单个文件，包含全部模型、贴图、声音和字体。
- `src/`：源代码，按文件名里的编号依次拼接，共用一个作用域。`index.tpl.html` 是页面骨架，`style.css` 是样式。
- `bake/`：离线烘焙脚本，用代码生成模型、地形、贴图和布局。
- `assets/`：烘焙结果。`pack.bin` 和 `pack.json` 是打包后的资源，`font.css` 是只含所需文字的字体子集。
- `vendor/`：精简后的 three.js r170。

## 重新构建

只改 `src/`：

```sh
node build.mjs
```

改了模型或地形，先装依赖，再烘焙对应部分并打包：

```sh
npm install
node bake/part.mjs deep      # 可选 sub fauna fish flora glow rocks city wreck props deep
node bake/lod2.mjs           # 改过 flora、glow、rocks 之后需要
node bake/layout.mjs         # 改过地形或摆放之后需要
node bake/pack.mjs
node build.mjs
```

页面里新增了汉字时，要用三款字体的原文件重新生成子集，否则新字会用系统字体显示：

```sh
node bake/fonts.mjs ZCOOLKuaiLe-Regular.ttf ChillRoundM.ttf LXGWMarkerGothic-Regular.ttf
```

测试用的网址参数：`?dev` 只装载世界，不进标题；`?still` 不自动播放；`?touch` 强制使用触屏界面。

## 署名

- 乐器采样：Fluid R3 GM SoundFont，Frank Wen，CC BY 3.0。**再次发布时必须保留这条署名**（游戏里的设置页和片尾都有）。
- 字体：站酷快乐体、寒蝉圆体、霞鹜漫黑，SIL Open Font License 1.1。
- 三维引擎：three.js r170，MIT。

故事、模型、配乐和其余音效都是为这个项目用代码做的。
