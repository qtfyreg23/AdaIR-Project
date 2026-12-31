"""Run with Python 3.10+ from the website repository or pass its path."""
import csv, sys
from collections import Counter
from pathlib import Path
from statistics import mean, median

root = Path(sys.argv[1]) if len(sys.argv) > 1 else Path.cwd()
counts = {'evaluation':5,'per-image':1794,'summary':15,'conditions':1008,'study/pairs':24,
          'natural-masks':5382,'interventions':8970,'mask-audit':24,'masks':3042,
          'spectra':800,'resolution':54,'attention':12}
tables = {}
for name, n in counts.items():
    with (root/(name+'.csv')).open(encoding='utf-8-sig',newline='') as f:
        tables[name] = list(csv.DictReader(f))
    assert len(tables[name]) == n, name
print('Rows verified:',counts)
print('Exports:',Counter(r['export'] for r in tables['conditions']))
def key(r): return r['task'], r['id']
def down(r): return float(r['gain_psnr_db']) < 0 or float(r['gain_ssim']) < 0
data = {key(r):r for r in tables['per-image']}
assert len(data)==1794
print('Drops PSNR, SSIM, either, both:',Counter((float(r['gain_psnr_db'])<0,float(r['gain_ssim'])<0) for r in data.values()))
variants = {}
for r in tables['interventions']:
    variants.setdefault(r['variant'],{})[key(r)] = r
assert len(variants)==5 and all(v.keys()==data.keys() for v in variants.values())
print('Devices',Counter(r['device'] for r in tables['interventions']))
print('Natural openings', Counter(r['stage'] for r in tables['natural-masks'] if int(r['bins'])))
for e in tables['evaluation']:
    t=e['task']
    ids=[k for k in data if k[0]==t]
    assert len(ids)==int(e['n'])
    for m in ('restored_psnr_db','restored_ssim','input_psnr_db','input_ssim'):
        assert abs(mean(float(data[k][m]) for k in ids)-float(e[m]))<3e-5
    diff=[float(variants['released'][k]['psnr_db'])-float(data[k]['restored_psnr_db']) for k in ids]
    gain=[float(data[k]['gain_psnr_db']) for k in ids]
    delta=[float(variants['bypass'][k]['delta_db']) for k in ids]
    print(t,'n, either drop, PSNR oracle gain, cross-run mean/max abs, bypass mean/wins:',len(ids),sum(down(data[k]) for k in ids),-mean(min(v,0) for v in gain),mean(diff),max(map(abs,diff)),mean(delta),sum(x>0 for x in delta))
    if t=='dehaze':
        bad=[k for k in ids if down(data[k])]
        d=[float(variants['bypass'][k]['delta_db']) for k in bad]
        print('SOTS subset n, improved, mean, median, still below input:',len(bad),sum(v>0 for v in d),mean(d),median(d),sum(float(variants['bypass'][k]['psnr_db'])<float(data[k]['input_psnr_db']) for k in bad))
        print('SOTS closed mean',mean(float(variants['closed'][k]['delta_db']) for k in ids))
    if t=='deblur':
        ms=[float(data[k]['ms']) for k in ids]
        print('GoPro median/mean ms, >5 s:',median(ms),mean(ms),sum(v>5000 for v in ms))
