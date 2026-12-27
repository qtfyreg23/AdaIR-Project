"""Inference-only interventions on the AFLB low-frequency mask.

released  the unmodified official code: radii floor(floor(H/128) * alpha) and floor(floor(W/128) * beta)
closed    every mask empty, as on every 128 x 128 training patch
open-1    a centered 2 x 2 band in all three blocks
open-5    a centered 10 x 10 band, the side used by the paper's fixed-mask ablation (Table 7)
bypass    each AFLB returns y * para2, dropping its attention term
Inputs follow benchmark.py. Missing test sets are skipped. Writes interventions.csv and interventions.js.
"""
import argparse, csv, json, statistics, sys, time, zlib
from weights import ROOT, FreModule, load, read, np, torch
from skimage import metrics
VARIANTS={'released':None,'closed':0,'open-1':1,'open-5':5,'bypass':None}
LIMITS=dict(dehaze=100,deblur=10)
official_fft,official_forward=FreModule.fft,FreModule.forward
radius,stats=None,[]

def fft(self,x,n=128):
    x=self.conv1(x)
    h,w=x.shape[-2:]
    mask=torch.zeros_like(x)
    r=min(radius,h//2,w//2)
    if r:mask[:,:,h//2-r:h//2+r,w//2-r:w//2+r]=1
    f=self.shift(torch.fft.fft2(x,norm='forward',dim=(-2,-1)))
    note(f,mask)
    high=torch.fft.ifft2(self.unshift(f*(1-mask)),norm='forward',dim=(-2,-1)).abs()
    low=torch.fft.ifft2(self.unshift(f*mask),norm='forward',dim=(-2,-1)).abs()
    return high,low

def note(f,mask):
    power=f.abs().square()
    stats.append((int(mask[0,0].sum()),float((power*mask).sum()/power.sum())))

def watch(frame,event,arg):
    # Statistics for the released variant, read from the official function without changing it.
    if event=='return' and frame.f_code is official_fft.__code__:
        d=frame.f_locals
        note(d['fft'],d['mask'])

def bypass(self,x,y):
    return y*self.para2

def png(p):
    from PIL import Image
    with Image.open(p) as im:return np.array(im.convert('RGB'))

def pairs(task):
    """Benchmark inputs from datasets/test, else the showcase pairs fetched into results/repo/assets."""
    sigma=int(task.split('_')[1]) if task.startswith('denoise_') else 0
    folder=ROOT/'datasets/test'/('denoise' if sigma else task)
    paths=sorted((folder/'target' if sigma else folder/'input').glob('*.*'))
    if not paths:
        shown=sorted((ROOT/'results/repo/assets'/task).glob('*/target.png'))
        return 'showcase',[(p.parent.name,png(p.parent/'input.png'),png(p)) for p in shown]
    if task in LIMITS:paths=[paths[i] for i in np.linspace(0,len(paths)-1,LIMITS[task],dtype=int)]
    out=[]
    for p in paths:
        gt=read(p if sigma else folder/'target'/(p.stem+'.png'))
        if sigma:
            noise=np.random.RandomState(zlib.crc32(p.name.encode())).randn(*gt.shape)
            src=np.clip(gt+sigma*noise,0,255).astype(np.uint8)
        else:src=read(p)
        out.append((p.stem,src,gt))
    return 'test set',out

@torch.inference_mode()
def run(net,device,variant,src):
    global radius
    radius=VARIANTS[variant]
    FreModule.fft=official_fft if variant in ('released','bypass') else fft
    FreModule.forward=bypass if variant=='bypass' else official_forward
    stats.clear()
    x=torch.from_numpy(src.copy()).permute(2,0,1)[None].to(device).float()/255
    if variant=='released':sys.setprofile(watch)
    try:y=net(x)
    finally:sys.setprofile(None)
    assert torch.isfinite(y).all()
    return y[0].clamp(0,1).mul(255).round().byte().permute(1,2,0).cpu().numpy(),list(stats)

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('tasks',nargs='*',default=['denoise_25','derain','enhance','dehaze','deblur'])
    args=parser.parse_args()
    device='cuda' if torch.cuda.is_available() else 'mps' if torch.backends.mps.is_available() else 'cpu'
    net,weights=load(device)
    published={(r['task'],r['id']):float(r['restored_psnr_db']) for r in csv.DictReader((ROOT/'per-image.csv').open(encoding='utf-8-sig'))}
    rows=[]
    start=time.perf_counter()
    for task in args.tasks:
        source,data=pairs(task)
        if not data:
            print('skip',task,'(no images)');continue
        for i,(id,src,gt) in enumerate(data):
            base=None
            for variant in VARIANTS:
                out,st=run(net,device,variant,src)
                if base is None:base=out
                row=dict(task=task,id=id,variant=variant,source=source,device=device,weights=weights,
                         psnr_db=metrics.peak_signal_noise_ratio(gt,out,data_range=255),
                         ssim=metrics.structural_similarity(gt,out,channel_axis=-1,data_range=255),
                         changed_values=int((out!=base).sum()),values=out.size)
                for s,(bins,share) in enumerate(st,1):row[f'bins{s}'],row[f'energy{s}']=bins,share
                if variant=='released' and (task,id) in published:row['published_psnr_db']=published[task,id]
                rows.append(row)
            print(task,i+1,len(data),id,' '.join(f"{r['variant']} {r['psnr_db']:.3f}" for r in rows[-len(VARIANTS):]),flush=True)
    fields=list(dict.fromkeys(k for r in rows for k in r))
    with (ROOT/'interventions.csv').open('w',newline='',encoding='utf-8') as f:
        w=csv.DictWriter(f,fieldnames=fields)
        w.writeheader();w.writerows(rows)
    summary=[]
    for task in dict.fromkeys(r['task'] for r in rows):
        ref={r['id']:r for r in rows if r['task']==task and r['variant']=='released'}
        check=[r['psnr_db']-r['published_psnr_db'] for r in ref.values() if 'published_psnr_db' in r]
        for variant in VARIANTS:
            part=[r for r in rows if r['task']==task and r['variant']==variant]
            delta=[r['psnr_db']-ref[r['id']]['psnr_db'] for r in part]
            summary.append(dict(task=task,variant=variant,source=part[0]['source'],n=len(part),psnr_db=statistics.mean(r['psnr_db'] for r in part),
                ssim=statistics.mean(r['ssim'] for r in part),delta_db=statistics.mean(delta),worst_db=min(delta),best_db=max(delta),
                unchanged=sum(r['changed_values']==0 for r in part),
                opened=[sum(r.get(f'bins{s}',0)>0 for r in part) for s in (1,2,3)],
                energy=[statistics.mean(r.get(f'energy{s}',0) for r in part) for s in (1,2,3)],
                max_gap_to_published=max(map(abs,check)) if check and variant=='released' else None))
    meta=dict(device=device,weights=weights,torch=torch.__version__,seconds=round(time.perf_counter()-start))
    (ROOT/'interventions.js').write_text('const INTERVENTIONS='+json.dumps(dict(meta=meta,summary=summary))+';\n',encoding='utf-8')
    for s in summary:print(s['task'].ljust(11),s['variant'].ljust(9),f"{s['psnr_db']:.3f} dB  Δ {s['delta_db']:+.3f} [{s['worst_db']:+.3f}, {s['best_db']:+.3f}]  unchanged {s['unchanged']}/{s['n']}  opened {s['opened']}")
    print(meta)

if __name__=='__main__':main()
