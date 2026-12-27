<script setup lang="ts">
import type { PostSummary } from '#shared/types/content'

defineProps<{ posts: PostSummary[] }>()

const { lang, localePath, t } = useLocale()
</script>

<template>
  <section style="background:var(--color-sand-deep);margin-top:74px">
    <div class="pad-sec rv" style="max-width:1240px;margin:0 auto;padding:74px 26px">
      <div style="display:flex;align-items:flex-end;justify-content:space-between;gap:20px;margin-bottom:34px;flex-wrap:wrap">
        <div>
          <div class="eyebrow" data-reveal="slide-right" style="margin-bottom:12px">
            {{ lang === 'en' ? 'From the blog' : 'Del blog' }}
          </div>
          <h2 data-reveal="slide-right" style="font-family:var(--font-display);font-weight:700;font-size:clamp(30px,3.6vw,42px);margin:0;color:var(--color-ink);letter-spacing:-.02em">
            {{ lang === 'en' ? 'Stories, guides and tips for your trip.' : 'Historias, guías y consejos para tu viaje.' }}
          </h2>
        </div>
      </div>
      <div class="home-posts">
        <NuxtLink
          v-for="b in posts"
          :key="b.id"
          :to="localePath(`/blog/${b.id}`)"
          class="post-card"
          style="cursor:pointer;text-decoration:none;color:inherit;display:block"
        >
          <div class="post-card-media" style="position:relative;aspect-ratio:3/2.1;border-radius:16px;overflow:hidden;margin-bottom:16px">
            <NuxtImg
              :src="b.img"
              :width="420"
              :height="294"
              densities="x1 x2"
              :alt="b.title.es"
              class="post-card-img"
              style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover"
              loading="lazy"
            />
          </div>
          <div style="display:flex;gap:10px;align-items:center;font-size:12.5px;color:var(--color-ink-faint);margin-bottom:9px">
            <span style="color:var(--color-terracotta);font-weight:700">{{ t(b.cat) }}</span>
            <span>·</span>
            <span>{{ t(b.date) }}</span>
          </div>
          <h3 class="post-card-title" style="font-family:var(--font-display);font-weight:700;font-size:21px;line-height:1.18;margin:0 0 9px;color:var(--color-ink)">{{ t(b.title) }}</h3>
          <p style="font-size:14.5px;line-height:1.55;color:var(--color-ink-soft);margin:0">{{ t(b.excerpt) }}</p>
        </NuxtLink>
      </div>
      <div style="display:flex;justify-content:center;margin-top:44px">
        <NuxtLink :to="localePath('/blog')" class="btn btn-primary">
          {{ lang === 'en' ? 'See more blogs' : 'Ver más blogs' }}
          <Icon name="arrow-right" :size="17" />
        </NuxtLink>
      </div>
    </div>
  </section>
</template>

<style scoped>
.home-posts { display: grid; grid-template-columns: 1.5fr 1fr 1fr; gap: 26px; align-items: start; }
.home-posts .post-card:first-child .post-card-media { aspect-ratio: 1.65 !important; }
.home-posts .post-card:first-child .post-card-title { font-size: clamp(23px, 2.3vw, 30px) !important; }
@media (max-width: 880px) {
  .home-posts { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px; }
  .home-posts .post-card:first-child { grid-column: 1 / -1; }
}
@media (max-width: 560px) {
  .home-posts { grid-template-columns: 1fr; }
}
/* Blog previews: no card chrome, so the hover lives in the image and the title
   colour instead of a lift — matches how the cards on /blog behave without
   giving these borderless ones a shadow they never had. */
.post-card-media { box-shadow: 0 0 0 0 rgba(41, 40, 32,0); transition: box-shadow .3s var(--ease-out); }
.post-card-img { transition: transform .6s var(--ease-out-strong); }
.post-card-title { transition: color .2s ease; }
@media (hover: hover) and (pointer: fine) {
  .post-card:hover .post-card-media { box-shadow: var(--shadow-md); }
  .post-card:hover .post-card-img { transform: scale(1.05); }
  .post-card:hover .post-card-title { color: var(--color-forest); }
}
</style>
