// slow phones: the pictures of the binder stay on the phone, so on the next visit they are there right away and nothing has to be drawn in 3D.
// Only the last set is kept. They fit one screen size and one version of the binder: that's what the key is for
declare const __LOOK__: string // changes with the code of the binder, see vite.config.ts
export type Pics = Record<string, HTMLCanvasElement>
const NAME = 'pika-binder'
type Row = { key: string; pics: { name: string; blob: Blob; css: string }[] }

const store = async <T>(mode: IDBTransactionMode, ask: (s: IDBObjectStore) => IDBRequest<T>) => {
  const db = await new Promise<IDBDatabase>((done, fail) => { const r = indexedDB.open(NAME, 1); r.onupgradeneeded = () => r.result.createObjectStore('pics'); r.onsuccess = () => done(r.result); r.onerror = () => fail(r.error) })
  try { return await new Promise<T>((done, fail) => { const t = db.transaction('pics', mode), r = ask(t.objectStore('pics')); t.oncomplete = () => done(r.result); t.onerror = t.onabort = () => fail(t.error) }) } finally { db.close() }
}

const whole = (key: string) => `${__LOOK__} ${key}`
// known at once, without opening anything
export const kept = (key: string) => { try { return localStorage.getItem(NAME) === whole(key) } catch { return false } }
export const lose = () => { try { localStorage.removeItem(NAME) } catch { /* nothing was kept */ } }

export async function load(key: string): Promise<Pics | null> {
  try {
    const row = await store<Row | undefined>('readonly', s => s.get('last'))
    if (row?.key !== whole(key)) return null
    return Object.fromEntries(await Promise.all(row.pics.map(async ({ name, blob, css }) => {
      const pic = await createImageBitmap(blob), c = document.createElement('canvas')
      c.width = pic.width; c.height = pic.height
      c.getContext('2d')!.drawImage(pic, 0, 0)
      pic.close()
      c.style.cssText = css
      return [name, c]
    })))
  } catch { return null }
}

// one at a time, with a rest in between. on: still the right ones?
export async function save(key: string, pics: Pics, on: () => boolean) {
  try {
    const row: Row = { key: whole(key), pics: [] }
    for (const [name, c] of Object.entries(pics)) {
      await new Promise(done => setTimeout(done, 150))
      if (!on()) return
      const blob = await new Promise<Blob | null>(done => c.toBlob(done, 'image/webp', 0.92))
      if (!blob) return
      row.pics.push({ name, blob, css: c.style.cssText.replace(/visibility:[^;]*;?/, '') })
    }
    await store('readwrite', s => s.put(row, 'last'))
    localStorage.setItem(NAME, row.key)
  } catch { /* no room, or a private window: then they are made anew each time */ }
}
