function initHeroCursor() {
  const cursorEl = document.getElementById('hero-cursor');
  const logoImg = cursorEl?.querySelector('.hero-cursor-logo');
  if (!cursorEl || !logoImg) return;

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
