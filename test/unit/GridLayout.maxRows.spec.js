/* eslint-env jest */

import { shallowMount } from '@vue/test-utils'
import GridLayout from '../../src/components/GridLayout.vue'
import { bottom, getAllCollisions } from '../../src/helpers/utils'

function mountGrid(layout, props) {
    return shallowMount(GridLayout, {
        propsData: { layout, colNum: 8, maxRows: 4, ...props }
    })
}

function item(layout, id) {
    return layout.find(l => l.i === id)
}

function positions(layout) {
    return layout.map(({ i, x, y }) => ({ i, x, y }))
}

function expectNoOverlap(layout) {
    layout.forEach(l => expect(getAllCollisions(layout, l)).toEqual([]))
}

// First column full (4 rows of 4), plus one item outside it.
function fullColumn() {
    return [
        { i: 'a', x: 0, y: 0, w: 1, h: 1 },
        { i: 'b', x: 0, y: 1, w: 1, h: 1 },
        { i: 'c', x: 0, y: 2, w: 1, h: 1 },
        { i: 'd', x: 0, y: 3, w: 1, h: 1 },
        { i: 'e', x: 3, y: 0, w: 1, h: 1 }
    ]
}

describe('GridLayout maxRows', () => {
    let wrapper

    function drag(id, x, y) {
        const { w, h } = item(wrapper.vm.layout, id)
        wrapper.vm.dragEvent('dragstart', id, item(wrapper.vm.layout, id).x, item(wrapper.vm.layout, id).y, h, w)
        wrapper.vm.dragEvent('dragmove', id, x, y, h, w)
        wrapper.vm.dragEvent('dragend', id, x, y, h, w)
    }

    function resize(id, w, h) {
        const { x, y } = item(wrapper.vm.layout, id)
        wrapper.vm.resizeEvent('resizemove', id, x, y, h, w)
        wrapper.vm.resizeEvent('resizeend', id, x, y, h, w)
    }

    afterEach(() => {
        if (wrapper) wrapper.destroy()
    })

    for (const props of [{}, { verticalCompact: false }, { verticalCompact: false, restoreOnDrag: true }]) {
        it(`does not drag an item into a full column (${JSON.stringify(props)})`, () => {
            const layout = fullColumn()
            const before = positions(layout)
            wrapper = mountGrid(layout, props)

            drag('e', 0, 2)

            expect(positions(layout)).toEqual(before)
        })
    }

    it('still pushes items down while they fit', () => {
        const layout = fullColumn().filter(l => l.i !== 'd')
        wrapper = mountGrid(layout)

        drag('e', 0, 1)

        expect(item(layout, 'e')).toMatchObject({ x: 0, y: 1 })
        expect(bottom(layout)).toBe(4)
        expectNoOverlap(layout)
    })

    it('still reorders items inside a full column', () => {
        const layout = fullColumn()
        wrapper = mountGrid(layout)

        drag('a', 0, 3)

        expect(item(layout, 'a')).toMatchObject({ x: 0, y: 3 })
        expect(bottom(layout)).toBe(4)
        expectNoOverlap(layout)
    })

    it('still moves items of a layout that is already too tall', () => {
        const layout = fullColumn().concat({ i: 'f', x: 0, y: 4, w: 1, h: 1 })
        wrapper = mountGrid(layout)

        drag('f', 5, 0)

        expect(item(layout, 'f')).toMatchObject({ x: 5, y: 0 })
        expect(bottom(layout)).toBe(4)
    })

    it('has no limit by default', () => {
        const layout = fullColumn()
        wrapper = mountGrid(layout, { maxRows: undefined })

        drag('e', 0, 2)

        expect(item(layout, 'e')).toMatchObject({ x: 0, y: 2 })
        expect(bottom(layout)).toBe(5)
    })

    it('grows an item only as far as the items below still fit', () => {
        const layout = [
            { i: 'a', x: 0, y: 0, w: 1, h: 1 },
            { i: 'b', x: 0, y: 1, w: 1, h: 1 }
        ]
        wrapper = mountGrid(layout)

        // Wider and taller at once: the width is free, the height has to leave a row for b.
        resize('a', 2, 4)

        expect(item(layout, 'a')).toMatchObject({ w: 2, h: 3 })
        expect(item(layout, 'b')).toMatchObject({ y: 3 })
    })

    it('does not grow an item sideways into a full column', () => {
        const layout = [
            { i: 'a', x: 0, y: 0, w: 1, h: 1 },
            { i: 'b', x: 1, y: 0, w: 1, h: 4 }
        ]
        wrapper = mountGrid(layout)

        // The height is still free.
        resize('a', 2, 2)

        expect(item(layout, 'a')).toMatchObject({ w: 1, h: 2 })
        expect(item(layout, 'b')).toMatchObject({ y: 0 })
    })
})
