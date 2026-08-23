import { keycloak } from '@/auth/keycloak'

const API_URL = import.meta.env.VITE_API_URL || '/api'

export type HealthStatus = {
  api: boolean
  database: boolean
  authProvider: boolean
  noteCount: number | null
}

export type Note = {
  id: number
  content: string
  userName: string | null
  createdAt: string
}

export type Me = {
  sub: string
  username?: string
  email?: string
  name?: string
}

export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function authorizedHeaders(init?: HeadersInit): Promise<Headers> {
  const headers = new Headers(init)
  headers.set('Content-Type', 'application/json')

  if (keycloak.authenticated) {
    try {
      await keycloak.updateToken(30)
    } catch {
      // Token refresh can fail if Keycloak is down; continue with the current token.
    }
    if (keycloak.token) {
      headers.set('Authorization', `Bearer ${keycloak.token}`)
    }
  }

  return headers
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: await authorizedHeaders(init.headers),
  })

  if (!response.ok) {
    throw new ApiError(response.status, `${response.status} ${response.statusText}`)
  }

  return (await response.json()) as T
}

export async function getHealth(): Promise<HealthStatus> {
  const response = await fetch(`${API_URL}/health`)
  if (!response.ok && response.status !== 503) {
    throw new ApiError(response.status, `${response.status} ${response.statusText}`)
  }
  return (await response.json()) as HealthStatus
}

export function getMe(): Promise<Me> {
  return api<Me>('/me')
}

export function listNotes(): Promise<Note[]> {
  return api<Note[]>('/notes')
}

export function createNote(content: string): Promise<Note> {
  return api<Note>('/notes', {
    method: 'POST',
    body: JSON.stringify({ content }),
  })
}
