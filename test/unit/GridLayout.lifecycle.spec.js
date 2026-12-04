/* eslint-env jest */

import { mount } from '@vue/test-utils'
import GridLayout from '../../src/components/GridLayout.vue'

// GridLayout finishes setting up in a chain of $nextTick callbacks after mount (window resize listener, then
// the element resize detector). If it's destroyed before that chain finishes, nothing must attach afterwards.

function ticks(n) {
    let p = Promise.resolve()
    for (let k = 0; k < n; k++) p = p.then(() => new Promise(resolve => setTimeout(resolve, 0)))
    return p
}

// Net window 'resize' listeners still attached that point at this grid's handler.
function trackResizeListeners() {
    const attached = new Set()
    const add = jest.spyOn(window, 'addEventListener')
    const remove = jest.spyOn(window, 'removeEventListener')
    add.mockImplementation(function (type, fn) {
        if (type === 'resize') attached.add(fn)
    })
    remove.mockImplementation(function (type, fn) {
        if (type === 'resize') attached.delete(fn)
    })
    return attached
}

describe('GridLayout destroyed before its mount setup finishes', () => {
    let consoleError

    beforeEach(() => {
        consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})
    })

    afterEach(() => {
        jest.restoreAllMocks()
    })

    const layout = () => [{ i: 'a', x: 0, y: 0, w: 1, h: 1 }]

    it('does not leave a window resize listener when destroyed right after mount', () => {
        const attached = trackResizeListeners()
        const wrapper = mount(GridLayout, { propsData: { layout: layout() } })
        const handler = wrapper.vm.onWindowResize
        wrapper.destroy()

        return ticks(5).then(() => {
            expect(attached.has(handler)).toBe(false)
            expect(consoleError).not.toHaveBeenCalled()
        })
    })

    it('does not start the element resize detector after being destroyed', () => {
        trackResizeListeners()
        // 'layout-updated' fires in the tick that attaches the window listener and queues the resize detector,
        // so destroying from it lands exactly between the two.
        let wrapper
        let destroyed = false
        wrapper = mount(GridLayout, {
            propsData: { layout: layout() },
            listeners: {
                'layout-updated': () => {
                    if (!destroyed) {
                        destroyed = true
                        wrapper.destroy()
                    }
                }
            }
        })
        const vm = wrapper.vm

        return ticks(5).then(() => {
            expect(destroyed).toBe(true)
            expect(vm.erd).toBeUndefined()
            expect(consoleError).not.toHaveBeenCalled()
        })
    })

    it('still sets everything up when it stays mounted', () => {
        const attached = trackResizeListeners()
        const wrapper = mount(GridLayout, { propsData: { layout: layout() } })
        const handler = wrapper.vm.onWindowResize

        return ticks(5).then(() => {
            expect(attached.has(handler)).toBe(true)
            expect(wrapper.vm.erd).toBeDefined()
            wrapper.destroy()
            expect(attached.has(handler)).toBe(false)
        })
    })
})
