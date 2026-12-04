/* eslint-env jest */

import { mount } from '@vue/test-utils'
import GridLayout from '../../src/components/GridLayout.vue'

// GridLayout keeps `originalLayout` (the layout as the user gave it) to rebuild responsive layouts and to restore
// when `responsive` is turned off. It must track the user's current set of items.
function mountApp(layout) {
    const App = {
        data() {
            return { layout, responsive: true }
        },
        render(h) {
            return h(GridLayout, {
                props: { layout: this.layout, responsive: this.responsive },
                on: { 'update:layout': l => { this.layout = l } }
            })
        }
    }
    return mount(App)
}

function ids(layout) {
    return layout.map(l => l.i).sort()
}

// Plain promises: the Babel setup here has no regenerator runtime for async/await.
function flush(vm) {
    let p = Promise.resolve()
    for (let n = 0; n < 4; n++) p = p.then(() => vm.$nextTick())
    return p
}

function swapThenDisableResponsive(initial, replacement) {
    const wrapper = mountApp(initial)
    const promise = flush(wrapper.vm)
        .then(() => {
            wrapper.setData({ layout: replacement })
            return flush(wrapper.vm)
        })
        .then(() => {
            wrapper.setData({ responsive: false })
            return flush(wrapper.vm)
        })
        .then(() => wrapper)
    return promise
}

describe('GridLayout responsive mode after the layout is replaced', () => {
    let wrapper

    afterEach(() => {
        if (wrapper) wrapper.destroy()
    })

    it('restores the new items, not the old ones, when the swap keeps the same length', () => {
        return swapThenDisableResponsive(
            [{ i: 'a', x: 0, y: 0, w: 1, h: 1 }, { i: 'b', x: 1, y: 0, w: 1, h: 1 }],
            [{ i: 'c', x: 0, y: 0, w: 1, h: 1 }, { i: 'd', x: 1, y: 0, w: 1, h: 1 }]
        ).then(w => {
            wrapper = w
            expect(ids(wrapper.vm.layout)).toEqual(['c', 'd'])
        })
    })

    it('drops removed items when items are added and removed in the same change', () => {
        return swapThenDisableResponsive(
            [{ i: 'a', x: 0, y: 0, w: 1, h: 1 }, { i: 'b', x: 1, y: 0, w: 1, h: 1 }],
            [
                { i: 'b', x: 1, y: 0, w: 1, h: 1 },
                { i: 'c', x: 0, y: 1, w: 1, h: 1 },
                { i: 'd', x: 1, y: 1, w: 1, h: 1 }
            ]
        ).then(w => {
            wrapper = w
            expect(ids(wrapper.vm.layout)).toEqual(['b', 'c', 'd'])
        })
    })

    it('still handles a plain removal', () => {
        return swapThenDisableResponsive(
            [{ i: 'a', x: 0, y: 0, w: 1, h: 1 }, { i: 'b', x: 1, y: 0, w: 1, h: 1 }],
            [{ i: 'b', x: 1, y: 0, w: 1, h: 1 }]
        ).then(w => {
            wrapper = w
            expect(ids(wrapper.vm.layout)).toEqual(['b'])
        })
    })
})
