function parseAspectRatio(item) {
  const raw = getComputedStyle(item).getPropertyValue('--ar').trim();
  const [w, h] = raw.split('/').map(Number);
  return w && h ? w / h : 4 / 3;
}

function layoutJustified(container) {
  const items = Array.from(container.children).filter((el) =>
    el.classList.contains('mosaic-item')
  );
  if (!items.length) return;

  const styles = getComputedStyle(container);
  const gap = parseFloat(styles.columnGap) || 0;
  const targetRowHeight = parseFloat(styles.getPropertyValue('--row-h')) || 260;
  // clientWidth rounds to an integer; the real layout box is sub-pixel.
  // Measure precisely and still shave off a couple of px, since rows are
  // sized to fill the container exactly and any overshoot — even a
  // fraction of a px — is enough for flex-wrap to bump the last item
  // in a row onto its own line.
  const containerWidth = container.getBoundingClientRect().width - 2;
  if (containerWidth <= 0) return;

  const ars = items.map(parseAspectRatio);

  // Greedy-pack items into rows until each row's natural width (at the
  // target row height) reaches the container width.
  const rows = [];
  let indices = [];
  let arSum = 0;

  ars.forEach((ar, i) => {
    indices.push(i);
    arSum += ar;
    const naturalWidth = arSum * targetRowHeight + gap * (indices.length - 1);
    if (naturalWidth >= containerWidth) {
      rows.push({ indices, arSum });
      indices = [];
      arSum = 0;
    }
  });
  if (indices.length) rows.push({ indices, arSum });

  // Avoid a lone "widow" tile in the final row by borrowing one back
  // from the previous row, then both rows are re-measured below.
  if (rows.length >= 2) {
    const last = rows[rows.length - 1];
    const prev = rows[rows.length - 2];
    if (last.indices.length === 1 && prev.indices.length > 1) {
      const borrowed = prev.indices.pop();
      prev.arSum -= ars[borrowed];
      last.indices.unshift(borrowed);
      last.arSum += ars[borrowed];
    }
  }

  const MAX_LAST_ROW_STRETCH = 1.6;
  // Galleries explicitly opted into `fill` (small, deliberate sections)
  // skip the stretch cap entirely — the last row always fills full width,
  // however tall that makes it, rather than leaving a half-empty row.
  const uncapped = container.dataset.mosaicFill === 'true';

  rows.forEach((row, rowIndex) => {
    const isLastRow = rowIndex === rows.length - 1;
    const gapTotal = gap * (row.indices.length - 1);
    let rowHeight = (containerWidth - gapTotal) / row.arSum;

    if (!uncapped && isLastRow && rowHeight > targetRowHeight * MAX_LAST_ROW_STRETCH) {
      rowHeight = targetRowHeight;
    }

    row.indices.forEach((idx) => {
      const el = items[idx];
      el.style.flexGrow = '0';
      el.style.flexShrink = '0';
      el.style.flexBasis = 'auto';
      el.style.height = `${rowHeight}px`;
      el.style.width = `${ars[idx] * rowHeight}px`;
    });
  });
}

function initJustifiedGalleries() {
  const containers = document.querySelectorAll('[data-mosaic]');
  if (!containers.length) return;

  containers.forEach((container) => {
    const relayout = () => layoutJustified(container);
    relayout();

    if ('ResizeObserver' in window) {
      let frame;
      const observer = new ResizeObserver(() => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(relayout);
      });
      observer.observe(container);
    } else {
      window.addEventListener('resize', relayout, { passive: true });
    }
  });
}

document.addEventListener('astro:page-load', initJustifiedGalleries);
