# AdaIR · Interactive image restoration lab

[**Open the project**](https://qtfyreg23.github.io/AdaIR-Project/) · [中文操作指南](README.zh-CN.md) · [60-second film](https://qtfyreg23.github.io/AdaIR-Project/#filmTour) · [Six-minute presentation](https://qtfyreg23.github.io/AdaIR-Project/explore/index.html?view=talk&route=6) · [Paper](https://arxiv.org/abs/2403.14614) · [Authors’ code & weights](https://github.com/c-yn/AdaIR)

Can one checkpoint handle haze, darkness, rain, noise and motion blur? We evaluated the authors’ **AdaIR-5D** on **1,794 pairs across five complete test sets** and investigated when restoration hurts. This independent ICLR 2025 course reproduction includes saved predictions, decoder traces and **8,970 fixed-weight runs**. You can explore everything below in a browser without installing PyTorch.

[![Five tasks with one checkpoint](film-cover.jpg)](https://qtfyreg23.github.io/AdaIR-Project/#demo)

## Start with a question

- **What changed in one image?** [Demo](https://qtfyreg23.github.io/AdaIR-Project/#demo) → drag the divider → **Reference** → **Compare crops ＋**. Move over the image to inspect the same 128 × 128 pixels in the input, output and target.
- **Where does the model fail?** [Per-image gains](https://qtfyreg23.github.io/AdaIR-Project/#gains) → **Either score fell (25)** → select `rain-024`. PSNR fell 0.90 dB while SSIM rose 0.1027. [Inspect the grid lines](https://qtfyreg23.github.io/AdaIR-Project/#limits) to see why one metric alone is misleading.
- **Does an empty mask disable the block?** [Try 128 and 512](https://qtfyreg23.github.io/AdaIR-Project/#emptyMask) → [switch between closed and bypass](https://qtfyreg23.github.io/AdaIR-Project/#forensicDash) → [filter by natural mask state](https://qtfyreg23.github.io/AdaIR-Project/#force). On SOTS, closing the mask changes mean PSNR by +0.0024 dB. Bypassing the attention branch changes it by +0.4872 dB. The two switches test different mechanisms.

## Find every control

The page starts in English. Use **中文** in the header to switch languages. On phones, open the menu first. **Results** groups 05–09. **Research** groups 10–13 and has a shortcut to **Weights and interventions** under 10. On desktop use hover, click or arrow keys in a menu and Esc to dismiss. The bar tracks reading progress. The floating arrow returns to the top.

**Look for a triangle or ＋ beside a heading.** The [architecture](https://qtfyreg23.github.io/AdaIR-Project/#archOverview) and [intervention dashboard](https://qtfyreg23.github.io/AdaIR-Project/#forensicDash) start expanded. The [spectral table](https://qtfyreg23.github.io/AdaIR-Project/#spectraTable), [equations](https://qtfyreg23.github.io/AdaIR-Project/#equations), [radius derivation](https://qtfyreg23.github.io/AdaIR-Project/#factors), [gradient audit](https://qtfyreg23.github.io/AdaIR-Project/#audit) and [five-setting table](https://qtfyreg23.github.io/AdaIR-Project/#force) start collapsed. These links open the corresponding panels. The four cards below the demo jump to results, natural masks, bypass and Table 5.

### 01–04 · Images, film and method

**[01 Demo](https://qtfyreg23.github.io/AdaIR-Project/#demo)** · Pick a task and thumbnail or use ← / →. Sweep animates the divider. Scroll or pinch to zoom, drag to pan, double-click to reset. Try Full image, zoom controls and expanded view (Esc to exit). Scores refer to the full image. Follow the lab link for a matching recording where available, otherwise a related example. Expand **Paper authors & affiliations** above the viewer. Use Paper, Official Code, Project Repo and Weights to distinguish the upstream resources from our project.

**[02 Film](https://qtfyreg23.github.io/AdaIR-Project/#filmTour)** · Watch film opens the silent [MP4](adair.mp4). Enable [English captions](adair.vtt) in the video player or expand the written summary. Jump to 0:00 tasks, 0:04 outputs, 0:29 matched scene, 0:36 mask threshold, 0:43 gates, 0:49 low light or 0:55 benchmark.

**[03 Overview](https://qtfyreg23.github.io/AdaIR-Project/#overview)** · Use the counts and finding cards as links. The 1,794 benchmark pairs, repeated probes and fixed-weight interventions have different denominators (see the data guide below).

**[04 Method](https://qtfyreg23.github.io/AdaIR-Project/#method)** · Switch [Fig. 1](https://qtfyreg23.github.io/AdaIR-Project/#paper) between log amplitude and energy share. In Equations 1–8 choose a training patch, BSD68, 512² or GoPro to see tensor shapes. Pick one of six recordings, play or step through Project → Split → Attend → Modulate → Fuse in block 3. Select **Inspect this recording** to follow it into the lab. Expand **How the walkthrough was recorded** for display scales. Click the [architecture PNG](assets/architecture-schematic.png) for full resolution. The two buttons under it return to the equations or jump to the charts.

### 05–09 · Results

**[05 Benchmark](https://qtfyreg23.github.io/AdaIR-Project/#results)** · Toggle PSNR, SSIM and GPU cost. Select a task to reopen its demo. Expand **Evaluation protocol and limitations**. In [Table 5](https://qtfyreg23.github.io/AdaIR-Project/#sotaContext), select an average or one task and change the metric. Competitor numbers come from the paper. Only AdaIR-5D was independently evaluated here.

**[06 Per-image gains](https://qtfyreg23.github.io/AdaIR-Project/#gains)** · Choose PSNR or SSIM, select a histogram bin, filter by dataset, drops or **With image comparisons**, then use the image list or arrows. Gain = restored score − input score against the same reference. All 1,794 have scores. Use the preview link to reopen a demo or failure case. The 29 previews are 25 curated demos plus four drops. The other 21 drops have scores only.

**[07 Failure cases](https://qtfyreg23.github.io/AdaIR-Project/#limits)** · Select the rain example or one of three hazy scenes. Compare input, output and reference, then go back to the distribution. Look at details rather than overall brightness.

**[08 Paired scenes](https://qtfyreg23.github.io/AdaIR-Project/#paired)** · Select one of 24 shared clean targets. Drag the synchronized divider, toggle **Residual FFT** or **Reference**, and inspect the aggregate table. Use the trace links on supported scenes to follow the same content under noise and rain.

**[09 Stress tests](https://qtfyreg23.github.io/AdaIR-Project/#tests)** · Toggle PSNR/SSIM, choose a BSD68 scene and σ ∈ {0, 10, 15, 25, 35, 50, 75}. Inspect it in the lab. Select a mixed-degradation row to add noise to rain, haze or low light. Here Δ compares outputs with and without extra noise. The haze stress subset contains 100 images.

### 10–14 · Research and resources

**[10 Adaptive masks](https://qtfyreg23.github.io/AdaIR-Project/#emptyMask)** · Enter width and height or try a preset. The calculator estimates radii using assumed factors. The table below counts actual openings. With a 128² crop the feature sizes are 16, 32 and 64. Integer division by 128 gives zero before multiplication by α or β. Both radii must be positive for a nonempty mask.

- [Weights and interventions](https://qtfyreg23.github.io/AdaIR-Project/#forensicDash) · Filter 24 tensors by group and hover or focus points and bars for exact values. Compare bypass, closed, open-1 (2 × 2) and open-5 (10 × 10) with released weights. Scroll below the plots for the SOTS subgroups.
- Open [Factors](https://qtfyreg23.github.io/AdaIR-Project/#factors) for the radius calculation, [Audit](https://qtfyreg23.github.io/AdaIR-Project/#audit) to distinguish missing from zero gradients, and [Interventions](https://qtfyreg23.github.io/AdaIR-Project/#force) to switch between all, naturally open and naturally closed images. Gradient probes used random initialization with γ = 0.1. Checkpoint statistics describe released weights. Neither reconstructs training history.

**[11 Frequency Lab](https://qtfyreg23.github.io/AdaIR-Project/#lab)** · Click 256, 512 or 768 px for the towers. Drag the separate nine-size, two-scene chart. In [Explore 50 recorded conditions](https://qtfyreg23.github.io/AdaIR-Project/#explorer), choose experiment → scene → level. Drag the image divider and switch to the reference. The 512 px transition applies to these sampled scenes.

**[12 Decoder features](https://qtfyreg23.github.io/AdaIR-Project/#traces)** · Compare AFLB 1/2/3 and levels for the selected recording. Inspect the centered spectrum, mask center (16 × 16), low and high guides. Try the vase shortcut and resolution probe. Expand **How to read these features** for scaling, the full binary mask and attention measurements. Guide brightness is normalized separately.

**[13 Fourier analysis](https://qtfyreg23.github.io/AdaIR-Project/#fft)** · Select a recorded input. Drag the spectrum, adjust the horizontal and vertical radii independently or try the presets. Read the 256² grayscale crop, low pass, signed high pass (3×) and reconstruction check. At zero radii this symmetric demo keeps the mean. The model uses different half-open bounds. Use **View model trace** to return to measured features.

**[14 Citation](https://qtfyreg23.github.io/AdaIR-Project/#citation)** · Copy BibTeX. Expand **Data, credits and resources** for attribution, mask records and experiment scores. The complete 12-file index is below. If clipboard permission is denied, select the citation text manually.

## Four tools outside the 14 chapters

Use the four shortcuts near the title or [open the studio](https://qtfyreg23.github.io/AdaIR-Project/explore/index.html). Its language switch is separate. **Share view** copies settings, including a selected map region or presentation chapter. Your local photo and blind-test answers stay out of the link.

1. [Gain map](https://qtfyreg23.github.io/AdaIR-Project/explore/index.html?view=map) · Choose a sample, change opacity, hover for RGB errors and drag a rectangle for matched crops. Compare **Biggest gain** with **Highest error tile** and reset. Green means lower MAE, red higher. Expand **Reading the map** for the ±1 tolerance and 64² tile search.
2. [Blind test](https://qtfyreg23.github.io/AdaIR-Project/explore/index.html?view=blind) · Choose input vs restored or restored vs reference. Pick A, B or Can't tell over ten rounds, two per task. After the reveal, click either image for linked 3× zoom. Open the gain map, review individual rounds and metric agreement, or restart. Votes do not affect metrics.
3. [Local FFT](https://qtfyreg23.github.io/AdaIR-Project/explore/index.html?view=fft) · Drop a photo or load the example. Choose luma/R/G/B, uniform noise, blur or JPEG, strength and square low-pass radius. Compare spectra and energy, then save `frequency.png`. Processing stays in the browser. Personal photos are never passed to AdaIR.
4. [Present](https://qtfyreg23.github.io/AdaIR-Project/explore/index.html?view=talk) · Choose [3](https://qtfyreg23.github.io/AdaIR-Project/explore/index.html?view=talk&route=3), [5](https://qtfyreg23.github.io/AdaIR-Project/explore/index.html?view=talk&route=5) or [6 minutes](https://qtfyreg23.github.io/AdaIR-Project/explore/index.html?view=talk&route=6). Start timed playback (one minute per slide), use full screen, ← / → or the chapter list. Sweep the divider or open the sample map. [Slide 6](https://qtfyreg23.github.io/AdaIR-Project/explore/index.html?view=talk&route=6&chapter=5) replaces the wipe with a five-task intervention table and links to the dashboard.

## Results and data

We center-cropped to multiples of 16, ran FP32 one image at a time on an RTX 5050 Laptop GPU, rounded to 8-bit RGB and averaged image-level metrics per dataset. The largest absolute gap to the paper’s Table 5 was **0.02223 dB** on Rain100L before display rounding.

| Dataset | Pairs | Paper PSNR | Our PSNR (dB) | Our SSIM |
|---|---:|---:|---:|---:|
| LOL-v1 | 15 | 23.00 | 23.00 | 0.8441 |
| BSD68 σ = 25 | 68 | 31.35 | 31.34 | 0.8887 |
| Rain100L | 100 | 38.02 | 38.00 | 0.9806 |
| SOTS-Outdoor | 500 | 30.53 | 30.51 | 0.9771 |
| GoPro | 1,111 | 28.12 | 28.12 | 0.8572 |

Both metrics rose on 1,769 pairs. PSNR fell on 22, SSIM on 20 and both on 17. Bypass improved PSNR over the same-run model on 393/500 SOTS images, including all 14 with a drop in either baseline metric. **11 of those 14 still scored below the input.** The other four tasks lost mean PSNR. Fixed-weight inference does not replicate retraining ablations.

| Files | Coverage and interpretation |
|---|---|
| [evaluation.csv](evaluation.csv) · [per-image.csv](per-image.csv) | 5 task means and 1,794 pairs. Join image data by task **and** id. |
| [summary.csv](summary.csv) · [conditions.csv](conditions.csv) · [study/pairs.csv](study/pairs.csv) | 15 groups, 1,008 conditions with repeated inputs, 24 matched clean scenes. |
| [masks.csv](masks.csv) · [resolution.csv](resolution.csv) · [attention.csv](attention.csv) | (1,008 + 6) × 3 = 3,042 masks. The lab shows 44 + 6 examples. Block 3 opened in 48 of these 1,014 runs. Compare this with the separate 1,794-pair study below. Separately, 2 scenes × 9 sizes × 3 blocks = 54 rows, plus 12 attention records. |
| [spectra.csv](spectra.csv) · [natural-masks.csv](natural-masks.csv) | 5 × 160 curve points. Across 5,382 stage records, blocks 1/2/3 opened on 0/0/1,236 images. |
| [mask-audit.csv](mask-audit.csv) · [interventions.csv](interventions.csv) | 24 tensors and 1,794 × 5 runs. Compare each variant with its own RTX 4090 released baseline, not the separate benchmark scores. |

## Run locally

Download and extract the source ZIP, or clone below. Run the server from the directory containing `index.html`. No build step or GPU is required. Keep the terminal open and visit [the homepage](http://127.0.0.1:8100/) or [the studio](http://127.0.0.1:8100/explore/index.html). Stop with Ctrl+C.

```sh
git clone https://github.com/qtfyreg23/AdaIR-Project.git
cd AdaIR-Project
python -m http.server 8100 --bind 127.0.0.1
```

Use HTTP instead of double-clicking HTML for captions and canvas access. Keep all asset directories together. If port 8100 is busy, change both the command and URL. After an update, hard-refresh the page. For reliable film seeking use [the hosted film](https://qtfyreg23.github.io/AdaIR-Project/#filmTour) or a server supporting byte ranges.

### Verify saved results and browser behavior

Open a **second terminal** in the same folder. The first two checks use Python 3.12 without GPU inference. For browser tests use Node.js and Playwright. Run these commands at the default port above.

```sh
python experiments/export_scores.py --check
python experiments/verify_mask_study.py
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node experiments/check_navigation.cjs
node experiments/check_upgrade.cjs
node explore/check.cjs
```

Navigation checks open local HTML by default. The last two checks use the running server and accept a `SITE` environment variable with a trailing slash. Use `--live` for the navigation check on the published site. For the larger test suite, see the [test setup](experiments/README.md#film-and-tests-without-gpu-inference).

### Reproduce model outputs or edit the site

Use a separate checkout and the [reproduction guide](experiments/README.md) for the upstream checkout, AdaIR-5D checkpoint, datasets, preprocessing, benchmark, mask interventions and film rendering. The repository includes selected imagery and score tables. You must obtain the full datasets and weights separately. Export scripts can overwrite published files.

- [Homepage](index.html) · [generation template](experiments/site.html) · [navigation](navigation.js) · [language strings](explore/language.js). Keep shared markup in sync.
- [Viewer](project.js) · [gains](gains.js) · [method & masks](explain.js) · [charts](upgrade.js) · [lab](lab.js) · [FFT](fft.js) · [studio](explore/studio.js).

## Attribution

Yuning Cui, Syed Waqas Zamir, Salman Khan, Alois Knoll, Mubarak Shah and Fahad Shahbaz Khan. *AdaIR: Adaptive All-in-One Image Restoration via Frequency Mining and Modulation*. ICLR 2025. [BibTeX](https://qtfyreg23.github.io/AdaIR-Project/#citation) · [Dataset sources](https://github.com/c-yn/AdaIR/blob/main/INSTALL.md)

The authors developed the model. Our group contributed independent evaluation, supplementary experiments, visualizations, film and interactive tools. Upstream code and dataset imagery retain their respective terms.
