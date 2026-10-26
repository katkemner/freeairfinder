// Shared map helpers: map style (light/dark) and custom pins.
window.FAF = (function () {
  const dark = () => window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const COLORS = { confirmed: '#c8f031', reported: '#ffb020', mixed: '#c9c7bd', law: '#8ea6ff' };

  function tiles(map) {
    return L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);
  }

  function pin(kind, label) {
    const c = COLORS[kind] || '#c8f031';
    return L.divIcon({
      className: 'faf-pin',
      html: `<span class="faf-pin-inner" style="--c:${c}">${label ? `<b>${label}</b>` : ''}</span>`,
      iconSize: [30, 38], iconAnchor: [15, 36], popupAnchor: [0, -32],
    });
  }

  function youPin() {
    return L.divIcon({ className: 'faf-you', html: '<span></span>', iconSize: [22, 22], iconAnchor: [11, 11] });
  }

  return { tiles, pin, youPin, COLORS, dark };
})();
