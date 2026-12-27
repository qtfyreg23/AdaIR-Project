"""Which AFLB parameters can learn, what the released weights show, and how the recorded mask factors spread.

Part 1 uses only the official code. One training step on a 128 x 128 patch, as in options.py, and one
FreModule step on a 384 x 384 feature map whose mask is nonempty.
Part 2 reads the released weights through weights.py. It compares tensors that never learn with PyTorch's
default initialization, U(-b, b) with b = 1 / sqrt(fan_in), whose standard deviation is b / sqrt(3).
Part 3 summarizes alpha and beta from masks.csv.
Writes mask-audit.csv and audit.js.
"""
import csv, json, math, statistics, sys
import torch
import torch.nn.functional as F
from weights import ROOT, AdaIR, FreModule, state
torch.manual_seed(0)
masks=[]

def watch(frame,event,arg):
    if event=='return' and frame.f_code is FreModule.fft.__code__:
        d=frame.f_locals
        masks.append(dict(h=d['h'],w=d['w'],rh=int(d['h_'][0]),rw=int(d['w_'][0]),bins=int(d['mask'][0,0].sum())))

def step(net,inputs,target):
    net.zero_grad(set_to_none=True)
    masks.clear()
    sys.setprofile(watch)
    try:loss=F.l1_loss(net(*inputs),target)
    finally:sys.setprofile(None)
    loss.backward()
    return [n for n,p in net.named_parameters() if p.grad is None or not p.grad.any()]

def warm(module):
    # para1 starts at zero, so only the first step sends no gradient into an AFLB branch.
    for m in module.modules():
        if isinstance(m,FreModule):torch.nn.init.constant_(m.para1,.1)
    return module

net=warm(AdaIR(decoder=True).train())
x=torch.rand(2,3,128,128)
dead=step(net,[x],torch.rand_like(x))
training=dict(size=128,masks=masks[:3],tensors=len(dict(net.named_parameters())),dead=[[n,net.get_parameter(n).numel()] for n in dead],
    dead_values=sum(net.get_parameter(n).numel() for n in dead),values=sum(p.numel() for p in net.parameters()))
block=warm(FreModule(96,num_heads=4,bias=False).train())
dead=step(block,[torch.rand(1,3,384,384),torch.randn(1,96,384,384)],torch.randn(1,96,384,384))
opened=dict(feature=384,masks=masks[:1],dead=[[n,block.get_parameter(n).numel()] for n in dead])
print('128 px patch:',training['masks'],len(training['dead']),'tensors,',training['dead_values'],'of',training['values'],'values without a gradient')
print('open 384 px block:',opened['masks'],[n for n,_ in opened['dead']])

sd,source=state()
groups=[('mask generator',['rate_conv.0.weight','rate_conv.2.weight']),('never called',['conv.weight','score_gen.weight']),
        ('low-branch query',['channel_cross_h.q.weight','channel_cross_h.q_dwconv.weight']),
        ('trained control',['channel_cross_l.q.weight','conv1.weight'])]
rows=[]
for i in (1,2,3):
    for group,names in groups:
        for name in names:
            w=sd[f'fre{i}.{name}'].float()
            b=1/math.sqrt(w[0].numel())
            rows.append(dict(block=i,group=group,tensor=name,values=w.numel(),fan_in=w[0].numel(),init_bound=b,
                max_over_bound=float(w.abs().max())/b,std_over_init=float(w.std())/(b/math.sqrt(3))))
temps={k:[[round(float(v),6) for v in sd[f'fre{i}.{k}.temperature'].flatten()] for i in (1,2,3)] for k in ('channel_cross_h','channel_cross_l','channel_cross_agg')}
for r in rows:print(f"AFLB {r['block']} {r['group']:17s} {r['tensor']:34s} max/b {r['max_over_bound']:.3f}  std/init {r['std_over_init']:.3f}")
print('temperatures',temps)
with (ROOT/'mask-audit.csv').open('w',newline='',encoding='utf-8') as f:
    w=csv.DictWriter(f,fieldnames=rows[0].keys())
    w.writeheader();w.writerows(rows)

records=list(csv.DictReader((ROOT/'masks.csv').open(encoding='utf-8-sig')))
edges=[round(.488+.002*k,3) for k in range(23)]
factors={}
for s in '123':
    part=[r for r in records if r['stage']==s]
    factors[s]={}
    for k in ('alpha','beta'):
        v=[float(r[k]) for r in part]
        factors[s][k]=dict(min=min(v),max=max(v),mean=statistics.mean(v),above_half=sum(x>.5 for x in v),n=len(v),
            counts=[sum(a<=x<a+.002 for x in v) for a in edges[:-1]])
    factors[s]['opened']=sum(int(r['bins'])>0 for r in part)
out=dict(weights=source,training=training,opened=opened,tensors=rows,temperatures=temps,edges=edges,factors=factors)
(ROOT/'audit.js').write_text('const AUDIT='+json.dumps(out,separators=(',',':'))+';\n',encoding='utf-8')
