// Minimal line icons (24x24, stroke = currentColor) and the slot-machine symbols. No emojis anywhere in the UI.
const ICONS = {
  dice: '<rect x="4" y="4" width="16" height="16" rx="4"/><circle cx="9" cy="9" r="1" fill="currentColor"/><circle cx="12" cy="12" r="1" fill="currentColor"/><circle cx="15" cy="15" r="1" fill="currentColor"/>',
  limbo: '<path d="M6 18 L18 6"/><path d="M9 6 H18 V15"/>',
  crash: '<path d="M3.5 17 L9 11.5 L13 15 L20.5 7"/><path d="M15 7 H20.5 V12.5"/>',
  plinko: '<g fill="currentColor" stroke="none"><circle cx="12" cy="5.5" r="1.4"/><circle cx="8.5" cy="11" r="1.4"/><circle cx="15.5" cy="11" r="1.4"/><circle cx="5" cy="16.5" r="1.4"/><circle cx="12" cy="16.5" r="1.4"/><circle cx="19" cy="16.5" r="1.4"/></g>',
  keno: '<rect x="4" y="4" width="4.5" height="4.5" rx="1.2"/><rect x="9.8" y="4" width="4.5" height="4.5" rx="1.2"/><rect x="15.5" y="4" width="4.5" height="4.5" rx="1.2"/><rect x="4" y="9.8" width="4.5" height="4.5" rx="1.2"/><rect x="9.8" y="9.8" width="4.5" height="4.5" rx="1.2"/><rect x="15.5" y="9.8" width="4.5" height="4.5" rx="1.2"/><rect x="4" y="15.5" width="4.5" height="4.5" rx="1.2"/><rect x="9.8" y="15.5" width="4.5" height="4.5" rx="1.2"/><rect x="15.5" y="15.5" width="4.5" height="4.5" rx="1.2"/>',
  mines: '<circle cx="11" cy="13.5" r="6"/><path d="M15.3 9.2 L18 6.5"/><path d="M17.5 4.5 L19.5 6.5 M19.8 3.8 L20.5 3.1"/>',
  flip: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.8"/>',
  wheel: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5 V20.5 M3.5 12 H20.5 M6 6 L18 18 M18 6 L6 18"/><circle cx="12" cy="12" r="1.7" fill="currentColor"/>',
  slots: '<rect x="3" y="6.5" width="18" height="11" rx="2.5"/><path d="M9 6.5 V17.5 M15 6.5 V17.5"/>',
  blackjack: '<rect x="6" y="3.5" width="12" height="17" rx="2.5"/><path d="M12 8 C9 11 9.4 13.6 12 13.6 C14.6 13.6 15 11 12 8Z"/><path d="M12 13.6 V16.2"/>',
  baccarat: '<rect x="3.5" y="6" width="11" height="14" rx="2" transform="rotate(-9 9 13)"/><rect x="9.5" y="4" width="11" height="14" rx="2" transform="rotate(9 15 11)"/>',
  cases: '<path d="M4 8 L12 4 L20 8 V16 L12 20 L4 16Z"/><path d="M4 8 L12 12 L20 8 M12 12 V20"/>',
  boxes: '<rect x="4" y="10" width="16" height="10" rx="2"/><rect x="3" y="7" width="18" height="3.6" rx="1.4"/><path d="M12 7 V20"/><path d="M12 7 C10.4 3.6 7 4.4 8.2 6.6 C9 7.3 10.8 7.2 12 7 M12 7 C13.6 3.6 17 4.4 15.8 6.6 C15 7.3 13.2 7.2 12 7"/>',
  user: '<circle cx="12" cy="8.2" r="3.6"/><path d="M5 20 C5.6 15.6 8.6 14 12 14 C15.4 14 18.4 15.6 19 20"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12 H20.5"/><path d="M12 3.5 C9 7 9 17 12 20.5 C15 17 15 7 12 3.5"/>',
  volume: '<path d="M4 10 H8 L13 6 V18 L8 14 H4Z"/><path d="M16.2 9.2 C17.6 10.6 17.6 13.4 16.2 14.8"/><path d="M18.8 6.6 C21.6 9.4 21.6 14.6 18.8 17.4"/>',
  mute: '<path d="M4 10 H8 L13 6 V18 L8 14 H4Z"/><path d="M17 9.5 L22 14.5 M22 9.5 L17 14.5"/>',
  refresh: '<path d="M19.5 11 A7.5 7.5 0 1 0 18 16.5"/><path d="M19.8 4.8 V11 H13.6"/>',
  menu: '<path d="M4 7 H20 M4 12 H20 M4 17 H20"/>',
  chev: '<path d="M6.5 9.5 L12 15 L17.5 9.5"/>',
  history: '<path d="M4 12 A8 8 0 1 0 6.2 6.4"/><path d="M4 3.8 V8.6 H8.8"/><path d="M12 7.8 V12.4 L15 14.2"/>',
  shield: '<path d="M12 3 L19.5 6 V12 C19.5 16.5 16.5 19.5 12 21 C7.5 19.5 4.5 16.5 4.5 12 V6Z"/><path d="M8.8 12 L11 14.2 L15.4 9.8"/>',
  logout: '<path d="M9 4 H5 V20 H9"/><path d="M13 8 L17.5 12 L13 16 M17.5 12 H8.5"/>',
  gem: '<path d="M7 4 H17 L21 9 L12 20 L3 9Z"/><path d="M3 9 H21 M9.5 4 L8 9 L12 20 L16 9 L14.5 4"/>',
  x: '<path d="M6 6 L18 18 M18 6 L6 18"/>',
  check: '<path d="M5 12.5 L10 17.5 L19 7"/>',
  leaf: '<path d="M5 19 C5 10 10 5 19.5 4.5 C19.5 14 14.5 19 5 19Z"/><path d="M5 19 C8 15 11 12.5 15 10.5"/>'
};
const icon = (n, s = 18) => `<svg class="ico" viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;

// slot symbols (filled, 48x48): cherry, lemon, bell, star, seven
const SLOT = [
  '<path d="M24 10 C22 18 18 24 14 30 M24 10 C28 18 32 24 35 30" stroke="#7fae5d" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M24 10 C30 7 36 9 39 14 C33 15 28 14 24 10Z" fill="#7fae5d"/><circle cx="14" cy="34" r="8" fill="#e4707b"/><circle cx="35" cy="34" r="8" fill="#d25d6a"/><circle cx="11.5" cy="31.5" r="2" fill="#fff" opacity=".45"/><circle cx="32.5" cy="31.5" r="2" fill="#fff" opacity=".4"/>',
  '<ellipse cx="24" cy="26" rx="17" ry="11.5" fill="#e6d072" transform="rotate(-18 24 26)"/><circle cx="8.5" cy="32" r="3" fill="#e6d072"/><circle cx="39.5" cy="19.5" r="3" fill="#e6d072"/><path d="M15 25 Q21 20 30 22" stroke="#fff" opacity=".5" fill="none" stroke-width="2" stroke-linecap="round"/>',
  '<path d="M24 8 C16 8 13 15 13 22 C13 29 10 31 8 34 H40 C38 31 35 29 35 22 C35 15 32 8 24 8Z" fill="#dcb85f"/><circle cx="24" cy="38.5" r="4" fill="#b8913a"/><path d="M18 16 C16 19 16 23 16 26" stroke="#fff" stroke-opacity=".5" stroke-width="2.5" fill="none" stroke-linecap="round"/>',
  '<polygon points="24,6 29.6,18 42.5,19.4 32.8,28 35.6,41 24,34.4 12.4,41 15.2,28 5.5,19.4 18.4,18" fill="#e7bb55"/><polygon points="24,6 29.6,18 24,22 18.4,18" fill="#fff" opacity=".25"/>',
  '<text x="24" y="38" text-anchor="middle" font-family="system-ui,Segoe UI,Arial,sans-serif" font-weight="900" font-size="40" fill="#e4707b">7</text>'
];
const sym = (i, s = 44) => `<svg viewBox="0 0 48 48" width="${s}" height="${s}" aria-hidden="true">${SLOT[i] || ''}</svg>`;
const LOGO = `<svg class="logo" viewBox="0 0 32 32" width="26" height="26" aria-hidden="true"><rect width="32" height="32" rx="9" fill="var(--accent)"/><path d="M9 23 C9 14 14 9 23.5 8.5 C23.5 18 18.5 23 9 23Z" fill="var(--accent-ink)"/><path d="M9 23 C12 19 15 16.5 19 14.5" stroke="var(--accent)" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>`;
