const paths = {
  arrow: 'M4 12h15m-6-6 6 6-6 6',
  upRight: 'M7 17 17 7M7 7h10v10',
  down: 'm6 9 6 6 6-6',
  left: 'm14 6-6 6 6 6',
  right: 'm9 6 6 6-6 6',
  deck: 'M4 4h16v12H4zM2 19h16',
  sheet: 'M3 4h18v16H3zM3 9h18M3 14h18M9 9v11',
  layers: 'm3 8 9-5 9 5-9 5zm0 5 9 5 9-5m-18 5 9 5 9-5',
  layout: 'M3 4h18v16H3zM9 4v16',
  panel: 'M3 4h18v16H3zM9 4v16m5-10-2 2 2 2',
  upload: 'M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5',
  id: 'M4 5h16v14H4zM7 10h3m-3 4h3m3-4h4m-4 4h4',
  book: 'M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zm0 0v14',
  check: 'm4 12 5 5L20 6',
  x: 'm6 6 12 12M18 6 6 18',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zm0-10v6m0-10v1',
  focus: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6m5-3h8m-4-4v8',
  expand: 'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6',
  comment: 'M4 4h16v12H9l-5 4V4zm4 5h8',
  notes: 'M4 4h16v12l-4 4H4zm4 5h8m-8 4h6m2 7v-4h4',
  sync: 'M4 9h14l-4-4M20 15H6l4 4',
  code: 'm8 7-5 5 5 5m8-10 5 5-5 5m-3-14-2 18',
  copy: 'M9 8h11v13H9zM5 16H3V3h12v2',
  download: 'M12 3v13m-5-5 5 5 5-5M4 17v4h16v-4',
  warn: 'm12 3 10 18H2zm0 6v5m0 2v1',
  translate: 'M2 5h12M8 2v3M5 7c1 4 4 7 8 9m0-11c-1 5-5 10-10 13m10 3 4-11 5 11m-7-4h5',
  eye: 'M2 12q10-13 20 0-10 13-20 0zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  edit: 'm4 16-1 5 5-1L21 7l-4-4zm10-10 4 4',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3',
  folder: 'M3 5h7l2 3h9v12H3z',
  globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zm0-18q-8 9 0 18 8-9 0-18zM3 12h18',
  grid: 'M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z',
  reload: 'M20 10a8 8 0 1 0 0 6m0-12v6h-6',
  file: 'M5 2h9l5 5v15H5zm9 0v6h5',
  chevrons: 'm8 8 4-4 4 4m-8 8 4 4 4-4',
  key: 'M4 7h16v11H4zm3 4h1m3 0h1m3 0h1m-7 4h6',
  more: 'M5 12h1m5 0h1m5 0h1',
}
export type IconName = keyof typeof paths
export function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      className="icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  )
}
