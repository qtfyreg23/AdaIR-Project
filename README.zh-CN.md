# AdaIR · 图像复原交互实验室

[**进入官网**](https://qtfyreg23.github.io/AdaIR-Project/) · [English](README.md) · [一分钟视频](https://qtfyreg23.github.io/AdaIR-Project/#filmTour) · [六分钟演示](https://qtfyreg23.github.io/AdaIR-Project/explore/index.html?view=talk&route=6) · [原论文](https://arxiv.org/abs/2403.14614) · [作者代码与权重](https://github.com/c-yn/AdaIR)

同一份权重能否处理雾、低光、雨、噪声和运动模糊？我们使用作者发布的 **AdaIR-5D** 在五个完整测试集的 **1,794 对图像**上复测，追查哪些图越修越差。这个 ICLR 2025 论文课程复现项目提供预先保存的复原结果、解码器记录及 **8,970 次固定权重实验**。浏览网页无需安装 PyTorch。

[![Five tasks with one checkpoint](film-cover.jpg)](https://qtfyreg23.github.io/AdaIR-Project/#demo)

## 先选一个想验证的问题

- **一张图到底修好了哪里？** [演示](https://qtfyreg23.github.io/AdaIR-Project/#demo) → 拖动分隔线 → 点 Reference 查看真值 → 展开 Compare crops ＋（对比局部），在大图上移动，对照输入、输出和真值的同一个 128 × 128 区域。
- **哪些图越修越差？** [逐图增益](https://qtfyreg23.github.io/AdaIR-Project/#gains) → 筛选「任一指标下降」的 25 张 → 选 `rain-024`。PSNR 降了 0.90 dB，SSIM 却升了 0.1027。[到失败案例看背景网格](https://qtfyreg23.github.io/AdaIR-Project/#limits)，理解为什么单个指标不够。
- **掩码为空就等于模块没起作用吗？** [切换 128 和 512 尺寸](https://qtfyreg23.github.io/AdaIR-Project/#emptyMask) → [切换关闭掩码与旁路](https://qtfyreg23.github.io/AdaIR-Project/#forensicDash) → [按自然开关状态筛选](https://qtfyreg23.github.io/AdaIR-Project/#force)。去雾平均 PSNR 分别变化 +0.0024 和 +0.4872 dB，两种操作改变的计算路径不同。

## 功能地图与隐藏入口

官网默认英文，右上角点 **中文**，手机先打开菜单找章节。**评测结果**含 05–09，**机理研究**含 10–13，第 10 章下另有 **权重与干预实验** 直达入口。桌面可以悬停、点击或在菜单内用方向键移动，Esc 关闭。顶栏细线表示阅读进度，悬浮上箭头返回顶部。

**标题旁的三角或 ＋ 可以展开。** [架构图](https://qtfyreg23.github.io/AdaIR-Project/#archOverview)和[权重与干预图表](https://qtfyreg23.github.io/AdaIR-Project/#forensicDash)默认展开。[频谱测量表](https://qtfyreg23.github.io/AdaIR-Project/#spectraTable)、[式 1–8](https://qtfyreg23.github.io/AdaIR-Project/#equations)、[半径推导](https://qtfyreg23.github.io/AdaIR-Project/#factors)、[梯度审计](https://qtfyreg23.github.io/AdaIR-Project/#audit)、[五种设置明细](https://qtfyreg23.github.io/AdaIR-Project/#force)默认折叠，点击这里的链接可直接展开。演示下方四张卡片也能跳转到复现结果、自然开启、去雾旁路和论文表 5。

### 01–04 · 看效果、视频和方法

**[01 演示](https://qtfyreg23.github.io/AdaIR-Project/#demo)** · 选任务、缩略图或用 ← / → 切图。Sweep 自动扫动分隔线。滚轮或双指缩放、拖动平移、双击复位，也可用全图、缩放和放大查看按钮，Esc 退出大图。分数对应整图。有同场景记录时可直达实验室，否则入口会带你看同类示例。上方还能展开论文作者与机构。Paper、Official Code、Project Repo、Weights 分别链接论文、作者代码、本组仓库和权重。

**[02 视频](https://qtfyreg23.github.io/AdaIR-Project/#filmTour)** · 点 Watch film 看[无声演示](adair.mp4)，播放器中可开[英文字幕](adair.vtt)，下方可展开文字摘要。点击时间点跳转到 0:00 任务、0:04 效果、0:29 同场景、0:36 掩码阈值、0:43 门控、0:49 低光压力测试或 0:55 复现结果。

**[03 概览](https://qtfyreg23.github.io/AdaIR-Project/#overview)** · 点击统计数字和结论卡片进入实验或下载数据。1,794 对基准图像、重复探针与固定权重干预使用不同分母，详见下方数据索引。

**[04 方法](https://qtfyreg23.github.io/AdaIR-Project/#method)** · [原论文图 1 复测](https://qtfyreg23.github.io/AdaIR-Project/#paper)可切换对数幅度与能量占比。展开式 1–8，选训练裁剪、BSD68、512² 或 GoPro 看张量形状。选六个实测输入之一，播放或单步观察第 3 个 AFLB 的投影、分频、注意力、调制与融合。点击 Inspect this recording 进入该记录的实验室视图。展开录制说明查看显示尺度。[PNG 架构图](assets/architecture-schematic.png)可点开原图，下方两键分别跳转公式和干预图表。

### 05–09 · 评测结果

**[05 基准评测](https://qtfyreg23.github.io/AdaIR-Project/#results)** · 切换 PSNR、SSIM 和 GPU 开销，点击任务可返回该任务演示，展开评测协议与局限可查看计时及精度口径。[论文表 5](https://qtfyreg23.github.io/AdaIR-Project/#sotaContext)可切换五任务平均、单任务和指标。其他模型的分数来自论文，本组独立复测了 AdaIR-5D。

**[06 逐图增益](https://qtfyreg23.github.io/AdaIR-Project/#gains)** · 切换指标，点直方图柱，按数据集、异常或「有对照图」筛选，再用图像列表或箭头逐张看。增益为同一真值下复原分减输入分。1,794 对都有数值。有预览时可一键跳回对应的演示或失败案例。29 个可看图的样本是 25 个演示样本加 4 个异常案例，另 21 个异常只有分数。

**[07 失败案例](https://qtfyreg23.github.io/AdaIR-Project/#limits)** · 点一个去雨或三个去雾样本，比较输入、输出和真值。重点看网格线、楼体暗部等局部细节，再返回增益分布。

**[08 同场景对比](https://qtfyreg23.github.io/AdaIR-Project/#paired)** · 在 24 张共用真值的底图中选一张，联动拖动分隔线，切换残差频谱或参考图，查看下方全组统计。可用的追踪链接能带你看同一内容的加噪和加雨记录。

**[09 压力测试](https://qtfyreg23.github.io/AdaIR-Project/#tests)** · 选 PSNR 或 SSIM、BSD68 场景和七档 σ（0、10、15、25、35、50、75），再进实验室看记录。点击复合退化表行，查看雨、雾、低光叠加噪声。这里的 Δ 比较加噪与未额外加噪的两次模型输出，去雾压力测试只用 100 张。

### 10–14 · 机理研究与资源

**[10 自适应掩码](https://qtfyreg23.github.io/AdaIR-Project/#emptyMask)** · 输入宽高或选预设。计算器按假设系数估算半径，下方表格才是实际开启记录。128² 裁剪得到 16、32、64 三层特征，先整除 128 就得到零，再乘 α 或 β 仍为零。两个半径都为正才能留住频点。

- [权重与干预实验](https://qtfyreg23.github.io/AdaIR-Project/#forensicDash) · 按组筛选 24 个张量，悬停或用键盘聚焦散点和条形看数值。以同次原模型为基准，比较旁路、关闭、强制 2 × 2 和 10 × 10。图表下方还有去雾子组分析。
- 展开[半径推导](https://qtfyreg23.github.io/AdaIR-Project/#factors)看实测系数，展开[梯度审计](https://qtfyreg23.github.io/AdaIR-Project/#audit)区分缺失梯度与零梯度，展开[干预明细](https://qtfyreg23.github.io/AdaIR-Project/#force)切换全体、自然开启和自然关闭。反向探针用随机初始化、γ = 0.1，权重统计来自发布检查点，两者都无法还原训练历史。

**[11 频域实验室](https://qtfyreg23.github.io/AdaIR-Project/#lab)** · 点击玻璃楼的 256、512、768 px 示例，拖动另一个双场景九尺寸滑块。[50 组实测条件](https://qtfyreg23.github.io/AdaIR-Project/#explorer)中依次选实验、场景和档位，拖分隔线或切换参考图。512 px 是这两个场景在采样点上的首次开启尺寸。

**[12 解码器特征](https://qtfyreg23.github.io/AdaIR-Project/#traces)** · 接着第 11 章的记录切换 AFLB 1/2/3 和档位。看中心化频谱、掩码中心 16 × 16、低频和高频引导。可切换花瓶退化与分辨率探针。展开特征说明看显示尺度、完整二值掩码和注意力记录。引导图分别归一化，亮度不可直接横比。

**[13 傅里叶分析](https://qtfyreg23.github.io/AdaIR-Project/#fft)** · 选实测输入，拖频谱、分别调水平和垂直半径或用预设。看 256² 灰度裁剪、低通、带符号高通（放大 3 倍）及重建误差。这里双零半径仍保留均值，模型使用半开切片，定义不同。点查看模型记录返回实测特征。

**[14 引用](https://qtfyreg23.github.io/AdaIR-Project/#citation)** · 一键复制 BibTeX，展开数据、署名与资源区查看来源、掩码与条件记录。下方列出了全部 12 份 CSV。剪贴板权限受限时可直接选中引用文本。

## 主站 14 章之外的四个工具

从首页标题附近的四个快捷入口或[独立工作台](https://qtfyreg23.github.io/AdaIR-Project/explore/index.html)进入。工作台有独立语言开关。「分享视图」复制当前设置，可包含框选区域或演示页码，不包含本机照片或盲测答案。

1. [像素增益图](https://qtfyreg23.github.io/AdaIR-Project/explore/index.html?view=map) · 选图、调透明度、悬停读误差、拖框看同步裁剪。比较最大增益与复原后误差最大区域，再重置。绿表示 RGB 平均绝对误差下降，红表示上升。展开读图说明看 ±1 容差和 64² 分块规则。
2. [盲测](https://qtfyreg23.github.io/AdaIR-Project/explore/index.html?view=blind) · 选输入与复原图，或复原图与真值。每个任务两题，共十轮，选 A、B 或无法判断。揭晓后点任意一张图同步放大 3 倍，跳转增益图、逐题回顾、查看与指标的一致性或重开。个人选择不计入基准评测。
3. [本地 FFT](https://qtfyreg23.github.io/AdaIR-Project/explore/index.html?view=fft) · 拖入本机照片或加载示例。选亮度/R/G/B，调均匀噪声、模糊或 JPEG 压缩强度及方形低通半径。比较频谱和能量，下载 `frequency.png`。本机照片仅在浏览器内处理，无法用该入口运行 AdaIR 复原。
4. [课堂演示](https://qtfyreg23.github.io/AdaIR-Project/explore/index.html?view=talk) · 选 [3 分钟](https://qtfyreg23.github.io/AdaIR-Project/explore/index.html?view=talk&route=3)、[5 分钟](https://qtfyreg23.github.io/AdaIR-Project/explore/index.html?view=talk&route=5)或 [6 分钟](https://qtfyreg23.github.io/AdaIR-Project/explore/index.html?view=talk&route=6)。可计时播放（每页一分钟）、全屏、用 ← / → 或章节列表翻页。图像页支持扫动对比和增益图跳转。[第六页](https://qtfyreg23.github.io/AdaIR-Project/explore/index.html?view=talk&route=6&chapter=5)改为五任务干预表，可直达研究图表。

## 结果与数据索引

基准在 RTX 5050 Laptop GPU 上逐张 FP32 推理，居中裁到 16 的倍数，输出四舍五入到 8 位 RGB，逐张评分后在各测试集内取平均。未先四舍五入时，与论文表 5 的最大绝对差为 Rain100L 的 **0.02223 dB**。

| 数据集 | 对数 | 论文 PSNR | 实测 PSNR (dB) | 实测 SSIM |
|---|---:|---:|---:|---:|
| LOL-v1 | 15 | 23.00 | 23.00 | 0.8441 |
| BSD68 σ = 25 | 68 | 31.35 | 31.34 | 0.8887 |
| Rain100L | 100 | 38.02 | 38.00 | 0.9806 |
| SOTS-Outdoor | 500 | 30.53 | 30.51 | 0.9771 |
| GoPro | 1,111 | 28.12 | 28.12 | 0.8572 |

1,769 对双指标提高。PSNR 降 22 对，SSIM 降 20 对，两项都降 17 对。去雾旁路相对同次原模型使 393/500 张 PSNR 提高，含全部 14 张原评测异常图。**其中 11 张仍低于退化输入。** 另外四个任务平均 PSNR 均下降。固定权重推理无法替代重新训练的消融实验。

| 文件 | 数量及读法 |
|---|---|
| [evaluation.csv](evaluation.csv) · [per-image.csv](per-image.csv) | 5 组均值、1,794 对逐图数据。用任务和图像 ID 共同匹配。 |
| [summary.csv](summary.csv) · [conditions.csv](conditions.csv) · [study/pairs.csv](study/pairs.csv) | 15 组汇总、1,008 条含重复输入的条件记录、24 组同底图。 |
| [masks.csv](masks.csv) · [resolution.csv](resolution.csv) · [attention.csv](attention.csv) | (1,008 + 6) × 3 = 3,042 条掩码，实验室展示 44 + 6 个示例。1,014 次探针中第 3 层开启 48 次，与下方 1,794 对全量统计分开读。另有 2 场景 × 9 尺寸 × 3 层 = 54 条扫描记录，以及 12 条注意力记录。 |
| [spectra.csv](spectra.csv) · [natural-masks.csv](natural-masks.csv) | 5 × 160 个曲线点。5,382 条逐层记录中，三层分别在 0、0、1,236 张图上开启。 |
| [mask-audit.csv](mask-audit.csv) · [interventions.csv](interventions.csv) | 24 个张量与 1,794 × 5 次推理。干预差值使用同批 RTX 4090 原模型作基准，避免混入独立基准评测的跨设备差异。 |

## 本地使用

下载并解压源码包，或按下面前两行克隆。进入含 `index.html` 的目录后执行最后一行。无需构建、无需 GPU。保持终端运行，访问[本地主页](http://127.0.0.1:8100/)或[工作台](http://127.0.0.1:8100/explore/index.html)。按 Ctrl+C 停止。

```sh
git clone https://github.com/qtfyreg23/AdaIR-Project.git
cd AdaIR-Project
python -m http.server 8100 --bind 127.0.0.1
```

请使用 HTTP 访问，避免双击 HTML 导致字幕或画布权限问题。保留所有资源目录。端口被占用时同时修改命令和网址。更新后可强制刷新。若本地视频无法准确跳播，可使用[官网视频](https://qtfyreg23.github.io/AdaIR-Project/#filmTour)或支持字节范围请求的服务器。

### 核验已有结果与浏览器操作

在同一目录另开**第二个终端**。前两项用 Python 3.12 核对已有结果，无需重新推理。浏览器测试需 Node.js 和 Playwright，以下命令按默认端口配置。

```sh
python experiments/export_scores.py --check
python experiments/verify_mask_study.py
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node experiments/check_navigation.cjs
node experiments/check_upgrade.cjs
node explore/check.cjs
```

导航测试默认直接打开本地文件，追加 `--live` 测正式站。最后两项使用本地服务，也可设置环境变量 `SITE` 指定以斜杠结尾的网址。完整测试套件见[环境说明](experiments/README.md#film-and-tests-without-gpu-inference)。

### 重新推理或维护网页

要重新推理，请用独立副本，按[复现实验指南](experiments/README.md)准备官方代码、AdaIR-5D 权重和完整数据集，再运行预处理、评测、掩码干预或影片生成。仓库附有选定图像和数据表，完整数据与权重须另行取得。导出脚本会覆盖部分发布文件。

- [主页](index.html) · [生成模板](experiments/site.html) · [导航](navigation.js) · [语言词条](explore/language.js)。修改共享内容时同步模板。
- [对比器](project.js) · [逐图增益](gains.js) · [原理与掩码](explain.js) · [图表](upgrade.js) · [实验室](lab.js) · [傅里叶分析](fft.js) · [独立工作台](explore/studio.js)。

## 署名与引用

Yuning Cui, Syed Waqas Zamir, Salman Khan, Alois Knoll, Mubarak Shah and Fahad Shahbaz Khan. *AdaIR: Adaptive All-in-One Image Restoration via Frequency Mining and Modulation*. ICLR 2025. [BibTeX](https://qtfyreg23.github.io/AdaIR-Project/#citation) · [Dataset sources](https://github.com/c-yn/AdaIR/blob/main/INSTALL.md)

模型归原作者。本组完成独立评测、补充实验、可视化、影片和交互工具。上游代码与数据图像遵循各自的使用条款。
