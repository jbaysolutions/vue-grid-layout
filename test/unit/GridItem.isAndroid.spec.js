import GridItem from '../../src/components/GridItem.vue'

describe('GridItem isAndroid', () => {
    const originalNavigator = Object.getOwnPropertyDescriptor(global, 'navigator')

    afterEach(() => {
        if (originalNavigator) {
            Object.defineProperty(global, 'navigator', originalNavigator)
        } else {
            delete global.navigator
        }
    })

    it('returns false when navigator is unavailable', () => {
        Object.defineProperty(global, 'navigator', {
            configurable: true,
            value: undefined,
        })

        expect(GridItem.computed.isAndroid()).toBe(false)
    })

    it('detects an Android user agent', () => {
        Object.defineProperty(global, 'navigator', {
            configurable: true,
            value: { userAgent: 'Mozilla/5.0 (Linux; Android 16)' },
        })

        expect(GridItem.computed.isAndroid()).toBe(true)
    })
})
