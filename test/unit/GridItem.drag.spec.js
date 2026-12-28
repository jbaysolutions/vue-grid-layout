/* eslint-env jest */

import { flush, mountMaxRowsGrid, userItem } from './helpers/grid'

describe('GridItem drag', () => {
    let wrapper

    afterEach(() => {
        if (wrapper) wrapper.destroy()
    })

    it('reports the final layout position when dropping over a full column', () => {
        wrapper = mountMaxRowsGrid([
            { i: 'a', x: 3, y: 0, w: 1, h: 1 },
            { i: 'b', x: 0, y: 0, w: 1, h: 4 }
        ])
        const item = userItem(wrapper)
        function drag(type, left) {
            // jsdom does not move the element under the pointer during a drag.
            const target = {
                offsetParent: wrapper.element,
                getBoundingClientRect: () => ({ left, top: 0, right: left + 100 })
            }
            item.vm.handleDrag({ type, target, clientX: left, clientY: 0 })
            return wrapper.vm.$nextTick()
        }

        return flush(wrapper.vm)
            .then(() => drag('dragstart', 300))
            .then(() => drag('dragmove', 100))
            .then(() => {
                expect(wrapper.vm.layout[0].x).toBe(1)
                return drag('dragmove', 0)
            })
            .then(() => drag('dragend', 0))
            .then(() => {
                const { x, y } = wrapper.vm.layout[0]
                expect(item.emitted('moved')).toEqual([['a', x, y]])
            })
    })
})
