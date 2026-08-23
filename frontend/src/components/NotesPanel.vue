<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { createNote, listNotes, type Note } from '@/services/api'

const notes = ref<Note[]>([])
const content = ref('')
const error = ref('')
const loading = ref(true)

async function refresh() {
  loading.value = true
  error.value = ''
  try {
    notes.value = await listNotes()
  } catch {
    error.value = 'Could not load notes. Confirm you are logged in and the API is up.'
  } finally {
    loading.value = false
  }
}

async function submit() {
  const text = content.value.trim()
  if (!text) return
  error.value = ''
  try {
    const note = await createNote(text)
    notes.value = [note, ...notes.value]
    content.value = ''
  } catch {
    error.value = 'Could not save the note.'
  }
}

onMounted(() => {
  void refresh()
})
</script>

<template>
  <section class="panel">
    <div class="panel-head">
      <div>
        <h2>Notes</h2>
        <p>Writes to PostgreSQL through the authenticated API.</p>
      </div>
      <button type="button" class="btn ghost" @click="refresh">Refresh</button>
    </div>

    <form class="note-form" @submit.prevent="submit">
      <label class="sr-only" for="note">New note</label>
      <input
        id="note"
        v-model="content"
        maxlength="1000"
        placeholder="Leave a note to prove the database write path"
      />
      <button class="btn" type="submit" :disabled="!content.trim()">Save</button>
    </form>

    <p v-if="error" class="error">{{ error }}</p>
    <p v-else-if="loading" class="muted">Loading notes…</p>
    <p v-else-if="notes.length === 0" class="muted">No notes yet. Save one above.</p>

    <ul v-else class="notes">
      <li v-for="note in notes" :key="note.id">
        <p>{{ note.content }}</p>
        <time>{{ new Date(note.createdAt).toLocaleString() }}</time>
      </li>
    </ul>
  </section>
</template>
