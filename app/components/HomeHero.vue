<script setup lang="ts">
const { lang, localePath } = useLocale()

// Hero widths/quality must match scripts/generate-hero-images.mjs, which
// pre-renders these into /public/hero at build time — see that file for why.
const HERO_WIDTHS = [480, 768, 1080, 1440, 1920]
const heroSrcset = HERO_WIDTHS.map(w => `/hero/hero-${w}.webp ${w}w`).join(', ')

useHead({
  link: [{
    rel: 'preload',
    as: 'image',
    href: '/hero/hero-1920.webp',
    imagesrcset: heroSrcset,
    imagesizes: '100vw',
    fetchpriority: 'high',
  }],
})
</script>

<template>
  <section class="home-hero">
    <img
      src="/hero/hero-1920.webp"
      :srcset="heroSrcset"
      sizes="100vw"
      width="1920"
      height="1080"
      alt="Vista de Boquete"
      loading="eager"
      fetchpriority="high"
      style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:1"
    >
    <!-- Lighter wash than before: the glass pane now carries text contrast,
         so the photo can stay brighter around it. -->
    <div class="hero-wash" />

    <div class="pad-sec hero-shell">
      <div class="hero-pane">
        <div class="hero-kicker"><span /> {{ lang === 'en' ? 'MIKA Homes · Boquete, Panama' : 'MIKA Homes · Boquete, Panamá' }}</div>
        <h1 class="hero-title">
          {{ lang === 'en' ? 'Find your next home among the mountains.' : 'Encuentra tu próximo hogar entre montañas.' }}
        </h1>
        <p class="hero-sub">
          {{ lang === 'en'
            ? 'Monthly rentals in Boquete for digital nomads, professionals and families looking for nature, cool weather and a quieter pace of life.'
            : 'Alquileres mensuales en Boquete para nómadas digitales, profesionales y familias que buscan naturaleza, clima fresco y una vida más tranquila.' }}
        </p>
        <div class="hero-actions">
          <NuxtLink :to="localePath('/propiedades')" class="btn hero-primary">
            {{ lang === 'en' ? 'Explore properties' : 'Explorar propiedades' }}
            <Icon name="arrow-right" :size="18" />
          </NuxtLink>
          <a href="#zonas" class="hero-secondary">{{ lang === 'en' ? 'Discover the areas' : 'Descubrir las zonas' }}</a>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.home-hero {
  position: relative;
  min-height: min(740px, 78dvh);
  display: flex;
  align-items: center;
  overflow: hidden;
  background: var(--color-forest-dark);
}
.hero-wash {
  position: absolute;
  inset: 0;
  z-index: 3;
  background: linear-gradient(90deg, rgba(18, 28, 19, .8), rgba(20, 30, 20, .47) 46%, rgba(20, 30, 20, .08) 100%),
    linear-gradient(0deg, rgba(15, 22, 15, .32), transparent 50%);
}
.hero-shell {
  position: relative;
  z-index: 4;
  width: 100%;
  max-width: 1240px;
  margin: 0 auto;
  padding: 80px 26px;
}
.hero-pane {
  max-width: 690px;
  text-align: left;
  /* The pane fades up with the page instead of popping in with the image. */
  animation: hero-pane-in .6s var(--ease-out-strong) both;
}
.hero-kicker { display: flex; align-items: center; gap: 10px; color: var(--color-gold-pale); font-size: 12px; font-weight: 700; letter-spacing: .15em; text-transform: uppercase; margin-bottom: 22px; }
.hero-kicker span { width: 30px; height: 2px; background: var(--color-gold-light); }
.hero-title {
  font-family: var(--font-display);
  font-weight: 800;
  font-size: var(--text-hero);
  line-height: 1.05;
  letter-spacing: -.025em;
  margin: 0 0 18px;
  color: var(--color-sand);
  text-wrap: balance;
}
.hero-sub {
  font-family: var(--font-body);
  font-size: clamp(16px, 1.6vw, 19px);
  line-height: 1.55;
  max-width: 560px;
  margin: 0;
  color: rgba(245, 242, 233, .88);
  text-wrap: pretty;
}
.hero-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 16px 24px; margin-top: 28px; }
.hero-primary { background: var(--color-sand); color: var(--color-forest-dark); }
.hero-primary:hover { background: var(--color-white); }
.hero-secondary { color: var(--color-cream); font-weight: 700; text-underline-offset: 5px; text-decoration-color: var(--color-gold-light); }
@keyframes hero-pane-in {
  from { opacity: 0; transform: translateY(12px) scale(.98); }
  to { opacity: 1; transform: none; }
}
@media (max-width: 560px) {
  .home-hero { min-height: 540px; }
  .hero-wash { background: linear-gradient(90deg, rgba(18, 28, 19, .76), rgba(20, 30, 20, .38)); }
  .hero-shell { padding: 64px 20px !important; }
  .hero-actions { align-items: flex-start; flex-direction: column; }
}
@media (prefers-reduced-motion: reduce) {
  .hero-pane { animation: hero-pane-fade .3s ease both; }
  @keyframes hero-pane-fade { from { opacity: 0; } to { opacity: 1; } }
}
</style>
