// Shared map helpers: map style (light/dark) and custom pins.
window.FAF = (function () {
  const dark = () => true; // the site is dark everywhere
  const COLORS = { confirmed: '#ffc417', reported: '#ff8a3d', mixed: '#9a9aa2', law: '#7aa7ff' };

  function tiles(map) {
    return L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);
  }

  function pin(kind, label) {
    const c = COLORS[kind] || '#ffc417';
    return L.divIcon({
      className: 'faf-pin',
      html: `<span class="faf-pin-inner" style="--c:${c}">${label ? `<b>${label}</b>` : ''}</span>`,
      iconSize: [30, 38], iconAnchor: [15, 36], popupAnchor: [0, -32],
    });
  }

  // Label pin: "FREE" (yellow) or "ASK" (gray), optionally with a number. sel = highlighted.
  function tag(kind, label, sel) {
    return L.divIcon({
      className: `faf-tag ${kind === 'ask' ? 'ask' : 'free'}${sel ? ' sel' : ''}`,
      html: `<span>${label}</span>`, iconSize: null, iconAnchor: [0, 0], popupAnchor: [0, -30],
    });
  }

  function youPin() {
    return L.divIcon({ className: 'faf-you', html: '<span></span>', iconSize: [22, 22], iconAnchor: [11, 11] });
  }

  return { tiles, pin, tag, youPin, COLORS, dark };
})();
