<script setup lang="ts">
import type { PostSummary } from '#shared/types/content'

const { lang, localePath, t } = useLocale()
const en = computed(() => lang.value === 'en')

usePageSeo({
  title: 'Blog · MIKA Homes',
  titleEn: 'Blog · MIKA Homes',
  description: 'Historias de las tierras altas: guías, cultura y vida cotidiana en Boquete, Panamá.',
  descriptionEn: 'Stories from the highlands: guides, culture and everyday life in Boquete, Panama.',
  image: '/journal/boquete-1080.webp',
})

const { data: posts } = await useContentList('posts')

// --- Filters -----------------------------------------------------------------
// Both live in the URL, so a filtered view can be shared and survives going
// into an article and back. Everything is already loaded: no request is made.
const route = useRoute()
const router = useRouter()
const param = (key: string) => (typeof route.query[key] === 'string' ? route.query[key] as string : '')

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()
const slug = (text: string) => plain(text).replace(/[^a-z0-9]+/g, '-')

const category = ref(param('categoria'))
const search = ref(param('buscar'))

// Grouped by the Spanish name: the same category can carry several English
// ones, and the most used of them labels the filter.
const categories = computed(() => {
  const groups = new Map<string, { es: string; en: Map<string, number>; count: number }>()
  for (const p of posts.value ?? []) {
    const key = slug(p.cat.es)
    const g = groups.get(key) ?? { es: p.cat.es, en: new Map(), count: 0 }
    g.count++
    g.en.set(p.cat.en, (g.en.get(p.cat.en) ?? 0) + 1)
    groups.set(key, g)
  }
  return [...groups]
    .map(([id, g]) => ({ id, count: g.count, es: g.es, en: [...g.en].sort((a, b) => b[1] - a[1])[0]![0] }))
    .sort((a, b) => b.count - a.count)
})

const active = computed(() => (categories.value.some(c => c.id === category.value) ? category.value : ''))
const filtering = computed(() => !!active.value || !!search.value.trim())

// The API returns posts newest-first, so the first one leads as the featured
// story; it joins the grid as soon as the visitor filters.
const featured = computed(() => posts.value?.[0] ?? null)
const list = computed(() => {
  const all = posts.value ?? []
  if (!filtering.value) return all.slice(1)
  const term = plain(search.value)
  return all.filter(p =>
    (!active.value || slug(p.cat.es) === active.value)
    && plain(`${t(p.title)} ${t(p.excerpt)} ${t(p.cat)}`).includes(term),
  )
})

function clear() {
  category.value = ''
  search.value = ''
}

let timer: ReturnType<typeof setTimeout> | undefined
watch([category, search], () => {
  clearTimeout(timer)
  timer = setTimeout(() => {
    const { categoria: _c, buscar: _b, ...query } = route.query
    if (category.value) query.categoria = category.value
    if (search.value.trim()) query.buscar = search.value.trim()
    void router.replace({ query, hash: route.hash })
  }, 250)
})
// Going back, or a link to another view.
watch(() => route.query, () => {
  if (param('categoria') !== category.value) category.value = param('categoria')
  if (param('buscar') !== search.value.trim()) search.value = param('buscar')
})
onBeforeUnmount(() => clearTimeout(timer))

const minutes = (p: PostSummary) => (p.minutes ? `${p.minutes[lang.value]} ${en.value ? 'min read' : 'min de lectura'}` : '')
const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]!.toUpperCase()).join('')
</script>

<template>
  <div class="journal">
    <!-- A <section>, not a <header>: the scroll-reveal plugin skips anything
         inside a header, which would leave these headings invisible. -->
    <section class="wrap intro" aria-labelledby="blog-title">
      <div>
        <div class="kicker">
          <span class="kicker-line" aria-hidden="true" />
          {{ en ? 'The MIKA journal' : 'El journal de MIKA' }}
        </div>
        <h1 id="blog-title" class="intro-title">
          <template v-if="en">Stories from the <em>highlands.</em></template>
          <template v-else>Historias de las <em>tierras altas.</em></template>
        </h1>
        <p class="intro-text">
          {{ en
            ? 'A local look at life in Boquete. Guides, culture and the small discoveries that make us feel at home.'
            : 'Una mirada local a la vida en Boquete. Guías, cultura y pequeños descubrimientos que nos hacen sentir en casa.' }}
        </p>
        <a v-if="featured" href="#historias" class="intro-link">
          {{ en ? 'Find your next read' : 'Encuentra tu próxima lectura' }}
          <span aria-hidden="true"><Icon name="arrow-down" :size="17" /></span>
        </a>
      </div>
      <figure class="intro-art">
        <img
          src="/journal/boquete-1080.webp"
          srcset="/journal/boquete-640.webp 640w, /journal/boquete-1080.webp 1080w, /journal/boquete-1600.webp 1600w"
          sizes="(max-width: 880px) calc(100vw - 40px), 620px"
          width="1792"
          height="1008"
          :alt="en ? 'Illustration of the mountains, coffee farms and houses of Boquete' : 'Ilustración de las montañas, los cafetales y las casas de Boquete'"
          fetchpriority="high"
        >
        <figcaption>
          <span><Icon name="location" :size="14" /> 8°46′ N · 82°26′ {{ en ? 'W' : 'O' }}</span>
          <span>{{ en ? 'Boquete, Panama' : 'Boquete, Panamá' }}</span>
        </figcaption>
        <div class="stamp" aria-hidden="true">
          <span>{{ en ? 'From the' : 'Desde las' }}</span>
          <strong v-if="en" class="stamp-one">highlands</strong>
          <strong v-else>tierras<br>altas</strong>
          <Icon name="sparkles" :size="15" />
        </div>
      </figure>
    </section>

    <!-- Featured story -->
    <section v-if="featured" class="wrap feature-wrap">
      <NuxtLink :to="localePath(`/blog/${featured.id}`)" class="feature">
        <div class="feature-media">
          <NuxtImg
            v-if="hasPhoto(featured.img)"
            :src="featured.img"
            :width="760"
            :height="540"
            densities="x1 x2"
            :alt="t(featured.title)"
            class="cover"
          />
          <BlogPostArt v-else :seed="featured.id" size="lg" class="cover" />
          <span class="feature-badge">{{ en ? 'Featured story' : 'Historia destacada' }}</span>
        </div>
        <div>
          <div class="meta">
            <span class="meta-cat">{{ t(featured.cat) }}</span>
            <span>{{ t(featured.date) }}</span>
            <span v-if="featured.minutes">{{ minutes(featured) }}</span>
          </div>
          <h2 class="feature-title">{{ t(featured.title) }}</h2>
          <p class="feature-excerpt">{{ t(featured.excerpt) }}</p>
          <div class="feature-foot">
            <div v-if="featured.author" class="author">
              <span class="avatar" aria-hidden="true">{{ initials(featured.author) }}</span>
              <div>
                <strong>{{ featured.author }}</strong>
                <small>{{ en ? 'Stories from Boquete' : 'Historias desde Boquete' }}</small>
              </div>
            </div>
            <span class="feature-go" aria-hidden="true"><Icon name="arrow-up-right" :size="22" /></span>
          </div>
        </div>
      </NuxtLink>
    </section>

    <!-- The archive. Its headings change with every search, so they are left out
         of the scroll reveal. -->
    <section v-if="featured" id="historias" class="wrap stories" aria-labelledby="stories-title" data-no-reveal>
      <div class="kicker">{{ en ? 'Inspiration for every day' : 'Inspiración para tu día a día' }}</div>
      <h2 id="stories-title" class="stories-title">{{ en ? 'There is so much to discover.' : 'Hay mucho por descubrir.' }}</h2>

      <div class="filters">
        <div class="cats" role="group" :aria-label="en ? 'Story categories' : 'Categorías de las historias'">
          <button type="button" class="cat" :aria-pressed="!active" @click="category = ''">
            {{ en ? 'All stories' : 'Todas las historias' }}
          </button>
          <button
            v-for="c in categories"
            :key="c.id"
            type="button"
            class="cat"
            :aria-pressed="active === c.id"
            @click="category = c.id"
          >
            {{ c[lang] }}
          </button>
        </div>
        <label class="search">
          <Icon name="search" :size="18" />
          <input
            v-model="search"
            type="text"
            enterkeyhint="search"
            :aria-label="en ? 'Search stories' : 'Buscar historias'"
            :placeholder="en ? 'Search a story…' : 'Buscar una historia…'"
          >
          <button v-if="search" type="button" :aria-label="en ? 'Clear search' : 'Limpiar búsqueda'" @click.prevent="search = ''">
            <Icon name="close" :size="16" />
          </button>
        </label>
      </div>

      <p class="sr-status" role="status">
        <template v-if="filtering">{{ list.length }} {{ list.length === 1 ? (en ? 'story found' : 'historia encontrada') : (en ? 'stories found' : 'historias encontradas') }}</template>
      </p>

      <div v-if="list.length" class="grid">
        <NuxtLink v-for="p in list" :key="p.id" :to="localePath(`/blog/${p.id}`)" class="story">
          <div class="card-media">
            <NuxtImg
              v-if="hasPhoto(p.img)"
              :src="p.img"
              :width="420"
              :height="294"
              densities="x1 x2"
              :alt="t(p.title)"
              class="cover"
              loading="lazy"
            />
            <BlogPostArt v-else :seed="p.id" class="cover" />
            <span class="card-cat">{{ t(p.cat) }}</span>
            <span class="card-go" aria-hidden="true"><Icon name="arrow-up-right" :size="19" /></span>
          </div>
          <div class="meta">
            <span>{{ t(p.date) }}</span>
            <span v-if="p.minutes">{{ minutes(p) }}</span>
          </div>
          <h3 class="card-title">{{ t(p.title) }}</h3>
          <p class="card-excerpt">{{ t(p.excerpt) }}</p>
          <span class="card-read">{{ en ? 'Read story' : 'Leer historia' }} <Icon name="arrow-right" :size="16" /></span>
        </NuxtLink>
      </div>

      <div v-else-if="filtering" class="empty">
        <Icon name="search" :size="30" />
        <h3>{{ en ? 'We couldn’t find that story' : 'No encontramos esa historia' }}</h3>
        <p>{{ en ? 'Try another word or browse every category.' : 'Prueba otra palabra o explora todas las categorías.' }}</p>
        <button type="button" class="cat" aria-pressed="true" @click="clear">{{ en ? 'See all stories' : 'Ver todas las historias' }}</button>
      </div>
    </section>

    <section v-else class="wrap empty">
      <p>{{ en ? 'New stories are on their way.' : 'Pronto publicaremos nuevas historias.' }}</p>
    </section>

    <section class="wrap">
      <div class="banner">
        <div>
          <div class="kicker">{{ en ? 'Your next chapter' : 'Tu próximo capítulo' }}</div>
          <h2 class="banner-title">{{ en ? 'Some stories begin in a new home.' : 'Algunas historias comienzan en un nuevo hogar.' }}</h2>
          <p>{{ en ? 'Find a place where life moves at your own pace.' : 'Descubre un lugar donde tu vida encuentre su propio ritmo.' }}</p>
        </div>
        <NuxtLink :to="localePath('/propiedades')" class="banner-btn">
          {{ en ? 'Explore properties' : 'Explorar propiedades' }} <Icon name="arrow-up-right" :size="18" />
        </NuxtLink>
        <span class="banner-mark" aria-hidden="true">M</span>
      </div>
    </section>
  </div>
</template>

<style scoped>
.journal { padding-bottom: 96px; }
.wrap { max-width: 1292px; margin: 0 auto; padding-left: 26px; padding-right: 26px; }

/* --- Shared --- */
.kicker {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: .16em;
  text-transform: uppercase;
  color: var(--color-terracotta);
}
.kicker-line { width: 24px; height: 1px; background: currentColor; }
.meta { display: flex; flex-wrap: wrap; align-items: center; font-size: 13.5px; color: var(--color-ink-soft); }
.meta > * + *::before { content: '·'; margin: 0 9px; color: var(--color-ink-soft); font-weight: 400; }
.meta-cat { color: var(--color-terracotta); font-weight: 700; }
.cover { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; transition: transform .6s var(--ease-out-strong); }

/* --- Intro --- */
.intro {
  display: grid;
  grid-template-columns: 1fr 1.08fr;
  gap: 56px;
  align-items: center;
  padding-top: 56px;
  padding-bottom: 48px;
}
.intro-title {
  font-family: var(--font-editorial);
  font-weight: 400;
  font-size: clamp(44px, 5.4vw, 74px);
  line-height: 1.1;
  letter-spacing: -.03em;
  margin: 22px 0;
  color: var(--color-ink);
}
.intro-title em { display: block; color: var(--color-forest); }
.intro-text { max-width: 40ch; margin: 0 0 26px; font-size: 17px; line-height: 1.7; color: var(--color-ink-mid); text-wrap: pretty; }
.intro-link { display: inline-flex; align-items: center; gap: 16px; font-size: 15px; font-weight: 600; color: var(--color-ink); text-decoration: none; }
.intro-link span {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border: 1px solid var(--color-sand-muted);
  border-radius: 50%;
  transition: background-color .2s ease, transform .25s var(--ease-out);
}
.intro-art { position: relative; margin: 0; }
.intro-art img {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 7 / 4;
  object-fit: cover;
  border-radius: 150px 150px 6px 6px;
}
.intro-art figcaption {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  margin-top: 12px;
  font-size: 12px;
  letter-spacing: .06em;
  color: var(--color-ink-soft);
}
.intro-art figcaption span { display: inline-flex; align-items: center; gap: 6px; }
.stamp {
  position: absolute;
  right: -14px;
  top: 14px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 104px;
  height: 104px;
  border: 1px solid var(--color-forest);
  border-radius: 50%;
  outline: 5px solid var(--color-sand);
  background: var(--color-sand);
  color: var(--color-forest);
  transform: rotate(12deg);
}
.stamp span { font-size: 10px; letter-spacing: .06em; text-transform: uppercase; }
.stamp strong { margin: 4px 0; font-family: var(--font-editorial); font-weight: 500; font-size: 20px; line-height: 1; text-align: center; }

.stamp .stamp-one { margin: 7px 0; font-size: 16px; }

/* --- Featured --- */
.feature {
  display: grid;
  grid-template-columns: 1.13fr 1fr;
  gap: 48px;
  align-items: center;
  padding: 44px 0 48px;
  border-top: 1px solid var(--color-sand-muted);
  border-bottom: 1px solid var(--color-sand-muted);
  text-decoration: none;
  color: inherit;
}
.feature-media { position: relative; aspect-ratio: 7 / 4.4; overflow: hidden; border-radius: 6px; background: var(--color-sand-deep); }
.feature-badge {
  position: absolute;
  top: 18px;
  left: 18px;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 14px;
  border-radius: 999px;
  background: var(--color-sand);
  color: var(--color-forest);
  font-size: 13px;
  font-weight: 600;
}
.feature-badge::before { content: ''; width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
.feature-title {
  font-family: var(--font-editorial);
  font-weight: 500;
  font-size: clamp(29px, 3.1vw, 42px);
  line-height: 1.2;
  letter-spacing: -.015em;
  margin: 16px 0;
  color: var(--color-forest);
  text-wrap: balance;
}
.feature-excerpt { max-width: 46ch; margin: 0; font-size: 16.5px; line-height: 1.7; color: var(--color-ink-mid); text-wrap: pretty; }
.feature-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-top: 26px;
  padding-top: 20px;
  border-top: 1px solid var(--color-sand-muted);
}
.author { display: flex; align-items: center; gap: 12px; }
.avatar {
  display: grid;
  place-items: center;
  flex: none;
  width: 42px;
  height: 42px;
  border-radius: 50%;
  background: var(--color-sand-deep);
  color: var(--color-forest);
  font-family: var(--font-editorial);
  font-size: 16px;
}
.author strong { display: block; font-size: 14.5px; font-weight: 600; color: var(--color-ink); }
.author small { display: block; margin-top: 2px; font-size: 13px; color: var(--color-ink-soft); }
.feature-go {
  display: grid;
  place-items: center;
  flex: none;
  width: 48px;
  height: 48px;
  margin-left: auto;
  border-radius: 50%;
  background: var(--color-forest);
  color: var(--color-sand);
  transition: transform .25s var(--ease-out);
}

/* --- Archive --- */
.stories { padding-top: 48px; padding-bottom: 56px; scroll-margin-top: var(--header-h); }
.stories-title {
  font-family: var(--font-editorial);
  font-weight: 400;
  font-size: clamp(29px, 3vw, 38px);
  letter-spacing: -.02em;
  margin: 12px 0 26px;
  color: var(--color-ink);
}
.filters {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px 28px;
  padding-bottom: 20px;
  margin-bottom: 28px;
  border-bottom: 1px solid var(--color-sand-muted);
}
.cats { display: flex; flex-wrap: wrap; gap: 6px; min-width: 0; }
.cat {
  padding: 10px 15px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--color-ink-soft);
  font-size: 14px;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color .2s ease, color .2s ease;
}
.cat[aria-pressed="true"] { background: var(--color-forest); color: var(--color-sand); }
.search {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: none;
  width: 240px;
  height: 40px;
  padding-left: 18px;
  border-left: 1px solid var(--color-sand-muted);
  color: var(--color-ink-soft);
}
.search input { flex: 1; min-width: 0; height: 100%; border: 0; outline: none; background: transparent; font-size: 16px; color: var(--color-ink); }
.search input::placeholder { color: var(--color-ink-soft); opacity: 1; }
.search:focus-within { border-radius: 8px; box-shadow: var(--shadow-focus); }
.search button { display: grid; place-items: center; width: 40px; height: 40px; border: 0; background: none; color: inherit; cursor: pointer; }
.sr-status { position: absolute; width: 1px; height: 1px; margin: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }

.grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 44px 26px; }
.story { display: block; text-decoration: none; color: inherit; }
.card-media { position: relative; aspect-ratio: 10 / 6.6; overflow: hidden; margin-bottom: 16px; border-radius: 6px; background: var(--color-sand-deep); }
.card-cat {
  position: absolute;
  top: 13px;
  left: 13px;
  z-index: 1;
  padding: 6px 12px;
  border-radius: 999px;
  background: var(--color-sand);
  color: var(--color-forest);
  font-size: 12.5px;
  font-weight: 600;
}
.card-go {
  position: absolute;
  right: 12px;
  bottom: 12px;
  z-index: 1;
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: var(--color-sand);
  color: var(--color-forest);
}
.card-title {
  font-family: var(--font-editorial);
  font-weight: 500;
  font-size: 23px;
  line-height: 1.32;
  margin: 9px 0;
  color: var(--color-forest);
  text-wrap: pretty;
}
.card-excerpt {
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
  margin: 0 0 14px;
  font-size: 15px;
  line-height: 1.65;
  color: var(--color-ink-mid);
}
.card-read { display: inline-flex; align-items: center; gap: 10px; font-size: 14px; font-weight: 600; color: var(--color-ink); transition: gap .2s var(--ease-out), color .2s ease; }

.empty { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; min-height: 280px; text-align: center; color: var(--color-ink-soft); }
.empty h3 { margin: 0; font-family: var(--font-editorial); font-weight: 500; font-size: 26px; color: var(--color-ink); }
.empty p { margin: 0 0 6px; font-size: 16px; }

/* --- Properties banner --- */
.banner {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 28px;
  overflow: hidden;
  padding: 40px 42px;
  border: 1px solid var(--color-sand-muted);
  border-radius: 6px;
  background: var(--color-sand-deep);
}
.banner-title {
  max-width: 17em;
  margin: 12px 0;
  font-family: var(--font-editorial);
  font-weight: 400;
  font-size: clamp(26px, 2.8vw, 34px);
  line-height: 1.25;
  color: var(--color-forest);
  text-wrap: balance;
}
.banner p { margin: 0; font-size: 16px; line-height: 1.6; color: var(--color-ink-mid); }
.banner-btn {
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  gap: 14px;
  flex: none;
  padding: 15px 24px;
  border-radius: 999px;
  background: var(--color-forest);
  color: var(--color-sand);
  font-size: 15px;
  font-weight: 600;
  text-decoration: none;
  transition: background-color .2s ease, transform .2s var(--ease-out);
}
.banner-btn:active { transform: scale(.97); }
.banner-mark {
  position: absolute;
  right: 200px;
  bottom: -90px;
  font-family: var(--font-editorial);
  font-size: 260px;
  line-height: 1;
  color: var(--color-forest);
  opacity: .05;
  pointer-events: none;
}

/* Hover only where there's a real pointer, so touch taps don't leave the
   image stuck zoomed. */
@media (hover: hover) and (pointer: fine) {
  .feature:hover .cover, .story:hover .cover { transform: scale(1.04); }
  .feature:hover .feature-go { transform: rotate(10deg); }
  .story:hover .card-read { gap: 15px; color: var(--color-terracotta); }
  .intro-link:hover span { background: var(--color-sand-deep); transform: translateY(3px); }
  .cat:hover:not([aria-pressed="true"]) { background: var(--color-sand-deep); color: var(--color-forest); }
  .banner-btn:hover { background: var(--color-forest-dark); }
}
.feature:focus-visible, .story:focus-visible, .cat:focus-visible, .intro-link:focus-visible,
.banner-btn:focus-visible, .search button:focus-visible { outline: 2px solid var(--color-forest); outline-offset: 4px; }

@media (max-width: 960px) {
  .grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .filters { flex-direction: column; }
  .search { width: 100%; padding-left: 4px; border-left: 0; }
}
@media (max-width: 880px) {
  .intro { grid-template-columns: 1fr; gap: 32px; padding-top: 36px; padding-bottom: 36px; }
  .feature { grid-template-columns: 1fr; gap: 24px; padding: 32px 0 36px; }
  .banner { flex-direction: column; align-items: flex-start; }
  .banner-mark { right: 10px; }
}
@media (max-width: 760px) {
  .wrap { padding-left: 20px; padding-right: 20px; }
  /* One swipeable row that runs to the screen edges. */
  .cats { flex-wrap: nowrap; align-self: stretch; overflow-x: auto; margin: 0 -20px; padding: 4px 20px; scrollbar-width: none; }
  .cats::-webkit-scrollbar { display: none; }
}
@media (max-width: 560px) {
  .journal { padding-bottom: 64px; }
  .intro-art img { aspect-ratio: 5 / 4; border-radius: 110px 110px 5px 5px; }
  .stamp { right: -8px; top: 0; width: 90px; height: 90px; }
  .stamp strong { font-size: 17px; }
  .stamp span { font-size: 9px; }
  .feature-media { aspect-ratio: 4 / 3; }
  .grid { grid-template-columns: 1fr; gap: 36px; }
  .card-title { font-size: 25px; }
  .banner { padding: 30px 24px; }
}
@media (prefers-reduced-motion: reduce) {
  .cover, .feature-go, .card-read { transition: none; }
  .feature:hover .cover, .story:hover .cover { transform: none; }
}
</style>
