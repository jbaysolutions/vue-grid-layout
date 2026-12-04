/* eslint-env jest */

import { mount } from '@vue/test-utils'
import GridLayout from '../../src/components/GridLayout.vue'
import GridItem from '../../src/components/GridItem.vue'

// minH: 2 makes the minimum height depend on rowHeight, margin[1] and transformScale:
// px = (rowHeight * minH + margin[1] * (minH - 1)) * transformScale
function mountApp() {
    const App = {
        data() {
            return {
                layout: [{ i: 'a', x: 0, y: 0, w: 2, h: 2 }],
                rowHeight: 150,
                margin: [10, 10],
                transformScale: 1
            }
        },
        render(h) {
            return h(GridLayout, {
                props: {
                    layout: this.layout,
                    rowHeight: this.rowHeight,
                    margin: this.margin,
                    transformScale: this.transformScale
                }
            }, [
                h(GridItem, { props: { i: 'a', x: 0, y: 0, w: 2, h: 2, minH: 2 } })
            ])
        }
    }
    return mount(App)
}

function userItem(wrapper) {
    return wrapper.findAllComponents(GridItem).filter(w => w.props('i') === 'a').at(0)
}

function minHeight(item) {
    return item.vm.interactObj.options.resize.restrictSize.min.height
}

// Plain promises: the Babel setup here has no regenerator runtime for async/await.
function flush(vm) {
    let p = Promise.resolve()
    for (let n = 0; n < 4; n++) p = p.then(() => vm.$nextTick())
    return p
}

describe('GridItem resize limits follow layout changes', () => {
    let wrapper

    afterEach(() => {
        if (wrapper) wrapper.destroy()
    })

    const cases = [
        { prop: 'rowHeight', value: 100, expected: 210 },
        { prop: 'margin', value: [10, 30], expected: 330 },
        { prop: 'transformScale', value: 2, expected: 620 }
    ]

    for (const { prop, value, expected } of cases) {
        it(`updates the minimum resize height when ${prop} changes`, () => {
            wrapper = mountApp()
            let item
            return flush(wrapper.vm)
                .then(() => {
                    item = userItem(wrapper)
                    expect(minHeight(item)).toBe(310)
                    wrapper.setData({ [prop]: value })
                    return flush(wrapper.vm)
                })
                .then(() => {
                    expect(minHeight(item)).toBe(expected)
                })
        })
    }
})
