export async function rasterize(svg: string) {
  const doc = new DOMParser().parseFromString(svg, 'image/svg+xml')
  const root = doc.documentElement
  const vb = (root.getAttribute('viewBox') ?? '0 0 780 255').split(/[ ,]+/).map(Number)
  const ratio = vb[2] / vb[3] || 3
  const width = Math.max(1, Math.round(Math.min(1600, 900 * ratio))),
    height = Math.max(1, Math.round(width / ratio))
  root.setAttribute('width', String(width))
  root.setAttribute('height', String(height))
  root.style.removeProperty('max-width')
  const blob = new Blob([new XMLSerializer().serializeToString(root)], {
    type: 'image/svg+xml;charset=utf-8',
  })
  const url = URL.createObjectURL(blob)
  try {
    const img = new Image()
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve()
      img.onerror = () => reject(new Error('Could not rasterize the visual.'))
      img.src = url
    })
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas is unavailable in this browser.')
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, width, height)
    ctx.drawImage(img, 0, 0, width, height)
    return { data: canvas.toDataURL('image/png'), ratio }
  } finally {
    URL.revokeObjectURL(url)
  }
}
