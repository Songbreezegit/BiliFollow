const shapes = {
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 3a4 4 0 1 0 0 8a4 4 0 1 0 0-8 M17 3.4a4 4 0 0 1 0 7.3 M22 21v-2a4 4 0 0 0-3-3.9',
  mutual: 'M3 8h17l-4-4 M21 16H4l4 4',
  following: 'M15 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M8.5 3a4 4 0 1 0 0 8a4 4 0 1 0 0-8 M15 10h7m-3-3 3 3-3 3',
  star: 'M11 3a1.1 1.1 0 0 1 2 0l2.6 5.2 5.6.9a1 1 0 0 1 .6 1.7l-4.1 4 .9 5.8a1 1 0 0 1-1.5 1L12 19l-5.1 2.6a1 1 0 0 1-1.5-1l.9-5.8-4.1-4a1 1 0 0 1 .6-1.7l5.6-.9Z',
  note: 'M13 4H6a3 3 0 0 0-3 3v11a3 3 0 0 0 3 3h11a3 3 0 0 0 3-3v-6 M10 14l.5-3 8.2-8.2a1.8 1.8 0 0 1 2.5 2.5L13 13.5Z',
  folder: 'M3 8V6a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8Zm0 1h18',
  ungrouped: 'M3 8V6a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8ZM9 13h6',
  help: 'M22 12a10 10 0 1 1-20 0a10 10 0 0 1 20 0 M9 9a3 3 0 1 1 4 2.83 1.6 1.6 0 0 0-1 1.67 M12 17h.01',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  sync: 'M3 11a9 9 0 0 1 15.7-5L21 9M21 4v5h-5 M21 13a9 9 0 0 1-15.7 5L3 15m0 5v-5h5',
  external: 'M13 4h7v7m0-7L10 14M9 5H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-3',
  tv: 'm8 2 4 4 4-4 M5 6h14q3 0 3 3v9q0 3-3 3H5q-3 0-3-3V9q0-3 3-3ZM8 12v3m8-3v3',
  plus: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6 6 18',
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v4q0 2 2 2h12q2 0 2-2v-4',
  broom: 'm15 9 6-6m-10 6 2-2 5 5-2 2M2 17c4-1 5-4 8-8l6 6c-1 3-3 5-5 6-4 0-7-2-9-4Zm8-1-3 3m6-1-2 3m5 0h6',
  list: 'M9 5h12M9 12h12M9 19h12M3 5h1M3 12h1M3 19h1',
  grid: 'M4 3h5q1 0 1 1v5q0 1-1 1H4q-1 0-1-1V4q0-1 1-1ZM15 3h5q1 0 1 1v5q0 1-1 1h-5q-1 0-1-1V4q0-1 1-1ZM4 14h5q1 0 1 1v5q0 1-1 1H4q-1 0-1-1v-5q0-1 1-1ZM15 14h5q1 0 1 1v5q0 1-1 1h-5q-1 0-1-1v-5q0-1 1-1Z',
  menu: 'M3 5h18M3 12h18M3 19h18',
  left: 'm15 6-6 6 6 6',
  right: 'm9 6 6 6-6 6',
  down: 'm6 9 6 6 6-6',
  sort: 'M8 4v16m-4-4 4 4 4-4M16 20V4m-4 4 4-4 4 4',
  search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0ZM16 16l5 5',
  unfollow: 'M15 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M8.5 3a4 4 0 1 0 0 8a4 4 0 1 0 0-8 M16 10h6',
  check: 'M4 12l5 5L20 6',
  csv: 'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2ZM3 9h18M3 15h18M10 9v12',
  json: 'M9 3H8a2 2 0 0 0-2 2v4q0 3-3 3 3 0 3 3v4a2 2 0 0 0 2 2h1m6-18h1a2 2 0 0 1 2 2v4q0 3 3 3-3 0-3 3v4a2 2 0 0 1-2 2h-1',
};

// Construct icons only from the static path table, never from API content.
export function icon(name) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.dataset.icon = name;
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', shapes[name]);
  svg.append(path);
  return svg;
}
