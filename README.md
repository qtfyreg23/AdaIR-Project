# AdaIR — Adaptive All-in-One Image Restoration

**[Open the interactive project page](https://qtfyreg23.github.io/AdaIR-Project/)** · [Watch the 60-second film](https://qtfyreg23.github.io/AdaIR-Project/#filmTour) · [Paper](https://arxiv.org/abs/2403.14614) · [Official model and weights](https://github.com/c-yn/AdaIR)

[![Five restoration tasks demonstrated with the same checkpoint](film-cover.jpg)](https://qtfyreg23.github.io/AdaIR-Project/#filmTour)

This is an independent course reproduction of **Cui et al., ICLR 2025**. We used the authors’ AdaIR-5D checkpoint to study how one network handles haze, low light, rain, noise and motion blur. We recorded intermediate features and tested where restoration fails.

## Explore the experiments

- [Compare restored images](https://qtfyreg23.github.io/AdaIR-Project/#demo) — drag the divider, pinch or scroll to zoom, and inspect matching crops against the clean target.
- [Read the paper step by step](https://qtfyreg23.github.io/AdaIR-Project/#paper) — see the paper’s Fig. 1 measured again on our pairs, then follow Equations 1–8 with tensor shapes for a training patch or a test image.
- [Follow the signal](https://qtfyreg23.github.io/AdaIR-Project/#method) — step through six recorded inputs, the frequency split and the spatial and channel gates in decoder block 3.
- [Inspect individual gains](https://qtfyreg23.github.io/AdaIR-Project/#gains) — switch between PSNR and SSIM, select a histogram bar or browse individual images by test set, score drop or available comparison.
- [Inspect four failure cases](https://qtfyreg23.github.io/AdaIR-Project/#limits) — compare the input, restoration and clean target for four of the 25 images with a score drop.
- [Compare matched scenes](https://qtfyreg23.github.io/AdaIR-Project/#paired) — inspect rain and noise on 24 identical clean targets, with synchronized dividers and residual spectra.
- [Stress-test the model](https://qtfyreg23.github.io/AdaIR-Project/#tests) — compare seven noise levels and mixed degradations.
- [Find out when the mask opens](https://qtfyreg23.github.io/AdaIR-Project/#emptyMask) — try the radius calculator, the gradient audit, the weight statistics and inference-only interventions.
- [Launch the 4-view Interactive Studio](https://qtfyreg23.github.io/AdaIR-Project/explore/index.html) — pixel-level ΔMAE gain maps, 10-round A/B blind tests, on-device local FFT and 3/5/6-minute classroom presentation decks.
- [Explore the frequency lab](https://qtfyreg23.github.io/AdaIR-Project/#lab) — inspect the learned masks or try a separate [browser FFT](https://qtfyreg23.github.io/AdaIR-Project/#fft). The sliders change a grayscale signal experiment. Model predictions are precomputed.

## Results

We evaluated 1,794 pairs on an NVIDIA GeForce RTX 5050 Laptop GPU in FP32, one image at a time. Scores are arithmetic means over saved 8-bit RGB predictions. The published values come from [Table 5](https://arxiv.org/pdf/2403.14614#page=12).

| Dataset | Evaluated | Paper PSNR (dB) | Our PSNR (dB) | Our SSIM |
| --- | ---: | ---: | ---: | ---: |
| LOL-v1 | 15 / 15 | 23.00 | 23.00 | 0.8441 |
| BSD68, σ = 25 | 68 / 68 | 31.35 | 31.34 | 0.8887 |
| Rain100L | 100 / 100 | 38.02 | 38.00 | 0.9806 |
| SOTS-Outdoor | 500 / 500 | 30.53 | 30.51 | 0.9771 |
| GoPro | 1,111 / 1,111 | 28.12 | 28.12 | 0.8572 |

Across all five complete test sets, the largest mean PSNR gap from Table 5 was approximately 0.02 dB. The 25 examples in the viewer were selected separately for inspection.

### Which images lost quality?

Both scores rose on 1,769 of 1,794 pairs. Of the 25 images with at least one drop, 22 lost PSNR, 20 lost SSIM and 17 lost both. For example, on Rain100L `rain-024`, PSNR fell by 0.90 dB while SSIM rose by 0.1027. We compare the restored and degraded images against the same clean target and count changes before rounding.

In Results, **Either score fell** lists all 25 drops. **With image comparisons** lists the 25 demo scenes and four illustrated drops. The other 21 drops have scores only.

### When does AdaIR’s adaptive frequency mask open?

The [released implementation](https://github.com/c-yn/AdaIR/blob/ccb8b98e49614e07badd0641e5163fa7635c2f02/net/model.py#L297-L325) first divides the **feature** height and width by 128 using integer division. It multiplies the results by predicted factors α and β and truncates again. Both radii must be positive to retain any bins.

- **Training crop.** For a 128 × 128 crop, the three feature sizes are 16, 32 and 64. Each mask is necessarily empty. Integer indexing disconnects the mask generator from the loss along this path. A larger crop can open the mask while leaving that gradient path broken.
- **Test images.** We ran the mask generator independently on [all 1,794 benchmark inputs](natural-masks.csv). The first two masks stayed empty. Block 3 kept four bins on 125 of 500 SOTS-Outdoor images and eight bins on all 1,111 GoPro frames. It kept none on LOL-v1, BSD68 or Rain100L.
- **Inference.** [Compare five settings](https://qtfyreg23.github.io/AdaIR-Project/#force) across 8,970 runs with fixed weights. Closing the mask changed all 1,236 naturally open outputs. The 558 naturally closed outputs stayed identical down to every 8-bit RGB value. The paper's Table 7 studies variants trained separately.

For naturally open inputs, closing the mask sometimes helped and sometimes hurt. Differences below use the released prediction for the same image on the same GPU.

| Dataset | Naturally open | Higher / lower PSNR after closure | Mean ΔPSNR (dB) | Mean ΔSSIM |
| --- | ---: | ---: | ---: | ---: |
| SOTS-Outdoor | 125 | 81 / 44 | +0.00971 | +0.0000274 |
| GoPro | 1,111 | 458 / 653 | −0.00298 | −0.0000879 |

[Try the mask calculator](https://qtfyreg23.github.io/AdaIR-Project/#emptyMask) · [Read the gradient and checkpoint checks](https://qtfyreg23.github.io/AdaIR-Project/#audit) · [Reproduce the study](experiments/README.md#frequency-mask-study)

**What changed with resolution?** Across 1,014 instrumented runs, the first two decoder blocks always had empty low-frequency masks. In block 3, 48 masks were nonempty. In a separate [nine-size sweep](https://qtfyreg23.github.io/AdaIR-Project/#denseProbe), both scenes first retained four bins at 512 px. This observation is limited to the tested inputs and checkpoint.

[Per-image scores](per-image.csv) · [Evaluation summary](evaluation.csv) · [Matched pairs](study/pairs.csv) · [Mask records](masks.csv) · [Attention checks](attention.csv) · [Resolution sweep](resolution.csv) · [Stress tests](summary.csv) · [Natural masks](natural-masks.csv) · [Mask interventions](interventions.csv) · [Weight statistics](mask-audit.csv) · [Fig. 1 curves](spectra.csv)

## Run locally

Clone the full repository and open [index.html](index.html). The static viewer needs no model weights, GPU or build step. To serve it over HTTP, run the following commands and visit [localhost:8000](http://localhost:8000/).

```sh
git clone https://github.com/qtfyreg23/AdaIR-Project.git
cd AdaIR-Project
python -m http.server 8000 --bind 127.0.0.1
```

## Source map

| Files | Purpose |
| --- | --- |
| [index.html](index.html), [site.css](site.css), [project.js](project.js) | Page layout, viewer, metrics and navigation |
| [upgrade.css](upgrade.css), [upgrade.js](upgrade.js), [adair.vtt](adair.vtt) | Reviewer TL;DR bar, Table 5 SOTA context, interactive 24-tensor/8,970-run forensic charts and film captions |
| [explore/](explore/) | Four-view Interactive Studio (Gain map, Blind test, Local FFT, Present) and bilingual toggle |
| [gains.js](gains.js), [gains.css](gains.css), [scores.js](scores.js) | Per-image histograms, image inspector and offline scores from [per-image.csv](per-image.csv) |
| [insights.js](insights.js), [studio.js](studio.js), [visuals.js](visuals.js) | Paper comparisons, recorded animation, shared scenes and canvas effects |
| [fft.js](fft.js), [lab.js](lab.js), [tour.js](tour.js) | Fourier transform, trace viewer, resolution plot and film chapters |
| [explain.js](explain.js), [explain.css](explain.css), [spectra.js](spectra.js), [audit.js](audit.js), [natural-masks.js](natural-masks.js), [interventions.js](interventions.js), [spectra](spectra) | Offline equation walkthrough, Fig. 1 reproduction and mask interventions |
| [assets](assets), [trace](trace), [study](study), [limits](limits) | Saved images, model recordings, paired data and failure cases |
| [architecture.drawio](architecture.drawio), [architecture.svg](architecture.svg), [adair.mp4](adair.mp4) | Editable diagram, web figure and original silent film |
| [experiments](experiments) | Dataset preparation, inference, analysis, page export, film rendering and browser tests |

For installation, inputs, execution order and verification, see the **[reproduction guide](experiments/README.md)**. The repository includes our code and selected outputs. Obtain the official model, checkpoint and complete datasets separately from their providers.

## Attribution

Yuning Cui, Syed Waqas Zamir, Salman Khan, Alois Knoll, Mubarak Shah and Fahad Shahbaz Khan. *AdaIR: Adaptive All-in-One Image Restoration via Frequency Mining and Modulation*. ICLR 2025.

The original authors developed AdaIR. Our contributions are the independent evaluation, supplementary experiments, feature visualizations, diagram, film and interactive page. Dataset imagery and upstream software remain subject to their respective terms. See the [authors’ dataset guide](https://github.com/c-yn/AdaIR/blob/main/INSTALL.md) and [BibTeX entry](https://qtfyreg23.github.io/AdaIR-Project/#citation).
