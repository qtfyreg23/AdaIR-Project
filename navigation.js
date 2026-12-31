(() => {
  const nav = document.getElementById('nav');
  const toggle = document.getElementById('menu');
  const language = document.getElementById('language');
  const progress = document.getElementById('readingProgress');
  const back = document.getElementById('backTop');
  const mobile = matchMedia('(max-width:960px)');
  const groups = [...nav.querySelectorAll('.nav-group')];
  const links = [...nav.querySelectorAll('a')];
  const targets = links.map(link => document.querySelector(link.hash));
  const film = document.querySelector('header .paper');
  let active, opened, pinned, timer;

  function show(group, pin = false) {
    clearTimeout(timer);
    opened = group;
    pinned = pin;
    for (const item of groups) {
      item.querySelector('button').setAttribute('aria-expanded', item === group);
      item.querySelector('.nav-panel').hidden = item !== group;
    }
  }
  function menu(open) {
    if (!open && !opened && !nav.classList.contains('open')) return;
    nav.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', open);
    toggle.textContent = open ? '×' : '☰';
    show(open ? active?.closest('.nav-group') : null, open);
    if (open) {
      nav.scrollTop = 0;
      const first = active || links[0];
      first.focus({preventScroll:true});
      if (first.getBoundingClientRect().bottom > nav.getBoundingClientRect().bottom) {
        nav.scrollTop += first.getBoundingClientRect().bottom - nav.getBoundingClientRect().bottom + 8;
      }
    }
  }
  toggle.onclick = () => menu(!nav.classList.contains('open'));
  mobile.addEventListener('change', () => menu(false));
  for (const group of groups) {
    const button = group.querySelector('button');
    const items = [...group.querySelectorAll('a')];
    button.onclick = () => {
      show(opened === group && pinned ? null : group, true);
      if (mobile.matches && opened) {
        const bounds = group.getBoundingClientRect();
        const area = nav.getBoundingClientRect();
        if (bounds.bottom > area.bottom) {
          nav.scrollTop += Math.min(bounds.top - area.top, bounds.bottom - area.bottom + 8);
        }
      }
    };
    group.onpointerenter = e => {
      if (mobile.matches || e.pointerType !== 'mouse') return;
      if (opened === group) clearTimeout(timer);
      else if (!pinned) show(group);
    };
    group.onpointerleave = e => {
      if (!mobile.matches && e.pointerType === 'mouse' && !pinned) {
        timer = setTimeout(() => show(null), 200);
      }
    };
    group.onkeydown = e => {
      if (!['ArrowDown','ArrowUp','Home','End'].includes(e.key)) return;
      e.preventDefault();
      show(group, true);
      const i = items.indexOf(e.target);
      const last = items.length - 1;
      const next = e.key === 'Home' ? 0 : e.key === 'End' ? last :
        e.key === 'ArrowDown' ? (i + 1) % items.length : i <= 0 ? last : i - 1;
      items[next].focus();
    };
  }
  nav.addEventListener('focusin', e => {
    if (opened && !opened.contains(e.target) && !mobile.matches) show(null);
    else if (opened && e.target.matches('.nav-panel a')) show(opened, true);
  });
  nav.onclick = e => {
    const link = e.target.closest('a');
    if (!link) return;
    const target = document.querySelector(link.hash);
    if (target instanceof HTMLDetailsElement) target.open = true;
    menu(false);
  };
  function dismiss(e) {
    if (toggle.contains(e.target) || language.contains(e.target)) return;
    if (!nav.contains(e.target)) menu(false);
  }
  document.addEventListener('click', dismiss);
  document.addEventListener('focusin', dismiss);
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (mobile.matches && nav.classList.contains('open')) {
      menu(false);
      toggle.focus();
    } else if (opened) {
      const button = opened.querySelector('button');
      show(null);
      button.focus();
    }
  });

  function update() {
    const end = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    const ratio = Math.min(1, Math.max(0, scrollY / end));
    progress.style.transform = 'scaleX(' + ratio + ')';
    back.hidden = scrollY < innerHeight;
    const index = scrollY >= end - 2 ? links.length - 1 :
      targets.findLastIndex(el => el.getBoundingClientRect().top <= 140);
    if (active === links[index]) return;
    active = links[index];
    for (const link of [...links, film]) {
      const current = link.hash === active?.hash;
      link.classList.toggle('active', current);
      if (current) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
    for (const group of groups) {
      group.querySelector('button').classList.toggle('active', group.contains(active || null));
    }
  }
  function translate() {
    const zh = document.documentElement.lang.startsWith('zh');
    nav.setAttribute('aria-label', zh ? '章节导航' : 'Sections');
    toggle.setAttribute('aria-label', zh ? '切换导航菜单' : 'Toggle navigation');
    back.setAttribute('aria-label', zh ? '返回顶部' : 'Back to top');
    requestAnimationFrame(update);
  }
  new MutationObserver(translate).observe(document.documentElement, {attributes:true,attributeFilter:['lang']});
  new ResizeObserver(update).observe(document.body);
  window.addEventListener('scroll', update, {passive:true});
  window.addEventListener('resize', update);
  translate();
})();
