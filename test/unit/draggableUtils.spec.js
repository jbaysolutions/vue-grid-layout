/* eslint-env jest */

import {offsetXYFromParentOf} from "../../src/helpers/draggableUtils";

describe("offsetXYFromParentOf", () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    it("returns the pointer position relative to the offset parent, including its scroll", () => {
        const offsetParent = {
            scrollLeft: 5,
            scrollTop: 40,
            getBoundingClientRect: () => ({left: 100, top: 50})
        };
        const evt = {clientX: 130, clientY: 80, target: {offsetParent}};

        expect(offsetXYFromParentOf(evt)).toEqual({x: 35, y: 70});
    });

    it("falls back to document.body and follows page scroll through its rect", () => {
        // Page scrolled down 92px with an 8px body margin: body rect top = 8 - 100.
        jest.spyOn(document.body, "getBoundingClientRect").mockReturnValue({left: 8, top: -92});
        const evt = {clientX: 50, clientY: 20, target: {offsetParent: null}};

        expect(offsetXYFromParentOf(evt)).toEqual({x: 42, y: 112});
    });
});
