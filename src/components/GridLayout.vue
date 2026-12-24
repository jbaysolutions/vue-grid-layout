<template>
    <div ref="item" class="vue-grid-layout" :style="mergedStyle">
        <slot></slot>
        <grid-item class="vue-grid-placeholder"
                   v-show="isDragging"
                   :x="placeholder.x"
                   :y="placeholder.y"
                   :w="placeholder.w"
                   :h="placeholder.h"
                   :i="placeholder.i"></grid-item>
    </div>
</template>
<style>
    .vue-grid-layout {
        position: relative;
        transition: height 200ms ease;
    }
</style>
<script>
    import Vue from 'vue';
    const elementResizeDetectorMaker = require("element-resize-detector");

    import {bottom, compact, getLayoutItem, moveElement, validateLayout, cloneLayout, getAllCollisions} from '@/helpers/utils';
    import {getBreakpointFromWidth, getColsFromBreakpoint, findOrGenerateResponsiveLayout} from "@/helpers/responsiveUtils";
    //var eventBus = require('./eventBus');

    import GridItem from './GridItem.vue'
    import {addWindowEventListener, removeWindowEventListener} from "@/helpers/DOM";

    export default {
        name: "GridLayout",
        provide() {
            return {
                eventBus: null,
                layout: this
            }
        },
        components: {
            GridItem,
        },
        props: {
            // If true, the container height swells and contracts to fit contents
            autoSize: {
                type: Boolean,
                default: true
            },
            colNum: {
                type: Number,
                default: 12
            },
            rowHeight: {
                type: Number,
                default: 150
            },
            maxRows: {
                type: Number,
                default: Infinity
            },
            margin: {
                type: Array,
                default: function () {
                    return [10, 10];
                }
            },
            isDraggable: {
                type: Boolean,
                default: true
            },
            isResizable: {
                type: Boolean,
                default: true
            },
            isMirrored: {
                type: Boolean,
                default: false
            },
            isBounded: {
                type: Boolean,
                default: false
            },
            useCssTransforms: {
                type: Boolean,
                default: true
            },
            verticalCompact: {
                type: Boolean,
                default: true
            },
            restoreOnDrag: {
                type: Boolean,
                default: false
            },
            layout: {
                type: Array,
                required: true,
            },
            responsive: {
                type: Boolean,
                default: false
            },
            responsiveLayouts: {
                type: Object,
                default: function() {
                    return {};
                }
            },
            transformScale: {
                type: Number,
                default: 1
            },
            breakpoints:{
                type: Object,
                default: function(){return{ lg: 1200, md: 996, sm: 768, xs: 480, xxs: 0 }}
            },
            cols:{
                type: Object,
                default: function(){return{ lg: 12, md: 10, sm: 6, xs: 4, xxs: 2 }},
            },
            preventCollision: {
                type: Boolean,
                default: false
            },
            useStyleCursor: {
                type: Boolean,
                default: true
            }
        },
        data: function () {
            return {
                width: null,
                mergedStyle: {},
                lastLayoutLength: 0,
                isDragging: false,
                placeholder: {
                    x: 0,
                    y: 0,
                    w: 0,
                    h: 0,
                    i: -1
                },
                layouts: {}, // array to store all layouts from different breakpoints
                lastBreakpoint: null, // store last active breakpoint
                originalLayout: null, // store original Layout
            };
        },
        created () {
            const self = this;

            self._provided.eventBus = new Vue();
            self.eventBus = self._provided.eventBus;
            self.eventBus.$on('resizeEvent', self.resizeEvent);
            self.eventBus.$on('dragEvent', self.dragEvent);
            self.$emit('layout-created', self.layout);
        },
        beforeDestroy: function(){
            // Stops the deferred setup in mounted() from attaching listeners after destroy.
            this.isBeingDestroyed = true;
            //Remove listeners
            this.eventBus.$off('resizeEvent', this.resizeEvent);
            this.eventBus.$off('dragEvent', this.dragEvent);
			this.eventBus.$destroy();
            removeWindowEventListener("resize", this.onWindowResize);
            if (this.erd) {
                this.erd.uninstall(this.$refs.item);
            }
        },
        beforeMount: function() {
            this.$emit('layout-before-mount', this.layout);
        },
        mounted: function() {
            this.$emit('layout-mounted', this.layout);
            this.$nextTick(function () {
                if (this.isBeingDestroyed) return;
                validateLayout(this.layout);

                this.originalLayout = this.layout;
                const self = this;
                this.$nextTick(function() {
                    if (self.isBeingDestroyed) return;
                    self.initResponsiveFeatures();

                    self.onWindowResize();


                    //self.width = self.$el.offsetWidth;
                    addWindowEventListener('resize', self.onWindowResize);

                    compact(self.layout, self.verticalCompact);

                    self.$emit('layout-updated',self.layout)

                    self.updateHeight();
                    self.$nextTick(function () {
                        if (self.isBeingDestroyed) return;
                        this.erd = elementResizeDetectorMaker({
                            strategy: "scroll", //<- For ultra performance.
                            // See https://github.com/wnr/element-resize-detector/issues/110 about callOnAdd.
                            callOnAdd: false,
                        });
                        this.erd.listenTo(self.$refs.item, function () {
                            self.onWindowResize();
                        });
                    });
                });
            });
        },
        watch: {
            width: function (newval, oldval) {
                const self = this;
                this.$nextTick(function () {
                    //this.$broadcast("updateWidth", this.width);
                    this.eventBus.$emit("updateWidth", this.width);
                    if (oldval === null) {
                        /*
                            If oldval == null is when the width has never been
                            set before. That only occurs when mouting is
                            finished, and onWindowResize has been called and
                            this.width has been changed the first time after it
                            got set to null in the constructor. It is now time
                            to issue layout-ready events as the GridItems have
                            their sizes configured properly.

                            The reason for emitting the layout-ready events on
                            the next tick is to allow for the newly-emitted
                            updateWidth event (above) to have reached the
                            children GridItem-s and had their effect, so we're
                            sure that they have the final size before we emit
                            layout-ready (for this GridLayout) and
                            item-layout-ready (for the GridItem-s).

                            This way any client event handlers can reliably
                            invistigate stable sizes of GridItem-s.
                        */
                        this.$nextTick(() => {
                            this.$emit('layout-ready', self.layout);
                        });
                    }
                    this.updateHeight();
                });
            },
            layout: function () {
                this.layoutUpdate();
            },
            colNum: function (val) {
                this.eventBus.$emit("setColNum", val);
            },
            rowHeight: function() {
                this.eventBus.$emit("setRowHeight", this.rowHeight);
            },
            isDraggable: function() {
                this.eventBus.$emit("setDraggable", this.isDraggable);
            },
            isResizable: function() {
                this.eventBus.$emit("setResizable", this.isResizable);
            },
            isBounded: function() {
                this.eventBus.$emit("setBounded", this.isBounded);
            },
            transformScale: function() {
                this.eventBus.$emit("setTransformScale", this.transformScale);
            },
            responsive() {
                if (!this.responsive) {
                    this.$emit('update:layout', this.originalLayout);
                    this.eventBus.$emit("setColNum", this.colNum);
                }
                this.onWindowResize();
            },
            maxRows: function() {
                this.eventBus.$emit("setMaxRows", this.maxRows);
            },
            margin() {
                this.updateHeight();
            }
        },
        methods: {
            layoutUpdate() {
                if (this.layout !== undefined && this.originalLayout !== null) {
                    // Compare item ids, not lengths: a same-length swap still changes the set of items.
                    if (this.findDifference(this.layout, this.originalLayout).length > 0) {
                        const hasId = (list, i) => list.some(item => item.i === i);
                        // Keep surviving items as originally given, drop removed ones, append new ones.
                        this.originalLayout = this.originalLayout
                            .filter(item => hasId(this.layout, item.i))
                            .concat(this.layout.filter(item => !hasId(this.originalLayout, item.i)));

                        this.lastLayoutLength = this.layout.length;
                        this.initResponsiveFeatures();
                    }

                    compact(this.layout, this.verticalCompact);
                    this.eventBus.$emit("updateWidth", this.width);
                    this.updateHeight();

                    this.$emit('layout-updated',this.layout)
                }
            },
            updateHeight: function () {
                this.mergedStyle = {
                    height: this.containerHeight()
                };
            },
            onWindowResize: function () {
                if (this.$refs !== null && this.$refs.item !== null && this.$refs.item !== undefined) {
                    this.width = this.$refs.item.offsetWidth;
                }
                this.eventBus.$emit("resizeEvent");
            },
            containerHeight: function () {
                if (!this.autoSize) return;
                // console.log("bottom: " + bottom(this.layout))
                // console.log("rowHeight + margins: " + (this.rowHeight + this.margin[1]) + this.margin[1])
                const containerHeight =  bottom(this.layout) * (this.rowHeight + this.margin[1]) + this.margin[1] + 'px';
                return containerHeight;
            },
            dragEvent: function (eventName, id, x, y, h, w, onAccepted) {
                //console.log(eventName + " id=" + id + ", x=" + x + ", y=" + y);
                let l = getLayoutItem(this.layout, id);
                //GetLayoutItem sometimes returns null object
                if (l === undefined || l === null){
                    l = {x:0, y:0}
                }

                if (eventName === "dragstart" && !this.verticalCompact) {
                    this.positionsBeforeDrag = this.layout.reduce((result, {i, x, y}) => ({
                        ...result,
                        [i]: {x, y}
                    }), {});
                }

                if (eventName === "dragmove" || eventName === "dragstart") {
                    this.placeholder.i = id;
                    this.placeholder.x = l.x;
                    this.placeholder.y = l.y;
                    this.placeholder.w = w;
                    this.placeholder.h = h;
                    this.$nextTick(function() {
                        this.isDragging = true;
                    });
                    //this.$broadcast("updateWidth", this.width);
                    this.eventBus.$emit("updateWidth", this.width);
                } else {
                    this.$nextTick(function() {
                        this.isDragging = false;
                    });
                }

                // Stay in place when the move would push an item past maxRows.
                if (!this.fitsMaxRows(id, (layout, item) => this.moveAndCompact(layout, item, x, y))) {
                    x = l.x;
                    y = l.y;
                }

                // Move the element to the dragged location.
                this.layout = this.moveAndCompact(this.layout, l, x, y);

                // needed because vue can't detect changes on array element properties
                this.eventBus.$emit("compact");
                this.updateHeight();
                if (eventName === 'dragend') {
                    delete this.positionsBeforeDrag;
                    if (onAccepted) onAccepted(l);
                    this.$emit('layout-updated', this.layout);
                }
            },
            moveAndCompact(layout, l, x, y) {
                layout = moveElement(layout, l, x, y, true, this.preventCollision);

                if (this.restoreOnDrag) {
                    // Do not compact items more than in layout before drag
                    // Set moved item as static to avoid to compact it
                    l.static = true;
                    compact(layout, this.verticalCompact, this.positionsBeforeDrag);
                    l.static = false;
                } else {
                    compact(layout, this.verticalCompact);
                }
                return layout;
            },
            // Try a change on a copy of the layout: does every item stay within maxRows?
            // A layout that is already taller may keep its height, so its items can still be moved.
            fitsMaxRows(id, change) {
                if (this.maxRows === Infinity) return true;

                const copy = this.layout.map(l => ({ i: l.i, x: l.x, y: l.y, w: l.w, h: l.h, static: l.static }));
                const item = getLayoutItem(copy, id);
                if (!item) return true;

                change(copy, item);
                return bottom(copy) <= Math.max(this.maxRows, bottom(this.layout));
            },
            // Largest height, at the new width or else the current one, that pushes no item past maxRows.
            limitSizeToMaxRows(l, w, h, widthForHeight) {
                const fits = (cw, ch) => this.fitsMaxRows(l.i, (layout, item) => {
                    item.w = cw;
                    item.h = ch;
                    compact(layout, this.verticalCompact);
                });
                if (fits(w, h)) return { w, h };

                // A locked ratio must follow the pixel dimensions of the starting item.
                if (widthForHeight) {
                    // A previous pointer move may have reached this row at a wider, rounded size.
                    for (let ch = h - 1; ch >= l.h; ch--) {
                        const cw = widthForHeight(ch);
                        if (cw <= w && fits(cw, ch)) return { w: cw, h: ch };
                    }
                    return { w: l.w, h: l.h };
                }

                for (const cw of [w, l.w]) {
                    for (let ch = h; ch >= Math.min(h, l.h); ch--) {
                        if (fits(cw, ch)) return { w: cw, h: ch };
                    }
                }
                return { w: l.w, h: l.h };
            },
            resizeEvent: function (eventName, id, x, y, h, w, onAccepted, widthForHeight) {
                let l = getLayoutItem(this.layout, id);
                //GetLayoutItem sometimes return null object
                if (l === undefined || l === null){
                    l = {h:0, w:0}
                }

                if (this.preventCollision) {
                    const collidesAt = (cw, ch) => getAllCollisions(this.layout, { ...l, w: cw, h: ch }).filter(
                        layoutItem => layoutItem.i !== l.i
                    );
                    const collisions = collidesAt(w, h);

                    if (collisions.length === 0) {
                        l.w = w;
                        l.h = h;
                    } else {
                        // Largest size that fits: blockers to the right limit the width, blockers below limit the height.
                        let leastX = Infinity,
                            leastY = Infinity;
                        collisions.forEach(layoutItem => {
                            if (layoutItem.x > l.x) leastX = Math.min(leastX, layoutItem.x);
                            if (layoutItem.y > l.y) leastY = Math.min(leastY, layoutItem.y);
                        });
                        const clampedW = Number.isFinite(leastX) ? leastX - l.x : w;
                        const clampedH = Number.isFinite(leastY) ? leastY - l.y : h;

                        // Clamp one axis when that's enough (keeping width first), else both; take the largest fit.
                        let best = null;
                        [[w, clampedH], [clampedW, h], [clampedW, clampedH]].forEach(([cw, ch]) => {
                            if (collidesAt(cw, ch).length === 0 && (!best || cw * ch > best.w * best.h)) {
                                best = { w: cw, h: ch };
                            }
                        });
                        // No fit (only possible if the layout already overlapped): keep the current size.
                        if (best) {
                            l.w = best.w;
                            l.h = best.h;
                        }
                    }
                } else {
                    const size = this.limitSizeToMaxRows(l, w, h, widthForHeight);
                    l.w = size.w;
                    l.h = size.h;
                }

                if (eventName === "resizestart" || eventName === "resizemove") {
                    this.placeholder.i = id;
                    this.placeholder.x = x;
                    this.placeholder.y = y;
                    this.placeholder.w = l.w;
                    this.placeholder.h = l.h;
                    this.$nextTick(function() {
                        this.isDragging = true;
                    });
                    //this.$broadcast("updateWidth", this.width);
                    this.eventBus.$emit("updateWidth", this.width);

                } else {
                    this.$nextTick(function() {
                        this.isDragging = false;
                    });
                }

                if (this.responsive) this.responsiveGridLayout();

                compact(this.layout, this.verticalCompact);
                this.eventBus.$emit("compact");
                this.updateHeight();

                if (eventName === 'resizeend') {
                    if (onAccepted) onAccepted(getLayoutItem(this.layout, id) || l);
                    this.$emit('layout-updated', this.layout);
                }
            },

            // finds or generates new layouts for set breakpoints
            responsiveGridLayout(){
                let newBreakpoint = getBreakpointFromWidth(this.breakpoints, this.width);
                let newCols = getColsFromBreakpoint(newBreakpoint, this.cols);

                // save actual layout in layouts
                if(this.lastBreakpoint != null && !this.layouts[this.lastBreakpoint])
                    this.layouts[this.lastBreakpoint] = cloneLayout(this.layout);

                // Find or generate a new layout.
                let layout = findOrGenerateResponsiveLayout(
                    this.originalLayout,
                    this.layouts,
                    this.breakpoints,
                    newBreakpoint,
                    this.lastBreakpoint,
                    newCols,
                    this.verticalCompact
                );

                // Store the new layout.
                this.layouts[newBreakpoint] = layout;

                if (this.lastBreakpoint !== newBreakpoint) {
                    this.$emit('breakpoint-changed', newBreakpoint, layout);
                }

                // new prop sync
                this.$emit('update:layout', layout);

                this.lastBreakpoint = newBreakpoint;
                this.eventBus.$emit("setColNum", getColsFromBreakpoint(newBreakpoint, this.cols));
            },

            // clear all responsive layouts
            initResponsiveFeatures(){
                // clear layouts
                this.layouts = Object.assign({}, this.responsiveLayouts);
            },

            // find difference in layouts
            findDifference(layout, originalLayout){

                //Find values that are in result1 but not in result2
                let uniqueResultOne = layout.filter(function(obj) {
                    return !originalLayout.some(function(obj2) {
                        return obj.i === obj2.i;
                    });
                });

                //Find values that are in result2 but not in result1
                let uniqueResultTwo = originalLayout.filter(function(obj) {
                    return !layout.some(function(obj2) {
                        return obj.i === obj2.i;
                    });
                });

                //Combine the two arrays of unique entries#
                return uniqueResultOne.concat(uniqueResultTwo);
            }
        },
    }
</script>
