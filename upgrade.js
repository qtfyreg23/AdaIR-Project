/* Interactive SOTA baseline comparison & visible Distill-style Forensic Dashboard.
 * Reads directly from AUDIT, INTERVENTIONS and EVALS — zero external dependencies.
 * Default English; automatically updates on <html lang> switch.
 */
(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const t = (en, zh) => (document.documentElement.lang.startsWith('zh') ? zh : en);
  const num = (v, d = 2) => Number(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  const int = v => Number(v).toLocaleString('en-US');
  const signed = (v, d = 3) => (v > 0 ? '+' : v < 0 ? '−' : '') + num(Math.abs(v), d);

  const updaters = [];

  // =========================================================================
  // 1. SOTA Context Card inside #results (Verified arXiv:2403.14614 Table 5)
  // =========================================================================
  const sotaHost = byId('sotaContext');
  if (sotaHost && typeof EVALS !== 'undefined') {
    const ourByTask = Object.fromEntries(EVALS.map(r => [r.task, Number(r.restored_psnr_db)]));
    const ourAvg = (ourByTask.dehaze + ourByTask.derain + ourByTask.denoise_25 + ourByTask.deblur + ourByTask.enhance) / 5;
    const BASELINES = [
      { name: 'AdaIR (Paper, Table 5)', zh: 'AdaIR（论文 Table 5）', cls: 'isAdair', avg: 30.20, dehaze: 30.53, derain: 38.02, denoise_25: 31.35, deblur: 28.12, enhance: 23.00 },
      { name: 'AdaIR (Our 1,794 repro)', zh: 'AdaIR（本组 1,794 对复现）', cls: 'isAdair isOurs', avg: Number(ourAvg.toFixed(2)), dehaze: Number(ourByTask.dehaze.toFixed(2)), derain: Number(ourByTask.derain.toFixed(2)), denoise_25: Number(ourByTask.denoise_25.toFixed(2)), deblur: Number(ourByTask.deblur.toFixed(2)), enhance: Number(ourByTask.enhance.toFixed(2)) },
      { name: 'IDR (CVPR 2023)', zh: 'IDR（CVPR 2023）', cls: '', avg: 28.34, dehaze: 25.24, derain: 35.63, denoise_25: 31.60, deblur: 27.87, enhance: 21.34 },
      { name: 'DGUNet', zh: 'DGUNet', cls: '', avg: 28.32, dehaze: 24.78, derain: 36.62, denoise_25: 31.10, deblur: 27.25, enhance: 21.87 },
      { name: 'MPRNet', zh: 'MPRNet', cls: '', avg: 28.27, dehaze: 24.27, derain: 38.16, denoise_25: 31.35, deblur: 26.87, enhance: 20.84 },
      { name: 'NAFNet', zh: 'NAFNet', cls: '', avg: 27.76, dehaze: 25.23, derain: 35.56, denoise_25: 31.02, deblur: 26.53, enhance: 20.49 },
      { name: 'Restormer (Backbone)', zh: 'Restormer（主干基线）', cls: 'isBackbone', avg: 27.60, dehaze: 24.09, derain: 34.81, denoise_25: 31.49, deblur: 27.22, enhance: 20.41 },
      { name: 'AirNet', zh: 'AirNet', cls: '', avg: 25.49, dehaze: 21.04, derain: 32.98, denoise_25: 30.91, deblur: 24.35, enhance: 18.18 },
      { name: 'Transweather', zh: 'Transweather', cls: '', avg: 25.22, dehaze: 21.32, derain: 29.43, denoise_25: 29.00, deblur: 25.12, enhance: 21.21 },
    ];
    const TABS = [
      ['avg', '5-Task Average', '五任务均值'],
      ['dehaze', 'Dehazing (SOTS)', '去雾 (SOTS)'],
      ['derain', 'Deraining (Rain100L)', '去雨 (Rain100L)'],
      ['denoise_25', 'Denoising (BSD68)', '去噪 (BSD68)'],
      ['deblur', 'Deblurring (GoPro)', '去模糊 (GoPro)'],
      ['enhance', 'Low-Light (LOL-v1)', '低光 (LOL-v1)'],
    ];
    let metric = 'avg';

    function renderSota() {
      const btnBox = byId('sotaTabs');
      btnBox.replaceChildren(...TABS.map(([k, en, zh]) => {
        const b = document.createElement('button');
        b.textContent = t(en, zh);
        b.setAttribute('aria-pressed', String(k === metric));
        b.onclick = () => { metric = k; renderSota(); };
        return b;
      }));
      const vals = BASELINES.map(b => b[metric]);
      const hi = Math.max(...vals);
      const idr = BASELINES.find(b => b.name.startsWith('IDR'))[metric];
      const rest = BASELINES.find(b => b.name.startsWith('Restormer'))[metric];
      const adair = BASELINES[0][metric];
      const bars = byId('sotaBars');
      bars.replaceChildren(...BASELINES.map(b => {
        const v = b[metric];
        const pct = 100 * v / hi;
        const row = document.createElement('div');
        row.className = 'sotaRow ' + b.cls;
        const name = document.createElement('span');
        name.textContent = t(b.name, b.zh);
        const track = document.createElement('div');
        track.className = 'sotaTrack';
        const fill = document.createElement('div');
        fill.className = 'sotaFill';
        fill.style.width = pct.toFixed(1) + '%';
        track.append(fill);
        const val = document.createElement('span');
        val.className = 'sotaVal';
        val.textContent = num(v, 2) + ' dB';
        row.append(name, track, val);
        return row;
      }));
      const gainIdr = adair - idr;
      const gainRest = adair - rest;
      byId('sotaSummary').innerHTML = t(
        `<span>AdaIR vs. Restormer backbone: <strong>${signed(gainRest, 2)} dB</strong></span><span>AdaIR vs. IDR: <strong>${signed(gainIdr, 2)} dB</strong></span><span>Source: Cui et al., ICLR 2025, Table 5 (p. 12) + our 1,794-pair verification.</span>`,
        `<span>AdaIR 对比 Restormer 主干：<strong>${signed(gainRest, 2)} dB</strong></span><span>对比IDR：<strong>${signed(gainIdr, 2)} dB</strong></span><span>数据出处：Cui et al., ICLR 2025 Table 5（第 12 页）与本组 1,794 对全量实测。</span>`
      );
    }
    updaters.push(renderSota);
  }

  // =========================================================================
  // 2. Visible Interactive Forensic Dashboard inside #emptyMask
  // =========================================================================
  if (byId('forensicDash') && typeof AUDIT !== 'undefined' && typeof INTERVENTIONS !== 'undefined') {
    // --- Panel A: 24-Tensor Weight & Gradient Forensics Scatter ---
    const scatterHost = byId('weightScatter');
    const scatterPills = byId('weightGroupPills');
    const GROUPS = [
      { id: 'all', en: 'All 24 tensors', zh: '全部 24 张量', color: '#0f2942' },
      { id: 'mask generator', en: 'Mask predictor (grad=None)', zh: '掩码预测层 (grad=None)', color: '#dc2626' },
      { id: 'never called', en: 'Unused layers (grad=None)', zh: '未调用层 (grad=None)', color: '#d97706' },
      { id: 'low-branch query', en: 'Low query (grad=0, 0.41×)', zh: '低频查询层 (grad=0, 0.41×)', color: '#7c3aed' },
      { id: 'trained control', en: 'Control (grad≠0)', zh: '对照层 (grad≠0)', color: '#008168' },
    ];
    const GCOLOR = Object.fromEntries(GROUPS.map(g => [g.id, g.color]));
    const GLABEL = Object.fromEntries(GROUPS.map(g => [g.id, [g.en, g.zh]]));
    let activeGroup = 'all';

    function drawScatter() {
      if (!scatterHost) return;
      scatterPills.replaceChildren(...GROUPS.map(g => {
        const b = document.createElement('button');
        b.setAttribute('aria-pressed', String(g.id === activeGroup));
        if (g.id !== 'all') {
          const dot = document.createElement('i');
          dot.style.background = g.color;
          b.append(dot);
        }
        b.append(t(g.en, g.zh));
        b.onclick = () => { activeGroup = g.id; drawScatter(); };
        return b;
      }));

      const W = 520, H = 290, m = { l: 50, r: 18, t: 18, b: 42 };
      const x0 = 0.34, x1 = 1.12, y0 = 0.20, y1 = 2.40;
      const sx = v => m.l + ((v - x0) / (x1 - x0)) * (W - m.l - m.r);
      const sy = v => m.t + ((y1 - v) / (y1 - y0)) * (H - m.t - m.b);

      let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${t('24-tensor weight forensics scatter', '24 个权重张量的分布')}">`;
      // Grid lines
      s += '<g stroke="#e3eaef" stroke-width="1">';
      for (const yv of [0.5, 1.0, 1.5, 2.0]) s += `<line x1="${m.l}" x2="${W - m.r}" y1="${sy(yv).toFixed(1)}" y2="${sy(yv).toFixed(1)}"/>`;
      for (const xv of [0.4, 0.6, 0.8, 1.0]) s += `<line x1="${sx(xv).toFixed(1)}" x2="${sx(xv).toFixed(1)}" y1="${m.t}" y2="${H - m.b}"/>`;
      s += '</g>';

      // Uniform init reference crosshairs at (1.0, 1.0)
      s += `<line x1="${sx(1.0).toFixed(1)}" x2="${sx(1.0).toFixed(1)}" y1="${m.t}" y2="${H - m.b}" stroke="#94a3b8" stroke-dasharray="4 3" stroke-width="1.2"/>`;
      s += `<line x1="${m.l}" x2="${W - m.r}" y1="${sy(1.0).toFixed(1)}" y2="${sy(1.0).toFixed(1)}" stroke="#94a3b8" stroke-dasharray="4 3" stroke-width="1.2"/>`;

      // Highlight callout zones
      s += `<rect x="${sx(0.92).toFixed(1)}" y="${sy(1.08).toFixed(1)}" width="${(sx(1.04) - sx(0.92)).toFixed(1)}" height="${(sy(0.92) - sy(1.08)).toFixed(1)}" rx="6" fill="#dc262614" stroke="#dc2626" stroke-dasharray="3 2" stroke-width="1"/>`;
      s += `<text x="${sx(0.91).toFixed(1)}" y="${sy(0.76).toFixed(1)}" text-anchor="end" fill="#991b1b" font-weight="700" font-size="11">${t('Reference U(−b, b)', '初始化参考 U(−b, b)')}</text>`;
      s += `<text x="${sx(0.91).toFixed(1)}" y="${sy(0.63).toFixed(1)}" text-anchor="end" fill="#64748b" font-size="10.2">${t('Mask predictor overlaps unused layers', '掩码层与未调用层重合')}</text>`;

      s += `<rect x="${sx(0.38).toFixed(1)}" y="${sy(0.49).toFixed(1)}" width="${(sx(0.45) - sx(0.38)).toFixed(1)}" height="${(sy(0.35) - sy(0.49)).toFixed(1)}" rx="5" fill="#7c3aed14" stroke="#7c3aed" stroke-dasharray="3 2" stroke-width="1"/>`;
      s += `<text x="${sx(0.465).toFixed(1)}" y="${sy(0.40).toFixed(1)}" fill="#5b21b6" font-weight="700" font-size="10.5">${t('≈0.41× init std (grad = 0)', '约为初始标准差的 0.41 倍（零梯度）')}</text>`;

      // Axis ticks
      for (const yv of [0.5, 1.0, 1.5, 2.0]) s += `<text x="${m.l - 7}" y="${(sy(yv) + 4).toFixed(1)}" text-anchor="end">${yv.toFixed(1)}</text>`;
      for (const xv of [0.4, 0.6, 0.8, 1.0]) s += `<text x="${sx(xv).toFixed(1)}" y="${H - m.b + 16}" text-anchor="middle">${xv.toFixed(1)}</text>`;
      s += `<text x="${(m.l + W - m.r) / 2}" y="${H - 6}" text-anchor="middle" fill="#354e63" font-weight="600">${t('std / init std', '权重标准差 / 理论初始标准差')}</text>`;
      s += `<text transform="translate(14 ${(m.t + H - m.b) / 2}) rotate(-90)" text-anchor="middle" fill="#354e63" font-weight="600">max |w| / b</text>`;

      // Points
      AUDIT.tensors.forEach((r, i) => {
        const dim = activeGroup !== 'all' && r.group !== activeGroup;
        const cx = sx(r.std_over_init).toFixed(1), cy = sy(r.max_over_bound).toFixed(1);
        const col = GCOLOR[r.group] || '#0f2942';
        s += `<circle class="dot" data-idx="${i}" cx="${cx}" cy="${cy}" r="${dim ? 4 : 6.2}" fill="${col}" fill-opacity="${dim ? 0.16 : 0.9}" stroke="#fff" stroke-width="1.3" tabindex="0"/>`;
      });
      s += '</svg>';

      const tip = document.createElement('div');
      tip.className = 'tip';
      tip.hidden = true;
      scatterHost.innerHTML = s;
      scatterHost.append(tip);

      const svg = scatterHost.querySelector('svg');
      for (const c of svg.querySelectorAll('circle.dot')) {
        const show = () => {
          const r = AUDIT.tensors[+c.dataset.idx];
          const [gen, gzh] = GLABEL[r.group] || [r.group, r.group];
          const head = document.createElement('p');
          head.innerHTML = `<strong>AFLB ${r.block} · <code>${r.tensor}</code></strong>`;
          const rows = [
            [t('Group', '分组'), t(gen, gzh)],
            [t('Params', '参数量'), int(r.values)],
            [t('Gradient', '梯度状态'), t(r.probe_gradient, {missing:'无梯度',zero:'零梯度',nonzero:'非零梯度'}[r.probe_gradient])],
            ['max |w| / b', num(r.max_over_bound, 3)],
            [t('std / init', '标准差比值'), num(r.std_over_init, 3)],
          ].map(([k, v]) => {
            const d = document.createElement('div');
            const dot = document.createElement('span');
            dot.className = 'key';
            dot.style.background = GCOLOR[r.group];
            const a = document.createElement('span'); a.textContent = k;
            const b = document.createElement('b'); b.textContent = v;
            d.append(dot, a, b);
            return d;
          });
          tip.replaceChildren(head, ...rows);
          tip.hidden = false;
          const rect = svg.getBoundingClientRect();
          const px = (+c.getAttribute('cx') / W) * rect.width;
          const py = (+c.getAttribute('cy') / H) * rect.height;
          const tx = Math.max(4, Math.min(scatterHost.clientWidth - tip.offsetWidth - 4, px + 14 > scatterHost.clientWidth - tip.offsetWidth ? px - tip.offsetWidth - 14 : px + 14));
          const ty = Math.max(4, Math.min(scatterHost.clientHeight - tip.offsetHeight - 4, py - 24));
          tip.style.transform = `translate(${Math.round(tx)}px, ${Math.round(ty)}px)`;
        };
        c.addEventListener('pointerenter', show);
        c.addEventListener('focus', show);
        c.addEventListener('click', show);
        c.addEventListener('pointerleave', () => { tip.hidden = true; });
        c.addEventListener('blur', () => { tip.hidden = true; });
      }
    }
    updaters.push(drawScatter);

    // --- Panel B: 8,970-Run CUDA Causal Interventions Diverging Chart ---
    const ivHost = byId('interventionChart');
    const ivPills = byId('ivVariantPills');
    const TASK_ORDER = [
      ['enhance', 'LOL-v1 (Low light)', 'LOL-v1（低光）'],
      ['denoise_25', 'BSD68 (Noise)', 'BSD68（去噪）'],
      ['derain', 'Rain100L (Rain)', 'Rain100L（去雨）'],
      ['dehaze', 'SOTS (Dehaze)', 'SOTS（去雾）'],
      ['deblur', 'GoPro (Deblur)', 'GoPro（去模糊）'],
    ];
    const MODES = [
      ['bypass', 'bypass (η ⊙ X)', '旁路（η ⊙ X）'],
      ['closed', 'closed (mask = 0)', '关闭掩码'],
      ['open-1', 'open-1 (2×2)', '强制 2×2'],
      ['open-5', 'open-5 (10×10)', '强制 10×10'],
    ];
    let ivMode = 'bypass';

    function drawInterventions() {
      if (!ivHost) return;
      ivPills.replaceChildren(...MODES.map(([k, en, zh]) => {
        const b = document.createElement('button');
        b.textContent = t(en, zh);
        b.setAttribute('aria-pressed', String(k === ivMode));
        b.onclick = () => { ivMode = k; drawInterventions(); };
        return b;
      }));

      const rows = TASK_ORDER.map(([task, en, zh]) => {
        const rec = INTERVENTIONS.summary.find(r => r.task === task && r.variant === ivMode);
        return { task, en, zh, rec };
      });

      const W = 520, H = 290, m = { l: 124, r: 66, t: 20, b: 42 };
      const lo = ivMode === 'bypass' ? -0.45 : -0.028;
      const hi = ivMode === 'bypass' ? 0.62 : 0.028;
      const sx = v => m.l + ((v - lo) / (hi - lo)) * (W - m.l - m.r);
      const zeroX = sx(0);
      const rowH = (H - m.t - m.b) / rows.length;

      const ticks = ivMode === 'bypass' ? [-0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3, 0.4, 0.5] : [-0.02, -0.01, 0, 0.01, 0.02];
      let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${t('8,970-run CUDA intervention delta PSNR', '8,970 次 CUDA 推理干预 PSNR 变化图')}">`;
      s += '<g stroke="#e3eaef" stroke-width="1">';
      for (const tk of ticks) s += `<line x1="${sx(tk).toFixed(1)}" x2="${sx(tk).toFixed(1)}" y1="${m.t}" y2="${H - m.b}"/>`;
      s += '</g>';
      s += `<line x1="${zeroX.toFixed(1)}" x2="${zeroX.toFixed(1)}" y1="${m.t - 4}" y2="${H - m.b}" stroke="#334e63" stroke-width="1.5"/>`;

      for (const tk of ticks) {
        s += `<text x="${sx(tk).toFixed(1)}" y="${H - m.b + 16}" text-anchor="middle">${tk === 0 ? '0' : (tk > 0 ? '+' : '') + tk}</text>`;
      }
      s += `<text x="${(m.l + W - m.r) / 2}" y="${H - 6}" text-anchor="middle" fill="#354e63" font-weight="600">${t('Mean ΔPSNR vs. released (dB, fixed weights)', '相对官方模型均值 ΔPSNR（dB，固定权重）')}</text>`;

      rows.forEach((item, i) => {
        const yMid = m.t + rowH * (i + 0.5);
        const v = item.rec.delta_db;
        const barH = 22;
        const bx = v >= 0 ? zeroX : sx(v);
        const bw = Math.abs(sx(v) - zeroX);
        const col = v > 0.05 ? '#008577' : v < -0.05 ? '#cc4b28' : v >= 0 ? '#2b8a9c' : '#8b6d5c';
        s += `<text x="${m.l - 10}" y="${(yMid + 4).toFixed(1)}" text-anchor="end" fill="#11233b" font-weight="600">${t(item.en, item.zh)}</text>`;
        s += `<rect data-i="${i}" x="${bx.toFixed(1)}" y="${(yMid - barH / 2).toFixed(1)}" width="${bw.toFixed(1)}" height="${barH}" rx="4" fill="${col}" style="cursor:pointer" tabindex="0"/>`;
        const lbl = signed(v, ivMode === 'bypass' ? 3 : 4) + ' dB';
        const lx = v >= 0 ? bx + bw + 6 : bx - 6;
        const anc = v >= 0 ? 'start' : 'end';
        s += `<text x="${lx.toFixed(1)}" y="${(yMid + 4).toFixed(1)}" text-anchor="${anc}" fill="${col}" font-weight="700" font-size="11.2">${lbl}</text>`;
        // Also add invisible hit row for effortless hover
        s += `<rect data-i="${i}" x="${m.l}" y="${(yMid - rowH / 2).toFixed(1)}" width="${W - m.l - m.r}" height="${rowH.toFixed(1)}" fill="transparent" style="cursor:pointer"/>`;
      });
      s += '</svg>';

      const tip = document.createElement('div');
      tip.className = 'tip';
      tip.hidden = true;
      ivHost.innerHTML = s;
      ivHost.append(tip);

      const svg = ivHost.querySelector('svg');
      for (const hit of svg.querySelectorAll('rect[data-i]')) {
        const show = e => {
          const item = rows[+hit.dataset.i], r = item.rec;
          const head = document.createElement('p');
          head.innerHTML = `<strong>${t(item.en, item.zh)} · ${t(...MODES.find(m => m[0] === ivMode).slice(1))}</strong>`;
          const lines = [
            [t('Mean ΔPSNR', '均值 ΔPSNR'), signed(r.delta_db, 4) + ' dB'],
            [t('Mean ΔSSIM', '均值 ΔSSIM'), signed(r.delta_ssim, 6)],
            [t('Images ↑ / ↓', 'PSNR 升 / 降'), `${int(r.psnr_up)} / ${int(r.psnr_down)} (${int(r.n)})`],
            [t('Images changed', '输出变化图数'), `${int(r.changed)} / ${int(r.n)}`],
          ].map(([k, v]) => {
            const d = document.createElement('div');
            const dot = document.createElement('span'); dot.className = 'key'; dot.style.background = r.delta_db >= 0 ? '#008577' : '#cc4b28';
            const a = document.createElement('span'); a.textContent = k;
            const b = document.createElement('b'); b.textContent = v;
            d.append(dot, a, b);
            return d;
          });
          tip.replaceChildren(head, ...lines);
          tip.hidden = false;
          const boxR = ivHost.getBoundingClientRect();
          const px = (e.clientX ? e.clientX - boxR.left : boxR.width * 0.5);
          const py = (e.clientY ? e.clientY - boxR.top : boxR.height * 0.4);
          tip.style.transform = `translate(${Math.round(Math.max(4, Math.min(ivHost.clientWidth - tip.offsetWidth - 4, px + 12)))}px, ${Math.round(Math.max(4, Math.min(ivHost.clientHeight - tip.offsetHeight - 4, py - 20)))}px)`;
        };
        hit.addEventListener('pointermove', show);
        hit.addEventListener('click', show);
        hit.addEventListener('focus', show);
        hit.addEventListener('blur', () => { tip.hidden = true; });
        hit.addEventListener('pointerleave', () => { tip.hidden = true; });
      }
    }
    updaters.push(drawInterventions);
  }

  function runAll() {
    updaters.forEach(fn => fn());
  }
  runAll();
  window.addEventListener('resize', () => {
    document.querySelectorAll('.dashPlot .tip').forEach(tip => { tip.hidden = true; });
  });
  new MutationObserver(runAll).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
})();
