/*
 * The events that Viewer, World, TiledImage, TileSource and Button raise:
 * one event map per class (`addHandler` names and payloads) and the payload
 * interfaces. Types only: nothing here exists at runtime.
 */
import type { Button } from "../button";
import type { CanvasDrawer } from "../canvasdrawer";
import type { DrawerBase } from "../drawerbase";
import type { EventSource } from "../eventsource";
import type { GesturePoint, MouseTracker } from "../mousetracker";
import type { Placement } from "../placement";
import type { Point } from "../point";
import type { Rect } from "../rectangle";
import type { Tile } from "../tile";
import type { TiledImage } from "../tiledimage";
import type { TileSource } from "../tilesource";
import type { PointerType } from "./mousetracker-events";
import type { Viewer } from "../viewer";
import type { WebGLDrawer } from "../webgldrawer";
import type { World } from "../world";

export interface ButtonEventMap {
    blur: ButtonEvent<FocusEvent>;
    click: ButtonEvent<
        MouseEvent | TouchEvent | PointerEvent | KeyboardEvent
    >;
    enter: ButtonEvent<MouseEvent | TouchEvent | PointerEvent>;
    exit: ButtonEvent<MouseEvent | TouchEvent | PointerEvent>;
    focus: ButtonEvent<FocusEvent>;
    press: ButtonEvent<MouseEvent | TouchEvent | PointerEvent>;
    release: ButtonEvent<
        MouseEvent | TouchEvent | PointerEvent | KeyboardEvent
    >;
}

export interface TiledImageEventMap {
    "bounds-change": TiledImageEvent;
    "clip-change": TiledImageEvent;
    "composite-operation-change": CompositeOperationChangeTiledImageEvent;
    "fully-loaded-change": FullyLoadedChangeTiledImageEvent;
    "opacity-change": OpacityChangeTiledImageEvent;
}

export interface TileSourceEventMap {
    "open-failed": OpenFailedTileSourceEvent;
    ready: ReadyTileSourceEvent;
}

export interface ViewerEventMap {
    "add-item-failed": AddItemFailedEvent;
    "add-overlay": AddOverlayEvent;
    "after-resize": AfterResizeEvent;
    animation: ViewerEvent;
    "animation-finish": ViewerEvent;
    "animation-start": ViewerEvent;
    "before-destroy": ViewerEvent;
    "canvas-blur": CanvasTrackerEvent;
    "canvas-click": CanvasClickEvent;
    "canvas-contextmenu": CanvasContextMenuEvent;
    "canvas-cooperative-gesture": CanvasCooperativeGestureEvent;
    "canvas-double-click": CanvasDoubleClickEvent;
    "canvas-drag": CanvasDragEvent;
    "canvas-drag-end": Omit<CanvasDragEvent, "delta">;
    "canvas-enter": CanvasEnterExitEvent;
    "canvas-exit": CanvasEnterExitEvent;
    "canvas-focus": CanvasTrackerEvent;
    "canvas-key": CanvasKeyEvent;
    "canvas-key-press": CanvasOriginalKeyEvent;
    "canvas-nonprimary-press": CanvasNonPrimaryButtonEvent;
    "canvas-nonprimary-release": CanvasNonPrimaryButtonEvent;
    "canvas-pinch": CanvasPinchEvent;
    "canvas-press": CanvasPressEvent;
    "canvas-release": CanvasReleaseEvent;
    "canvas-scroll": CanvasScrollEvent;
    "clear-overlay": ViewerEvent;
    close: ViewerEvent;
    constrain: ConstrainEvent;
    "container-enter": ContainerEvent;
    "container-exit": ContainerEvent;
    "controls-enabled": ControlsEnabledEvent;
    "controls-fade": ControlsFadeEvent;
    destroy: ViewerEvent;
    "drawer-error": DrawerErrorEvent;
    flip: FlipEvent;
    "full-page": FullPageEvent;
    "full-screen": FullScreenEvent;
    "fully-loaded-change": FullyLoadedChangeEvent;
    home: HomeEvent;
    "job-queue-full": JobQueueFullEvent;
    "keyboard-enabled": KeyboardEnabledEvent;
    "mouse-enabled": MouseEnabledEvent;
    "navigator-click": NavigatorClickEvent;
    "navigator-drag": NavigatorDragEvent;
    "navigator-scroll": NavigatorScrollEvent;
    open: OpenEvent;
    "open-failed": OpenFailedEvent;
    page: PageEvent;
    pan: PanEvent;
    "pre-full-page": PreFullPageEvent;
    "pre-full-screen": PreFullScreenEvent;
    "remove-overlay": RemoveOverlayEvent;
    "reset-size": ResetSizeEvent;
    resize: ResizeEvent;
    rotate: RotateEvent;
    "tile-drawing": TileDrawingEvent;
    "tile-drawn": TileEvent;
    "tile-invalidated": TileInvalidatedEvent;
    "tile-load-failed": TileLoadFailedEvent;
    "tile-loaded": TileLoadedEvent;
    "tile-unloaded": TileUnloadedEvent;
    "tiled-image-drawn": TiledImageDrawnEvent;
    "update-level": UpdateLevelEvent;
    "update-overlay": UpdateOverlayEvent;
    "update-tile": TileEvent;
    "update-viewport": ViewerEvent;
    "viewport-change": ViewerEvent;
    visible: VisibleEvent;
    "webgl-context-recovered": WebGLContextRecoveredEvent;
    "webgl-context-recovery-failed": WebGLContextRecoveryFailedEvent;
    zoom: ZoomEvent;
}

export interface WorldEventMap {
    "add-item": AddItemWorldEvent;
    "item-index-change": ItemIndexChangeWorldEvent;
    "metrics-change": WorldEvent;
    "remove-item": RemoveItemWorldEvent;
}

export interface OSDEvent<T extends EventSource> {
    eventSource: T;
    userData: unknown;
    stopPropagation?: boolean | (() => boolean);
}

export interface ButtonEvent<T extends UIEvent> extends OSDEvent<Button> {
    originalEvent: T;
}

// eslint-disable-next-line @typescript-eslint/no-empty-object-type -- an interface, so that users can merge members into it
export interface TiledImageEvent extends OSDEvent<TiledImage> {}

export interface CompositeOperationChangeTiledImageEvent extends TiledImageEvent {
    compositeOperation: string;
}

export interface FullyLoadedChangeTiledImageEvent extends TiledImageEvent {
    fullyLoaded: boolean;
}

export interface OpacityChangeTiledImageEvent extends TiledImageEvent {
    opacity: number;
}

// eslint-disable-next-line @typescript-eslint/no-empty-object-type -- an interface, so that users can merge members into it
export interface TileSourceEvent extends OSDEvent<TileSource> {}

export interface OpenFailedTileSourceEvent extends TileSourceEvent {
    message: string;
    source: string;
    postData?: string;
    status?: number;
}

export interface ReadyTileSourceEvent extends TileSourceEvent {
    tileSource: TileSource;
}

// eslint-disable-next-line @typescript-eslint/no-empty-object-type -- an interface, so that users can merge members into it
export interface ViewerEvent extends OSDEvent<Viewer> {}

export interface AddItemFailedEvent extends ViewerEvent {
    message: string;
    source: string;
    options: object;
}

export interface AddOverlayEvent extends ViewerEvent {
    element: HTMLElement;
    location: Point | Rect;
    placement: Placement;
}

export interface AfterResizeEvent extends ViewerEvent {
    newContainerSize: Point;
    maintain: boolean;
}

export interface CanvasOriginalEvent extends ViewerEvent {
    originalEvent: Event;
}

export interface CanvasOriginalKeyEvent extends ViewerEvent {
    originalEvent: KeyboardEvent;
}

export interface CanvasOriginalPointerEvent extends ViewerEvent {
    originalEvent: MouseEvent | PointerEvent | TouchEvent;
}

export interface CanvasTrackerEvent extends CanvasOriginalEvent {
    tracker: MouseTracker;
}

export interface CanvasEvent extends CanvasTrackerEvent {
    position: Point;
}

export interface CanvasClickEvent extends CanvasEvent {
    quick: boolean;
    shift: boolean;
    originalTarget: HTMLElement;
    preventDefaultAction: boolean;
}

export interface CanvasContextMenuEvent extends CanvasEvent {
    preventDefault: boolean;
}

export interface CanvasCooperativeGestureEvent extends CanvasEvent {
    pointerType: PointerType;
    gesture: "drag" | "scroll";
    message: string;
    preventDefaultAction: boolean;
}

export interface CanvasDoubleClickEvent extends CanvasEvent {
    shift: boolean;
    preventDefaultAction: boolean;
}

export interface CanvasDragEvent extends CanvasEvent {
    pointerType: PointerType;
    delta: Point;
    speed: number;
    direction: number;
    shift: boolean;
    preventDefaultAction: boolean;
}

export interface CanvasEnterExitEvent extends CanvasEvent {
    pointerType: PointerType;
    buttons: number;
    pointers: number;
    insideElementPressed: boolean;
    /**
     * @deprecated Use `buttons` instead
     */
    buttonDownAny: boolean;
}

export interface CanvasKeyEvent extends CanvasOriginalKeyEvent {
    preventDefaultAction: boolean;
    preventVerticalPan: boolean;
    preventHorizontalPan: boolean;
}

export interface CanvasNonPrimaryButtonEvent extends CanvasEvent {
    pointerType: PointerType;
    button: number;
    buttons: number;
    originalEvent: MouseEvent | PointerEvent;
}

export interface CanvasPinchEvent extends CanvasTrackerEvent {
    pointerType: PointerType;
    gesturePoints: GesturePoint[];
    lastCenter: Point;
    center: Point;
    lastDistance: number;
    distance: number;
    shift: boolean;
    preventDefaultPanAction: boolean;
    preventDefaultZoomAction: boolean;
    preventDefaultRotateAction: boolean;
}

export interface CanvasPressEvent extends CanvasEvent {
    pointerType: PointerType;
}

export interface CanvasReleaseEvent extends CanvasPressEvent {
    insideElementPressed: boolean;
    insideElementReleased: boolean;
}

export interface CanvasScrollEvent extends CanvasEvent {
    scroll: number;
    shift: boolean;
    preventDefaultAction: boolean;
    preventDefault: boolean;
}

export interface ConstrainEvent extends ViewerEvent {
    immediately: boolean;
}

export interface ContainerEvent extends ViewerEvent {
    tracker: MouseTracker;
    pointerType: PointerType;
    position: Point;
    buttons: number;
    pointers: number;
    insideElementPressed: boolean;
    /**
     * @deprecated Use `buttons` instead
     */
    buttonDownAny: boolean;
    originalEvent: MouseEvent | PointerEvent | TouchEvent;
}

export interface ControlsEnabledEvent extends ViewerEvent {
    enabled: boolean;
}

export interface ControlsFadeEvent extends ViewerEvent {
    opacity: number;
}

export interface DrawerErrorEvent extends ViewerEvent {
    tiledImage: TiledImage;
    drawer: DrawerBase;
    error: string;
}

export interface FlipEvent extends ViewerEvent {
    flipped: boolean;
}

export interface FullPageEvent extends ViewerEvent {
    fullPage: boolean;
}

export interface FullScreenEvent extends ViewerEvent {
    fullScreen: boolean;
}

export interface FullyLoadedChangeEvent extends ViewerEvent {
    fullyLoaded: boolean;
}

export interface HomeEvent extends ViewerEvent {
    immediately: boolean;
}

export interface KeyboardEnabledEvent extends ViewerEvent {
    enabled: boolean;
}

export interface MouseEnabledEvent extends ViewerEvent {
    enabled: boolean;
}

export interface NavigatorEvent extends ViewerEvent {
    tracker: MouseTracker;
    position: Point;
    shift: boolean;
    originalEvent: MouseEvent | PointerEvent | TouchEvent;
}

export interface NavigatorClickEvent extends NavigatorEvent {
    quick: boolean;
    preventDefaultAction: boolean;
}

export interface NavigatorDragEvent extends NavigatorEvent {
    delta: Point;
    speed: number;
    direction: number;
    preventDefaultAction: boolean;
}

export interface NavigatorScrollEvent extends NavigatorEvent {
    scroll: number;
    preventDefault: boolean;
}

export interface OpenEvent extends ViewerEvent {
    source: TileSource;
}

export interface OpenFailedEvent extends OpenEvent {
    message: string;
    status?: number;
}

export interface PageEvent extends ViewerEvent {
    page: number;
}

export interface PanEvent extends ViewerEvent {
    center: Point;
    immediately: boolean;
}

export interface PreFullPageEvent extends ViewerEvent {
    fullPage: boolean;
    preventDefaultAction: boolean;
}

export interface PreFullScreenEvent extends ViewerEvent {
    fullScreen: boolean;
    preventDefaultAction: boolean;
}

export interface RemoveOverlayEvent extends ViewerEvent {
    element: HTMLElement;
}

export interface ResetSizeEvent extends ViewerEvent {
    contentSize: Point;
    contentBounds: Rect;
    homeBounds: Rect;
    contentFactor: number;
}

export interface ResizeEvent extends ViewerEvent {
    newContainerSize: Point;
    maintain: boolean;
}

export interface RotateEvent extends ViewerEvent {
    degrees: number;
    immediately: boolean;
    pivot: Point;
}

export interface TileEvent extends ViewerEvent {
    tile: Tile;
    tiledImage: TiledImage;
}

export interface JobQueueFullEvent extends TileEvent {
    time: number;
}

export interface TileDrawingEvent extends TileEvent {
    context: CanvasRenderingContext2D;
    rendered: CanvasRenderingContext2D;
}

export interface TiledImageDrawnEvent extends ViewerEvent {
    tiledImage: TiledImage;
    tiles: Tile[];
}

export interface TileInvalidatedEvent extends TileEvent {
    outdated: () => Promise<boolean>;
    getData: (type: string) => Promise<any>;
    setData: (data: any, type: string) => Promise<undefined>;
    resetData: () => void;
}

export interface TileLoadFailedEvent extends TileEvent {
    time: number;
    message: string;
    tileRequest: XMLHttpRequest;
    tries: number;
    maxReached: boolean;
}

export interface TileLoadedEvent extends TileEvent {
    tileRequest: XMLHttpRequest;
    promise: Promise<unknown>;
}

export interface TileUnloadedEvent extends TileEvent {
    destroyed: boolean;
}

export interface UpdateLevelEvent extends ViewerEvent {
    tiledImage: TiledImage;
    havedrawn: object;
    level: object;
    opacity: object;
    visibility: object;
    drawArea: Rect;
    /**
     * @deprecated use `drawArea` instead
     */
    topleft: object;
    /**
     * @deprecated use `drawArea` instead
     */
    bottomright: object;
    currenttime: object;
    best: object;
}

export interface UpdateOverlayEvent extends ViewerEvent {
    element: HTMLElement;
    location: Point | Rect;
    placement: Placement;
}

export interface VisibleEvent extends ViewerEvent {
    visible: boolean;
}

export interface ZoomEvent extends ViewerEvent {
    zoom: number;
    refPoint: Point;
    immediately: boolean;
}

export interface WebGLContextRecoveredEvent extends ViewerEvent {
    drawer: WebGLDrawer; // Same instance, context recreated
    error: Error;
}

export interface WebGLContextRecoveryFailedEvent extends ViewerEvent {
    drawer: WebGLDrawer;
    canvasDrawer: CanvasDrawer | null;
    error: Error;
}

// eslint-disable-next-line @typescript-eslint/no-empty-object-type -- an interface, so that users can merge members into it
export interface WorldEvent extends OSDEvent<World> {}

export interface AddItemWorldEvent extends WorldEvent {
    item: TiledImage;
}

export interface ItemIndexChangeWorldEvent extends WorldEvent {
    item: TiledImage;
    previousIndex: number;
    newIndex: number;
}

export interface RemoveItemWorldEvent extends WorldEvent {
    item: TiledImage;
}
