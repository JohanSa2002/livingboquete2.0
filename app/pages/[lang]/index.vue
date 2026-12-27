<script setup lang="ts">
import type { EventItem, Place } from '#shared/types/content'

const { lang, localePath } = useLocale()

const [{ data: places }, { data: events }, { data: posts }, { data: homeListings }] = await Promise.all([
  useContentList('places'),
  useContentList('events'),
  useContentList('posts'),
  useContentList('listings', { top: 3 }),
])

const homePosts = computed(() => (posts.value ?? []).slice(0, 3))

// The sections below the first screens arrive as finished HTML; their code is
// downloaded and run when the visitor is about one screen away.
const NEAR = { rootMargin: '800px 0px' }

usePageSeo({ title: 'MIKA Homes', titleEn: 'MIKA Homes' })

const modal = ref<{ open: (el: HTMLElement, item: Place | EventItem, kind: 'place' | 'event') => void } | null>(null)

function openPlace(el: HTMLElement, place: Place) {
  modal.value?.open(el, place, 'place')
}
function openEvent(el: HTMLElement, event: EventItem) {
  modal.value?.open(el, event, 'event')
}
</script>

<template>
  <div>
    <HomeHero />

    <section v-if="homeListings.length" class="home-listings pad-sec" aria-labelledby="home-listings-title">
      <div class="home-listings-inner">
        <div class="home-listings-head">
          <div class="eyebrow">{{ lang === 'en' ? 'The property collection' : 'Colección de propiedades' }}</div>
          <h2 id="home-listings-title">{{ lang === 'en' ? 'Homes and land in Boquete' : 'Hogares y terrenos en Boquete' }}</h2>
        </div>
        <HomeListingsFan :listings="homeListings" />
        <div class="home-listings-more">
          <NuxtLink :to="localePath('/propiedades')" class="btn btn-secondary">
            {{ lang === 'en' ? 'See all properties' : 'Ver todas las propiedades' }}
            <Icon name="arrow-right" :size="17" />
          </NuxtLink>
        </div>
      </div>
    </section>
    <LazyHomeLiving :hydrate-on-visible="NEAR" />

    <!-- TOP ATTRACTIONS -->
    <section id="atractivos" class="rv" style="padding:96px 0 40px">
      <div class="pad-sec" style="max-width:1240px;margin:0 auto;display:flex;align-items:flex-end;justify-content:space-between;gap:20px;margin-bottom:42px;flex-wrap:wrap">
        <div style="max-width:560px">
          <div class="eyebrow" data-reveal="slide-right" style="margin-bottom:14px">
            {{ lang === 'en' ? 'Top attractions' : 'Principales atractivos' }}
          </div>
          <h2 class="attractions-h2" data-reveal="slide-right" style="font-family:var(--font-display);font-weight:700;font-size:clamp(34px,4.4vw,52px);line-height:1.02;letter-spacing:-.02em;margin:0;color:var(--color-ink)">
            {{ lang === 'en'
              ? 'Six reasons to get lost — and find yourself — in the mountains of Boquete.'
              : 'Seis razones para perderse —y reencontrarse— en las montañas de Boquete.' }}
          </h2>
        </div>
      </div>

      <LazyAttractionsCarousel :places="places ?? []" :hydrate-on-visible="NEAR" @open-place="openPlace" />
    </section>

    <LazyBoqueteZones :hydrate-on-visible="NEAR" />
    <LazyHomeEvents :events="events ?? []" :hydrate-on-visible="NEAR" @open-event="openEvent" />
    <LazyHomePosts :posts="homePosts" :hydrate-on-visible="NEAR" />
    <LazyLeadForm :hydrate-on-visible="NEAR" />

    <!-- Slogan (also gives #contacto room to scroll to center of viewport) -->
    <section class="grain" style="min-height:50dvh;background:var(--color-forest-dark);display:flex;align-items:center;justify-content:center;padding:60px 26px">
      <p style="font-family:var(--font-accent);font-style:italic;font-weight:500;font-size:clamp(24px,3.4vw,38px);line-height:1.45;color:var(--color-cream);text-align:center;max-width:760px;margin:0">
        {{ lang === 'en' ? 'The perfect refuge where the soul finds peace.' : 'El refugio perfecto donde el alma encuentra la paz.' }}
      </p>
    </section>

    <PlaceEventModal ref="modal" />
    <WhatsAppFab />
  </div>
</template>

<style scoped>
.home-listings { padding-top: clamp(48px, 6vw, 88px); padding-bottom: 16px; }
.home-listings-inner { max-width: 1240px; margin: 0 auto; }
.home-listings-head { margin-bottom: 30px; text-align: center; }
.home-listings-head h2 { font-family: var(--font-display); font-size: clamp(30px, 3.6vw, 46px); line-height: 1.08; letter-spacing: -.035em; margin: 10px 0 0; }
.home-listings-more { display: flex; justify-content: center; margin-top: 28px; }
@media (max-width: 560px) {
  /* This heading's copy is much longer than its sibling section titles
     ("Ferias, música...", "Historias, guías..."), so the shared 34px floor
     that works fine for those wraps this one to 4 cramped lines with orphaned
     em-dashes at the line breaks. */
  .attractions-h2 { font-size: 26px; }
}
</style>
