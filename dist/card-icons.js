const paths = {
  versions:'<path d="M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l3 2"/>',
  hand:'<path d="M6 13V6a1.5 1.5 0 0 1 3 0v5-8a1.5 1.5 0 0 1 3 0v8-7a1.5 1.5 0 0 1 3 0v8-5a1.5 1.5 0 0 1 3 0v8a7 7 0 0 1-12 5l-4-6a1.5 1.5 0 0 1 2-2l2 2"/>',
  spark:'<path d="m10 4 2.4 6.6L19 13l-6.6 2.4L10 22l-2.4-6.6L1 13l6.6-2.4zM19 2v6m-3-3h6"/>',
  paste:'<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M8 4H4v16h4m8-16h3v4M11 10h10v12H11z"/>',
  cut:'<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="m8 8 13 13M8 16 21 3"/>',
  review:'<rect x="4" y="4" width="16" height="18" rx="3"/><rect x="8" y="2" width="8" height="4" rx="1" fill="white"/><path d="m8 13 3 3 5-6"/>',
  group:'<rect x="3" y="3" width="18" height="18" rx="2" stroke-dasharray="3 3"/><path d="M7 7h6v6H7zm5 5h5v5h-5z"/>',
  shape0:'<rect x="2" y="5" width="20" height="14" rx="2"/>',
  shape1:'<circle cx="12" cy="12" r="10"/>',
  shape2:'<path d="M12 3 22 21H2Z"/>',
  shape3:'<path d="M2 4H22V18H10L6 22V18H2Z"/>',
  align0:'<path d="M3 3v18M7 7h14v3H7zm0 7h9v3H7z"/>',
  align1:'<path d="M12 2v5m0 3v4m0 3v5M3 7h18v3H3zm4 7h10v3H7z"/>',
  align2:'<path d="M21 3v18M3 7h14v3H3zm5 7h9v3H8z"/>',
  align3:'<path d="M3 3h18M7 7v14h3V7zm7 0v9h3V7z"/>',
  align4:'<path d="M2 12h5m3 0h4m3 0h5M7 3v18h3V3zm7 4v10h3V7z"/>',
  align5:'<path d="M3 21h18M7 3v14h3V3zm7 5v9h3V8z"/>',
  eye:'<path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 5V3H3V15H5"/>',
  up:'<path d="M4 11l8-8 8 8M12 3v18"/>',
  down:'<path d="M4 13l8 8 8-8M12 21V3"/>',
  trash: '<path d="M3 6h18M9 6V3h6v3M5 6l1 14a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1l1-14M10 10v7m4-7v7"/>',
  rotate: '<path d="M21 10a9 9 0 1 0-2 8M21 4v6h-6"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>',
  unlock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0M12 14v3"/>',
  start: '<path d="M3 5h18M3 10h12M3 15h18M3 20h12"/>',
  middle: '<path d="M3 5h18M6 10h12M3 15h18M6 20h12"/>',
  end: '<path d="M3 5h18M9 10h12M3 15h18M9 20h12"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3q-8 9 0 18 8-9 0-18"/>',
  search: '<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/>',
  square: '<rect x="4" y="4" width="16" height="16" rx="2"/>',
  portrait: '<rect x="5" y="3" width="14" height="18" rx="2"/>',
  stack: '<rect x="8" y="3" width="13" height="14" rx="2"/><path d="M4 7v12a2 2 0 0 0 2 2h11"/>',
  settings:
    '<path d="M4 7h8m4 0h4M4 17h3m5 0h8"/><circle cx="14" cy="7" r="2.5"/><circle cx="9" cy="17" r="2.5"/>',
  layers: '<path d="m3 8 9-5 9 5-9 5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  upload: '<path d="M12 15V3m-5 5 5-5 5 5M4 14v5a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-5"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/>',
  folder: '<path d="M3 7V5a1 1 0 0 1 1-1h6l2 3h8a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/>',
  book: '<path d="M3 4.5q5-1.5 9 2 4-3.5 9-2v14q-5-1.5-9 2-4-3.5-9-2zM12 7v13"/>',
  file: '<path d="M6 3h8l4 4v14H6zM14 3v5h4M9 13h6m-6 4h5"/>',
  edit: '<path d="m4 20 4-1 12-12-3-3L5 16zM15 6l3 3"/>',
  'arrow-up-right': '<path d="M6 18 18 6M7 6h11v11"/>',
  sliders:
    '<path d="M4 7h7m5 0h4M4 17h3m5 0h8"/><circle cx="13" cy="7" r="2.5"/><circle cx="9" cy="17" r="2.5"/>',
  undo: '<path d="m8 5-5 5 5 5m-4-5h10a6 6 0 0 1 0 12" transform="translate(0 -2)"/>',
  redo: '<path d="m16 5 5 5-5 5m4-5H10a6 6 0 0 0 0 12" transform="translate(0 -2)"/>',
  left: '<path d="m15 5-7 7 7 7"/>',
  right: '<path d="m9 5 7 7-7 7"/>',
  type: '<path d="M4 7V4h16v3M12 4v16m-4 0h8"/>',
  image:
    '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1.4"/><path d="m4 17 5-5 4 4 3-3 5 5"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
};
export function icon(name) {
  return (
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">' +
    paths[name] +
    '</svg>'
  );
}
