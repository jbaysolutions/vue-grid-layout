import { mount } from '@vue/test-utils'
import GridLayout from '../../../src/components/GridLayout.vue'
import GridItem from '../../../src/components/GridItem.vue'

// GridLayout measures its width on a later tick. Give jsdom 100px square cells.
export function mountMaxRowsGrid(layout, options = {}) {
    const wrapper = mount({
        data() {
            return { layout }
        },
        render(h) {
            const props = { layout: this.layout, colNum: 8, rowHeight: 100, margin: [0, 0], maxRows: 4, ...options }
            return h(GridLayout, { props }, this.layout.map(item =>
                h(GridItem, { key: item.i, props: { ...item } }, [h('div')])
            ))
        }
    })
    Object.defineProperty(wrapper.element, 'offsetWidth', { value: 800 })
    return wrapper
}

// Exclude GridLayout's internal placeholder.
export function userItem(wrapper) {
    return wrapper.findAllComponents(GridItem).filter(w => w.props('i') === 'a').at(0)
}

// GridLayout's mount runs several nested nextTick callbacks.
export function flush(vm) {
    let p = Promise.resolve()
    for (let n = 0; n < 4; n++) p = p.then(() => vm.$nextTick())
    return p
}
