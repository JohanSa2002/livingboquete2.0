// The browser converts to WebP before uploading, so the admin never has to care
// about formats and /api/upload only ever accepts one type. It also scales down
// to the size the server keeps (MAX_EDGE there): phone photos arrive at 4000px,
// and at full size they can exceed the 4.5 MB a request may weigh on Vercel.
const MAX_EDGE = 1800

async function toWebp(file: File, quality = 0.85): Promise<File> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height))
  if (file.type === 'image/webp' && scale === 1) return file
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(b => (b ? resolve(b) : reject(new Error('No se pudo convertir la imagen'))), 'image/webp', quality)
  })
  return new File([blob], `${file.name.replace(/\.[^.]+$/, '')}.webp`, { type: 'image/webp' })
}

// Returns the public URL; throws an Error whose message can be shown as is.
export async function uploadAdminImage(file: File, onStep?: (text: string) => void): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Solo se permiten imágenes')
  onStep?.('Convirtiendo a WebP...')
  const webp = await toWebp(file).catch(() => { throw new Error('No se pudo convertir la imagen') })
  onStep?.('Subiendo...')
  const fd = new FormData()
  fd.append('file', webp)
  try {
    return (await $fetch<{ url: string }>('/api/upload', { method: 'POST', body: fd })).url
  }
  catch (err: any) {
    throw new Error(err?.data?.data?.error ?? err?.data?.error ?? err?.message ?? 'Error al subir')
  }
}
