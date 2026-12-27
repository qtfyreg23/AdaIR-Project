"""Load AdaIR-5D from the official checkpoint, or from an F32 GGUF copy of the same tensors."""
import sys
from pathlib import Path
import numpy as np
import torch
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'third_party/AdaIR'))
from net.model import AdaIR, FreModule
OFFICIAL=ROOT/'checkpoints/adair5d.ckpt'
# cstr/adair-GGUF on Hugging Face, SHA-256 56840ae2263759d0c8ae97ce6c1cfd83be1e78f7e4ecf5d4b580e0619cfd9189
COPY=ROOT/'checkpoints/adair-5d-f32.gguf'

def state():
    if OFFICIAL.exists():
        sd=torch.load(OFFICIAL,map_location='cpu',weights_only=True)['state_dict']
        return {k.removeprefix('net.'):v for k,v in sd.items()},OFFICIAL.name
    import gguf
    reader=gguf.GGUFReader(COPY)
    assert all(t.tensor_type.name=='F32' for t in reader.tensors)
    return {t.name.removeprefix('net.'):torch.from_numpy(np.array(t.data)) for t in reader.tensors},COPY.name

def load(device='cpu'):
    sd,source=state()
    net=AdaIR(decoder=True)
    net.load_state_dict(sd,strict=True)
    return net.eval().to(device),source

def read(p):
    """Center-crop to multiples of 16, as in benchmark.py."""
    from PIL import Image
    with Image.open(p) as img:
        a=np.array(img.convert('RGB'))
    h,w=a.shape[:2]
    y,x=h%16//2,w%16//2
    return a[y:y+h//16*16,x:x+w//16*16]
