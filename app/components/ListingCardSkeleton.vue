<template>
  <div class="lsk" aria-hidden="true">
    <div class="skeleton lsk-img" />
    <div class="lsk-body">
      <div class="skeleton" style="width:44%;height:26px" />
      <div class="skeleton" style="width:82%;height:18px" />
      <div class="skeleton" style="width:56%;height:15px" />
      <div class="skeleton" style="width:70%;height:15px;margin-top:8px" />
    </div>
  </div>
</template>

<style scoped>
.lsk { border-radius: 18px; background: var(--color-white); overflow: hidden; }
.lsk-img { aspect-ratio: 4 / 3; border-radius: 0; }
.lsk-body { display: grid; gap: 10px; padding: 18px 18px 40px; }
</style>
