// https://nuxt.com/docs/api/configuration/nuxt-config

// Uploaded content lives in Supabase Storage. @nuxt/image only optimizes hosts
// it knows about — anything else is passed through untouched, which means the
// full-size originals would be served regardless of width/height/quality.
const supabaseHost = process.env.SUPABASE_URL ? new URL(process.env.SUPABASE_URL).host : ''

// The pages without a language in the URL only redirect to the visitor's own
// (server/middleware/locale-redirect.ts), so no cache may keep the answer.
const PER_VISITOR = { headers: { 'cache-control': 'private, no-store' } }

// Photos and logos in /public keep their names when they change, so browsers
// hold them for a week, then keep using them while they check for a new one.
const STATIC_MEDIA = { headers: { 'cache-control': 'public, max-age=604800, stale-while-revalidate=2592000' } }

// Browsers keep the built files for good, trusting that new content means a new
// name. The build breaks that promise: when only a stylesheet changes, the
// script that loads it keeps its name, so returning visitors got the old
// styles. A folder per deploy gives every file a new address.
const DEPLOY_ID = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 8)

export default defineNuxtConfig({
  compatibilityDate: '2026-01-01',
  devtools: { enabled: true },

  modules: ['@nuxt/image'],

  css: ['~/assets/css/fonts.css', '~/assets/css/global.css', '~/assets/css/stays.css', 'lenis/dist/lenis.css'],

  // picsum.photos 302s to fastly.picsum.photos, so both hosts are allowed —
  // the seed data points at picsum and real content lives in Supabase storage.
  image: {
    // Without this, Vercel is asked for quality 100 on every image that doesn't
    // set its own.
    quality: 65,
    vercel: {
      // First match wins: AVIF where the browser takes it, WebP elsewhere.
      formats: ['image/avif', 'image/webp'],
      // Uploads get a new name each time, so a resized copy never goes stale.
      minimumCacheTTL: 60 * 60 * 24 * 31,
    },
    domains: ['picsum.photos', 'fastly.picsum.photos', ...(supabaseHost ? [supabaseHost] : [])],
    // Provider stays 'auto': IPX locally, /_vercel/image on Vercel. Vercel only
    // renders the widths listed here and rounds any other request UP to the
    // next one, so every width (and its x2) that a <NuxtImg> or useImage()
    // asks for is listed — otherwise a 340px card would be served at 640px.
    screens: {
      'xs': 320,
      'card': 340,
      'thumb': 420,
      'thumb-lg': 480,
      'tile': 560,
      'tile-lg': 600,
      'sm': 640,
      'card-2x': 680,
      'md': 768,
      'article': 800,
      'thumb-2x': 840,
      'hero': 900,
      'thumb-lg-2x': 960,
      'article-lg': 980,
      'lg': 1024,
      'tile-2x': 1120,
      'tile-lg-2x': 1200,
      'xl': 1280,
      '2xl': 1536,
      'article-2x': 1600,
      'hero-2x': 1800,
      'article-lg-2x': 1960,
    },
  },

  // Same .env keys as the v1 Astro app so both projects can point at the same
  // Supabase project without duplicating credentials.
  runtimeConfig: {
    supabaseUrl: process.env.SUPABASE_URL || '',
    supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
    // No fallbacks: a deploy missing these must lock the admin, not open it
    // with a password that's sitting in the source (see server/utils/adminAuth.ts).
    adminSecret: process.env.ADMIN_SECRET || '',
    adminPass: process.env.ADMIN_PASS || '',
    resendApiKey: process.env.RESEND_API_KEY || '',
    emailFrom: process.env.EMAIL_FROM || 'MIKA Homes <onboarding@resend.dev>',
    emailReplyTo: process.env.EMAIL_REPLY_TO || '',
    // Where new-lead alerts go; falls back to EMAIL_REPLY_TO.
    leadsNotifyTo: process.env.LEADS_NOTIFY_TO || '',
    public: {
      siteUrl: process.env.SITE_URL || 'https://www.mikahomes.com',
      // Optional: switches the Leaflet base map to Google Map Tiles (see app/utils/addBaseLayer.ts).
      // GOOGLE_MAPS_KEY is the name it has on Vercel.
      googleMapsKey: process.env.NUXT_PUBLIC_GOOGLE_MAPS_KEY || process.env.GOOGLE_MAPS_KEY || '',
    },
  },

  // Mirrors the v1 middleware's cache policy: public pages get a wide
  // stale-while-revalidate window at the edge so navigations don't block on a
  // Supabase round-trip, while admin and API responses stay uncached so edits
  // show up immediately.
  routeRules: {
    '/**': {
      headers: { 'cache-control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=1800' },
    },
    '/': PER_VISITOR,
    '/propiedades': PER_VISITOR,
    '/propiedades/**': PER_VISITOR,
    '/blog': PER_VISITOR,
    '/blog/**': PER_VISITOR,
    '/publicar-propiedad': PER_VISITOR,
    '/publicar-propiedad/**': PER_VISITOR,
    '/como-funciona': PER_VISITOR,
    '/como-funciona/**': PER_VISITOR,
    '/hero/**': STATIC_MEDIA,
    '/lifestyle/**': STATIC_MEDIA,
    '/logo-mika-dark.webp': STATIC_MEDIA,
    '/logo-mika-light.webp': STATIC_MEDIA,
    '/hero-poster.webp': STATIC_MEDIA,
    '/journal/**': STATIC_MEDIA,
    '/fondoblogs.webp': STATIC_MEDIA,
    '/fondoblogs-mobile.webp': STATIC_MEDIA,
    '/admin/**': { headers: { 'cache-control': 'no-store' } },
    '/api/**': { headers: { 'cache-control': 'no-store' } },
  },

  nitro: {
    // @react-pdf/renderer is CommonJS-flavoured and only ever runs inside the
    // brochure endpoint — bundling it keeps the serverless runtime from trying
    // to resolve it (and React) as external ESM.
    externals: { inline: ['@react-pdf/renderer'] },
  },

  app: {
    buildAssetsDir: DEPLOY_ID ? `/_nuxt/${DEPLOY_ID}/` : '/_nuxt/',
    head: {
      charset: 'utf-8',
      viewport: 'width=device-width, initial-scale=1',
      link: [
        { rel: 'icon', type: 'image/webp', href: '/favicon.webp' },
      ],
    },
  },

  // Nuxt 4 drops a useFetch result from the payload as soon as the page that
  // asked for it unmounts, so /es → /blog → /es re-requested every table on the
  // way back. The content changes rarely and is already served from a 60s
  // cache, so it's kept for the session and revisited pages render at once.
  experimental: { purgeCachedData: false },

  typescript: { strict: true },
})
