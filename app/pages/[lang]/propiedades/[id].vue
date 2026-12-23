<script setup lang="ts">
import { AMEN_LABELS } from '#shared/utils/constants'
import { getTour } from '#shared/tours'
import { getProject } from '#shared/projects'
import type { LandListing, Listing, ListingSummary, Rental, RentListing, SaleListing } from '#shared/types/content'

const route = useRoute()
const { lang, localePath, t } = useLocale()

const id = computed(() => String(route.params.id))
const project = computed(() => getProject(id.value))
const tour = computed(() => getTour(id.value))

// One URL for every listing. Rentals keep the layout they were built for, fed
// an adapted shape (`contact` → `host`); homes for sale and land render
// <ListingDetail>, which is organised around buying rather than renting.
function asRental(l: Listing | ListingSummary | null | undefined): Rental | null {
  if (!l || l.kind !== 'rent') return null
  const r = l as RentListing
  return { ...r, host: { ...r.contact, email: r.contact?.email ?? '' } } as unknown as Rental
}

// `lazy`: the page opens at once with a placeholder instead of waiting on the
// previous one. A listing that is gone says so, with a real 404 for crawlers.
const { data: listing, error, refresh } = await useContentItem('listings', id, { lazy: true })
const missing = computed(() => error.value?.statusCode === 404)
const event = useRequestEvent()
if (event && !listing.value) setResponseStatus(event, missing.value ? 404 : 503)
const stay = computed(() => asRental(listing.value))
const purchase = computed(() =>
  listing.value && listing.value.kind !== 'rent' ? listing.value as SaleListing | LandListing : null,
)

// Similar listings: same zone first, then overlapping amenities/type — best
// effort with the catalog we actually have, not a real recommendation engine.
const { data: otherListings } = await useContentList('listings', { exclude: id, lazy: true })
// Same kind, same zone first, newest catalogue order otherwise.
const purchaseSimilar = computed(() => {
  const cur = purchase.value
  if (!cur) return []
  return (otherListings.value ?? [])
    .filter(o => o.kind === cur.kind)
    .sort((a, b) => Number(b.zone === cur.zone) - Number(a.zone === cur.zone))
    .slice(0, 3)
})

const SIMILAR = computed(() => {
  const s = stay.value
  if (!s) return []
  const rentals = (otherListings.value ?? []).filter(o => o.kind === 'rent')
  const score = (other: typeof rentals[number]) => {
    let n = 0
    if (other.loc?.es === s.loc?.es) n += 3
    if (other.type === s.type) n += 1
    n += (other.amen ?? []).filter(a => s.amen.includes(a)).length
    return n
  }
  return rentals.sort((a, b) => score(b) - score(a)).slice(0, 4)
})

// "Campo vacío = sección oculta": the breakdown only renders when the admin
// actually filled these in — never a fabricated $0.
const hasCostBreakdown = computed(() => (stay.value?.deposit ?? 0) > 0 || (stay.value?.utilitiesMin ?? 0) > 0)
const firstMonthTotal = computed(() => (stay.value?.price ?? 0) + (stay.value?.deposit ?? 0))

const verifiedDateFmt = computed(() => {
  const d = stay.value?.verifiedDate
  if (!d) return null
  return {
    es: new Date(`${d}T00:00:00`).toLocaleDateString('es-PA', { day: 'numeric', month: 'long', year: 'numeric' }),
    en: new Date(`${d}T00:00:00`).toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' }),
  }
})

// Only render photos that belong to this listing. `images` is optional so
// existing listings that only have `img` continue to work, while future
// listings can supply additional real photos.
const galleryImages = computed(() => {
  const s = stay.value
  if (!s) return []
  return [s.img, ...((listing.value as RentListing).images ?? [])]
    .filter((image): image is string => typeof image === 'string' && image.length > 0)
    .filter((image, index, images) => images.indexOf(image) === index)
})

const whatsappUrl = computed(() => {
  const s = stay.value
  if (!s) return '#'
  const phone = s.host.phone.replace(/\D/g, '')
  const message = `Hola, vi tu anuncio de ${s.name.es} en MIKA Homes y quiero obtener más información sobre la propiedad.`
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`
})

// Availability text: no move-in date means available right now.
const availabilityInfo = computed(() => {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const from = stay.value?.availableFrom ? new Date(stay.value.availableFrom) : null
  const isNow = !from || from <= today
  if (isNow) return { isNow, text: { es: 'Disponible ahora', en: 'Available now' } }

  const diffDays = Math.ceil((from.getTime() - today.getTime()) / 86400000)
  if (diffDays < 30) {
    return {
      isNow,
      text: {
        es: `Disponible en ${diffDays} día${diffDays === 1 ? '' : 's'}`,
        en: `Available in ${diffDays} day${diffDays === 1 ? '' : 's'}`,
      },
    }
  }
  const diffMonths = Math.round(diffDays / 30)
  return {
    isNow,
    text: {
      es: `Disponible en ${diffMonths} mes${diffMonths === 1 ? '' : 'es'}`,
      en: `Available in ${diffMonths} month${diffMonths === 1 ? '' : 's'}`,
    },
  }
})

usePageSeo(() => ({
  title: `${listing.value?.name.es ?? (error.value ? 'Propiedad no disponible' : 'Propiedad')} · MIKA Homes`,
  titleEn: `${listing.value?.name.en ?? (error.value ? 'Property not available' : 'Property')} · MIKA Homes`,
  description: listing.value?.short?.es || listing.value?.desc?.es,
  descriptionEn: listing.value?.short?.en || listing.value?.desc?.en,
  image: hasPhoto(listing.value?.img) ? listing.value?.img : undefined,
}))

useHead(() => {
  const s = stay.value
  if (!s) return {}
  return {
    script: [{
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'Accommodation',
        'name': s.name.es,
        'description': s.desc.es,
        'image': galleryImages.value,
        'address': {
          '@type': 'PostalAddress',
          'addressLocality': s.loc.es,
          'addressRegion': 'Chiriquí',
          'addressCountry': 'PA',
        },
        ...(s.approxLocation ? {} : { geo: { '@type': 'GeoCoordinates', 'latitude': s.lat, 'longitude': s.lng } }),
        'numberOfRooms': s.beds,
        'numberOfBathroomsTotal': s.baths,
        'occupancy': { '@type': 'QuantitativeValue', 'maxValue': s.guests },
        'aggregateRating': s.reviews > 0
          ? { '@type': 'AggregateRating', 'ratingValue': s.rating, 'reviewCount': s.reviews }
          : undefined,
        'offers': { '@type': 'Offer', 'price': s.price, 'priceCurrency': 'USD', 'availability': 'https://schema.org/InStock' },
      }),
    }],
  }
})

const usd = (v: number) => `$${Math.round(v).toLocaleString('en-US')}`
const en = computed(() => lang.value === 'en')
const figures = computed(() => {
  const s = stay.value
  if (!s) return []
  return [
    { label: en.value ? 'Bedrooms' : 'Recámaras', value: String(s.beds) },
    { label: en.value ? 'Bathrooms' : 'Baños', value: String(s.baths) },
    ...(s.sqmBuilt > 0 ? [{ label: en.value ? 'Built' : 'Construcción', value: `${s.sqmBuilt} m²` }] : []),
    { label: en.value ? 'Minimum stay' : 'Estadía mínima', value: en.value ? `${s.minMonths} ${s.minMonths === 1 ? 'month' : 'months'}` : `${s.minMonths} ${s.minMonths === 1 ? 'mes' : 'meses'}` },
  ]
})
const card = ref<HTMLElement | null>(null)

// --- Request modal ---------------------------------------------------------
const requestModal = ref<{ openModal: () => void } | null>(null)
</script>

<template>
  <ListingDetail v-if="purchase" :listing="purchase" :similar="purchaseSimilar" />
  <!-- data-no-reveal: the scroll-reveal plugin hid this page's text after
       hydration and re-showed it, pushing LCP back by seconds. -->
  <div v-else-if="stay" class="rental" data-no-reveal>
      <ListingHero
        :id="stay.id"
        kind="rent"
        :name="t(stay.name)"
        :place="t(stay.loc)"
        :price="`${usd(stay.price)}${en ? '/mo' : '/mes'}`"
        :price-note="t(availabilityInfo.text)"
        :verified="stay.verified"
        :images="galleryImages"
        :video="stay.video"
        :figures="figures"
        :back="`${localePath('/propiedades')}?tipo=alquiler`"
      />

      <!-- 360° TOUR -->
      <section v-if="project || tour" class="pad-sec" style="max-width:1120px;margin:0 auto;padding:64px 26px 0" aria-labelledby="tour-title">
        <h2 id="tour-title" style="font-family:var(--font-display);font-weight:800;font-size:26px;margin:0 0 14px;color:var(--color-ink)">
          {{ project?.type === 'multi' ? (lang === 'en' ? 'Choose your home' : 'Elige tu casa') : (lang === 'en' ? 'Virtual 360° tour' : 'Tour virtual 360°') }}
        </h2>
        <ProjectViewer v-if="project" :project="project" />
        <PanoramaTour v-else-if="tour" :tour="tour" :title="t(stay.name)" />
      </section>

      <!-- CONTENT -->
      <section class="pad-sec rental-main">
        <div class="split-2" style="display:grid;grid-template-columns:minmax(0,1.55fr) minmax(300px,1fr);gap:72px;align-items:start">
          <!-- Left: description + amenities + reviews -->
          <div class="rental-col">
            <p v-if="t(stay.short) && t(stay.short) !== t(stay.desc)" class="rental-lead">{{ t(stay.short) }}</p>
            <p style="font-size:17px;line-height:1.75;color:var(--color-ink-mid);margin:0">{{ t(stay.desc) }}</p>
            <ul class="rental-chips">
              <!-- No reviews yet: say nothing rather than a misleading "★ 0.0". -->
              <li v-if="stay.reviews > 0"><span style="color:var(--color-gold)">★</span>{{ stay.rating.toFixed(1) }} · {{ stay.reviews }} {{ en ? 'reviews' : 'reseñas' }}</li>
              <li><Icon name="users" :size="17" />{{ stay.guests }} {{ en ? (stay.guests === 1 ? 'guest' : 'guests') : (stay.guests === 1 ? 'huésped' : 'huéspedes') }}</li>
              <li v-if="stay.parking > 0"><Icon name="car" :size="17" />{{ stay.parking }} {{ en ? 'parking' : (stay.parking === 1 ? 'parqueo' : 'parqueos') }}</li>
              <!-- Measured on the verification visit — shown only when the host/team recorded it. -->
              <li v-if="stay.wifiMbps"><Icon name="wifi" :size="17" />{{ stay.wifiMbps }} Mbps {{ en ? 'measured' : 'medidos' }}</li>
              <li v-if="stay.workspace"><Icon name="laptop" :size="17" />{{ en ? 'Real workspace' : 'Espacio de trabajo real' }}</li>
            </ul>

            <!-- Amenities -->
            <div class="rental-sec">
              <h2 class="rental-h2">
                {{ lang === 'en' ? 'What\'s included' : 'Lo que incluye' }}
              </h2>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
                <div v-for="key in stay.amen" :key="key" style="display:flex;align-items:center;gap:10px;font-size:15px;color:var(--color-ink-mid)">
                  <span style="display:flex;align-items:center;justify-content:center;color:var(--color-moss)">
                    <Icon :name="AMEN_ICON[key] ?? 'sofa'" :size="19" />
                  </span>
                  <span>{{ lang === 'en' ? AMEN_LABELS[key]?.en : AMEN_LABELS[key]?.es }}</span>
                </div>
              </div>
            </div>

            <!-- House rules: only what we actually have real data for — no
                 fabricated smoking/visitor policy the property hasn't set. -->
            <div class="rental-sec">
              <h2 class="rental-h2">
                {{ lang === 'en' ? 'House rules' : 'Reglas de la casa' }}
              </h2>
              <div style="display:flex;flex-direction:column;gap:10px;font-size:15px;color:var(--color-ink-mid)">
                <div style="display:flex;align-items:center;gap:10px">
                  <Icon name="paw" :size="17" />
                  <span v-if="stay.amen.includes('pets')">{{ lang === 'en' ? 'Pets allowed' : 'Acepta mascotas' }}</span>
                  <span v-else>{{ lang === 'en' ? 'No pets' : 'No acepta mascotas' }}</span>
                </div>
                <div style="display:flex;align-items:center;gap:10px">
                  <Icon name="bed" :size="17" />
                  <span>
                    {{ lang === 'en'
                      ? `Minimum stay: ${stay.minMonths} ${stay.minMonths === 1 ? 'month' : 'months'}`
                      : `Estadía mínima: ${stay.minMonths} ${stay.minMonths === 1 ? 'mes' : 'meses'}` }}
                  </span>
                </div>
              </div>
            </div>

            <!-- Host -->
            <div class="rental-sec" style="display:flex;align-items:center;gap:16px">
              <div style="width:54px;height:54px;border-radius:50%;background:var(--color-moss);color:var(--color-gold-light);display:flex;align-items:center;justify-content:center;font-family:var(--font-display);font-weight:800;font-size:22px;flex:none">{{ stay.host.name[0] }}</div>
              <div>
                <div style="display:flex;align-items:center;gap:8px">
                  <span style="font-family:var(--font-display);font-weight:700;font-size:18px;color:var(--color-ink)">{{ stay.host.name }}</span>
                  <span v-if="stay.verified" style="display:inline-flex;align-items:center;gap:4px;font-size:12px;font-weight:700;color:#2F7A3D" title="Identidad y propiedad verificadas">
                    <Icon name="check" :size="13" />
                    {{ lang === 'en' ? 'Verified host' : 'Anfitrión verificado' }}
                  </span>
                </div>
                <div style="font-size:14px;color:var(--color-ink-faint)">{{ t(stay.host.line) }}</div>
              </div>
            </div>

            <!-- Map -->
            <div class="rental-sec">
              <h2 class="rental-h2">
                {{ lang === 'en' ? 'Location' : 'Ubicación' }}
              </h2>
              <ClientOnly>
                <PropertyMap :lat="stay.lat" :lng="stay.lng" :name="stay.name.es" :approx="stay.approxLocation" />
              </ClientOnly>
              <p v-if="stay.approxLocation" style="margin:10px 0 0;font-size:13.5px;color:var(--color-ink-soft)">
                {{ lang === 'en'
                  ? 'Approximate location (~300 m). The exact address is shared when the visit is confirmed.'
                  : 'Ubicación aproximada (~300 m). La dirección exacta se comparte al confirmar la visita.' }}
              </p>
            </div>

            <!-- Reviews -->
            <div v-if="(stay.reviewsList ?? []).length" class="rental-sec">
              <h2 class="rental-h2">
                {{ lang === 'en' ? 'Reviews' : 'Reseñas' }}
              </h2>
              <div style="display:flex;flex-direction:column;gap:18px">
                <div v-for="(rv, i) in (stay.reviewsList ?? [])" :key="i" style="background:#fff;border:1px solid rgba(41, 40, 32,.09);border-radius:16px;padding:20px">
                  <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px">
                    <div style="display:flex;align-items:center;gap:10px">
                      <div style="width:38px;height:38px;border-radius:50%;background:var(--color-sand-deep);color:var(--color-terracotta);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:16px">{{ rv.name[0] }}</div>
                      <div>
                        <div style="font-weight:700;font-size:15px;color:var(--color-ink)">{{ rv.name }}</div>
                        <div style="font-size:12.5px;color:var(--color-ink-faint)">{{ t(rv.date) }}</div>
                      </div>
                    </div>
                    <span style="font-weight:700;color:var(--color-gold)">★ {{ rv.rating.toFixed(1) }}</span>
                  </div>
                  <p style="font-size:15px;line-height:1.6;color:var(--color-ink-mid);margin:0">{{ t(rv.text) }}</p>
                </div>
              </div>
            </div>
          </div>

          <!-- Right: booking card -->
          <div ref="card" class="booking-col" style="position:sticky;top:92px">
            <div class="rental-card">
              <div style="display:flex;align-items:baseline;gap:6px;margin-bottom:10px">
                <span class="num" style="font-family:var(--font-display);font-weight:800;font-size:34px;letter-spacing:-.02em;color:var(--color-ink)">{{ usd(stay.price) }}</span>
                <span style="font-size:15px;color:var(--color-ink-faint)">/ {{ lang === 'en' ? 'month' : 'mes' }}</span>
              </div>

              <div :style="`display:flex;align-items:center;gap:7px;margin-bottom:8px;font-size:14px;font-weight:700;color:${availabilityInfo.isNow ? '#2F7A3D' : '#B9822E'}`">
                <span style="width:8px;height:8px;border-radius:50%;background:currentColor;flex:none" />
                {{ t(availabilityInfo.text) }}
              </div>

              <div style="margin:18px 0 6px">
                <button type="button" class="btn btn-primary" style="width:100%;margin-bottom:10px" @click="requestModal?.openModal()">
                  {{ lang === 'en' ? 'Request information' : 'Solicitar información' }}
                </button>
                <a
                  :href="whatsappUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="whatsapp-contact"
                  :aria-label="`Escribir por WhatsApp a ${stay.host.name} sobre ${stay.name.es}`"
                >
                  <Icon name="chat" :size="18" />
                  {{ lang === 'en' ? 'Ask on WhatsApp' : 'Consultar por WhatsApp' }}
                </a>
                <p style="text-align:center;font-size:13px;color:var(--color-ink-faint);margin:0 0 14px">
                  {{ lang === 'en' ? 'Nothing charged now. No commission.' : 'No se cobra nada ahora. Sin comisión.' }}
                </p>
              </div>

              <NuxtLink :to="localePath('/como-funciona')" style="display:inline-block;margin-bottom:20px;font-size:13px;font-weight:600;color:var(--color-ink-faint);text-decoration:underline;text-underline-offset:2px">
                {{ lang === 'en' ? 'How do the contract and deposit work?' : '¿Cómo funciona el contrato y el depósito?' }}
              </NuxtLink>

              <div v-if="hasCostBreakdown" style="border-top:1px solid rgba(41, 40, 32,.12);padding-top:18px;margin-bottom:6px">
                <div style="font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--color-ink-faint);margin-bottom:12px">
                  {{ lang === 'en' ? 'Move-in costs' : 'Costos al mudarte' }}
                </div>
                <div style="display:flex;flex-direction:column;gap:9px;font-size:14px;color:var(--color-ink-soft)">
                  <div style="display:flex;justify-content:space-between">
                    <span>{{ lang === 'en' ? 'Monthly rent' : 'Renta mensual' }}</span>
                    <span style="font-weight:700;color:var(--color-ink)">{{ usd(stay.price) }}</span>
                  </div>
                  <div v-if="(stay.deposit ?? 0) > 0" style="display:flex;justify-content:space-between">
                    <span>{{ lang === 'en' ? 'Deposit (refundable)' : 'Depósito (reembolsable)' }}</span>
                    <span style="font-weight:700;color:var(--color-ink)">{{ usd(stay.deposit ?? 0) }}</span>
                  </div>
                  <div v-if="(stay.utilitiesMin ?? 0) > 0" style="display:flex;justify-content:space-between">
                    <span>{{ lang === 'en' ? 'Estimated utilities' : 'Servicios estimados' }}</span>
                    <span style="font-weight:700;color:var(--color-ink)">
                      ${{ stay.utilitiesMin }}{{ (stay.utilitiesMax ?? 0) > (stay.utilitiesMin ?? 0) ? `–$${stay.utilitiesMax}` : '' }}
                    </span>
                  </div>
                </div>
                <div v-if="(stay.deposit ?? 0) > 0" style="display:flex;justify-content:space-between;border-top:1px dashed rgba(41, 40, 32,.18);margin-top:12px;padding-top:12px;font-size:14.5px">
                  <span style="font-weight:700;color:var(--color-ink)">{{ lang === 'en' ? 'First payment' : 'Primer pago' }}</span>
                  <span style="font-weight:800;color:var(--color-ink)">{{ usd(firstMonthTotal) }}</span>
                </div>
                <p v-if="(stay.utilitiesMin ?? 0) > 0" style="font-size:12px;color:var(--color-ink-faint);margin:10px 0 0;line-height:1.5">
                  {{ lang === 'en'
                    ? 'Water and electricity estimate — may vary with usage.'
                    : 'Estimado de agua y luz — puede variar según consumo.' }}
                </p>
              </div>

              <div style="border-top:1px solid rgba(41, 40, 32,.12);padding-top:18px;display:flex;flex-direction:column;gap:12px;margin-bottom:20px">
                <div v-if="stay.verified" style="display:flex;align-items:center;justify-content:space-between;font-size:14px;color:var(--color-ink-soft)">
                  <span style="display:flex;align-items:center;gap:7px"><Icon name="check" :size="15" />{{ lang === 'en' ? 'Verified property' : 'Propiedad verificada' }}</span>
                  <span v-if="verifiedDateFmt" style="font-weight:700;color:var(--color-ink)">{{ t(verifiedDateFmt) }}</span>
                </div>
                <div v-if="stay.minMonths > 1" style="display:flex;align-items:center;justify-content:space-between;font-size:14px;color:var(--color-ink-soft)">
                  <span>{{ lang === 'en' ? 'Minimum stay' : 'Estadía mínima' }}</span>
                  <span style="font-weight:700;color:var(--color-ink)">{{ stay.minMonths }} {{ lang === 'en' ? 'months' : 'meses' }}</span>
                </div>
                <div v-if="stay.sqmBuilt > 0" style="display:flex;align-items:center;justify-content:space-between;font-size:14px;color:var(--color-ink-soft)">
                  <span style="display:flex;align-items:center;gap:7px"><Icon name="ruler" :size="15" />{{ lang === 'en' ? 'Built area' : 'Construcción' }}</span>
                  <span style="font-weight:700;color:var(--color-ink)">{{ stay.sqmBuilt }} m²</span>
                </div>
                <div v-if="stay.sqmLot > 0" style="display:flex;align-items:center;justify-content:space-between;font-size:14px;color:var(--color-ink-soft)">
                  <span>{{ lang === 'en' ? 'Lot size' : 'Terreno' }}</span>
                  <span style="font-weight:700;color:var(--color-ink)">{{ stay.sqmLot }} m²</span>
                </div>
              </div>

              <div style="border-top:1px solid rgba(41, 40, 32,.12);padding-top:18px">
                <div style="font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--color-ink-faint);margin-bottom:10px">
                  {{ lang === 'en' ? 'Contact' : 'Contacto' }}
                </div>
                <div style="font-weight:700;font-size:15px;color:var(--color-ink);margin-bottom:10px">{{ stay.host.name }}</div>
                <div style="display:flex;flex-direction:column;gap:8px">
                  <a :href="`tel:${stay.host.phone.replace(/[^+\d]/g, '')}`" style="display:flex;align-items:center;gap:9px;padding:8px 0;color:var(--color-ink-mid);text-decoration:none;font-size:14.5px;font-weight:600">
                    <Icon name="phone" :size="16" />{{ stay.host.phone }}
                  </a>
                  <a v-if="stay.host.email" :href="`mailto:${stay.host.email}`" style="display:flex;align-items:center;gap:9px;padding:8px 0;color:var(--color-ink-mid);text-decoration:none;font-size:14.5px;font-weight:600">
                    <Icon name="mail" :size="16" />{{ stay.host.email }}
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <RequestModal ref="requestModal" :stay="stay" />
      <ListingActionBar
        :price="`${usd(stay.price)}${en ? '/mo' : '/mes'}`"
        :note="t(availabilityInfo.text)"
        :cta="en ? 'Request info' : 'Solicitar info'"
        :wa-href="whatsappUrl"
        :target="card"
        @cta="requestModal?.openModal()"
      />

      <!-- SIMILAR LISTINGS -->
      <section v-if="SIMILAR.length > 0" class="pad-sec" style="max-width:1120px;margin:0 auto;padding:72px 26px 0">
        <h2 class="rental-h2">
          {{ lang === 'en' ? 'Similar properties' : 'Propiedades similares' }}
        </h2>
        <div class="similar-grid">
          <ListingCard v-for="p in SIMILAR" :key="p.id" :listing="p" />
        </div>
      </section>
  </div>

  <section v-else-if="error" class="gone" role="alert">
    <span class="gone-icon"><Icon :name="missing ? 'home' : 'alert'" :size="30" /></span>
    <h1>{{ missing ? (en ? 'This property is no longer available' : 'Esta propiedad ya no está disponible') : (en ? 'We could not load this property' : 'No pudimos cargar esta propiedad') }}</h1>
    <p>{{ missing ? (en ? 'It may have been rented, sold or taken down. There are others in Boquete.' : 'Puede que se haya alquilado, vendido o retirado. Hay otras en Boquete.') : (en ? 'Check your connection and try again.' : 'Revisa tu conexión e inténtalo de nuevo.') }}</p>
    <div class="gone-actions">
      <button v-if="!missing" type="button" class="btn btn-primary" @click="refresh()">{{ en ? 'Try again' : 'Reintentar' }}</button>
      <NuxtLink v-else :to="localePath('/propiedades')" class="btn btn-primary">{{ en ? 'See properties' : 'Ver propiedades' }}</NuxtLink>
    </div>
  </section>

  <div v-else class="wait" role="status" :aria-label="en ? 'Loading property' : 'Cargando propiedad'">
    <div class="skeleton wait-photo" />
    <div class="wait-body">
      <div class="skeleton" style="width:min(420px,70%);height:34px" />
      <div class="skeleton" style="width:min(260px,50%);height:20px" />
      <div class="skeleton" style="height:120px;margin-top:16px" />
    </div>
  </div>
</template>

<style scoped>
.gone { display: grid; justify-items: center; align-content: center; gap: 10px; min-height: 70dvh; padding: 72px 26px; text-align: center; }
.gone-icon { display: grid; place-items: center; width: 76px; height: 76px; margin-bottom: 10px; border-radius: 50%; background: var(--color-sage); color: var(--color-forest); }
.gone h1 { margin: 0; max-width: 560px; font-family: var(--font-display); font-weight: 700; font-size: clamp(25px, 3.4vw, 34px); line-height: 1.2; letter-spacing: -.02em; color: var(--color-ink); text-wrap: balance; }
.gone p { margin: 0; max-width: 440px; font-size: 16px; line-height: 1.55; color: var(--color-ink-soft); }
.gone-actions { margin-top: 16px; }
.wait { min-height: 100dvh; }
.wait-photo { height: clamp(460px, 74svh, 760px); border-radius: 0; }
.wait-body { display: grid; gap: 14px; max-width: 1120px; margin: 0 auto; padding: 40px 26px; }
.rental { padding-bottom: 96px; }
.rental-main { max-width: 1120px; margin: 0 auto; padding-top: 72px; }
.rental-lead { margin: 0 0 20px; font-size: clamp(21px, 2.2vw, 26px); line-height: 1.4; letter-spacing: -.01em; font-weight: 500; color: var(--color-ink); text-wrap: pretty; }
.rental-chips { display: flex; flex-wrap: wrap; gap: 8px; margin: 26px 0 0; padding: 0; list-style: none; }
.rental-chips li {
  display: inline-flex; align-items: center; gap: 7px;
  min-height: 38px; padding: 0 15px; border-radius: 999px;
  background: var(--color-white); border: 1px solid var(--color-border);
  font-size: 14.5px; font-weight: 600; color: var(--color-ink-mid);
}
.rental-chips li :deep(svg) { color: var(--color-forest); }
.rental-sec { margin-top: 72px; }
.rental-h2 {
  margin: 0 0 22px;
  font-family: var(--font-display); font-weight: 800;
  font-size: clamp(26px, 2.8vw, 32px); line-height: 1.15; letter-spacing: -.02em;
  color: var(--color-ink);
}
.rental-card { padding: 30px; border-radius: 20px; background: var(--color-white); box-shadow: var(--shadow-lg), 0 0 0 1px var(--color-border-soft); }

.whatsapp-contact {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 9px;
  width: 100%;
  box-sizing: border-box;
  margin: 0 0 10px;
  min-height: 46px;
  padding: 0 16px;
  border-radius: 999px;
  background: #25D366;
  color: #12341f;
  font-size: 14px;
  font-weight: 800;
  line-height: 1.2;
  text-decoration: none;
  transition: transform .18s ease, background-color .18s ease, box-shadow .18s ease;
}
.whatsapp-contact:hover {
  background: #20c65c;
  box-shadow: 0 8px 16px -10px rgba(20, 120, 55, .8);
  transform: translateY(-1px);
}
.whatsapp-contact:focus-visible {
  outline: 3px solid rgba(37, 211, 102, .42);
  outline-offset: 3px;
}

.similar-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(240px, 100%), 1fr)); gap: 18px; }

@media (max-width: 960px) {
  .rental-main { padding-top: 48px; }
  .rental-sec { margin-top: 52px; }
  .split-2 { grid-template-columns: minmax(0, 1fr) !important; gap: 48px !important; }
  .booking-col { position: static !important; top: auto !important; }
}
</style>
