import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { initKeycloak, keycloak } from '@/auth/keycloak'

export const useAuthStore = defineStore('auth', () => {
  const ready = ref(false)
  const authenticated = ref(false)
  const available = ref(true)

  const username = computed(() => {
    const parsed = keycloak.tokenParsed
    return parsed?.preferred_username || parsed?.email || parsed?.name || 'user'
  })

  async function init() {
    try {
      authenticated.value = await initKeycloak()
      available.value = true
    } catch {
      available.value = false
      authenticated.value = false
    } finally {
      ready.value = true
    }
  }

  function login() {
    return keycloak.login({ redirectUri: window.location.origin })
  }

  function logout() {
    return keycloak.logout({ redirectUri: window.location.origin })
  }

  return { ready, authenticated, available, username, init, login, logout }
})
