/**
 * @jest-environment node
 */
/* eslint-env jest */

// Runs without `window` / `document`, as during server-side rendering.
import {
    addWindowEventListener,
    removeWindowEventListener,
    getDocumentDir,
    setDocumentDir
} from "../../src/helpers/DOM";

describe("DOM helpers without window/document", () => {
    it("has no window or document in this environment", () => {
        expect(typeof window).toBe("undefined");
        expect(typeof document).toBe("undefined");
    });

    it("addWindowEventListener calls the callback instead of throwing", () => {
        const callback = jest.fn();
        expect(() => addWindowEventListener("resize", callback)).not.toThrow();
        expect(callback).toHaveBeenCalledTimes(1);
    });

    it("removeWindowEventListener does not throw", () => {
        expect(() => removeWindowEventListener("resize", () => {})).not.toThrow();
    });

    it("setDocumentDir stores the direction for getDocumentDir", () => {
        expect(() => setDocumentDir("rtl")).not.toThrow();
        expect(getDocumentDir()).toBe("rtl");
    });
});
