# Reproduction guide

Run commands from the **repository root**. Use a fresh checkout for recomputation. Several exporters replace files at the root that are served by GitHub Pages. The released site already contains the rendered assets. Inference and film creation are optional.

## Local setup

The original run used Windows, Python 3.12.3, PyTorch 2.8.0 with CUDA 12.8 and a GeForce RTX 5050 Laptop GPU. [requirements.txt](requirements.txt) records the experiment environment. The commands below install the main inference dependencies in PowerShell.

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install torch==2.8.0 --index-url https://download.pytorch.org/whl/cu128
python -m pip install einops numpy pillow scikit-image
python experiments/init_workspace.py
git clone https://github.com/c-yn/AdaIR.git third_party/AdaIR
git -C third_party/AdaIR checkout ccb8b98e49614e07badd0641e5163fa7635c2f02
```

Download the five-task checkpoint from the [official release links](https://github.com/c-yn/AdaIR) and save it as `checkpoints/adair5d.ckpt`. Run `python experiments/inference.py` for the single-image test. The default input is the scikit-image astronaut with Gaussian noise at σ = 25. Outputs and timing go to `results/phase1/`.

## Evaluation inputs

Use the [authors’ data guide](https://github.com/c-yn/AdaIR/blob/main/INSTALL.md) and respect the dataset providers’ terms. Either populate the prepared folders below or use [prepare.py](prepare.py) with the raw layout in its source. The optional [GoPro helper](get_gopro.py) uses Windows curl and fixed byte offsets for a specific ZIP. If the archive has changed, supply the prepared files instead.

| Folder under datasets/test | Clean images | Inputs |
| --- | ---: | --- |
| denoise/target | 68 | CBSD68 original JPGs. Noise is generated in code. |
| derain/target | 100 | derain/input |
| enhance/target | 15 | enhance/input |
| dehaze/target | 500 | dehaze/input |
| deblur/target | 1,111 | deblur/input |

Use matching file stems and PNG targets for paired inputs. Preserve dataset filenames for the saved selection and noise seeds. The helpers in [inputs](inputs) include the sample IDs and matched reference manifest. Initialization seeds these and the lab templates without overwriting existing runs.

## Evaluation and trace export

```powershell
python experiments/audit.py
python experiments/benchmark.py enhance denoise_25 derain
python experiments/benchmark.py dehaze --limit 100
python experiments/benchmark.py deblur --limit 10
python experiments/gallery.py
python experiments/verify_phase2.py
python experiments/phase3.py
python experiments/scale_probe.py
python experiments/check_attention.py
python experiments/pack_phase3.py
python experiments/verify_fft.py
python experiments/build_site.py
python experiments/phase8.py
python experiments/scale9.py
```

- The benchmark center-crops to multiples of 16. Subsets use evenly spaced indices in filename order. Use the same input file names to preserve pairing and the CRC32-derived noise seeds.
- The trace exporter reads the official implementation’s FFT intermediates. The packer checks for 1,014 runs, 3,042 masks and 50 interactive conditions. The FFT check also requires Node.js.
- The site builder uses [site.html](site.html) and the generated lab. Edit this template when changing the generated page. The CSS, interaction scripts and diagram in the checkout are also source inputs.
- The paired study checks the reference pixels and deduplicates 25 matches into 24 clean scenes. Its six instrumented replays and the separate 18-run resolution sweep check existing saved images. Recomputing on another numerical backend may affect exact pixel comparisons.
- The inference scripts reuse cached records. Keep results from different checkpoints and dataset revisions in separate working copies.

## Mask audit, interventions and Fig. 1

These scripts test whether the adaptive low-frequency mask ever opens. Run them after the evaluation above.

```powershell
python experiments/mask_audit.py
python experiments/mask_interventions.py
python experiments/fig1_spectra.py
```

- [mask_audit.py](mask_audit.py) runs one training step of the official model on a 128 × 128 patch and lists every parameter without a gradient. It then compares those tensors in the released weights with PyTorch’s default initialization and summarizes α and β from `masks.csv`. It writes `mask-audit.csv` and `audit.js`.
- [mask_interventions.py](mask_interventions.py) reruns the benchmark inputs with five mask variants: the released code, a mask forced shut, 2 × 2 and 10 × 10 bands forced open, and each block’s attention term removed. It writes `interventions.csv` and `interventions.js`. It uses CUDA, then Apple MPS, then the CPU.
- [fig1_spectra.py](fig1_spectra.py) repeats the measurement behind the paper’s Fig. 1 on the saved pairs in `results/phase2`. It writes `spectra.csv`, `spectra.js` and the five thumbnails in `spectra/`.
- [weights.py](weights.py) loads `checkpoints/adair5d.ckpt` when it exists. Otherwise it reads `checkpoints/adair-5d-f32.gguf`, an F32 GGUF copy of the same tensors from [cstr/adair-GGUF](https://huggingface.co/cstr/adair-GGUF) (SHA-256 `56840ae2…cfd9189`). That copy needs `pip install gguf`. We checked it against the CUDA records: 90 recorded α and β values agree within 3.6 × 10⁻⁷, and per-image PSNR on LOL-v1 within 0.005 dB.
- Without `results/phase2`, the scripts read `datasets/test` in the benchmark layout. Inputs, crops, subsets and noise seeds match the benchmark.

## Film and tests without GPU inference

The film uses the checked-in images, gate weights and resolution CSV. Rendering uses Windows Segoe UI and FFmpeg from the Windows imageio-ffmpeg wheel. The preview mode writes stills to `results/phase9` and refreshes the cover. Omit `--proof` to render the full MP4.

```powershell
python -m pip install pillow
python -m pip install --target results/phase9/tools imageio-ffmpeg==0.6.0
python experiments/film9.py --proof
```

Browser checks use Node.js, Playwright, Sharp and Microsoft Edge. The local test opens the checked-in index directly. The two remote tests contact the published site. Change the Edge executable path in the scripts if your installation differs.

```powershell
npm install --no-save --package-lock=false playwright sharp
node experiments/check_site.cjs
node experiments/check_site.cjs --live
node experiments/review9.cjs
```

The original paper, model code, full datasets and weights are external dependencies. The course report and administrative submission files are outside this public repository.
