/* eslint-env jest */

import { shallowMount } from '@vue/test-utils'
import GridLayout from '../../src/components/GridLayout.vue'
import { getAllCollisions } from '../../src/helpers/utils'

// Mount a non-compacting grid with preventCollision on, so positions stay exactly as given.
function mountGrid(layout) {
    return shallowMount(GridLayout, {
        propsData: {
            layout,
            colNum: 12,
            preventCollision: true,
            verticalCompact: false
        }
    })
}

function item(layout, id) {
    return layout.find(l => l.i === id)
}

function size(layout, id) {
    const { w, h } = item(layout, id)
    return { w, h }
}

describe('GridLayout resizeEvent with preventCollision', () => {
    let wrapper

    afterEach(() => {
        if (wrapper) wrapper.destroy()
    })

    it('applies the requested size when nothing collides', () => {
        const layout = [
            { i: 'a', x: 0, y: 0, w: 2, h: 2 },
            { i: 'b', x: 6, y: 6, w: 2, h: 2 }
        ]
        wrapper = mountGrid(layout)

        wrapper.vm.resizeEvent('resizemove', 'a', 0, 0, 4, 4)

        expect(size(layout, 'a')).toEqual({ w: 4, h: 4 })
    })

    it('still grows the width when only an item below blocks the height', () => {
        const layout = [
            { i: 'a', x: 0, y: 0, w: 2, h: 2 },
            { i: 'b', x: 0, y: 3, w: 2, h: 2 }
        ]
        wrapper = mountGrid(layout)

        wrapper.vm.resizeEvent('resizemove', 'a', 0, 0, 4, 4)

        expect(size(layout, 'a')).toEqual({ w: 4, h: 3 })
    })

    it('still grows the height when only an item to the right blocks the width', () => {
        const layout = [
            { i: 'a', x: 0, y: 0, w: 2, h: 2 },
            { i: 'b', x: 3, y: 0, w: 2, h: 2 }
        ]
        wrapper = mountGrid(layout)

        wrapper.vm.resizeEvent('resizemove', 'a', 0, 0, 4, 4)

        expect(size(layout, 'a')).toEqual({ w: 3, h: 4 })
    })

    it('clamps only one axis when that is enough to clear a diagonal blocker', () => {
        const layout = [
            { i: 'a', x: 0, y: 0, w: 2, h: 2 },
            { i: 'b', x: 3, y: 3, w: 2, h: 2 }
        ]
        wrapper = mountGrid(layout)

        wrapper.vm.resizeEvent('resizemove', 'a', 0, 0, 5, 5)

        // 5x3 and 3x5 both fit (area 15); width is kept first. The old code shrank both to 3x3.
        expect(size(layout, 'a')).toEqual({ w: 5, h: 3 })
    })

    it('never leaves the resized item overlapping another', () => {
        const layout = [
            { i: 'a', x: 0, y: 0, w: 2, h: 2 },
            { i: 'b', x: 2, y: 2, w: 1, h: 1 },
            { i: 'c', x: 0, y: 4, w: 1, h: 1 },
            { i: 'd', x: 4, y: 0, w: 1, h: 1 }
        ]
        wrapper = mountGrid(layout)

        wrapper.vm.resizeEvent('resizemove', 'a', 0, 0, 6, 6)

        const a = item(layout, 'a')
        expect(getAllCollisions(layout, a).filter(l => l.i !== 'a')).toEqual([])
        expect(a.w * a.h).toBeGreaterThanOrEqual(4)
    })
})
