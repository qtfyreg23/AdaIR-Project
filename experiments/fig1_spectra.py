"""Repeat the measurement behind the paper's Fig. 1 on our own degraded and clean pairs.

Residual r = clean - degraded in [0, 1], per RGB channel. F = fftshift(fft2(r)), unnormalized.
For a fraction t of each axis, the centered band covers rows [H/2 - a, H/2 + a) and columns
[W/2 - b, W/2 + b), with a = round(tH/2) and b = round(tW/2). This is the paper's square of side tH
after resizing every spectrum to 320 x 320, measured without resampling.
curve   mean of log|F| inside the band, as plotted in Fig. 1
energy  share of sum |F|^2 inside the band
Pairs come from results/phase2 (all benchmark pairs), then datasets/test, then the showcase assets.
"""
import csv, json, statistics
import numpy as np
from PIL import Image
from weights import ROOT, read
from mask_interventions import pairs, png
TASKS=['enhance','dehaze','derain','deblur','denoise_25']
PICKS=json.loads((ROOT/'experiments/inputs/selection.json').read_text())
STEPS=160
T=np.arange(1,STEPS+1)/STEPS

def collect(task):
    saved=sorted((ROOT/'results/phase2'/task).glob('*/target.png'))
    if saved:return 'benchmark',[(p.parent.name,png(p.parent/'input.png'),png(p)) for p in saved]
    return pairs(task)

def profile(src,gt):
    r=(gt.astype(np.float64)-src.astype(np.float64))/255
    F=np.fft.fftshift(np.fft.fft2(r,axes=(0,1)),axes=(0,1))
    amp=np.abs(F)
    logamp=np.log(np.maximum(amp,1e-8)).mean(2)
    power=(amp**2).sum(2)
    h,w=power.shape
    # Cumulative sums make every centered band an O(1) lookup.
    S=np.pad(power.cumsum(0).cumsum(1),((1,0),(1,0)))
    L=np.pad(logamp.cumsum(0).cumsum(1),((1,0),(1,0)))
    box=lambda A,y0,y1,x0,x1:A[y1,x1]-A[y0,x1]-A[y1,x0]+A[y0,x0]
    curve,energy=[],[]
    for t in T:
        a,b=max(1,round(t*h/2)),max(1,round(t*w/2))
        y0,y1,x0,x1=h//2-a,min(h,h//2+a),w//2-b,min(w,w//2+b)
        curve.append(box(L,y0,y1,x0,x1)/((y1-y0)*(x1-x0)))
        energy.append(box(S,y0,y1,x0,x1)/S[-1,-1])
    return np.array(curve),np.array(energy),logamp

def thumbnail(task,logamp):
    # Display only: log magnitude, 320 x 320, scaled between the 1st and 99.9th percentiles.
    lo,hi=np.percentile(logamp,[1,99.9])
    v=np.clip((logamp-lo)/(hi-lo),0,1)
    im=Image.fromarray(np.uint8(v*255)).resize((320,320),Image.Resampling.BILINEAR)
    palette=np.stack([np.interp(np.arange(256),[0,70,140,200,255],c) for c in ([4,18,0,128,236],[12,58,140,232,255],[20,92,132,206,248])],1)
    Image.fromarray(palette[np.array(im)].astype(np.uint8)).save(ROOT/'spectra'/f'{task}.webp',quality=88)

def main():
    (ROOT/'spectra').mkdir(exist_ok=True)
    out,rows=dict(t=[round(float(t),5) for t in T],tasks={}),[]
    for task in TASKS:
        source,data=collect(task)
        if not data:
            print('skip',task);continue
        curves,energies=[],[]
        example=next((id for id,_,_ in data if id in PICKS.get(task,[])[:1]),data[0][0])
        for id,src,gt in data:
            c,e,logamp=profile(src,gt)
            curves.append(c);energies.append(e)
            if id==example:thumbnail(task,logamp)
        C,E=np.mean(curves,0),np.mean(energies,0)
        half=[float(T[np.argmax(e>=.5)]) for e in energies]
        out['tasks'][task]=dict(source=source,n=len(data),example=example,curve=[round(float(v),4) for v in C],
            energy=[round(float(v),5) for v in E],half_energy=statistics.median(half))
        for t,c,e in zip(T,C,E):rows.append(dict(task=task,source=source,n=len(data),t=round(float(t),5),mean_log_amplitude=float(c),energy_share=float(e)))
        print(task.ljust(11),source.ljust(9),len(data),'images  curve',round(C[0],2),'->',round(C[-1],2),' half the energy within t =',out['tasks'][task]['half_energy'])
    ref=out['tasks'].get('denoise_25')
    for task,d in out['tasks'].items():
        if ref and task!='denoise_25':
            below=[i for i,(a,b) in enumerate(zip(d['curve'],ref['curve'])) if a<b]
            d['crosses_noise']=out['t'][below[0]] if below else None
            print(task,'falls below the noise curve at t =',d['crosses_noise'])
    with (ROOT/'spectra.csv').open('w',newline='',encoding='utf-8') as f:
        w=csv.DictWriter(f,fieldnames=rows[0].keys())
        w.writeheader();w.writerows(rows)
    (ROOT/'spectra.js').write_text('const SPECTRA='+json.dumps(out,separators=(',',':'))+';\n',encoding='utf-8')

if __name__=='__main__':main()
