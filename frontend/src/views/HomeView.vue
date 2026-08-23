<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import StatusCard from '@/components/StatusCard.vue'
import NotesPanel from '@/components/NotesPanel.vue'
import { getHealth, type HealthStatus } from '@/services/api'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const health = ref<HealthStatus | null>(null)
const healthError = ref(false)
let timer: number | undefined

type CardStatus = 'ok' | 'fail' | 'loading'

const frontendStatus = computed<CardStatus>(() => 'ok')
const apiStatus = computed<CardStatus>(() => {
  if (!health.value && !healthError.value) return 'loading'
  return health.value?.api ? 'ok' : 'fail'
})
const databaseStatus = computed<CardStatus>(() => {
  if (!health.value && !healthError.value) return 'loading'
  return health.value?.database ? 'ok' : 'fail'
})
const keycloakStatus = computed<CardStatus>(() => {
  if (!health.value && !healthError.value) return 'loading'
  return health.value?.authProvider ? 'ok' : 'fail'
})

async function refreshHealth() {
  try {
    health.value = await getHealth()
    healthError.value = false
  } catch {
    health.value = null
    healthError.value = true
  }
}

onMounted(() => {
  void refreshHealth()
  timer = window.setInterval(() => {
    void refreshHealth()
  }, 10000)
})

onUnmounted(() => {
  if (timer) window.clearInterval(timer)
})
</script>

<template>
  <main class="page">
    <section class="intro">
      <h2>Confirm the stack is wired</h2>
      <p>
        This page checks the Vue app, Express API, PostgreSQL, and Keycloak. Log in as
        <code>demo</code> / <code>demo</code>, then save a note.
      </p>
    </section>

    <section class="grid" aria-label="Stack status">
      <StatusCard
        title="Frontend"
        :status="frontendStatus"
        detail="Vue app rendered in the browser"
      />
      <StatusCard
        title="API"
        :status="apiStatus"
        :detail="health?.api ? 'Express responded to /api/health' : 'No response from /api/health'"
      />
      <StatusCard
        title="Database"
        :status="databaseStatus"
        :detail="
          health?.database
            ? `PostgreSQL reachable · ${health.noteCount ?? 0} notes`
            : 'PostgreSQL query failed'
        "
      />
      <StatusCard
        title="Authentication"
        :status="keycloakStatus"
        :detail="
          health?.authProvider
            ? 'Keycloak JWKS endpoint is reachable'
            : 'Keycloak certs endpoint is not reachable'
        "
      />
    </section>

    <NotesPanel v-if="auth.authenticated" />

    <section v-else class="panel">
      <h2>Sign in to exercise the write path</h2>
      <p>
        Login uses the local Keycloak realm <code>app</code>. After you authenticate, notes are
        stored per user in PostgreSQL.
      </p>
      <button type="button" class="btn" :disabled="!auth.ready" @click="auth.login()">
        Continue with Keycloak
      </button>
    </section>
  </main>
</template>
