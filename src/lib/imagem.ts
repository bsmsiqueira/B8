/**
 * Reduz a foto no próprio aparelho antes de subir: lado maior até 1600 px,
 * JPEG 80%. Uma foto de iPhone (3–5 MB) cai para ~300 KB, o que cabe com
 * folga no plano grátis do Supabase.
 */
export async function comprimirFoto(file: File, ladoMax = 1600, qualidade = 0.8): Promise<Blob> {
  const fonte = await carregar(file)
  const w0 = 'naturalWidth' in fonte ? fonte.naturalWidth : fonte.width
  const h0 = 'naturalHeight' in fonte ? fonte.naturalHeight : fonte.height
  const escala = Math.min(1, ladoMax / Math.max(w0, h0))
  const w = Math.round(w0 * escala)
  const h = Math.round(h0 * escala)

  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Não foi possível processar a foto.')
  ctx.drawImage(fonte, 0, 0, w, h)
  if ('close' in fonte) fonte.close()

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Não foi possível processar a foto.'))), 'image/jpeg', qualidade),
  )
}

/** createImageBitmap já respeita a rotação da foto; <img> é o plano B. */
async function carregar(file: File): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' })
    } catch {
      /* cai para <img> */
    }
  }
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    return img
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
}
