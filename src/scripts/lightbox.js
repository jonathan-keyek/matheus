function initLightbox() {
  const triggers = Array.from(document.querySelectorAll('[data-lightbox]'));
  const root = document.getElementById('lightbox');
  if (!triggers.length || !root) return;

  const imgEl = root.querySelector('.lightbox-img');
  const videoEl = root.querySelector('.lightbox-video');
  const captionEl = root.querySelector('.lightbox-caption');
  const counterEl = root.querySelector('.lightbox-counter');
  const closeBtn = root.querySelector('.lightbox-close');
  const prevBtn = root.querySelector('.lightbox-prev');
  const nextBtn = root.querySelector('.lightbox-next');

  const groups = new Map();
  triggers.forEach((trigger) => {
    const group = trigger.dataset.lightboxGroup || 'default';
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push(trigger);
  });

  let activeGroup = [];
  let activeIndex = 0;
  let lastFocused = null;

  function render() {
    const trigger = activeGroup[activeIndex];
    const alt = trigger.dataset.lightboxAlt || '';
    const isVideo = trigger.dataset.lightboxType === 'video';

    // Always stop any playing video before swapping — otherwise the audio
    // keeps running under a now-hidden or replaced element.
    videoEl.pause();
    videoEl.removeAttribute('src');
    videoEl.load();

    if (isVideo) {
      imgEl.hidden = true;
      videoEl.hidden = false;
      videoEl.src = trigger.dataset.lightboxSrc;
      videoEl.load();
    } else {
      videoEl.hidden = true;
      imgEl.hidden = false;
      imgEl.src = trigger.dataset.lightboxSrc;
      imgEl.alt = alt;
    }

    captionEl.textContent = alt;
    counterEl.textContent = `${activeIndex + 1} / ${activeGroup.length}`;
    const multiple = activeGroup.length > 1;
    prevBtn.hidden = !multiple;
    nextBtn.hidden = !multiple;
  }

  function open(trigger) {
    const group = trigger.dataset.lightboxGroup || 'default';
    activeGroup = groups.get(group) || [trigger];
    activeIndex = activeGroup.indexOf(trigger);
    lastFocused = document.activeElement;

    render();
    root.classList.add('is-open');
    root.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    closeBtn.focus();
    document.addEventListener('keydown', onKeydown);
  }

  function close() {
    videoEl.pause();
    root.classList.remove('is-open');
    root.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    document.removeEventListener('keydown', onKeydown);
    if (lastFocused) lastFocused.focus();
  }

  function step(delta) {
    activeIndex = (activeIndex + delta + activeGroup.length) % activeGroup.length;
    render();
  }

  function onKeydown(event) {
    if (event.key === 'Escape') close();
    if (event.key === 'ArrowRight') step(1);
    if (event.key === 'ArrowLeft') step(-1);
  }

  triggers.forEach((trigger) => {
    trigger.addEventListener('click', () => open(trigger));
  });

  closeBtn.addEventListener('click', close);
  prevBtn.addEventListener('click', () => step(-1));
  nextBtn.addEventListener('click', () => step(1));
  root.addEventListener('click', (event) => {
    if (event.target === root) close();
  });
}

// Re-run on every ClientRouter transition too — the lightbox root and
// its triggers are fresh DOM nodes after each page swap, so listeners
// need rebinding rather than persisting from the previous page.
document.addEventListener('astro:page-load', initLightbox);
