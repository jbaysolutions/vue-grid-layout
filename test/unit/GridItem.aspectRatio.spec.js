/* eslint-env jest */

import { mount } from '@vue/test-utils'
import GridLayout from '../../src/components/GridLayout.vue'
import GridItem from '../../src/components/GridItem.vue'

// With preserveAspectRatio, GridItem passes interact.js a `modifiers` list, and interact.js 1.10 then ignores the
// legacy `restrictSize` option. The size limits must travel inside the aspectRatio modifier instead, so the
// resize stops at the first limit while keeping the ratio.
//
// Pixel limits with rowHeight 150, margin [10, 10]: minH 2 -> 2*150 + 10 = 310px; maxH 3 -> 3*150 + 2*10 = 470px.
function mountApp() {
    const App = {
        data() {
            return { layout: [{ i: 'a', x: 0, y: 0, w: 2, h: 2 }], rowHeight: 150 }
        },
        render(h) {
            return h(GridLayout, { props: { layout: this.layout, rowHeight: this.rowHeight } }, [
                h(GridItem, {
                    props: { i: 'a', x: 0, y: 0, w: 2, h: 2, minH: 2, maxH: 3, preserveAspectRatio: true }
                })
            ])
        }
    }
    return mount(App)
}

function userItem(wrapper) {
    return wrapper.findAllComponents(GridItem).filter(w => w.props('i') === 'a').at(0)
}

function sizeLimits(item) {
    const modifiers = item.vm.interactObj.options.resize.modifiers
    expect(modifiers.map(m => m.name)).toEqual(['aspectRatio'])
    expect(modifiers[0].options.ratio).toBe('preserve')
    const inner = modifiers[0].options.modifiers || []
    const restrict = inner.find(m => m.name === 'restrictSize')
    expect(restrict).toBeDefined()
    return restrict.options
}

// Plain promises: the Babel setup here has no regenerator runtime for async/await.
function flush(vm) {
    let p = Promise.resolve()
    for (let n = 0; n < 4; n++) p = p.then(() => vm.$nextTick())
    return p
}

describe('GridItem preserveAspectRatio with size limits', () => {
    let wrapper

    afterEach(() => {
        if (wrapper) wrapper.destroy()
    })

    it('applies the min/max size limits inside the aspect ratio modifier', () => {
        wrapper = mountApp()
        return flush(wrapper.vm).then(() => {
            const limits = sizeLimits(userItem(wrapper))
            expect(limits.min.height).toBe(310)
            expect(limits.max.height).toBe(470)
        })
    })

    it('updates those limits when rowHeight changes', () => {
        wrapper = mountApp()
        let item
        return flush(wrapper.vm)
            .then(() => {
                item = userItem(wrapper)
                wrapper.setData({ rowHeight: 100 })
                return flush(wrapper.vm)
            })
            .then(() => {
                const limits = sizeLimits(item)
                expect(limits.min.height).toBe(210)
                expect(limits.max.height).toBe(320)
            })
    })
})
