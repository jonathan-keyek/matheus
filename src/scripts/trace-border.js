const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

const DRAW_MS = 1000;
const EASE = 'cubic-bezier(0.65, 0, 0.35, 1)';
const FADE_MS = 300;

// Corner radius per element type — keep in sync with the border-radius
// values on .work-card .thumb / .mosaic-item / .back-link in global.css.
// Hardcoded rather than read from computed style since it's simpler and
// this is a tightly-scoped, small mapping.
function radiusFor(el) {
  if (el.classList.contains('work-card')) return 6;
  if (el.classList.contains('back-link')) return 8;
  return 2;
}

// Separate maps for the dash-draw animation and an interrupted-draw fade,
// since both can be in flight in sequence (never truly concurrent, but a
// fresh event needs to know about — and clean up — whichever is active).
const dashAnimations = new WeakMap();
const fadeAnimations = new WeakMap();

function currentDashoffset(path) {
  // getComputedStyle always reflects the true current rendered value —
  // whether that's coming from an active/held animation (which takes
  // precedence over inline style) or the plain CSS resting rule — so it's
  // the only reliable source here, not path.style directly.
  const value = parseFloat(getComputedStyle(path).strokeDashoffset);
  // NaN check, not `|| 100` — a legitimate value of exactly 0 (fully
  // drawn) is falsy and would otherwise get incorrectly overridden.
  return Number.isNaN(value) ? 100 : value;
}

// `to` is 0 (fully drawn, hover in) or -100 (fully un-drawn via tail-chase,
// hover out) — see the CSS comment above .trace-border for why continuing
// in the same direction rather than reversing is what makes the tail chase
// the head instead of the head retreating.
function trace(path, to) {
  // Read the current value BEFORE cancelling anything — cancel()
  // immediately reverts to the pre-animation style, so reading after
  // would silently pick up the wrong (stale) starting point instead of
  // wherever the border actually visually is right now.
  const from = currentDashoffset(path);
  const dashAnim = dashAnimations.get(path);
  const fadeAnim = fadeAnimations.get(path);

  // Left before the 1s draw-in finished (from is strictly between fully-
  // hidden and fully-drawn): skip the tail-chase shrink entirely and just
  // fade the incomplete border out in place, fast.
  if (to !== 0 && from > 0 && from < 100 && !reducedMotion.matches) {
    dashAnim?.pause(); // freeze the partial draw exactly where it is
    fadeAnim?.cancel();

    const fade = path.animate(
      [{ opacity: getComputedStyle(path).opacity }, { opacity: 0 }],
      { duration: FADE_MS, easing: 'ease', fill: 'forwards' }
    );
    fadeAnimations.set(path, fade);
    fade.onfinish = () => {
      fade.cancel();
      fadeAnimations.delete(path);
      dashAnim?.cancel(); // now safe to drop back to the resting dashoffset
      dashAnimations.delete(path);
      path.style.opacity = '0';
    };
    return;
  }

  fadeAnim?.cancel();
  fadeAnimations.delete(path);
  dashAnim?.cancel();

  if (to === 0) {
    // Flip visible the instant a draw-in starts (grow or interrupted
    // re-grow). Never touched on the way out — it needs to stay visible
    // for the whole tail-chase shrink, only dropping once that finishes.
    path.style.opacity = '1';
  }

  if (reducedMotion.matches) {
    path.style.strokeDashoffset = String(to === 0 ? 0 : 100);
    if (to !== 0) path.style.opacity = '0';
    return;
  }

  const anim = path.animate(
    [{ strokeDashoffset: from }, { strokeDashoffset: to }],
    { duration: DRAW_MS, easing: EASE, fill: 'forwards' }
  );
  dashAnimations.set(path, anim);

  if (to !== 0) {
    anim.onfinish = () => {
      // -100 and +100 render identically (one full dasharray period apart)
      // — cancel (rather than write an inline style) so the element falls
      // back to the plain CSS resting rule (stroke-dashoffset: 100). An
      // animation's held fill:forwards value takes precedence over inline
      // styles in computed rendering, so setting .style here wouldn't
      // actually take visual effect while this animation is still attached.
      anim.cancel();
      dashAnimations.delete(path);
      path.style.opacity = '0';
    };
  }
}

function roundedRectPath(w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  if (r <= 0) return `M0,0 L${w},0 L${w},${h} L0,${h} Z`;
  // The top-left corner is left sharp on purpose — that's where the trace
  // animation's seam (start/end point) sits, and rounding it put the
  // dash-boundary right on top of a curve, which rendered as a broken/
  // pinched-looking join right at that corner. Starting flat at the true
  // (0,0) edge instead — off the curve entirely — reads clean. The other
  // three corners are never at a dash boundary during any partial state,
  // so they round normally with no artifact.
  return (
    `M0,0 H${w - r} A${r},${r} 0 0 1 ${w},${r} ` +
    `V${h - r} A${r},${r} 0 0 1 ${w - r},${h} ` +
    `H${r} A${r},${r} 0 0 1 0,${h - r} ` +
    `V0 Z`
  );
}

// Size the SVG to the container's *real* pixel dimensions rather than a
// normalized 0-100 square stretched via preserveAspectRatio="none". That
// stretch, combined with vector-effect="non-scaling-stroke", distorts the
// miter joins on any non-square container (every card/tile here is
// non-square) badly enough to read as multiple disconnected line segments
// instead of one continuous traced border. At 1:1 scale there's no
// distortion to cause that in the first place.
function sizeTraceBorder(el, svg, path) {
  // Measure the SVG's own containing box, not the hover/focus target —
  // on .work-card that target is the whole <a> (thumb image *and* the
  // text block below it), but the SVG itself is a child of just .thumb.
  // Sizing against the wrong (taller) box was the actual cause of the
  // "disconnected lines": the path's bottom edge landed well past the
  // visible SVG's clipped bounds, i.e. off the image entirely.
  // getBoundingClientRect() returns the *border* box, which for
  // .back-link (with its own 1px static border) is already exactly the
  // size that element's edge-flush trace-border SVG expands to fill via
  // `inset: -1px` in global.css — no extra math needed here, since that
  // negative inset is what does the expanding; this just needs to match
  // whatever size the SVG actually ends up rendered at.
  const { width, height } = svg.parentElement.getBoundingClientRect();
  if (!width || !height) return;
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  path.setAttribute('d', roundedRectPath(width, height, radiusFor(el)));
}

function initTraceBorders() {
  document.querySelectorAll('.work-card, .mosaic-item, .back-link').forEach((el) => {
    const svg = el.querySelector('.trace-border');
    const path = svg?.querySelector('path');
    if (!svg || !path) return;

    const resize = () => sizeTraceBorder(el, svg, path);
    resize();

    if ('ResizeObserver' in window) {
      let frame;
      const observer = new ResizeObserver(() => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(resize);
      });
      observer.observe(svg.parentElement);
    } else {
      window.addEventListener('resize', resize, { passive: true });
    }

    el.addEventListener('pointerenter', () => trace(path, 0));
    el.addEventListener('pointerleave', () => trace(path, -100));
    el.addEventListener('focus', () => trace(path, 0));
    el.addEventListener('blur', () => trace(path, -100));
  });
}

document.addEventListener('astro:page-load', initTraceBorders);
