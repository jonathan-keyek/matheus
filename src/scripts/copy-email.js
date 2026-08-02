const TOAST_MS = 1500;

let toastTimer;

function showToast(message) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('is-visible'), TOAST_MS);
}

function initCopyEmail() {
  document.querySelectorAll('[data-copy-email]').forEach((link) => {
    const email = link.getAttribute('href')?.replace(/^mailto:/, '');
    if (!email) return;

    link.addEventListener('click', (event) => {
      event.preventDefault();
      navigator.clipboard
        .writeText(email)
        .then(() => showToast('Copied email!'))
        .catch(() => {});
    });
  });
}

document.addEventListener('astro:page-load', initCopyEmail);
