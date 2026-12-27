<script setup lang="ts">
import type { EventItem } from '#shared/types/content'

defineProps<{ events: EventItem[] }>()
const emit = defineEmits<{ openEvent: [el: HTMLElement, event: EventItem] }>()

const { lang, t } = useLocale()
</script>

<template>
  <section class="pad-sec rv" style="max-width:1240px;margin:0 auto;padding:74px 26px 30px">
    <div style="display:flex;align-items:flex-end;justify-content:space-between;gap:20px;margin-bottom:34px;flex-wrap:wrap">
      <div>
        <div class="eyebrow" data-reveal="slide-left" style="margin-bottom:12px">
          {{ lang === 'en' ? 'Upcoming events' : 'Próximos eventos' }}
        </div>
        <h2 data-reveal="slide-left" style="font-family:var(--font-display);font-weight:700;font-size:clamp(30px,3.6vw,42px);margin:0;color:var(--color-ink);letter-spacing:-.02em">
          {{ lang === 'en' ? 'Fairs, music and tradition throughout the year.' : 'Ferias, música y tradición durante todo el año.' }}
        </h2>
      </div>
    </div>
    <div class="cols-3" style="display:grid;grid-template-columns:repeat(3,1fr);gap:22px">
      <div
        v-for="e in events"
        :key="e.id"
        class="event-card"
        role="button"
        tabindex="0"
        style="position:relative;border-radius:18px;overflow:hidden;min-height:300px;display:flex;flex-direction:column;justify-content:flex-end"
        @click="emit('openEvent', $event.currentTarget as HTMLElement, e)"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <NuxtImg
          :src="e.img"
          :width="420"
          :height="300"
          densities="x1 x2"
          :alt="e.name.es"
          class="event-card-img"
          style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover"
          loading="lazy"
        />
        <div class="event-card-shade" />
        <div class="event-date glass-light">
          <div class="event-date-d">{{ e.d }}</div>
          <div class="event-date-m">{{ t(e.m) }}</div>
        </div>
        <div class="event-pane glass-dark">
          <span class="event-cat">{{ t(e.cat) }}</span>
          <h3 class="event-name">{{ t(e.name) }}</h3>
          <p class="event-meta">{{ t(e.place) }} · {{ t(e.time) }}</p>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.event-card { cursor: pointer; transition: transform .3s var(--ease-out-strong), box-shadow .3s var(--ease-out-strong); }
.event-card:active { transform: scale(.985); transition-duration: .12s; }
.event-card:focus-visible { outline: 3px solid var(--color-terracotta); outline-offset: 3px; }
.event-card-img { transition: transform .6s var(--ease-out-strong); }
/* Only a light bottom shade now: the glass pane carries text contrast, so
   most of the photo stays visible instead of sinking into a dark gradient. */
.event-card-shade {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgba(20,28,18,0) 45%, rgba(18,20,12,.42));
}
.event-date {
  position: absolute;
  top: 14px;
  left: 14px;
  border-radius: 13px;
  text-align: center;
  padding: 9px 13px;
  line-height: 1;
}
.event-date-d { font-family: var(--font-display); font-weight: 800; font-size: 25px; color: var(--color-terracotta); }
.event-date-m { font-size: 11px; font-weight: 700; letter-spacing: .1em; color: var(--color-ink-soft); margin-top: 2px; }
.event-pane {
  position: relative;
  z-index: 2;
  margin: 12px;
  padding: 16px 18px 17px;
  border-radius: var(--radius-md);
}
.event-cat { font-size: 12px; font-weight: 700; letter-spacing: .06em; color: var(--color-gold-light); }
.event-name { font-family: var(--font-display); font-weight: 700; font-size: 21px; margin: 6px 0 5px; line-height: 1.1; color: var(--color-cream); }
.event-meta { font-size: 13.5px; color: rgba(245, 242, 233,.84); margin: 0; }
@media (hover: hover) and (pointer: fine) {
  .event-card:hover { transform: translateY(-5px); box-shadow: var(--shadow-lg); }
  .event-card:hover .event-card-img { transform: scale(1.06); }
}
@media (prefers-reduced-motion: reduce) {
  .event-card, .event-card-img { transition: none; }
  .event-card:hover, .event-card:active { transform: none; }
  .event-card:hover .event-card-img { transform: none; }
}
</style>
