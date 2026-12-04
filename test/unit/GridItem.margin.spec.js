/* eslint-env jest */

import { mount } from '@vue/test-utils'
import GridLayout from '../../src/components/GridLayout.vue'
import GridItem from '../../src/components/GridItem.vue'

// A user component between <grid-layout> and <grid-item>, so the item's $parent is not the layout.
const Wrapper = {
    render(h) {
        return h('div', this.$slots.default)
    }
}

function mountApp({ wrapped }) {
    const App = {
        data() {
            return {
                layout: [{ i: 'a', x: 1, y: 1, w: 2, h: 2 }],
                margin: [10, 10]
            }
        },
        render(h) {
            const item = h(GridItem, { props: { i: 'a', x: 1, y: 1, w: 2, h: 2 } })
            return h(GridLayout, { props: { layout: this.layout, margin: this.margin } }, [
                wrapped ? h(Wrapper, [item]) : item
            ])
        }
    }
    return mount(App)
}

function userItem(wrapper) {
    // GridLayout also renders an internal placeholder GridItem (i = -1).
    return wrapper.findAllComponents(GridItem).filter(w => w.props('i') === 'a').at(0)
}

// Several ticks: GridLayout's mount runs a chain of nested $nextTick callbacks.
// (Plain promises: the Babel setup here has no regenerator runtime for async/await.)
function flush(vm) {
    let p = Promise.resolve()
    for (let n = 0; n < 4; n++) p = p.then(() => vm.$nextTick())
    return p
}

describe('GridItem margin changes', () => {
    let wrapper

    afterEach(() => {
        if (wrapper) wrapper.destroy()
    })

    for (const wrapped of [false, true]) {
        it(`applies a new layout margin when the item is ${wrapped ? 'inside a wrapper component' : 'a direct child'}`, () => {
            wrapper = mountApp({ wrapped })
            let item, styleBefore
            return flush(wrapper.vm)
                .then(() => {
                    item = userItem(wrapper)
                    expect(item.vm.margin).toEqual([10, 10])
                    styleBefore = item.vm.style
                    wrapper.setData({ margin: [20, 30] })
                    return flush(wrapper.vm)
                })
                .then(() => {
                    expect(item.vm.margin).toEqual([20, 30])
                    expect(item.vm.style).not.toEqual(styleBefore)
                })
        })
    }
})
