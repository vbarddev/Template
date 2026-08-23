<script setup lang="ts">
defineProps<{
  title: string
  status: 'ok' | 'fail' | 'loading'
  detail: string
}>()
</script>

<template>
  <article class="card" :data-status="status">
    <p class="card-kicker">{{ title }}</p>
    <p class="card-status">
      <span v-if="status === 'loading'">Checking</span>
      <span v-else-if="status === 'ok'">OK</span>
      <span v-else>Unavailable</span>
    </p>
    <p class="card-detail">{{ detail }}</p>
  </article>
</template>
