<script setup lang="ts">
const route = useRoute()
const { lang, localePath, t, tList } = useLocale()

const id = computed(() => String(route.params.id))

const { data: post } = await useContentItem('posts', id)
if (!post.value) {
  await navigateTo(localePath('/blog'))
}

// The related strip only needs the two newest other posts. Fetching every post
// here made an individual article grow linearly with the entire blog.
const { data: related } = await useContentList('posts', { exclude: id, limit: 2 })

usePageSeo(() => ({
  title: `${post.value?.title.es ?? ''} · MIKA Homes`,
  titleEn: `${post.value?.title.en ?? ''} · MIKA Homes`,
  description: post.value?.excerpt.es,
  descriptionEn: post.value?.excerpt.en,
  image: hasPhoto(post.value?.img) ? post.value?.img : '/journal/boquete-1080.webp',
}))

const body = computed(() => tList(post.value?.body))
const minutes = computed(() => readingMinutes(body.value))
const initials = computed(() =>
  (post.value?.author ?? '').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]!.toUpperCase()).join(''),
)

// --- Share -----------------------------------------------------------------
const pageUrl = useRequestURL()
const shareUrl = computed(() => `${pageUrl.origin}${route.path}`)
const waHref = computed(() =>
  `https://wa.me/?text=${encodeURIComponent(`${post.value ? t(post.value.title) : ''} ${shareUrl.value}`)}`,
)
const copied = ref(false)
let copiedTimer: ReturnType<typeof setTimeout> | undefined
async function copyLink() {
  try {
    await navigator.clipboard.writeText(shareUrl.value)
    copied.value = true
    clearTimeout(copiedTimer)
    copiedTimer = setTimeout(() => { copied.value = false }, 2200)
  }
  catch { /* clipboard blocked (insecure context): the address bar still works */ }
}

// --- Reading progress ------------------------------------------------------
// Measured against the article body only, so the bar fills as the text is
// read rather than as the related posts and footer scroll past.
const bodyEl = ref<HTMLElement | null>(null)
const progressEl = ref<HTMLElement | null>(null)
function updateProgress() {
  if (!bodyEl.value || !progressEl.value) return
  const r = bodyEl.value.getBoundingClientRect()
  const total = r.height - window.innerHeight * 0.5
  const p = total > 0 ? (window.innerHeight * 0.5 - r.top) / total : 1
  progressEl.value.style.transform = `scaleX(${Math.max(0, Math.min(1, p))})`
}

onMounted(() => {
  window.addEventListener('scroll', updateProgress, { passive: true })
  window.addEventListener('resize', updateProgress)
  updateProgress()
})

onBeforeUnmount(() => {
  clearTimeout(copiedTimer)
  window.removeEventListener('scroll', updateProgress)
  window.removeEventListener('resize', updateProgress)
})
</script>

<template>
  <div v-if="post" class="article">
    <div ref="progressEl" class="read-progress" aria-hidden="true" />

    <div class="wrap">
      <NuxtLink :to="localePath('/blog')" class="back">
        <Icon name="arrow-left" :size="17" />
        {{ lang === 'en' ? 'Back to the journal' : 'Volver al journal' }}
      </NuxtLink>

      <!-- A <div>, not <header>: the scroll-reveal plugin skips headers, which
           would leave the title stuck invisible. -->
      <div class="head">
        <div class="meta">
          <span class="meta-cat">{{ t(post.cat) }}</span>
          <span>{{ t(post.date) }}</span>
          <span>{{ minutes }} {{ lang === 'en' ? 'min read' : 'min de lectura' }}</span>
        </div>
        <h1 class="title">{{ t(post.title) }}</h1>
        <p class="dek">{{ t(post.excerpt) }}</p>
        <div v-if="post.author" class="author">
          <span class="avatar" aria-hidden="true">{{ initials }}</span>
          <span>{{ lang === 'en' ? 'By' : 'Por' }} <strong>{{ post.author }}</strong></span>
        </div>
      </div>

      <div class="hero">
        <NuxtImg
          v-if="hasPhoto(post.img)"
          :src="post.img"
          :width="1280"
          :height="560"
          densities="x1"
          :alt="t(post.title)"
          class="cover"
          fetchpriority="high"
        />
        <BlogPostArt v-else :seed="post.id" size="lg" />
      </div>

      <article ref="bodyEl" class="body">
        <p v-for="(para, i) in body" :key="i" :class="{ lead: i === 0 }">{{ para }}</p>

        <div class="end">
          <span class="end-label">{{ lang === 'en' ? 'Share this story' : 'Comparte esta historia' }}</span>
          <div class="share">
            <a :href="waHref" target="_blank" rel="noopener" class="share-btn">
              <Icon name="chat" :size="16" />
              WhatsApp
            </a>
            <button type="button" class="share-btn" @click="copyLink">
              <Icon :name="copied ? 'check' : 'link'" :size="16" />
              <span aria-live="polite">{{ copied
                ? (lang === 'en' ? 'Link copied' : 'Enlace copiado')
                : (lang === 'en' ? 'Copy link' : 'Copiar enlace') }}</span>
            </button>
          </div>
        </div>
      </article>

      <section v-if="related?.length" class="related" aria-labelledby="related-title">
        <div class="kicker">{{ lang === 'en' ? 'Keep discovering' : 'Sigue descubriendo' }}</div>
        <h2 id="related-title" class="related-title">{{ lang === 'en' ? 'Another story awaits.' : 'Otra historia te espera.' }}</h2>
        <div class="related-grid">
          <NuxtLink v-for="r in related" :key="r.id" :to="localePath(`/blog/${r.id}`)" class="rel">
            <span class="rel-media">
              <NuxtImg
                v-if="hasPhoto(r.img)"
                :src="r.img"
                :width="340"
                :height="340"
                densities="x1"
                alt=""
                class="cover"
                loading="lazy"
              />
              <BlogPostArt v-else :seed="r.id" />
            </span>
            <span class="rel-copy">
              <small>{{ t(r.cat) }}</small>
              <strong>{{ t(r.title) }}</strong>
            </span>
            <Icon name="arrow-up-right" :size="22" />
          </NuxtLink>
        </div>
      </section>

      <!-- Free guide. role="heading" on a div: a real h2 + <p> pair would be
           picked up by the scroll reveal and could stay hidden here. -->
      <section class="guide">
        <div>
          <div class="guide-title" role="heading" aria-level="2">
            {{ lang === 'en' ? 'Thinking about moving to Boquete?' : '¿Pensando en mudarte a Boquete?' }}
          </div>
          <div class="guide-text">
            {{ lang === 'en'
              ? 'Get the free guide: relocation questions, residency basics, cost of living and a visit-planning checklist.'
              : 'Recibe la guía gratuita: preguntas de reubicación, residencia, costo de vida y checklist para planear tu visita.' }}
          </div>
        </div>
        <a :href="`${localePath('/')}/#contacto`" class="guide-btn">
          {{ lang === 'en' ? 'Get the free guide' : 'Recibe la guía gratis' }}
          <Icon name="arrow-right" :size="16" />
        </a>
      </section>
    </div>
  </div>
</template>

<style scoped>
.article { padding-bottom: 96px; }
.wrap { max-width: 1292px; margin: 0 auto; padding-left: 26px; padding-right: 26px; }

/* Reading progress: a hairline across the very top, above the header. */
.read-progress {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  height: 3px;
  z-index: 61;
  background: var(--color-forest);
  transform: scaleX(0);
  transform-origin: left center;
  pointer-events: none;
}

/* --- Heading --- */
.back {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  margin: 26px 0 18px;
  padding: 8px 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--color-forest);
  text-decoration: none;
  transition: gap .2s var(--ease-out);
}
.back:hover { gap: 13px; }
.head { max-width: 820px; margin: 0 auto 38px; text-align: center; }
.meta { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; font-size: 14px; color: var(--color-ink-soft); }
.meta > * + *::before { content: '·'; margin: 0 9px; color: var(--color-ink-soft); font-weight: 400; }
.meta-cat { color: var(--color-terracotta); font-weight: 700; }
.title {
  font-family: var(--font-editorial);
  font-weight: 500;
  font-size: clamp(34px, 4.6vw, 54px);
  line-height: 1.17;
  letter-spacing: -.02em;
  margin: 20px 0;
  color: var(--color-forest);
  text-wrap: balance;
}
.dek { max-width: 36em; margin: 0 auto 26px; font-size: 18px; line-height: 1.7; color: var(--color-ink-mid); text-wrap: pretty; }
.author { display: flex; align-items: center; justify-content: center; gap: 12px; font-size: 15px; color: var(--color-ink-soft); }
.author strong { font-weight: 600; color: var(--color-ink); }
.avatar {
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  border-radius: 50%;
  background: var(--color-sand-deep);
  color: var(--color-forest);
  font-family: var(--font-editorial);
  font-size: 16px;
}
.hero { position: relative; aspect-ratio: 16 / 7; overflow: hidden; border-radius: 6px; background: var(--color-sand-deep); }
.cover { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }

/* --- Body --- */
.body { max-width: 700px; margin: 0 auto; padding: 52px 0 64px; }
.body p { margin: 0 0 1.2em; font-size: 18px; line-height: 1.85; color: var(--color-ink-mid); text-wrap: pretty; }
.body .lead { font-family: var(--font-editorial); font-size: clamp(21px, 2.1vw, 24px); line-height: 1.6; color: var(--color-forest); }
.end {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 14px 20px;
  margin-top: 44px;
  padding: 22px 0;
  border-top: 1px solid var(--color-sand-muted);
  border-bottom: 1px solid var(--color-sand-muted);
}
.end-label { font-size: 15px; font-weight: 600; color: var(--color-ink); }
.share { display: flex; flex-wrap: wrap; gap: 10px; }
.share-btn {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 11px 17px;
  border: 1px solid var(--color-sand-muted);
  border-radius: 999px;
  background: transparent;
  color: var(--color-ink);
  font-size: 14px;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
  transition: background-color .2s ease, color .2s ease, transform .15s var(--ease-out);
}
.share-btn:hover { background: var(--color-sand-deep); color: var(--color-forest); }
.share-btn:active, .guide-btn:active { transform: scale(.97); }

/* --- Related --- */
.related { padding: 44px 0 56px; border-top: 1px solid var(--color-sand-muted); }
.kicker { font-size: 12px; font-weight: 700; letter-spacing: .16em; text-transform: uppercase; color: var(--color-terracotta); }
.related-title {
  font-family: var(--font-editorial);
  font-weight: 400;
  font-size: clamp(28px, 3vw, 36px);
  letter-spacing: -.02em;
  margin: 12px 0 26px;
  color: var(--color-ink);
}
.related-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px 36px; }
.rel {
  display: flex;
  align-items: center;
  gap: 20px;
  padding-bottom: 24px;
  border-bottom: 1px solid var(--color-sand-muted);
  color: var(--color-forest);
  text-decoration: none;
}
.rel-media { position: relative; flex: none; width: 112px; height: 112px; overflow: hidden; border-radius: 6px; background: var(--color-sand-deep); }
.rel .cover { transition: transform .6s var(--ease-out-strong); }
.rel-copy { flex: 1; min-width: 0; }
.rel-copy small { display: block; margin-bottom: 7px; font-size: 13px; font-weight: 700; color: var(--color-terracotta); }
.rel-copy strong { font-family: var(--font-editorial); font-weight: 500; font-size: 20px; line-height: 1.32; }
.rel > :last-child { flex: none; transition: transform .25s var(--ease-out); }

/* --- Guide --- */
.guide {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 28px 40px;
  padding: 40px 42px;
  border: 1px solid var(--color-sand-muted);
  border-radius: 6px;
  background: var(--color-sand-deep);
}
.guide-title { font-family: var(--font-editorial); font-size: clamp(26px, 2.8vw, 34px); line-height: 1.25; color: var(--color-forest); text-wrap: balance; }
.guide-text { max-width: 58ch; margin-top: 10px; font-size: 16px; line-height: 1.65; color: var(--color-ink-mid); }
.guide-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  flex: none;
  padding: 15px 24px;
  border-radius: 999px;
  background: var(--color-forest);
  color: var(--color-sand);
  font-size: 15px;
  font-weight: 600;
  text-decoration: none;
  transition: background-color .2s ease, transform .15s var(--ease-out);
}
.guide-btn:hover { background: var(--color-forest-dark); }

.back:focus-visible, .share-btn:focus-visible, .rel:focus-visible, .guide-btn:focus-visible { outline: 2px solid var(--color-forest); outline-offset: 4px; }
@media (hover: hover) and (pointer: fine) {
  .rel:hover .cover { transform: scale(1.05); }
  .rel:hover > :last-child { transform: translate(3px, -3px); }
}

@media (max-width: 880px) {
  .hero { aspect-ratio: 16 / 10; }
  .related-grid { grid-template-columns: 1fr; }
  .guide { flex-direction: column; align-items: flex-start; }
}
@media (max-width: 760px) {
  .wrap { padding-left: 20px; padding-right: 20px; }
}
@media (max-width: 560px) {
  .article { padding-bottom: 64px; }
  .back { margin-top: 16px; }
  .meta { font-size: 13px; }
  .meta > * + *::before { margin: 0 6px; }
  .dek { font-size: 17px; }
  .hero { aspect-ratio: 5 / 4; }
  .body { padding: 36px 0 48px; }
  .body p { font-size: 17px; }
  .rel { gap: 16px; }
  .rel-media { width: 92px; height: 92px; }
  .rel-copy strong { font-size: 18px; }
  .guide { padding: 30px 24px; }
  .guide-btn { width: 100%; }
}
@media (prefers-reduced-motion: reduce) {
  .rel .cover, .rel > :last-child, .back { transition: none; }
}
</style>
