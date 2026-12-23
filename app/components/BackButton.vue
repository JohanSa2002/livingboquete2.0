<script setup lang="ts">
// "Volver" at the top of every listing page. Coming from the explorer it goes
// back in history, which restores the visitor's filters, list and map; opened
// from anywhere else it goes to the explorer filtered to this kind (`to`).
const props = defineProps<{ to: string }>()
const { lang, localePath } = useLocale()
const router = useRouter()

function goBack(e: MouseEvent) {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
  e.preventDefault()
  const from = router.options.history.state.back
  if (typeof from === 'string' && from.split('?')[0] === localePath('/propiedades')) router.back()
  else router.push(props.to)
}
</script>

<template>
  <a :href="to" class="btn btn-primary back-btn" :aria-label="lang === 'en' ? 'Back to properties' : 'Volver a propiedades'" @click="goBack">
    <Icon name="arrow-left" :size="20" aria-hidden="true" />
    {{ lang === 'en' ? 'Back' : 'Volver' }}
  </a>
</template>

<style scoped>
.back-btn { padding: 14px 24px 14px 20px; margin-bottom: 22px; }
</style>
