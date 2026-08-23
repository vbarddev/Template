import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import StatusCard from '../StatusCard.vue'

describe('StatusCard', () => {
  it('renders an OK status', () => {
    const wrapper = mount(StatusCard, {
      props: { title: 'API', status: 'ok', detail: 'Express responded' },
    })

    expect(wrapper.text()).toContain('API')
    expect(wrapper.text()).toContain('OK')
    expect(wrapper.text()).toContain('Express responded')
    expect(wrapper.attributes('data-status')).toBe('ok')
  })

  it('renders an unavailable status', () => {
    const wrapper = mount(StatusCard, {
      props: { title: 'Database', status: 'fail', detail: 'query failed' },
    })

    expect(wrapper.text()).toContain('Unavailable')
  })
})
