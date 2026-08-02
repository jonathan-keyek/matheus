function fitTextToContainer(el) {
  const container = el.parentElement;
  if (!container) return;

  el.style.whiteSpace = 'nowrap';
  el.style.display = 'inline-block';
  // Reset to a known baseline size so the natural (unscaled) width is
  // measured consistently regardless of whatever size a prior run left.
  el.style.fontSize = '100px';

  const naturalWidth = el.scrollWidth;
  const containerWidth = container.clientWidth;
  if (!naturalWidth || !containerWidth) return;

  el.style.fontSize = `${(containerWidth / naturalWidth) * 100}px`;
}

function initFitText() {
  const targets = document.querySelectorAll('[data-fit-text]');
  if (!targets.length) return;

  targets.forEach((el) => {
    const relayout = () => fitTextToContainer(el);
    relayout();

    if ('ResizeObserver' in window && el.parentElement) {
      const observer = new ResizeObserver(relayout);
      observer.observe(el.parentElement);
    } else {
      window.addEventListener('resize', relayout, { passive: true });
    }
  });
}

document.addEventListener('astro:page-load', initFitText);
