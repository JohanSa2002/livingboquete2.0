// Saved listings, kept in this browser: visitors have no accounts, and nothing
// about them is sent anywhere. Empty on the server and until mounted, so the
// HTML is the same for everyone.
const KEY = 'mika:favoritos'

function read(): string[] {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(saved) ? saved.filter(x => typeof x === 'string') : []
  }
  catch { return [] }
}

export function useFavorites() {
  const ids = useState<string[]>('favorites', () => [])
  const ready = useState('favorites-ready', () => false)

  const load = () => { ids.value = read() }
  const onStorage = (e: StorageEvent) => { if (e.key === KEY) load() }
  onMounted(() => {
    if (!ready.value) load()
    ready.value = true
  })

  function toggle(id: string) {
    ids.value = ids.value.includes(id) ? ids.value.filter(x => x !== id) : [...ids.value, id]
    // Private mode or a full disk: it still works until the tab is closed.
    try { localStorage.setItem(KEY, JSON.stringify(ids.value)) }
    catch { /* not saved */ }
  }

  // Another tab changed them. One listener is enough (the header adds it).
  function syncTabs() {
    onMounted(() => window.addEventListener('storage', onStorage))
    onBeforeUnmount(() => window.removeEventListener('storage', onStorage))
  }

  return { ids, ready, toggle, has: (id: string) => ids.value.includes(id), syncTabs }
}
