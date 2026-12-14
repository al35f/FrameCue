// Local 24px line icons. No CDN or web fonts.
const paths = {
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  list: '<path d="M8 5h13M8 12h13M8 19h13M3 5h.6M3 12h.6M3 19h.6"/>',
  library: '<path d="M4 4v16M9 4v16M14 5l5 15M14 5l3-1 5 15-3 1"/>',
  heart:
    '<path d="M12 21C10 19 2 14 2 8.4A5.4 5.4 0 0 1 12 5.6a5.4 5.4 0 0 1 10 2.8C22 14 14 19 12 21z"/>',
  archive:
    '<rect x="2.5" y="4" width="19" height="4" rx="1"/><path d="M4 8v11q0 1 1 1h14q1 0 1-1V8m-11 4h6"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  minus: '<path d="M5 12h14"/>',
  search: '<circle cx="10.5" cy="10.5" r="7.4"/><path d="m16 16 5 5"/>',
  fields:
    '<path d="M3 7h10m4 0h4M3 17h4m4 0h10"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  copy: '<rect x="8.5" y="8.5" width="12.5" height="12.5" rx="2.3"/><path d="M15 5V4a1.5 1.5 0 0 0-1.5-1.5H4.6A2.1 2.1 0 0 0 2.5 4.6v8.8q0 1.6 1.6 1.6H5"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  globe: '<circle cx="12" cy="12" r="9.4"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
  sort: '<path d="M3 5h11M3 10h8M3 15h5M17 5v15m-4-4 4 4 4-4"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  database:
    '<ellipse cx="12" cy="5.5" rx="8" ry="3"/><path d="M4 5.5v13c0 4 16 4 16 0v-13M4 12c0 4 16 4 16 0"/>',
  help: '<circle cx="12" cy="12" r="9.4"/><path d="M9 9a3 3 0 1 1 4.8 2.4q-1.8 1-1.8 2.4m0 3h.01"/>',
  power: '<path d="M6 5.5a9 9 0 1 0 12 0M12 2v9"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  edit: '<path d="m4 15-1 6 6-1L21 8q1-1 0-2l-3-3q-1-1-2 0zM13 6l5 5"/>',
  history: '<path d="M3 10a9 9 0 1 1 1 7M3 4v6h6M12 7v5l3 2"/>',
  photo:
    '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9" r="1.5"/><path d="m4 18 5-4 2 2 5-5 5 5"/>',
  expand: '<path d="M4 10V4h6M14 4h6v6M4 14v6h6M14 20h6v-6"/>',
  upload: '<path d="M4 16v4h16v-4M12 15V3m-5 5 5-5 5 5"/>',
  download: '<path d="M4 16v4h16v-4M12 3v12m-5-5 5 5 5-5"/>',
  trash: '<path d="M3 6h18M5 6l1 15h12l1-15M9 6V3h6v3M10 10v7m4-7v7"/>',
  folder: '<path d="M2.5 6q0-2 2-2h5l3 3h7q2 0 2 2v9q0 2-2 2h-15q-2 0-2-2z"/>',
  frame: '<rect x="2" y="5.5" width="20" height="13" rx="2"/>',
  spark: '<path d="M10 4q0 9 8 9-8 0-8 9 0-9-8-9 8 0 8-9zM18 2v6m-3-3h6"/>',
}
export function icon(name, size = 18) {
  return (
    '<svg aria-hidden="true" width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8">' +
    paths[name] +
    '</svg>'
  )
}
