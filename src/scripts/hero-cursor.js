function initHeroCursor() {
  const cursorEl = document.getElementById('hero-cursor');
  const logoImg = cursorEl?.querySelector('.hero-cursor-logo');
  if (!cursorEl || !logoImg) return;

  // pointerenter/pointerleave fire for touch too, unlike mouseenter. A tap
  // has no real "cursor position" to float a logo at, and — since a tap
  // usually fires pointerdown/navigate before a matching pointerleave —
  // the logo can get stranded visible. This is a stand-in for a mouse
  // cursor, so it should only ever exist where a mouse actually does.
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

  function moveTo(x, y) {
    cursorEl.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
  }

  document.querySelectorAll('.thumb[data-cursor-logo]').forEach((thumb) => {
    const src = thumb.dataset.cursorLogo;

    thumb.addEventListener('pointerenter', (event) => {
      logoImg.src = src;
      moveTo(event.clientX, event.clientY);
      cursorEl.classList.add('is-visible');
    });

    thumb.addEventListener('pointermove', (event) => {
      moveTo(event.clientX, event.clientY);
    });

    thumb.addEventListener('pointerleave', () => {
      cursorEl.classList.remove('is-visible');
    });
  });
}

document.addEventListener('astro:page-load', initHeroCursor);
