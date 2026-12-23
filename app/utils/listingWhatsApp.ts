import type { ListingSummary } from '#shared/types/content'

// WhatsApp link asking to visit a listing; empty when it has no phone.
export function listingWhatsApp(l: ListingSummary, lang: 'es' | 'en') {
  const digits = (l.contact?.phone ?? '').replace(/\D/g, '')
  if (!digits) return ''
  const msg = lang === 'en'
    ? `Hi! I'm interested in "${l.name.en || l.name.es}" (${l.id}). Could we schedule a visit?`
    : `¡Hola! Me interesa "${l.name.es}" (${l.id}). ¿Podemos agendar una visita?`
  return `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`
}
