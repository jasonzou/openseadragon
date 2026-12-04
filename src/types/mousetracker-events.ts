/*
 * The MouseTracker options and the payloads of its handlers. Types only:
 * nothing here exists at runtime.
 */
import type { EventHandler } from "../eventsource";
import type { GesturePoint, MouseTracker } from "../mousetracker";
import type { Point } from "../point";

export interface MouseTrackerOptions {
    element: Element | string;
    startDisabled?: boolean;
    clickTimeThreshold?: number;
    clickDistThreshold?: number;
    dblClickTimeThreshold?: number;
    dblClickDistThreshold?: number;
    stopDelay?: number;
    userData?: unknown;
    cooperativeGestureHandling?: boolean;

    preProcessEventHandler?: EventHandler<PreProcessMouseTrackerEvent>;
    keyDownHandler?: EventHandler<KeyMouseTrackerEvent>;
    keyUpHandler?: EventHandler<KeyMouseTrackerEvent>;
    keyHandler?: EventHandler<KeyMouseTrackerEvent>;
    focusHandler?: EventHandler<MouseTrackerEvent<FocusEvent>>;
    blurHandler?: EventHandler<MouseTrackerEvent<FocusEvent>>;
    contextMenuHandler?: EventHandler<ContextMenuMouseTrackerEvent>;
    scrollHandler?: EventHandler<ScrollMouseTrackerEvent>;
    enterHandler?: EventHandler<EnterLeaveMouseTrackerEvent>;
    /** @deprecated use leaveHandler instead */
    exitHandler?: EventHandler<EnterLeaveMouseTrackerEvent>;
    leaveHandler?: EventHandler<EnterLeaveMouseTrackerEvent>;
    overHandler?: EventHandler<EnterLeaveMouseTrackerEvent>;
    outHandler?: EventHandler<EnterLeaveMouseTrackerEvent>;
    pressHandler?: EventHandler<PointerMouseTrackerEvent>;
    releaseHandler?: EventHandler<ReleaseMouseTrackerEvent>;
    nonPrimaryPressHandler?: EventHandler<NonPrimaryPressMouseTrackerEvent>;
    nonPrimaryReleaseHandler?: EventHandler<NonPrimaryPressMouseTrackerEvent>;
    moveHandler?: EventHandler<PointerMouseTrackerEvent>;
    clickHandler?: EventHandler<ClickMouseTrackerEvent>;
    dblClickHandler?: EventHandler<DblClickMouseTrackerEvent>;
    dragHandler?: EventHandler<DragMouseTrackerEvent>;
    dragEndHandler?: EventHandler<DragEndMouseTrackerEvent>;
    pinchHandler?: EventHandler<PinchMouseTrackerEvent>;
    stopHandler?: EventHandler<StopMouseTrackerEvent>;
}

export interface MouseTrackerEvent<T> {
    eventSource: MouseTracker;
    originalEvent: T;
    userData: unknown;
}

export interface PreProcessMouseTrackerEvent extends MouseTrackerEvent<
    KeyboardEvent |
    FocusEvent |
    WheelEvent |
    SimulatedWheelEvent |
    MouseEvent |
    TouchEvent |
    PointerEvent
> {
    eventPhase: EventPhase;
    eventType:
        "keydown" |
        "keyup" |
        "keypress" |
        "focus" |
        "blur" |
        "contextmenu" |
        "gotpointercapture" |
        "lostpointercapture" |
        "pointerenter" |
        "pointerleave" |
        "pointerover" |
        "pointerout" |
        "pointerdown" |
        "pointerup" |
        "pointermove" |
        "pointercancel" |
        "wheel" |
        "click" |
        "dblclick";
    pointerType: string;
    isEmulated: boolean;
    isStoppable: boolean;
    isCancelable: boolean;
    defaultPrevented: boolean;
    preventDefault: boolean;
    preventGesture: boolean;
    stopPropagation: boolean;
    stopImmediatePropagation: boolean;
    shouldCapture: boolean;
    shouldReleaseCapture: boolean;
}

export interface KeyMouseTrackerEvent extends MouseTrackerEvent<KeyboardEvent> {
    keyCode: number;
    ctrl: boolean;
    shift: boolean;
    alt: boolean;
    meta: boolean;
    preventDefault: boolean;
}

export interface ContextMenuMouseTrackerEvent extends MouseTrackerEvent<
    MouseEvent | PointerEvent
> {
    position: Point;
    preventDefault: boolean;
}

export interface SimulatedWheelEvent {
    target: EventTarget;
    type: "wheel";
    shiftKey: boolean;
    clientX: number;
    clientY: number;
    pageX: number;
    pageY: number;
    deltaMode: WheelDeltaMode;
    deltaX: number;
    deltaY: number;
    deltaZ: number;
}

export interface ScrollMouseTrackerEvent extends MouseTrackerEvent<
    WheelEvent | SimulatedWheelEvent
> {
    pointerType: "mouse";
    position: Point;
    scroll: number;
    shift: boolean;
    isTouchEvent: false;
    preventDefault: boolean;
}

export interface StopMouseTrackerEvent extends MouseTrackerEvent<
    MouseEvent | PointerEvent
> {
    pointerType: "mouse";
    position: Point;
    /** Combination of bit flags 0: none, 1: primary (or touch contact), 2: secondary, 4: aux (often middle), 8: X1 (often back), 16: X2 (often forward), 32: pen eraser. */
    buttons: number;
    /** @deprecated Use `pointerType` and/or `originalEvent` instead */
    isTouchEvent: false;
}

export interface PointerMouseTrackerEvent extends MouseTrackerEvent<
    MouseEvent | TouchEvent | PointerEvent
> {
    pointerType: PointerType;
    position: Point;
    /** Combination of bit flags 0: none, 1: primary (or touch contact), 2: secondary, 4: aux (often middle), 8: X1 (often back), 16: X2 (often forward), 32: pen eraser */
    buttons: number;
    /** @deprecated Use `pointerType` and/or `originalEvent` instead */
    isTouchEvent: boolean;
}

export interface EnterLeaveMouseTrackerEvent extends PointerMouseTrackerEvent {
    pointers: number;
    insideElementPressed: boolean;
    buttonDownAny: boolean;
}

export interface ReleaseMouseTrackerEvent extends PointerMouseTrackerEvent {
    insideElementPressed: boolean;
    insideElementReleased: boolean;
}

export interface NonPrimaryPressMouseTrackerEvent extends PointerMouseTrackerEvent {
    /** -1: none, 0: primary/left, 1: aux/middle, 2: secondary/right, 3: X1/back, 4: X2/forward, 5: pen eraser */
    button: number;
}

export interface ClickMouseTrackerEvent extends MouseTrackerEvent<
    MouseEvent | TouchEvent | PointerEvent
> {
    pointerType: PointerType;
    position: Point;
    quick: boolean;
    shift: boolean;
    originalTarget: Element;
    /** @deprecated Use `pointerType` and/or `originalEvent` instead */
    isTouchEvent: boolean;
}

export interface DblClickMouseTrackerEvent extends MouseTrackerEvent<
    MouseEvent | TouchEvent | PointerEvent
> {
    pointerType: PointerType;
    position: Point;
    shift: boolean;
    /** @deprecated Use `pointerType` and/or `originalEvent` instead */
    isTouchEvent: boolean;
}

export interface DragMouseTrackerEvent extends MouseTrackerEvent<
    MouseEvent | TouchEvent | PointerEvent
> {
    pointerType: PointerType;
    position: Point;
    /** Combination of bit flags 0: none, 1: primary (or touch contact), 2: secondary, 4: aux (often middle), 8: X1 (often back), 16: X2 (often forward), 32: pen eraser */
    buttons: number;
    delta: Point;
    speed: number;
    direction: number;
    shift: boolean;
    /** @deprecated Use `pointerType` and/or `originalEvent` instead */
    isTouchEvent: boolean;
}

export interface DragEndMouseTrackerEvent extends MouseTrackerEvent<
    MouseEvent | TouchEvent | PointerEvent
> {
    pointerType: PointerType;
    position: Point;
    speed: number;
    direction: number;
    shift: boolean;
    /** @deprecated Use `pointerType` and/or `originalEvent` instead */
    isTouchEvent: boolean;
}

export interface PinchMouseTrackerEvent extends MouseTrackerEvent<
    MouseEvent | TouchEvent | PointerEvent
> {
    pointerType: PointerType;
    gesturePoints: GesturePoint[];
    lastCenter: Point;
    center: Point;
    lastDistance: number;
    distance: number;
    shift: boolean;
}

export type PointerType = "mouse" | "touch" | "pen";

/** 0=NONE, 1=CAPTURING_PHASE, 2=AT_TARGET, 2=BUBBLING_PHASE */
export type EventPhase = 0 | 1 | 2 | 3;

/** 0=DOM_DELTA_PIXEL, 1=DOM_DELTA_LINE, 2=DOM_DELTA_PAGE */
export type WheelDeltaMode = 0 | 1 | 2;
