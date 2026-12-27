(()=>{
'use strict';
const byId=id=>document.getElementById(id);
const num=(v,d=2)=>Number(v).toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});
const int=v=>Number(v).toLocaleString('en-US');
const signed=(v,d=3)=>Math.abs(v)<.5*10**-d?num(0,d):(v>0?'+':'−')+num(Math.abs(v),d);
// Categorical slots in fixed order, validated for color-vision deficiency on white.
const TASKS=[['enhance','Low light','LOL-v1','#2a78d6'],['dehaze','Haze','SOTS-Outdoor','#eb6834'],
 ['derain','Rain','Rain100L','#1baf7a'],['deblur','Motion blur','GoPro','#eda100'],['denoise_25','Noise, σ = 25','BSD68','#e87ba4']];
const SETS={denoise_25:'BSD68, σ = 25',derain:'Rain100L',enhance:'LOL-v1',dehaze:'SOTS-Outdoor',deblur:'GoPro'};
const TOTAL={denoise_25:68,derain:100,enhance:15,dehaze:500,deblur:1111};
const BLOCKS={1:{C:384,s:8,where:'after the latent level'},2:{C:192,s:4,where:'after decoder level 3'},3:{C:96,s:2,where:'after decoder level 2'}};
const K=128;

function typeset(){
 for(const node of document.querySelectorAll('[data-tex]')){
  const tex=node.dataset.tex;
  if(window.katex){
   try{katex.render(tex,node,{displayMode:true,throwOnError:true});continue}catch(e){}
  }
  node.textContent=tex;node.classList.add('raw');
 }
}
if(window.katex)typeset();else window.addEventListener('DOMContentLoaded',typeset);

function nice(lo,hi,count){
 const raw=(hi-lo||1)/count,mag=10**Math.floor(Math.log10(raw)),e=raw/mag;
 const step=(e>=7.5?10:e>=3.5?5:e>=1.5?2:1)*mag,out=[];
 for(let v=Math.floor(lo/step)*step;v<=Math.ceil(hi/step)*step+step/2;v+=step)out.push(+v.toFixed(10));
 return out;
}
function buttons(box,items,active,pick){
 box.replaceChildren(...items.map(([key,label])=>{
  const b=document.createElement('button');
  b.textContent=label;b.setAttribute('aria-pressed',String(key===active));
  b.onclick=()=>pick(key);
  return b;
 }));
}
function key(color){
 const k=document.createElement('span');
 k.className='key';k.style.background=color;
 return k;
}

// A line chart with a snapping crosshair and one tooltip for every series.
function lineChart(box,cfg){
 const tip=document.createElement('div');
 tip.className='tip';tip.hidden=true;
 let at=null,geom=null;
 function draw(){
  const W=Math.max(280,Math.round(box.clientWidth)),narrow=W<560,H=narrow?250:320;
  const m={l:narrow?46:56,r:16,t:16,b:48},X=cfg.x,n=X.length;
  const f=v=>cfg.log?Math.log(v):v,x0=cfg.log?f(X[0]):0,x1=f(X[n-1]);
  const sx=v=>m.l+(f(v)-x0)/(x1-x0)*(W-m.l-m.r);
  const all=cfg.series.flatMap(s=>s.values);
  const ticks=cfg.yTicks||nice(Math.min(...all),Math.max(...all),5),lo=ticks[0],hi=ticks.at(-1);
  const sy=v=>m.t+(hi-v)/(hi-lo)*(H-m.t-m.b);
  let s='<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+cfg.label+'"><g class="grid">';
  for(const t of ticks)s+='<line x1="'+m.l+'" x2="'+(W-m.r)+'" y1="'+sy(t)+'" y2="'+sy(t)+'"/>';
  s+='</g>';
  for(const t of ticks)s+='<text x="'+(m.l-8)+'" y="'+(sy(t)+4)+'" text-anchor="end">'+cfg.yFmt(t)+'</text>';
  for(const t of cfg.xTicks)s+='<text x="'+sx(t)+'" y="'+(H-m.b+18)+'" text-anchor="middle">'+cfg.xFmt(t)+'</text>';
  s+='<text class="axis" x="'+(m.l+W-m.r)/2+'" y="'+(H-8)+'" text-anchor="middle">'+cfg.xLabel+'</text>';
  s+='<text class="axis" transform="translate(13 '+(m.t+H-m.b)/2+') rotate(-90)" text-anchor="middle">'+cfg.yLabel+'</text>';
  for(const mk of cfg.marks||[]){
   const x=sx(mk.t),right=x>W*.6;
   s+='<line x1="'+x+'" x2="'+x+'" y1="'+m.t+'" y2="'+(H-m.b)+'" stroke="#8aa0b0" stroke-width="1"/>';
   s+='<text x="'+(right?x-6:x+6)+'" y="'+(m.t+12)+'" text-anchor="'+(right?'end':'start')+'" class="axis">'+mk.label+'</text>';
  }
  for(const se of cfg.series)
   s+='<polyline fill="none" stroke="'+se.color+'" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" points="'+se.values.map((v,i)=>sx(X[i]).toFixed(1)+','+sy(v).toFixed(1)).join(' ')+'"/>';
  s+='<g class="hover" visibility="hidden"><line y1="'+m.t+'" y2="'+(H-m.b)+'" stroke="#41596b" stroke-width="1"/>';
  for(const se of cfg.series)s+='<circle r="4" fill="'+se.color+'" stroke="#fff" stroke-width="2"/>';
  s+='</g><rect x="'+m.l+'" y="'+m.t+'" width="'+(W-m.l-m.r)+'" height="'+(H-m.t-m.b)+'" fill="transparent" tabindex="0" aria-label="'+cfg.label+'. Use the arrow keys to read values."/></svg>';
  box.innerHTML=s;box.append(tip);
  geom={W,H,m,sx,sy,svg:box.querySelector('svg')};
  const rect=geom.svg.querySelector('rect');
  rect.addEventListener('pointermove',e=>{
   const r=geom.svg.getBoundingClientRect(),px=(e.clientX-r.left)*W/r.width;
   let best=0;
   for(let i=1;i<n;i++)if(Math.abs(sx(X[i])-px)<Math.abs(sx(X[best])-px))best=i;
   show(best);
  });
  rect.addEventListener('pointerleave',hide);rect.addEventListener('blur',hide);
  rect.addEventListener('focus',()=>show(at??Math.round(n/4)));
  rect.addEventListener('keydown',e=>{
   if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
   e.preventDefault();
   const step=e.shiftKey?10:1,i=at??0;
   show(e.key==='Home'?0:e.key==='End'?n-1:Math.max(0,Math.min(n-1,i+(e.key==='ArrowLeft'?-step:step))));
  });
  if(at!==null&&!tip.hidden)show(at);
 }
 function show(i){
  at=i;
  const {W,H,m,sx,sy,svg}=geom,x=sx(cfg.x[i]),g=svg.querySelector('.hover');
  g.setAttribute('visibility','visible');
  const line=g.querySelector('line');line.setAttribute('x1',x);line.setAttribute('x2',x);
  [...g.querySelectorAll('circle')].forEach((c,j)=>{c.setAttribute('cx',x);c.setAttribute('cy',sy(cfg.series[j].values[i]))});
  const head=document.createElement('p');head.textContent=cfg.tipTitle(cfg.x[i]);
  tip.replaceChildren(head,...cfg.series.map(se=>{
   const row=document.createElement('div'),name=document.createElement('span'),val=document.createElement('b');
   name.textContent=se.name;val.textContent=cfg.yFmt(se.values[i],true);
   row.append(key(se.color),name,val);return row;
  }));
  tip.hidden=false;
  const scale=svg.getBoundingClientRect().width/W,left=x*scale;
  const width=tip.offsetWidth;
  tip.style.transform='translate('+Math.round(left+width+18>box.clientWidth?left-width-14:left+14)+'px,'+Math.round(m.t*scale+4)+'px)';
 }
 function hide(){
  tip.hidden=true;
  geom?.svg.querySelector('.hover')?.setAttribute('visibility','hidden');
 }
 new ResizeObserver(draw).observe(box);
 return{update(next){Object.assign(cfg,next);draw()}};
}

// Paper Fig. 1, measured again.
if(typeof SPECTRA!=='undefined'&&byId('fig1Plot')){
 const present=TASKS.filter(([t])=>SPECTRA.tasks[t]);
 const series=mode=>present.map(([t,name,set,color])=>({name,color,values:SPECTRA.tasks[t][mode==='energy'?'energy':'curve']}));
 byId('fig1Thumbs').replaceChildren(...present.map(([t,name,set,color])=>{
  const d=SPECTRA.tasks[t],fig=document.createElement('figure'),img=document.createElement('img'),cap=document.createElement('figcaption');
  img.src='spectra/'+t+'.webp';img.loading='lazy';img.alt=name+' residual spectrum, '+set+' '+d.example;
  const label=document.createElement('b'),meta=document.createElement('span');
  label.textContent=name;meta.textContent=set;
  cap.append(key(color),label,meta);fig.append(img,cap);return fig;
 }));
 byId('fig1Legend').replaceChildren(...present.map(([t,name,set,color])=>{
  const s=document.createElement('span');s.append(key(color),name+' · '+set);return s;
 }));
 const views={
  amplitude:{label:'Mean log amplitude of the residual spectrum inside a centered band',log:false,yLabel:'Mean log amplitude',
   xTicks:[0,.2,.4,.6,.8,1],xFmt:t=>t+'H',yFmt:v=>num(v,1),yTicks:null,marks:[{t:1/64,label:'2H/k'}]},
  energy:{label:'Share of residual energy inside a centered band',log:true,yLabel:'Share of residual energy',
   xTicks:[.01,.03,.1,.3,1],xFmt:t=>t+'H',yFmt:(v,tip)=>tip?num(v*100,1)+'%':Math.round(v*100)+'%',yTicks:[0,.25,.5,.75,1],
   marks:[{t:1/64,label:'Widest AdaIR band, 2H/k'}]}
 };
 const chart=lineChart(byId('fig1Plot'),{...views.amplitude,x:SPECTRA.t,series:series('amplitude'),
  xLabel:'Band side, as a fraction of each axis',tipTitle:t=>'Band side '+num(t,3)+'H'});
 function mode(m){
  buttons(byId('fig1Mode'),[['amplitude','Log amplitude, as in Fig. 1'],['energy','Share of energy']],m,mode);
  chart.update({...views[m],series:series(m)});
  byId('fig1Note').textContent=m==='energy'
   ?'Logarithmic horizontal axis. The vertical line marks the widest band the paper’s formula allows, a side of 2H/k with α = 1 and k = 128.'
   :'As in the paper’s Fig. 1, each point averages the log amplitude inside a centered band. The vertical line marks 2H/k, the widest band the paper’s formula allows.';
 }
 mode('amplitude');
 const table=byId('fig1Table'),noise=SPECTRA.tasks.denoise_25;
 table.innerHTML='<thead><tr><th>Degradation</th><th>Pairs</th><th>Half the residual energy within</th><th>Log amplitude, center → full</th><th>Below the noise curve from</th></tr></thead>';
 const body=document.createElement('tbody');
 for(const [t,name,set] of present){
  const d=SPECTRA.tasks[t],row=document.createElement('tr');
  const cells=[name+' · '+set,d.n+' '+(d.source==='showcase'?'showcase':'test')+' pairs',(d.half_energy<=SPECTRA.t[0]?'≤ ':'')+num(d.half_energy,3)+'H',
   num(d.curve[0],2)+' → '+num(d.curve.at(-1),2),t==='denoise_25'?'—':d.crosses_noise?num(d.crosses_noise,3)+'H':noise?'Never':'—'];
  for(const c of cells){const td=document.createElement('td');td.textContent=c;row.append(td)}
  body.append(row);
 }
 table.append(body);
}

// Shapes for each equation, for a chosen input size.
const SIZES=[['train','128 × 128 training patch',128,128],['bsd','480 × 320 BSD68 image',480,320],['gopro','1280 × 720 GoPro frame',1280,720]];
function factor(b,k){return typeof AUDIT!=='undefined'?AUDIT.factors[b][k].mean:.5}
function radii(b,W,H){
 const {s}=BLOCKS[b],h=H/s,w=W/s,a=factor(b,'alpha'),be=factor(b,'beta');
 const rh=Math.floor(Math.floor(h/K)*a),rw=Math.floor(Math.floor(w/K)*be);
 return{h,w,a,be,rh,rw,bins:4*rh*rw};
}
if(byId('eqSize')){
 const times=(...v)=>v.map(int).join(' × ');
 const shape={
  blocks:(W,H)=>[1,2,3].map(b=>'AFLB '+b+': '+times(BLOCKS[b].C,H/BLOCKS[b].s,W/BLOCKS[b].s)).join(' · '),
  project:(W,H)=>'I: '+times(3,H,W)+' → resize: '+times(3,H/2,W/2)+' → P: '+times(96,H/2,W/2),
  factors:()=>'GAP(P): 96 → W₁: 12 × 96 → W₂: 2 × 12 → α ≈ '+num(factor(3,'alpha'),3)+', β ≈ '+num(factor(3,'beta'),3),
  mask:(W,H)=>{const r=radii(3,W,H);return '⌊'+r.h+'/128⌋ = '+Math.floor(r.h/K)+', ⌊'+r.w+'/128⌋ = '+Math.floor(r.w/K)+' → r = ('+r.rh+', '+r.rw+') → '+int(r.bins)+' of '+int(r.h*r.w)+' bins'},
  split:(W,H)=>'F: '+times(96,H/2,W/2)+', complex → each band: '+times(96,H/2,W/2),
  mine:(W,H)=>'per head: Q̄, K̄ and V are '+times(24,H/2*W/2)+' → attention map 24 × 24 → each band: '+times(96,H/2,W/2),
  modulate:(W,H)=>'H-L map: '+times(1,H/2,W/2)+' · L-H weights: 96 × 1 × 1 · MLP 96 → 6 → 96 · fused: '+times(96,H/2,W/2),
  merge:(W,H)=>'γ, η: 96 × 1 × 1 → Y: '+times(96,H/2,W/2)
 };
 function size(key){
  const [,label,W,H]=SIZES.find(s=>s[0]===key);
  buttons(byId('eqSize'),SIZES.map(s=>[s[0],s[1]]),key,size);
  for(const node of document.querySelectorAll('[data-shape]'))node.textContent=shape[node.dataset.shape](W,H);
  const r=radii(3,W,H);
  byId('eqNote').textContent='AFLB 3 at '+label.split(' ').slice(0,3).join(' ')+': '+(r.bins?'the mask keeps '+r.bins+' bins.':'the mask is empty.');
 }
 size('train');
}

// When would the mask open?
if(byId('radiusTable')){
 const presets=[['Training patch',128,128],['BSD68 · Rain100L',480,320],['LOL-v1',592,400],['SOTS, landscape',544,400],['SOTS, portrait',544,720],['GoPro',1280,720],['512 × 512',512,512]];
 const wIn=byId('calcW'),hIn=byId('calcH');
 function render(){
  const W=Math.max(16,Math.floor((+wIn.value||16)/16)*16),H=Math.max(16,Math.floor((+hIn.value||16)/16)*16);
  byId('calcCrop').textContent='Center crop: '+W+' × '+H;
  const body=byId('radiusTable').querySelector('tbody');body.replaceChildren();
  let open=0;
  for(const b of [1,2,3]){
   const r=radii(b,W,H),row=document.createElement('tr');
   const need=v=>BLOCKS[b].s*K*Math.ceil(1/v);
   const cells=['AFLB '+b,int(r.h)+' × '+int(r.w),'⌊'+r.h+'/128⌋ × '+num(r.a,3)+' → '+r.rh,'⌊'+r.w+'/128⌋ × '+num(r.be,3)+' → '+r.rw,int(need(r.be))+' × '+int(need(r.a))];
   const td=document.createElement('td'),cell=document.createElement('span');
   cell.className='maskCell'+(r.bins?' open':'');cell.append(document.createElement('span'),r.bins?2*r.rh+' × '+2*r.rw+' bins':'Empty');
   td.className='nw';td.append(cell);
   cells.forEach((c,i)=>{const d=document.createElement('td');d.textContent=c;d.className='nw';row.append(d);if(i===1)row.append(td)});
   body.append(row);
   if(r.bins)open++;
  }
  byId('calcVerdict').textContent=open?'The low band is nonempty in '+open+' of 3 blocks.':'All three masks are empty. The low branch receives zeros.';
  for(const b of byId('radiusPresets').children)b.setAttribute('aria-pressed',String(+b.dataset.w===W&&+b.dataset.h===H));
 }
 byId('radiusPresets').replaceChildren(...presets.map(([label,W,H])=>{
  const b=document.createElement('button');b.textContent=label;b.dataset.w=W;b.dataset.h=H;
  b.onclick=()=>{wIn.value=W;hIn.value=H;render()};return b;
 }));
 wIn.oninput=hIn.oninput=render;
 render();
}

// Gradient audit and checkpoint forensics.
if(typeof AUDIT!=='undefined'&&byId('deadTable')){
 const roles=[['rate_conv.0.weight','Mask generator, W₁','Radii pass through .int(), which has no gradient'],
  ['rate_conv.2.weight','Mask generator, W₂','Radii pass through .int(), which has no gradient'],
  ['channel_cross_h.q.weight','Low-branch query, 1 × 1','Its input, the low band, is exactly zero'],
  ['channel_cross_h.q_dwconv.weight','Low-branch query, depthwise','Its input is exactly zero'],
  ['channel_cross_h.temperature','Low-branch temperature τ','A zero query makes every logit zero'],
  ['conv.weight','Unused 3 × 3 projection','Defined but never called'],
  ['score_gen.weight','Unused 7 × 7 convolution','Defined but never called'],
  ['score_gen.bias','Unused bias','Defined but never called']];
 const size=Object.fromEntries(AUDIT.training.dead),openDead=new Set(AUDIT.opened.dead.map(d=>d[0]));
 const body=byId('deadTable').querySelector('tbody');
 for(const [name,role,why] of roles){
  const row=document.createElement('tr'),code=document.createElement('code'),first=document.createElement('td');
  code.textContent=name;first.append(code);row.append(first);
  for(const [i,c] of [role,[1,2,3].map(b=>int(size['fre'+b+'.'+name]||0)).join(' / '),why,openDead.has(name)?'Still none':'Learns'].entries()){
   const td=document.createElement('td');td.textContent=c;if(i===1)td.className='nw';row.append(td);
  }
  body.append(row);
 }
 const t=AUDIT.training;
 byId('deadTotal').textContent=t.dead.length+' tensors · '+int(t.dead_values)+' values · '+num(t.dead_values/t.values*100,2)+'% of '+int(t.values);
 const groups=[['mask generator','Mask generator','Still the random initialization'],['never called','Never-called layers','Still the random initialization'],
  ['low-branch query','Low-branch query','Initialization × '+num(AUDIT.temperatures.channel_cross_h[0][0],4)+', weight decay only'],
  ['trained control','Trained layers, for comparison','Moved by training']];
 const fb=byId('forensicTable').querySelector('tbody');
 for(const [g,label,reading] of groups){
  const part=AUDIT.tensors.filter(r=>r.group===g),span=k=>{const v=part.map(r=>r[k]);return num(Math.min(...v),3)+'–'+num(Math.max(...v),3)};
  const row=document.createElement('tr');
  for(const [i,c] of [label,String(part.length),span('max_over_bound'),span('std_over_init'),reading].entries()){const td=document.createElement('td');td.textContent=c;if(i&&i<4)td.className='nw';row.append(td)}
  fb.append(row);
 }
 const grid=byId('temps'),names=[['channel_cross_h','Low-branch query'],['channel_cross_l','High-branch query'],['channel_cross_agg','Merge']];
 const head=['','AFLB 1','AFLB 2','AFLB 3'].map(x=>{const b=document.createElement('b');b.textContent=x;return b});
 grid.replaceChildren(...head);
 for(const [k,label] of names){
  const b=document.createElement('b');b.textContent=label;grid.append(b);
  for(const heads of AUDIT.temperatures[k]){
   const cell=document.createElement('span');
   cell.textContent=heads.map(v=>k==='channel_cross_h'?num(v,6):num(v,3)).join('  ');
   if(k==='channel_cross_h')cell.className='same';
   grid.append(cell);
  }
 }
}

// Recorded mask factors: a range per block on one axis.
if(typeof AUDIT!=='undefined'&&byId('factorPlot')){
 const box=byId('factorPlot'),tip=document.createElement('div');tip.className='tip';tip.hidden=true;
 const rows=[];
 for(const b of ['1','2','3'])for(const k of ['alpha','beta'])rows.push({label:'AFLB '+b+' · '+(k==='alpha'?'α':'β'),...AUDIT.factors[b][k]});
 function draw(){
  const W=Math.max(280,Math.round(box.clientWidth)),rowH=30,m={l:96,r:18,t:28,b:40},H=m.t+m.b+rowH*rows.length;
  const lo=.485,hi=.535,sx=v=>m.l+(v-lo)/(hi-lo)*(W-m.l-m.r);
  let s='<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Range of recorded α and β per block"><g class="grid">';
  for(let v=.49;v<=.531;v+=.01)s+='<line x1="'+sx(v)+'" x2="'+sx(v)+'" y1="'+m.t+'" y2="'+(H-m.b)+'"/>';
  s+='</g>';
  for(let v=.49;v<=.531;v+=.01)s+='<text x="'+sx(v)+'" y="'+(H-m.b+18)+'" text-anchor="middle">'+num(v,2)+'</text>';
  s+='<line x1="'+sx(.5)+'" x2="'+sx(.5)+'" y1="'+(m.t-10)+'" y2="'+(H-m.b)+'" stroke="#41596b" stroke-width="1.5"/>';
  s+='<text class="axis" x="'+(sx(.5)+6)+'" y="'+(m.t-12)+'">0.5 = σ(0), and ⌊2α⌋ = 1 only above it</text>';
  s+='<text class="axis" x="'+(m.l+W-m.r)/2+'" y="'+(H-6)+'" text-anchor="middle">Recorded value, 1,014 runs per row</text>';
  rows.forEach((r,i)=>{
   const y=m.t+rowH*i+rowH/2;
   s+='<text x="'+(m.l-10)+'" y="'+(y+4)+'" text-anchor="end" class="axis">'+r.label+'</text>';
   s+='<rect x="'+sx(r.min)+'" y="'+(y-5)+'" width="'+Math.max(3,sx(r.max)-sx(r.min))+'" height="10" rx="4" fill="#00877a" fill-opacity=".35"/>';
   s+='<circle cx="'+sx(r.mean)+'" cy="'+y+'" r="5" fill="#00877a" stroke="#fff" stroke-width="2"/>';
   s+='<rect data-i="'+i+'" x="'+m.l+'" y="'+(y-rowH/2)+'" width="'+(W-m.l-m.r)+'" height="'+rowH+'" fill="transparent" tabindex="0" aria-label="'+r.label+': '+num(r.min,4)+' to '+num(r.max,4)+'"/>';
  });
  box.innerHTML=s+'</svg>';box.append(tip);
  const svg=box.querySelector('svg');
  for(const hit of svg.querySelectorAll('rect[data-i]')){
   const show=()=>{
    const r=rows[+hit.dataset.i],scale=svg.getBoundingClientRect().width/W;
    const head=document.createElement('p');head.textContent=r.label;
    const lines=[['Minimum',num(r.min,4)],['Mean',num(r.mean,4)],['Maximum',num(r.max,4)],['Above 0.5',int(r.above_half)+' of '+int(r.n)]].map(([a,b])=>{
     const d=document.createElement('div'),x=document.createElement('span'),v=document.createElement('b');
     x.textContent=a;v.textContent=b;d.append(document.createElement('span'),x,v);return d;
    });
    tip.replaceChildren(head,...lines);tip.hidden=false;
    const y=(+hit.getAttribute('y')+rowH)*scale+4,x=sx(r.max)*scale+12;
    tip.style.transform='translate('+Math.round(Math.min(x,box.clientWidth-tip.offsetWidth-4))+'px,'+Math.round(y)+'px)';
   };
   hit.addEventListener('pointerenter',show);hit.addEventListener('focus',show);
   hit.addEventListener('pointerleave',()=>tip.hidden=true);hit.addEventListener('blur',()=>tip.hidden=true);
  }
 }
 new ResizeObserver(draw).observe(box);
 const body=byId('factorTable').querySelector('tbody');
 for(const r of rows){
  const row=document.createElement('tr');
  for(const c of [r.label,num(r.min,4),num(r.mean,4),num(r.max,4),int(r.above_half)+' / '+int(r.n)]){const td=document.createElement('td');td.textContent=c;row.append(td)}
  body.append(row);
 }
}

// Inference-only interventions.
if(typeof INTERVENTIONS!=='undefined'&&byId('forceTable')){
 const S=INTERVENTIONS.summary,order=['denoise_25','derain','enhance','dehaze','deblur'].filter(t=>S.some(s=>s.task===t));
 const variants=[['released','Released code','Reference run'],['closed','Mask forced shut','Every block, as on a training patch'],
  ['open-1','2 × 2 band opened','Every block'],['open-5','10 × 10 band opened','Every block, the paper’s fixed-mask size'],
  ['bypass','AFLB term removed','Each block returns η ⊙ X']];
 const table=byId('forceTable');
 const head=document.createElement('tr');
 for(const h of ['Intervention','Applies to',...order.map(t=>{const s=S.find(x=>x.task===t);return SETS[t]+' · '+(s.source==='showcase'?s.n+' showcase':s.n<TOTAL[t]?s.n+' of '+int(TOTAL[t]):s.n)+' images'})]){
  const th=document.createElement('th');th.textContent=h;head.append(th);
 }
 table.querySelector('thead').replaceChildren(head);
 const body=table.querySelector('tbody');body.replaceChildren();
 for(const [v,label,scope] of variants){
  const row=document.createElement('tr');
  for(const c of [label,scope]){const td=document.createElement('td');td.textContent=c;row.append(td)}
  for(const t of order){
   const s=S.find(x=>x.task===t&&x.variant===v),td=document.createElement('td');
   if(v==='released'){
    const b=document.createElement('b');b.textContent=num(s.psnr_db,3)+' dB';
    const note=document.createElement('span');note.className='fine';
    note.textContent=' · block 3 open in '+s.opened[2]+' of '+s.n;
    td.append(b,note);
   }
   else{
    const b=document.createElement('b');b.textContent=signed(s.delta_db)+' dB';
    const note=document.createElement('span');note.className='fine';
    note.textContent=s.unchanged===s.n?' · all '+s.n+' identical':' · '+signed(s.worst_db)+' to '+signed(s.best_db);
    td.append(b,note);
   }
   row.append(td);
  }
  body.append(row);
 }
 const opened=S.filter(s=>s.variant.startsWith('open-')).map(s=>Math.abs(s.delta_db));
 if(opened.length&&byId('openMax'))byId('openMax').textContent=num(Math.max(...opened),3);
 const meta=INTERVENTIONS.meta,device={cuda:'a CUDA GPU',mps:'an Apple GPU through Metal',cpu:'the CPU'}[meta.device]||meta.device;
 const gaps=S.filter(s=>s.variant==='released'&&s.max_gap_to_published!=null).map(s=>s.max_gap_to_published);
 byId('forceNote').textContent='Mean change in PSNR against the released code on the same machine, with the per-image range. Run on '+device+' in FP32 with PyTorch '+meta.torch+
  (meta.weights==='adair5d.ckpt'?' and the official checkpoint.':' and an F32 copy of the released weights that reproduces our CUDA records.')+
  (gaps.length?' The reference row stays within '+num(Math.max(...gaps),3)+' dB of our CUDA scores on every image.':'');
}
})();
