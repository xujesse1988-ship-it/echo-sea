# 回声之海 · Sea of Echoes

一个可以直接打开的三维海底世界。米拉驾驶外婆留下的潜艇“海螺号”，带着走失的小鲸噗噜，去找回散落在海底的五段回声。

**怎么玩**：双击 `index.html`，不需要联网，也不需要服务器。需要支持 WebGL2 的新版 Chrome、Edge、Safari 或 Firefox。

| 操作 | 键盘和鼠标 | 触屏 | 手柄 |
| --- | --- | --- | --- |
| 前进、转向 | W A S D，或按住鼠标朝那边开 | 按住屏幕，朝手指方向开；或转动手机（见下） | 左摇杆，右扳机前进 |
| 垂直上浮、下沉 | E、Q | 手指往上、往下 | 右肩键、左肩键 |
| 鸣响声呐 | 空格，或鼠标右键 | 金色喇叭按钮 | A |
| 加速 | Shift | 螺旋桨按钮 | B |
| 海图、图鉴、漂流瓶、设置 | M、J、L、Esc | 顶部按钮 | |
| 隐藏界面（截图用） | H | | |

**转动手机来开**：点左下角的手机图标打开，再点一次关掉，设置里也能开关。打开时的拿法就是正中，左右倾斜是转向，前后倾斜是下潜、上浮。左下角的大按钮按住前进，点一下就一直走，再点一下停。浏览器只在 https 网页里提供手机的方向；iPhone 每次打开网页都会问一次是否允许。

进度自动存在浏览器里。

**语言**：支持英文和中文，默认英文。在标题页右上角或设置里切换，选择会保存在浏览器里。也可以在网址后面加 `?lang=zh` 或 `?lang=en` 指定。

## 目录

- `index.html`：成品，单个文件，包含全部模型、贴图、声音和字体。
- `src/`：源代码，按文件名里的编号依次拼接，共用一个作用域。`index.tpl.html` 是页面骨架，`style.css` 是样式，`59-en.js` 是全部英文文案。
- `bake/`：离线烘焙脚本，用代码生成模型、地形、贴图和布局。
- `assets/`：烘焙结果。`pack.bin` 和 `pack.json` 是打包后的资源，`font.css` 是只含所需文字的字体子集。
- `vendor/`：精简后的 three.js r170。

## 重新构建

只改 `src/`：

```sh
node build.mjs
```

改文案时，代码里一律写中文原文，英文写在 `src/59-en.js` 里，以中文原文为键。改了中文，键也要一起改。构建时会自动核对，列出缺少的英文和用不到的条目，也可以单独运行：

```sh
node bake/lang.mjs
```

写着色器时，一律用 `src/05-shader.js` 里的 `SM` 创建材质，不要直接用 `new THREE.ShaderMaterial`，否则构建会报错。手机显卡遇到负数的 `pow`、零向量的 `normalize` 会算出坏值，经过泛光放大就是闪烁的黑方块；`SM` 会自动换成安全的写法，并在输出前再检查一次。

改了模型或地形，先装依赖，再烘焙对应部分并打包：

```sh
npm install
node bake/part.mjs deep      # 可选 sub fauna fish flora glow rocks city wreck props deep
node bake/lod2.mjs           # 改过 flora、glow、rocks 之后需要
node bake/layout.mjs         # 改过地形或摆放之后需要
node bake/pack.mjs
node build.mjs
```

页面里新增了汉字时，要用五款字体的原文件重新生成子集，否则新字会用系统字体显示。前三款给中文用，后两款给英文用：

```sh
node bake/fonts.mjs ZCOOLKuaiLe-Regular.ttf ChillRoundM.ttf LXGWMarkerGothic-Regular.ttf SansitaSwashed.ttf Nunito.ttf
```

其他网址参数，测试用：`?dev` 只装载世界，不进标题；`?still` 不自动播放；`?touch` 强制使用触屏界面。

## 署名

- 乐器采样：Fluid R3 GM SoundFont，Frank Wen，CC BY 3.0。**再次发布时必须保留这条署名**（游戏里的设置页和片尾都有）。
- 字体：站酷快乐体、寒蝉圆体、霞鹜漫黑、Sansita Swashed、Nunito，SIL Open Font License 1.1。
- 三维引擎：three.js r170，MIT。

故事、模型、配乐和其余音效都是为这个项目用代码做的。
