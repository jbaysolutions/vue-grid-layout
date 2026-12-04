/* eslint-env jest */

import { mount } from '@vue/test-utils'
import GridLayout from '../../src/components/GridLayout.vue'
import GridItem from '../../src/components/GridItem.vue'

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

function userItem(wrapper) {
    return wrapper.findAllComponents(GridItem).filter(w => w.props('i') === 'a').at(0)
}

// Plain promises: the Babel setup here has no regenerator runtime for async/await.
function flush(vm) {
    let p = Promise.resolve()
    for (let n = 0; n < 4; n++) p = p.then(() => vm.$nextTick())
    return p
}

describe('GridItem autoSize', () => {
    let wrapper

    afterEach(() => {
        jest.restoreAllMocks()
        if (wrapper) wrapper.destroy()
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
