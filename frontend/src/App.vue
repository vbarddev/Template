<script setup lang="ts">
import { RouterView } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
</script>

<template>
  <div class="shell">
    <header class="topbar">
      <div class="brand">
        <span class="mark" aria-hidden="true"></span>
        <div>
          <p class="eyebrow">Full-stack template</p>
          <h1>Stack Check</h1>
        </div>
      </div>

      <div class="session">
        <template v-if="auth.authenticated">
          <span class="user">{{ auth.username }}</span>
          <button type="button" class="btn ghost" @click="auth.logout()">Log out</button>
        </template>
        <button v-else type="button" class="btn" :disabled="!auth.ready" @click="auth.login()">
          Log in
        </button>
      </div>
    </header>

    <RouterView />
  </div>
</template>
