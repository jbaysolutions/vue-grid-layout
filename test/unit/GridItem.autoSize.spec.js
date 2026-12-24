/* eslint-env jest */

import { mount } from '@vue/test-utils'
import GridLayout from '../../src/components/GridLayout.vue'
import GridItem from '../../src/components/GridItem.vue'
import { flush, mountMaxRowsGrid, userItem } from './helpers/grid'

// autoSize() measures the item's content to fit the item to it. It is public (called through a ref).
function mountWithContent(children) {
    const App = {
        data() {
            return { layout: [{ i: 'a', x: 0, y: 0, w: 2, h: 2 }] }
        },
        render(h) {
            return h(GridLayout, { props: { layout: this.layout } }, [
                h(GridItem, { props: { i: 'a', x: 0, y: 0, w: 2, h: 2 } }, children(h))
            ])
        }
    }
    return mount(App)
}

describe('GridItem autoSize', () => {
    let wrapper

    afterEach(() => {
        jest.restoreAllMocks()
        if (wrapper) wrapper.destroy()
    })

    it('reports the final grid and pixel dimensions when auto-sizing towards maxRows', () => {
        wrapper = mountMaxRowsGrid([
            { i: 'a', x: 0, y: 0, w: 1, h: 1 },
            { i: 'b', x: 0, y: 1, w: 1, h: 1 }
        ])
        const item = userItem(wrapper)
        return flush(wrapper.vm)
            .then(() => {
                jest.spyOn(item.vm.$slots.default[0].elm, 'getBoundingClientRect')
                    .mockReturnValue({ width: 100, height: 400 })
                item.vm.autoSize()
                return wrapper.vm.$nextTick()
            })
            .then(() => {
                const { h, w } = wrapper.vm.layout[0]
                expect(h).toBeGreaterThan(1)
                expect(item.emitted('resized')).toEqual([['a', h, w, h * 100, w * 100]])
            })
    })

    it('reports the capped pixel height when content is taller than the entire grid', () => {
        wrapper = mountMaxRowsGrid([{ i: 'a', x: 0, y: 0, w: 1, h: 1 }])
        const item = userItem(wrapper)
        return flush(wrapper.vm).then(() => {
            jest.spyOn(item.vm.$slots.default[0].elm, 'getBoundingClientRect')
                .mockReturnValue({ width: 100, height: 600 })
            item.vm.autoSize()
            expect(item.emitted('resized')).toEqual([['a', 4, 1, 400, 100]])
        })
    })

    it('does not report a resize when no extra rows are available', () => {
        wrapper = mountMaxRowsGrid([
            { i: 'a', x: 0, y: 0, w: 1, h: 1 },
            { i: 'b', x: 0, y: 1, w: 1, h: 3 }
        ])
        const item = userItem(wrapper)
        return flush(wrapper.vm).then(() => {
            jest.spyOn(item.vm.$slots.default[0].elm, 'getBoundingClientRect')
                .mockReturnValue({ width: 100, height: 400 })
            item.vm.autoSize()
            expect(wrapper.vm.layout[0]).toMatchObject({ w: 1, h: 1 })
            expect(item.emitted('resized')).toBeUndefined()
        })
    })

    it('does nothing when the item has no content', () => {
        wrapper = mountWithContent(() => [])
        return flush(wrapper.vm).then(() => {
            const item = userItem(wrapper)
            expect(() => item.vm.autoSize()).not.toThrow()
            expect(item.emitted('resized')).toBeUndefined()
        })
    })

    it('does nothing when the content is only text', () => {
        wrapper = mountWithContent(() => ['just text'])
        return flush(wrapper.vm).then(() => {
            expect(() => userItem(wrapper).vm.autoSize()).not.toThrow()
        })
    })

    it('measures the first element when text comes before it', () => {
        wrapper = mountWithContent(h => ['label ', h('div', { class: 'content' })])
        return flush(wrapper.vm).then(() => {
            const measured = []
            jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function () {
                measured.push(this)
                return { width: 0, height: 0, top: 0, left: 0, right: 0, bottom: 0 }
            })

            userItem(wrapper).vm.autoSize()

            expect(measured.map(el => el.className)).toEqual(['content'])
        })
    })
})
