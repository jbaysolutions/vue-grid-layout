/* eslint-env jest */

import { mount } from '@vue/test-utils'
import GridLayout from '../../src/components/GridLayout.vue'
import GridItem from '../../src/components/GridItem.vue'
import { flush, mountMaxRowsGrid, userItem } from './helpers/grid'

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

function sizeLimits(item) {
    const modifiers = item.vm.interactObj.options.resize.modifiers
    expect(modifiers.map(m => m.name)).toEqual(['aspectRatio'])
    expect(modifiers[0].options.ratio).toBe('preserve')
    const inner = modifiers[0].options.modifiers || []
    const restrict = inner.find(m => m.name === 'restrictSize')
    expect(restrict).toBeDefined()
    return restrict.options
}

describe('GridItem preserveAspectRatio with size limits', () => {
    let wrapper

    afterEach(() => {
        if (wrapper) wrapper.destroy()
    })

    it('keeps a square item square when resizing against the last row with an item below', () => {
        wrapper = mountMaxRowsGrid([
            { i: 'a', x: 0, y: 0, w: 1, h: 1, preserveAspectRatio: true },
            { i: 'b', x: 0, y: 1, w: 1, h: 1 }
        ])
        const item = userItem(wrapper)
        function resize(type, size) {
            item.vm.handleResize({ type, target: item.element, clientX: size, clientY: size })
            return wrapper.vm.$nextTick()
        }

        return flush(wrapper.vm)
            .then(() => resize('resizestart', 100))
            .then(() => resize('resizemove', 400))
            .then(() => resize('resizeend', 400))
            .then(() => {
                const { w, h } = wrapper.vm.layout[0]
                expect(w).toBeGreaterThan(1)
                expect(w).toBe(h)
            })
    })

    it('uses the starting pixel ratio with unequal margins and a scaled grid', () => {
        wrapper = mountMaxRowsGrid([
            { i: 'a', x: 0, y: 0, w: 2, h: 1, preserveAspectRatio: true },
            { i: 'b', x: 0, y: 1, w: 1, h: 1 }
        ], { margin: [40, 0], transformScale: 2 })
        const item = userItem(wrapper)
        // Each column is 55px. The 150x100 item can grow to 300px high,
        // so its target width is 450px: five columns (435px), not six.
        function resize(type, x, y) {
            item.vm.handleResize({ type, target: item.element, clientX: x, clientY: y })
            return wrapper.vm.$nextTick()
        }
        return flush(wrapper.vm)
            .then(() => resize('resizestart', 300, 200))
            .then(() => resize('resizemove', 1200, 800))
            .then(() => resize('resizeend', 1200, 800))
            .then(() => {
                expect(wrapper.vm.layout[0]).toMatchObject({ w: 5, h: 3 })
                expect(item.emitted('resized')).toEqual([['a', 3, 5, 300, 435]])
            })
    })

    it('corrects the width when a gradual resize has already reached the last available row', () => {
        wrapper = mountMaxRowsGrid([
            { i: 'a', x: 0, y: 0, w: 2, h: 1, preserveAspectRatio: true },
            { i: 'b', x: 0, y: 1, w: 1, h: 1 }
        ], { margin: [40, 0], transformScale: 2 })
        const item = userItem(wrapper)
        function resize(type, x, y) {
            item.vm.handleResize({ type, target: item.element, clientX: x, clientY: y })
            return wrapper.vm.$nextTick()
        }
        return flush(wrapper.vm)
            .then(() => resize('resizestart', 300, 200))
            // 487.5px by 325px still rounds to three rows, but spans six columns.
            .then(() => resize('resizemove', 975, 650))
            .then(() => resize('resizemove', 1200, 800))
            .then(() => resize('resizeend', 1200, 800))
            .then(() => {
                expect(wrapper.vm.layout[0]).toMatchObject({ w: 5, h: 3 })
                expect(item.emitted('resized')).toEqual([['a', 3, 5, 300, 435]])
            })
    })

    it('limits both axes when the pointer passes the row limit', () => {
        wrapper = mountMaxRowsGrid([
            { i: 'a', x: 0, y: 0, w: 1, h: 1, preserveAspectRatio: true }
        ])
        const item = userItem(wrapper)
        function resize(type, size) {
            item.vm.handleResize({ type, target: item.element, clientX: size, clientY: size })
            return wrapper.vm.$nextTick()
        }
        return flush(wrapper.vm)
            .then(() => resize('resizestart', 100))
            .then(() => resize('resizemove', 600))
            .then(() => resize('resizeend', 600))
            .then(() => {
                expect(wrapper.vm.layout[0]).toMatchObject({ w: 4, h: 4 })
                expect(item.emitted('resized')).toEqual([['a', 4, 4, 400, 400]])
            })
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
