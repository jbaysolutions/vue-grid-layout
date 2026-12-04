/* eslint-env jest */

import {
    addWindowEventListener,
    removeWindowEventListener,
    getDocumentDir,
    setDocumentDir
} from "../../src/helpers/DOM";

describe("DOM helpers in the browser", () => {
    afterEach(() => {
        document.documentElement.removeAttribute("dir");
    });

    it("adds and removes window listeners without calling them", () => {
        const callback = jest.fn();
        addWindowEventListener("resize", callback);
        expect(callback).not.toHaveBeenCalled();

        window.dispatchEvent(new Event("resize"));
        expect(callback).toHaveBeenCalledTimes(1);

        removeWindowEventListener("resize", callback);
        window.dispatchEvent(new Event("resize"));
        expect(callback).toHaveBeenCalledTimes(1);
    });

    it("setDocumentDir sets the dir attribute on <html>", () => {
        setDocumentDir("rtl");
        expect(document.documentElement.getAttribute("dir")).toBe("rtl");
        expect(getDocumentDir()).toBe("rtl");
    });
});
