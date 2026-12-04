/* eslint-env jest */

import { mount } from '@vue/test-utils'
import GridLayout from '../../src/components/GridLayout.vue'
import GridItem from '../../src/components/GridItem.vue'

// GridItem's isDraggable / isResizable / isBounded default to null, meaning "use the layout's value".
// Setting one back to null after overriding it must restore that inheritance.
function mountApp(itemValue) {
    const App = {
        data() {
            return {
                layout: [{ i: 'a', x: 0, y: 0, w: 2, h: 2 }],
                itemValue
            }
        },
        render(h) {
            return h(GridLayout, {
                props: { layout: this.layout, isDraggable: true, isResizable: true, isBounded: true }
            }, [
                h(GridItem, {
                    props: {
                        i: 'a', x: 0, y: 0, w: 2, h: 2,
                        isDraggable: this.itemValue,
                        isResizable: this.itemValue,
                        isBounded: this.itemValue
                    }
                })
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

describe('GridItem falls back to the layout when its override is cleared', () => {
    let wrapper

    afterEach(() => {
        if (wrapper) wrapper.destroy()
    })

    it('uses the item override while it is set', () => {
        wrapper = mountApp(false)
        return flush(wrapper.vm).then(() => {
            const item = userItem(wrapper).vm
            expect(item.draggable).toBe(false)
            expect(item.resizable).toBe(false)
            expect(item.bounded).toBe(false)
        })
    })

    it('inherits the layout values again after being set back to null', () => {
        wrapper = mountApp(false)
        let item
        return flush(wrapper.vm)
            .then(() => {
                item = userItem(wrapper).vm
                wrapper.setData({ itemValue: null })
                return flush(wrapper.vm)
            })
            .then(() => {
                expect(item.draggable).toBe(true)
                expect(item.resizable).toBe(true)
                expect(item.bounded).toBe(true)
                expect(item.interactObj.options.drag.enabled).toBe(true)
                expect(item.interactObj.options.resize.enabled).toBe(true)
            })
    })
})
