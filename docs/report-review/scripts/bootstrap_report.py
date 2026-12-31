"""Independent percentile bootstrap for the course report. Requires NumPy."""
from pathlib import Path
import csv, sys
import numpy as np
root=Path(sys.argv[1]) if len(sys.argv)>1 else Path.cwd()
def read(name):
    with (root/name).open(encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))
pairs=read("per-image.csv")
runs=read("interventions.csv")
def interval(values, counts=None):
    # Reuse identical draws for all columns within each question.
    rng=np.random.default_rng(81)
    a=np.asarray(values,float)
    w=np.ones(len(a)) if counts is None else np.asarray(counts)
    means=[]
    for _ in range(100):
        ids=rng.integers(len(a),size=(100,len(a)))
        means.append(a[ids].sum(axis=1)/w[ids].sum(axis=1)[:,None])
    return np.column_stack((a.sum(axis=0)/w.sum(),np.percentile(np.vstack(means),[2.5,97.5],axis=0).T))
print("NumPy",np.__version__,"seed 81, 10000 replicates. Columns: point, lower, upper")
for task in ("enhance","denoise_25","derain","dehaze","deblur"):
    obs=sorted((r for r in pairs if r["task"]==task),key=lambda r:r["id"])
    print(task,interval([[r["restored_psnr_db"]] for r in obs]))
    if task=="deblur":
        groups={}
        for r in obs:
            groups.setdefault(r["id"].rsplit("-",1)[0],[]).append(float(r["restored_psnr_db"]))
        print("GoPro sequence bootstrap, frame-weighted",len(groups),interval([[sum(g)] for g in groups.values()],[len(g) for g in groups.values()]))
by={(r["id"],r["variant"]):r for r in runs if r["task"]=="dehaze"}
ids=sorted({k[0] for k in by})
assert len(ids)==500
v=[]
for i in ids:
    b,c=by[i,"bypass"],by[i,"closed"]
    x,y=float(b["delta_db"]),float(c["delta_db"])
    v.append([x,y,x-y,float(b["delta_ssim"]),int(x>0)])
print("SOTS bypass-released dB, closed-released dB, bypass-closed dB, bypass-released SSIM, fraction with PSNR gain")
print(interval(v))

groups={}
for i,row in zip(ids,v):
    groups.setdefault(i.split("_")[0],[]).append(row)
print("SOTS filename prefix sensitivity, same columns",len(groups))
print(interval([np.sum(g,axis=0) for g in groups.values()],[len(g) for g in groups.values()]))
