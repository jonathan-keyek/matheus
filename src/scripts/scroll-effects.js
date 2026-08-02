import { navigate } from 'astro:transitions/client';

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

// Gallery thumbnails have `autoplay` baked into the HTML (so they're
// already playing by first paint, no flash of a static poster). That
// attribute can't check prefers-reduced-motion itself, so this stops the
// autoplaying thumbnails immediately for anyone who's asked for less
// motion — the video is still fully playable from the lightbox.
function initReducedMotionVideos() {
  if (!reducedMotion.matches) return;
  document.querySelectorAll('.mosaic-item video[autoplay]').forEach((video) => {
    video.pause();
    video.removeAttribute('autoplay');
  });
}

function initReveal() {
  const targets = document.querySelectorAll('[data-reveal]');

  if (reducedMotion.matches || !('IntersectionObserver' in window)) {
    targets.forEach((el) => el.classList.add('is-visible'));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.15 }
  );

  targets.forEach((el) => observer.observe(el));
}

function initBackNav() {
  const nav = document.querySelector('[data-back-nav]');
  const hero = document.querySelector('.project-hero');
  if (!nav || !hero) return;

  if (!('IntersectionObserver' in window)) return;

  const observer = new IntersectionObserver(
    ([entry]) => {
      nav.classList.toggle('scrolled', !entry.isIntersecting);
    },
    { threshold: 0 }
  );
  observer.observe(hero);
}

// The project → home "← Home" link skips the shared-element hero morph
// entirely: it clears every outgoing element's transition name (the
// hero image AND its overlay — leaving either one intact still gives
// the browser something to pair/animate, which is what caused the
// "weird hero" flash) so there's nothing left to match on the home
// side, then flags <html> so the CSS in global.css swaps in a simple
// sequential fade-to-black instead of trying to reconcile scroll
// position / card placement. With no shared element to match, the
// browser has no reason to land anywhere but the top of the page.
function initBackLinkTransition() {
  const backLink = document.querySelector('.back-link');
  if (!backLink) return;

  backLink.addEventListener('click', (event) => {
    event.preventDefault();
    const heroImg = document.querySelector('.project-hero-media img');
    const heroOverlay = document.querySelector('.project-hero-overlay');
    if (heroImg) heroImg.style.viewTransitionName = 'none';
    if (heroOverlay) heroOverlay.style.viewTransitionName = 'none';
    document.documentElement.classList.add('transition-simple');
    navigate(backLink.href);
  });
}

let parallaxTargets = [];
let parallaxListenerAttached = false;

function updateParallax() {
  parallaxTargets.forEach((el) => {
    const offset = Math.min(window.scrollY * 0.15, 40);
    el.style.transform = `translateY(${offset}px)`;
  });
}

function initParallax() {
  parallaxTargets = Array.from(document.querySelectorAll('[data-parallax]'));
  if (reducedMotion.matches || !parallaxTargets.length) return;

  updateParallax();

  // The scroll listener only needs attaching once — it always reads the
  // current parallaxTargets, refreshed by initParallax() on every page load.
  if (parallaxListenerAttached) return;
  parallaxListenerAttached = true;

  let ticking = false;
  window.addEventListener(
    'scroll',
    () => {
      if (!ticking) {
        requestAnimationFrame(() => {
          updateParallax();
          ticking = false;
        });
        ticking = true;
      }
    },
    { passive: true }
  );
}

// Home hero only: on scroll, the image scales up and shifts upward
// faster than the page scrolls (an extra transform stacked on top of
// the section's own normal-flow scroll), so it visibly outpaces the
// title/copy scrolling at the regular 1x rate. The overlay gradient
// gets the identical transform so the fade travels with the image
// instead of staying pinned to the box — and the shift is derived
// from the scale (capped at what the enlarged image can safely cover)
// so the image never runs out of coverage and exposes a hard edge.
let heroZoomImg = null;
let heroZoomOverlay = null;
let heroZoomListenerAttached = false;

function updateHeroZoom() {
  if (!heroZoomImg) return;
  const heroEl = heroZoomImg.closest('.hero');
  const heroHeight = heroEl ? heroEl.offsetHeight : window.innerHeight;
  const progress = Math.min(Math.max(window.scrollY / heroHeight, 0), 1);
  const scale = 1 + progress * 0.4;
  const maxShift = (heroHeight * (scale - 1)) / 2;
  const shift = maxShift * 0.92;
  // translateY listed before scale so the shift is applied in real
  // pixels — CSS composes right-to-left, so the reverse order would
  // scale the translation too and silently over-shift the image.
  const transform = `translateY(${-shift}px) scale(${scale})`;
  heroZoomImg.style.transform = transform;
  if (heroZoomOverlay) heroZoomOverlay.style.transform = transform;
}

function initHeroZoom() {
  heroZoomImg = document.querySelector('[data-hero-zoom]');
  heroZoomOverlay = heroZoomImg ? heroZoomImg.closest('.hero')?.querySelector('.hero-overlay') : null;
  if (reducedMotion.matches || !heroZoomImg) return;

  updateHeroZoom();

  if (heroZoomListenerAttached) return;
  heroZoomListenerAttached = true;

  let ticking = false;
  window.addEventListener(
    'scroll',
    () => {
      if (!ticking) {
        requestAnimationFrame(() => {
          updateHeroZoom();
          ticking = false;
        });
        ticking = true;
      }
    },
    { passive: true }
  );
}

// astro:page-load fires after the initial load AND after every
// ClientRouter transition, so this keeps reveals/parallax/back-nav
// working across the shared-element navigations between pages.
document.addEventListener('astro:page-load', () => {
  document.documentElement.classList.remove('transition-simple');
  initReveal();
  initBackNav();
  initBackLinkTransition();
  initParallax();
  initHeroZoom();
  initReducedMotionVideos();
});
