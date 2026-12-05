/* Runs before first paint so the reveal animations only apply when
   JavaScript is actually available. Kept in its own file (instead of an
   inline script) so the page can be served with a strict Content-Security-Policy. */
document.documentElement.classList.add('js');
