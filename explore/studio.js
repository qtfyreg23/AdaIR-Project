'use strict';
const el = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
let zh = false;
const t = (en, cn) => (zh ? cn : en);
const tasks = {
  enhance: ['Low light', '低光增强'],
  denoise_25: ['Denoising', '去噪'],
  derain: ['Deraining', '去雨'],
  dehaze: ['Dehazing', '去雾'],
  deblur: ['Deblurring', '去模糊'],
};
const taskName = (item) => t(...tasks[item.task]);
const asset = (item, key) => '../' + item.assets[key];
function translate() {
  document.documentElement.lang = t('en', 'zh-CN');
  document.querySelectorAll('[data-zh]').forEach((node) => {
    node.dataset.en ??= node.textContent;
    node.textContent = t(node.dataset.en, node.dataset.zh);
  });
  for (const [i, item] of SAMPLES.entries()) {
    el('sample').options[i].text = taskName(item) + ' · ' + item.id;
  }
  el('sample').value = String(selected);
}
function figure(parent, name) {
  const f = document.createElement('figure'),
    c = document.createElement('canvas');
  const label = document.createElement('figcaption');
  label.textContent = name;
  f.append(c, label);
  parent.append(f);
  return c;
}
function imageAt(src) {
  const img = new Image();
  img.src = src;
  return img.decode().then(() => img);
}
function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}
function errorMessage() {
  el('message').textContent =
    location.protocol === 'file:'
      ? t(
          'For pixel access, run python -m http.server in the project folder and open http://localhost:8000/explore/',
          '像素读取需要本地服务。在项目目录运行 python -m http.server 并打开 http://localhost:8000/explore/',
        )
      : t('Cannot read the image. Check the file and retry.', '无法读取图片，请检查文件后重试。');
}

// Use original RGB triplets only. Never use thumbnails to compute metrics.
let selected = Math.max(
  0,
  SAMPLES.findIndex((s) => s.id === (params.get('sample') || 'GOPR0871_11_00-000076')),
);
SAMPLES.forEach((s, i) => el('sample').add(new Option(s.id, i)));
const heat = el('heat'),
  ctx = heat.getContext('2d');
let current,
  box,
  start,
  request = 0;
const names = () => [t('Input', '输入'), t('Restored', '复原'), t('Reference', '参考')];
function measure(images) {
  const w = images[0].naturalWidth,
    h = images[0].naturalHeight;
  const buf = canvas(w, h).getContext('2d', { willReadFrequently: true });
  const [a, b, g] = images.map((im) => {
    if (im.naturalWidth !== w || im.naturalHeight !== h) throw Error('Size mismatch');
    buf.drawImage(im, 0, 0);
    return buf.getImageData(0, 0, w, h).data;
  });
  const layer = canvas(w, h),
    lc = layer.getContext('2d'),
    pixels = lc.createImageData(w, h);
  const gain = new Float32Array(w * h),
    err = new Float32Array(w * h);
  const counts = [0, 0, 0],
    sums = [0, 0],
    sizes = [0, 0];
  const luma = (i) => 0.299 * g[i] + 0.587 * g[i + 1] + 0.114 * g[i + 2];
  for (let j = 0; j < w * h; j++) {
    const i = j * 4;
    let input = 0,
      output = 0;
    for (let k = i; k < i + 3; k++) {
      input += Math.abs(a[k] - g[k]);
      output += Math.abs(b[k] - g[k]);
    }
    const d = (input - output) / 3;
    gain[j] = d;
    err[j] = output / 3;
    const group = d > 1 ? 0 : d < -1 ? 2 : 1;
    counts[group]++;
    const edge = Number(
      (j % w !== 0 && Math.abs(luma(i) - luma(i - 4)) >= 20) ||
        (j >= w && Math.abs(luma(i) - luma(i - 4 * w)) >= 20),
    );
    sizes[edge]++;
    sums[edge] += d;
    if (group !== 1) {
      pixels.data[i] = d > 0 ? 0 : 255;
      pixels.data[i + 1] = d > 0 ? 255 : 64;
      pixels.data[i + 2] = d > 0 ? 165 : 45;
      pixels.data[i + 3] = Math.min(255, 48 + (Math.abs(d) * 207) / 32);
    }
  }
  lc.putImageData(pixels, 0, 0);
  return { images, w, h, a, b, g, layer, gain, err, counts, sums, sizes };
}
async function openMap() {
  const ticket = ++request;
  const s = SAMPLES[selected];
  if (current?.item !== s) {
    current = null;
    start = null;
    ctx.clearRect(0, 0, heat.width, heat.height);
    for (const id of ['crops', 'region', 'edges', 'pixel', 'better', 'same', 'worse', 'balance', 'localGain'])
      el(id).replaceChildren();
    try {
      const images = await Promise.all(['input', 'restored', 'target'].map((k) => imageAt(asset(s, k))));
      if (ticket !== request) return;
      current = { ...measure(images), item: s };
      heat.width = current.w;
      heat.height = current.h;
      box = null;
      const coords = params.get('box')?.split(',').map(Number);
      if (s.id === params.get('sample') && coords?.length === 4 && coords.every(Number.isInteger)) {
        const [x, y, w, h] = coords;
        if (x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= current.w && y + h <= current.h)
          box = { x, y, w, h };
      }
    } catch {
      if (ticket === request) errorMessage();
      return;
    }
  }
  const { counts, w, h, sums, sizes } = current;
  const labels = [t('Improved', '改善'), t('Stable', '基本不变'), t('Worse', '恶化')];
  ['better', 'same', 'worse'].forEach(
    (id, i) => (el(id).textContent = labels[i] + ' ' + ((100 * counts[i]) / (w * h)).toFixed(1) + '%'),
  );
  el('balance').replaceChildren(...counts.map(n => {
    const part = document.createElement('span');
    part.style.width = (100 * n / (w*h)) + '%';
    return part;
  }));
  const mean = (i) => (sizes[i] ? (sums[i] / sizes[i]).toFixed(2) : '—');
  el('edges').textContent =
    t('Mean gain · edges ', '平均增益 · 边缘 ') + mean(1) + t(' / non-edges ', ' / 非边缘 ') + mean(0);
  el('pixel').textContent = '';
  if (box) draw();
  else resetBox();
}
function resetBox() {
  if (!current) return;
  box = { x: Math.floor(current.w / 2) - 64, y: Math.floor(current.h / 2) - 64, w: 128, h: 128 };
  draw();
}
function draw(preview = false) {
  if (!current) return;
  const { images, layer, a, b, g, w } = current;
  ctx.drawImage(images[1], 0, 0);
  ctx.globalAlpha = el('opacity').value / 100;
  ctx.drawImage(layer, 0, 0);
  ctx.globalAlpha = 1;
  for (const [color, size] of [
    ['black', 5],
    ['white', 2],
  ]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = size;
    ctx.strokeRect(box.x, box.y, box.w, box.h);
  }
  if (preview) return;
  el('crops').replaceChildren();
  images.forEach((im, i) => {
    const c = figure(el('crops'), names()[i]);
    c.width = box.w;
    c.height = box.h;
    c.getContext('2d').drawImage(im, -box.x, -box.y);
  });
  function psnr(src) {
    let sum = 0;
    for (let y = box.y; y < box.y + box.h; y++) {
      let i = 4 * (y * w + box.x);
      for (let end = i + 4 * box.w; i < end; i += 4)
        for (let k = i; k < i + 3; k++) sum += (src[k] - g[k]) ** 2;
    }
    return sum ? (10 * Math.log10((255 ** 2 * box.w * box.h * 3) / sum)).toFixed(2) : '∞';
  }
  let total = 0;
  for (let y = box.y; y < box.y + box.h; y++)
    for (let x = box.x; x < box.x + box.w; x++) total += current.gain[y*w + x];
  const delta = total / (box.w*box.h);
  el('localGain').textContent = t('Selection · RGB error ', '选区 · RGB 误差') +
    (delta >= 0 ? t('decreased by ', '降低 ') : t('increased by ', '增加 ')) + Math.abs(delta).toFixed(2) + t(' levels on average', ' 个灰度级（平均）');
  el('region').textContent = box.w + ' × ' + box.h + ' · PSNR ' + psnr(a) + ' → ' + psnr(b) + ' dB';
}
el('worst').onclick = () => findTile('err');
el('best').onclick = () => findTile('gain');
function findTile(field) {
  if (!current) return;
  const { w, h } = current;
  const err = current[field];
  let max = -Infinity;
  for (let y = 0; y < h; y += 64)
    for (let x = 0; x < w; x += 64) {
      const tw = Math.min(64, w - x),
        th = Math.min(64, h - y);
      let sum = 0;
      for (let dy = 0; dy < th; dy++) for (let dx = 0; dx < tw; dx++) sum += err[(y + dy) * w + x + dx];
      if (sum / (tw * th) > max) {
        max = sum / (tw * th);
        box = { x, y, w: tw, h: th };
      }
    }
  draw();
};
function point(e) {
  const r = heat.getBoundingClientRect();
  const limit = (v, n) => Math.max(0, Math.min(n - 1, Math.floor(v * n)));
  return [
    limit((e.clientX - r.left) / r.width, heat.width),
    limit((e.clientY - r.top) / r.height, heat.height),
  ];
}
heat.onpointerdown = (e) => {
  if (!current || !e.isPrimary) return;
  heat.setPointerCapture(e.pointerId);
  start = point(e);
};
heat.onpointermove = (e) => {
  if (!current || !e.isPrimary) return;
  const [x, y] = point(e),
    i = y * current.w + x;
  const d = current.gain[i],
    v = current.err[i];
  el('pixel').textContent =
    '(' + x + ', ' + y + ') · MAE ' + (v + d).toFixed(2) + ' → ' + v.toFixed(2) + ' · Δ ' + d.toFixed(2);
  if (start) {
    box = {
      x: Math.min(start[0], x),
      y: Math.min(start[1], y),
      w: 1 + Math.abs(x - start[0]),
      h: 1 + Math.abs(y - start[1]),
    };
    draw(true);
  }
};
heat.onlostpointercapture = () => {
  start = null;
  draw();
};
el('reset').onclick = resetBox;
el('opacity').oninput = () => draw(true);
el('sample').onchange = (e) => {
  selected = Number(e.target.value);
  openMap();
};

// Balance tasks before shuffling so each participates in exactly two rounds.
function shuffle(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
let deck = [],
  answers = [],
  round = 0,
  trial = 0;
function restart() {
  deck = shuffle(
    Object.keys(tasks).flatMap((task) => shuffle(SAMPLES.filter((s) => s.task === task)).slice(0, 2)),
  ).map((item) => ({ item, restored: Math.floor(Math.random() * 2) }));
  answers = [];
  round = 0;
  blind();
}
async function blind() {
  const ticket = ++trial,
    ref = el('mode').value === 'target';
  const done = round === deck.length,
    revealed = answers.length > round;
  el('question').textContent = done
    ? t('Your results', '本轮结果')
    : ref
      ? t('Which is the reference?', '哪张是参考图？')
      : t('Which looks more natural?', '哪张更自然？');
  el('round').textContent = Math.min(round + 1, deck.length) + ' / ' + deck.length;
  el('choices').replaceChildren();
  el('choices').classList.remove('answered', 'zoomed');
  el('choices').removeAttribute('aria-busy');
  el('blindHint').textContent = '';
  el('inspectPick').hidden = true;
  el('blindProgress').value = answers.length;
  el('blindProgress').hidden = done;
  el('answer').textContent = '';
  el('score').replaceChildren();
  el('next').hidden = !revealed;
  el('tie').hidden = done || revealed;
  if (done) {
    const count = (list, id) => list.filter((a) => a.choice === id).length;
    for (const task of ['all', ...Object.keys(tasks)]) {
      const list = answers.filter((a) => task === 'all' || a.item.task === task);
      const p = document.createElement('p');
      p.textContent =
        (task === 'all' ? t('Total', '合计') : taskName(list[0].item)) +
        ' · ' +
        (ref ? t('Correct ', '认出参考图 ') : t('Preferred AdaIR ', '偏好复原图 ')) +
        count(list, ref ? 'target' : 'restored') +
        ' / ' +
        list.length +
        t(' · Ties ', ' · 难以区分 ') +
        count(list, 'tie');
      el('score').append(p);
    }
    if (!ref)
      for (const key of ['psnr_db', 'ssim']) {
        const valid = answers.filter((a) => a.choice !== 'tie' && a.item['gain_' + key] !== 0);
        const agree = valid.filter((a) => a.item['gain_' + key] > 0 === (a.choice === 'restored'));
        el('score').append(
          key.split('_')[0].toUpperCase() +
            t(' agreement ', ' 一致 ') +
            agree.length +
            ' / ' +
            valid.length +
            '   ',
        );
      }
    const review = document.createElement('div');
    review.id = 'reviewPicks';
    const heading = document.createElement('h2');
    heading.textContent = t('Review each choice', '逐题回顾');
    review.append(heading);
    answers.forEach(({item,choice}, i) => {
      const button = document.createElement('button');
      const label = document.createElement('span');
      const picked = choice === 'tie' ? t('Tie','难以区分') : choice === 'restored' ? 'AdaIR' : choice === 'target' ? names()[2] : names()[0];
      label.textContent = (i+1) + ' · ' + taskName(item) + ' · ' + item.id;
      const detail = document.createElement('strong');
      detail.textContent = t('Your pick · ','你的选择 · ') + picked + t('   /   Gain map ↗','   /   增益图 ↗');
      button.append(label,detail);
      button.onclick = () => inspectSample(item);
      review.append(button);
    });
    el('score').append(review);
    return;
  }
  const { item, restored } = deck[round];
  const keys = [0, 1].map((i) => (i === restored ? 'restored' : el('mode').value));
  const pair = el('choices');
  pair.setAttribute('aria-busy', 'true');
  el('tie').disabled = true;
  el('next').hidden = true;
  el('blindHint').textContent = t('Loading both images…', '正在加载两张图片…');
  try {
    const images = await Promise.all(keys.map((k) => imageAt(asset(item, k))));
    if (ticket !== trial) return;
    pair.setAttribute('aria-busy', 'false');
    const cards = images.map((im, i) => {
      const btn = document.createElement('button');
      const frame = document.createElement('span');
      const caption = document.createElement('span');
      frame.className = 'blindFrame';
      caption.className = 'blindCaption';
      caption.textContent = i ? 'B' : 'A';
      im.alt = '';
      im.draggable = false;
      frame.append(im);
      btn.append(frame, caption);
      pair.append(btn);
      return { btn, frame, caption };
    });
    let zoom = false;
    function position(frame, e) {
      const r = frame.getBoundingClientRect();
      const pct = (v) => Math.min(100, Math.max(0, v * 100)) + '%';
      const x = pct((e.clientX - r.left) / r.width);
      const y = pct((e.clientY - r.top) / r.height);
      for (const im of images) im.style.transformOrigin = x + ' ' + y;
    }
    function inspect(active) {
      zoom = active;
      pair.classList.toggle('zoomed', zoom);
      for (const {btn} of cards) btn.setAttribute('aria-pressed', String(zoom));
      el('blindHint').textContent = zoom
        ? t('Move or drag to compare details. Click again to reset.', '移动或拖动查看细节，再点一次还原。')
        : t('Click either image to zoom both 3×.', '点击任一图片，同步放大 3 倍。');
    }
    function reveal(choice) {
      pair.classList.add('answered');
      el('inspectPick').hidden = false;
      el('inspectPick').onclick = () => inspectSample(item);
      el('blindProgress').value = answers.length;
      el('tie').hidden = true;
      el('next').hidden = false;
      el('next').textContent = round === deck.length - 1 ? t('See results →','查看结果 →') : t('Next →','下一题 →');
      cards.forEach(({btn, frame, caption}, i) => {
        const key = keys[i], chosen = choice === key;
        const label = key === 'target' ? names()[2] : key === 'input' ? names()[0] : 'AdaIR';
        caption.textContent = (i ? 'B' : 'A') + ' · ' + label;
        if (chosen) {
          btn.classList.add('picked');
          const badge = document.createElement('span');
          badge.textContent = t('✓ Your pick', '✓ 你的选择');
          caption.append(badge);
        }
        btn.setAttribute('aria-label', caption.textContent + t(' · Toggle linked zoom', ' · 切换同步放大'));
        btn.onclick = (e) => {
          if (!zoom) {
            if (e.detail) position(frame, e);
            else for (const im of images) im.style.transformOrigin = 'center';
          }
          inspect(!zoom);
        };
        frame.onpointermove = (e) => { if (zoom) position(frame, e); };
      });
      inspect(false);
      const metric = (k) => item[k + '_psnr_db'].toFixed(2) + ' dB / ' + item[k + '_ssim'].toFixed(4);
      el('answer').textContent =
        (choice === 'tie' ? t('No preference · ', '难以区分 · ') : '') +
        taskName(item) + ' · ' + item.id + ' · PSNR / SSIM · ' +
        names()[0] + ' ' + metric('input') + ' → AdaIR ' + metric('restored');
      const next = deck[round + 1];
      if (next) for (const k of ['restored', el('mode').value]) {
        const prefetch = new Image();
        prefetch.fetchPriority = 'low';
        prefetch.src = asset(next.item, k);
      }
    }
    if (revealed) reveal(answers[round].choice);
    else {
      el('blindHint').textContent = ref ? t('Select the reference image.', '请选择参考图。') : t('Select the image you prefer.', '请选择你更喜欢的图片。');
      const choose = (choice) => {
        if (ticket !== trial || answers.length !== round) return;
        answers.push({ item, choice });
        reveal(choice);
      };
      cards.forEach(({btn}, i) => { btn.onclick = () => choose(keys[i]); });
      el('tie').disabled = false;
      el('tie').onclick = () => choose('tie');
    }
  } catch {
    if (ticket === trial) {
      el('choices').removeAttribute('aria-busy');
      el('blindHint').textContent = '';
      errorMessage();
    }
  }
}
el('mode').onchange = el('restart').onclick = restart;
el('next').onclick = () => {
  if (answers.length !== round + 1) return;
  round++;
  blind();
};

// Local files never leave this page. Use the same FFT as the main viewer.
let source,
  analysis,
  generation = 0,
  fileId = 0;
const noise = Float32Array.from({ length: NN }, () => Math.random() * 2 - 1);
function inspectSample(item) {
  selected = SAMPLES.indexOf(item);
  document.querySelector('[data-view="map"]').click();
  window.scrollTo(0,0);
}
let example = false;
async function loadExample() {
  const id = ++fileId;
  const sample = SAMPLES.find(s => s.id === '210088') || SAMPLES[5];
  el('sourceName').textContent = t('Loading example…', '正在载入示例…');
  try {
    const im = await imageAt(asset(sample,'target'));
    if (id !== fileId) return;
    const side = Math.min(im.naturalWidth, im.naturalHeight);
    source = canvas(N,N);
    source.getContext('2d').drawImage(im,(im.naturalWidth-side)/2,(im.naturalHeight-side)/2,side,side,0,0,N,N);
    example = true;
    el('file').value = '';
    await processPhoto();
  } catch {
    if (id === fileId) el('sourceName').textContent = t('Choose a local photo to begin.', '选择本地照片开始。');
  }
}
el('demoPhoto').onclick = loadExample;
for (const btn of document.querySelectorAll('[data-effect]')) btn.onclick = () => {
  el('effect').value = btn.dataset.effect;
  el('strength').value = btn.dataset.effect === 'jpeg' ? 88 : 45;
  processPhoto();
};
async function readPhoto(file) {
  if (!file) return;
  const id = ++fileId;
  el('message').textContent = '';
  try {
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 20 * 1024 * 1024)
      throw Error();
    const bitmap = await createImageBitmap(file);
    try {
      if (id !== fileId) return;
      const side = Math.min(bitmap.width, bitmap.height);
      source = canvas(N, N);
      source
        .getContext('2d')
        .drawImage(
          bitmap,
          (bitmap.width - side) / 2,
          (bitmap.height - side) / 2,
          side,
          side,
          0,
          0,
          N,
          N,
        );
    } finally {
      bitmap.close();
    }
    example = false;
    processPhoto();
  } catch {
    if (id === fileId)
      el('message').textContent = t(
        'Choose a valid PNG, JPEG or WebP up to 20 MB.',
        '请选择不超过 20 MB 的有效 PNG、JPEG 或 WebP 图片。',
      );
  }
}
el('file').onchange = (e) => readPhoto(e.target.files[0]);
el('drop').ondragover = (e) => e.preventDefault();
el('drop').ondrop = (e) => {
  e.preventDefault();
  readPhoto(e.dataTransfer.files[0]);
};
function plane(c) {
  const pixels = c.getContext('2d').getImageData(0, 0, N, N).data;
  const ch = 'RGB'.indexOf(el('channel').value);
  return Float64Array.from({ length: NN }, (_, i) => {
    const k = i * 4;
    return ch < 0 ? 0.299 * pixels[k] + 0.587 * pixels[k + 1] + 0.114 * pixels[k + 2] : pixels[k + ch];
  });
}
async function processPhoto() {
  const effect = el('effect').value,
    strength = Number(el('strength').value);
  el('strength').disabled = effect === 'none';
  el('save').disabled = !source;
  if (!source) {
    renderFFT();
    return;
  }
  el('sourceName').textContent = example ? t('BSD68 · clean reference','BSD68 · 清晰参考图') : t('Local photo','本地照片');
  for (const btn of document.querySelectorAll('[data-effect]'))
    btn.setAttribute('aria-pressed',String(btn.dataset.effect === effect));
  const id = ++generation;
  const work = canvas(N, N),
    context = work.getContext('2d');
  if (effect === 'blur') context.filter = 'blur(' + strength / 15 + 'px)';
  const input =
    effect === 'jpeg' && strength
      ? await imageAt(source.toDataURL('image/jpeg', 1 - strength * 0.0099))
      : source;
  if (id !== generation) return;
  context.drawImage(input, 0, 0);
  const original = plane(source),
    changed = plane(work);
  if (effect === 'noise')
    for (let i = 0; i < NN; i++)
      changed[i] = Math.max(0, Math.min(255, changed[i] + strength * noise[i]));
  analysis = { original, changed, first: transform(original), second: transform(changed) };
  renderFFT();
}
function renderFFT() {
  const r = Number(el('radius').value);
  el('bins').textContent = r;
  if (!analysis) return;
  const { original, changed, first, second } = analysis;
  const a = decompose(first, r, r),
    b = decompose(second, r, r);
  const scale =
    255 /
    Math.max(
      1,
      a.mag.reduce((m, v) => Math.max(m, v), 0),
      b.mag.reduce((m, v) => Math.max(m, v), 0),
    );
  el('plots').replaceChildren();
  function plot(name, values, factor = 1, offset = 0) {
    const c = figure(el('plots'), name);
    c.width = c.height = N;
    const context = c.getContext('2d'),
      data = context.createImageData(N, N);
    for (let i = 0; i < NN; i++) {
      data.data.fill(values[i] * factor + offset, 4 * i, 4 * i + 3);
      data.data[4 * i + 3] = 255;
    }
    context.putImageData(data, 0, 0);
  }
  plot(t('Original', '原图'), original);
  plot(t('Modified', '处理后'), changed);
  plot(t('Low pass', '低通'), b.low);
  plot(t('Original FFT', '原始频谱'), a.mag, scale);
  plot(t('Modified FFT', '处理后频谱'), b.mag, scale);
  plot(t('High pass · 3×', '高通 · 3 倍'), b.high, 3, 128);
  for (const c of [...el('plots').querySelectorAll('canvas')].slice(3,5)) {
    const pen = c.getContext('2d');
    pen.strokeStyle = '#89ffdf';
    const side = Math.min(2*r+1,N);
    pen.strokeRect(N/2-r+.5,N/2-r+.5,Math.max(1,side-1),Math.max(1,side-1));
  }
  const outside = part => Number.isFinite(part.share) ? (100*Math.max(0,1-part.share)).toFixed(2)+'%' : '—';
  el('outside').textContent = t('High-band share · original → modified   ', '高频占比 · 原图 → 处理后   ') + outside(a) + ' → ' + outside(b);
  el('energy').textContent =
    t('Low-band energy (including DC) ', '低频能量占比（含直流） ') +
    (Number.isFinite(b.share) ? (100 * b.share).toFixed(2) + '%' : '—');
}
for (const key of ['channel', 'effect', 'strength']) el(key).oninput = processPhoto;
el('radius').oninput = renderFFT;
el('save').onclick = () => {
  const out = canvas(3 * N, 2 * (N + 36)),
    context = out.getContext('2d');
  context.fillStyle = '#071220';
  context.fillRect(0, 0, out.width, out.height);
  context.fillStyle = 'white';
  context.font = '16px sans-serif';
  el('plots')
    .querySelectorAll('canvas')
    .forEach((c, i) => {
      const x = (i % 3) * N,
        y = Math.floor(i / 3) * (N + 36);
      context.drawImage(c, x, y);
      context.fillText(c.nextSibling.textContent, x + 12, y + N + 24);
    });
  const link = document.createElement('a');
  link.href = out.toDataURL();
  link.download = 'frequency.png';
  link.click();
};

// A guided comparison every minute, with manual chapter navigation.
let chapter = 0,
  timer;
function slides() {
  if (el('route').value === '3') return [0, 10, 20];
  if (el('route').value === '6') return [0, 5, 10, 15, 20, 'forensics'];
  return [0, 5, 10, 15, 20];
}
function splitAt(value) {
  el('split').value = value;
  el('wipe').style.setProperty('--split',value+'%');
  el('wipe').classList.remove('sweeping');
  el('sweep').setAttribute('aria-pressed','false');
}
el('split').oninput = e => splitAt(e.target.value);
el('sweep').onclick = () => {
  if (el('wipe').classList.contains('sweeping')) splitAt(50);
  else {
    el('wipe').classList.add('sweeping');
    el('sweep').setAttribute('aria-pressed','true');
  }
};
function present() {
  const order = slides();
  chapter = Math.min(chapter, order.length - 1);
  el('jump').replaceChildren(...order.map((idx, i) => new Option(idx === 'forensics' ? t('Fixed-weight interventions', '固定权重干预') : taskName(SAMPLES[idx]), i)));
  el('jump').value = chapter;
  const comparing = order[chapter] === 'forensics';
  el('page').textContent = (chapter + 1) + ' / ' + order.length;
  el('play').textContent = timer ? t('Pause', '暂停') : t('Play', '自动播放');
  el('effects').hidden = !comparing;
  el('wipe').hidden = el('sweep').hidden = el('slideTools').querySelector('span').hidden = comparing;
  if (comparing) {
    el('heading').textContent = t('Closing masks vs. bypassing attention', '关闭掩码与旁路注意力的对照');
    el('inspectSlide').textContent = t('Explore interventions ↗', '查看干预实验 ↗');
    el('inspectSlide').onclick = () => { location.href = '../index.html#forensicDash'; };
    const get = (task, variant) => INTERVENTIONS.summary.find(r => r.task === task && r.variant === variant);
    const delta = r => (r.delta_db > 0 ? '+' : '') + r.delta_db.toFixed(4);
    const table = document.createElement('table');
    table.createCaption().textContent = t('Mean ΔPSNR vs. the released model (dB)', '相对原模型的平均 ΔPSNR（dB）');
    const head = table.createTHead().insertRow();
    for (const label of [t('Task','任务'),t('Closed','关闭掩码'),t('Bypass','旁路')]) {
      const cell = document.createElement('th');
      cell.textContent = label;
      head.append(cell);
    }
    const body = table.createTBody();
    for (const task of Object.keys(tasks)) {
      const row = body.insertRow();
      row.insertCell().textContent = t(...tasks[task]);
      for (const variant of ['closed','bypass']) row.insertCell().textContent = delta(get(task, variant));
      if (task === 'dehaze') row.className = 'sots';
    }
    el('effects').replaceChildren(table);
    const haze = get('dehaze','bypass');
    el('slideStats').textContent = t(
      'Bypass improved PSNR on ' + haze.psnr_up + ' of ' + haze.n + ' SOTS images. Mean PSNR fell on the other four tasks.',
      '旁路后，SOTS 中 ' + haze.n + ' 张有 ' + haze.psnr_up + ' 张 PSNR 提高。其他四项任务的平均 PSNR 均下降。');
    el('note').textContent = t(
      'Closing masks keeps attention active. Bypass keeps only η ⊙ X. All 14 SOTS exceptions gained PSNR over the released model, but 11 still scored below the input.',
      '关闭掩码时注意力仍参与计算，旁路只保留 η ⊙ X。14 张去雾异常图相对原模型的 PSNR 均提高，但其中 11 张仍低于退化输入。');
    return;
  }
  el('inspectSlide').textContent = t('Inspect gain map ↗','查看这张图的增益图 ↗');
  const s = SAMPLES[order[chapter]];
  el('heading').textContent = taskName(s) + ' · ' + s.id;
  el('inspectSlide').onclick = () => inspectSample(s);
  const avg = EVALS.find(row => row.task === s.task);
  const score = (label,value) => {
    const node = document.createElement('div'), number = document.createElement('strong');
    number.textContent = value;
    node.append(label,number);
    return node;
  };
  el('slideStats').replaceChildren(
    score(t('Image PSNR','单图 PSNR'),s.input_psnr_db.toFixed(2)+' → '+s.restored_psnr_db.toFixed(2)+' dB'),
    score(t('Image SSIM','单图 SSIM'),s.input_ssim.toFixed(4)+' → '+s.restored_ssim.toFixed(4)),
    score(t('Test mean','测试集均值')+' · '+avg.n+t(' pairs',' 对'),Number(avg.restored_psnr_db).toFixed(2)+' dB / '+Number(avg.restored_ssim).toFixed(4))
  );
  el('before').src = asset(s, 'input');
  el('after').src = asset(s, 'restored');
  const prompts = {
    enhance: t('Look at shadow detail and color.', '观察暗部细节与色彩。'),
    denoise_25: t('Compare fine textures with smooth surfaces.', '对比细密纹理与平坦表面。'),
    derain: t('Can you distinguish rain from narrow lines?', '看看去雨后细线是否保留。'),
    dehaze: t('Check distant contrast and the sky.', '观察远景对比度和天空。'),
    deblur: t('Inspect the contours of moving objects.', '观察运动物体的轮廓。'),
  };
  el('note').textContent = prompts[s.task];
}
function stop() {
  clearInterval(timer);
  timer = null;
}
function move(step) {
  stop();
  chapter = (chapter + step + slides().length) % slides().length;
  present();
}
el('back').onclick = () => move(-1);
el('forward').onclick = () => move(1);
el('jump').onchange = (e) => {
  chapter = Number(e.target.value);
  move(0);
};
el('route').onchange = () => {
  chapter = 0;
  move(0);
};
el('play').onclick = () => {
  if (timer) stop();
  else
    timer = setInterval(() => {
      if (chapter === slides().length - 1) stop();
      else chapter++;
      present();
    }, 60000);
  present();
};
el('full').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    el('message').textContent = t('Full screen unavailable', '当前环境不支持全屏');
  }
};
document.onkeydown = (e) => {
  if (view === 'talk' && !['SELECT','INPUT'].includes(e.target.tagName) && ['ArrowLeft', 'ArrowRight'].includes(e.key)) {
    e.preventDefault();
    move(e.key === 'ArrowRight' ? 1 : -1);
  }
};
const controls = {
  map: ['opacity'],
  blind: ['mode'],
  fft: ['channel', 'effect', 'strength', 'radius'],
  talk: ['route'],
};
for (const key of Object.values(controls).flat()) {
  const node = el(key),
    value = params.get(key);
  if (
    value !== null &&
    (node.type === 'range' || Array.from(node.options).some((o) => o.value === value))
  )
    node.value = value;
}
chapter = Math.max(0, Math.min(slides().length - 1, parseInt(params.get('chapter'), 10) || 0));
let view = Object.hasOwn(controls, params.get('view')) ? params.get('view') : 'map';
function show() {
  translate();
  el('message').textContent = '';
  for (const button of document.querySelectorAll('[data-view]')) {
    const active = button.dataset.view === view;
    button.setAttribute('aria-current', String(active));
    el(button.dataset.view).hidden = !active;
  }
  if (view === 'map') openMap();
  if (view === 'blind') deck.length ? blind() : restart();
  if (view === 'fft') {
    if (!source) {
      if (!params.has('effect') && !fileId) el('effect').value = 'noise';
      loadExample();
    } else processPhoto();
  }
  if (view === 'talk') present();
}
for (const button of document.querySelectorAll('[data-view]'))
  button.onclick = () => {
    stop();
    request++;
    trial++;
    view = button.dataset.view;
    show();
  };
el('lang').onclick = () => {
  zh = !zh;
  show();
};
el('share').onclick = async () => {
  const url = new URL(location.href);
  url.search = '';
  url.hash = '';
  const q = url.searchParams;
  q.set('view', view);
  for (const key of controls[view]) q.set(key, el(key).value);
  if (view === 'map') {
    q.set('sample', SAMPLES[selected].id);
    if (current && box) q.set('box', [box.x, box.y, box.w, box.h].join(','));
  }
  if (view === 'talk') q.set('chapter', chapter);
  try {
    await navigator.clipboard.writeText(url.href);
    el('message').textContent = t('View link copied', '已复制视图链接');
  } catch {
    el('message').textContent = url.href;
  }
};
show();
