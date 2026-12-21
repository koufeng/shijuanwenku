'use strict';

const mode = document.getElementById('read-mode');
if (mode) {
  const applyMode = () => {
    document.body.dataset.mode = mode.querySelector('input:checked').value;
  };
  mode.addEventListener('change', applyMode);
  window.addEventListener('pageshow', applyMode);
  applyMode();
}

function markLocation() {
  const hash = location.hash.slice(1);
  let id;
  try { id = decodeURIComponent(hash) } catch { return }
  const target = document.getElementById(id);
  const anchor = target?.closest('.chapter, section[id^="volume-"]') || target;
  for (const item of document.querySelectorAll('#contents a')) {
    const matches = anchor && item.hash.slice(1) === encodeURIComponent(anchor.id);
    if (matches) {
      item.setAttribute('aria-current', 'location');
      const group = item.closest('details');
      if (group) group.open = true;
    } else item.removeAttribute('aria-current');
  }
}

window.addEventListener('hashchange', markLocation);
markLocation();
