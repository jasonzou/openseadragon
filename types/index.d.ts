// The published namespace, generated from the sources in src/ by
// scripts/build-types.mjs (`npm run types:aliases`); do not edit.
//
// One alias per export (`var X: typeof TS$X;` for a value, `type X = TS$X;`
// for a type, both for a class or an enum object), for every module that
// src/index.ts lists, every src/util/ module that src/openseadragon.ts
// imports and every src/types/ module; `@internal` exports are left out.
// The TypeScript sources see the namespace through these aliases
// (src/internal/namespace.d.ts); building the published types replaces each
// source's aliases with its generated declarations.
import { Mat3 as TS$Mat3 } from "../src/matrix3";
import { FullScreenApi as TS$FullScreenApi, fullScreenApi as TS$fullScreenApi, supportsFullScreen as TS$supportsFullScreen, isFullScreen as TS$isFullScreen, getFullScreenElement as TS$getFullScreenElement, requestFullScreen as TS$requestFullScreen, exitFullScreen as TS$exitFullScreen, cancelFullScreen as TS$cancelFullScreen, fullScreenEventName as TS$fullScreenEventName, fullScreenErrorEventName as TS$fullScreenErrorEventName } from "../src/fullscreen";
import { WasmModuleStatus as TS$WasmModuleStatus, WasmStatus as TS$WasmStatus, WasmMode as TS$WasmMode, wasmStatus as TS$wasmStatus } from "../src/wasm/loader";
import { EventHandler as TS$EventHandler, AsyncEventHandler as TS$AsyncEventHandler, EventSource as TS$EventSource } from "../src/eventsource";
import { GesturePoint as TS$GesturePoint, GesturePointList as TS$GesturePointList, MouseTracker as TS$MouseTracker } from "../src/mousetracker";
import { ControlAnchor as TS$ControlAnchor, TControlOptions as TS$TControlOptions, Control as TS$Control } from "../src/control";
import { ControlDockCorners as TS$ControlDockCorners, ControlDockControls as TS$ControlDockControls, ControlDockOptions as TS$ControlDockOptions, ControlDock as TS$ControlDock } from "../src/controldock";
import { PlacementProperties as TS$PlacementProperties, Placement as TS$Placement } from "../src/placement";
import { RequestDrawerOptions as TS$RequestDrawerOptions, Viewer as TS$Viewer } from "../src/viewer";
import { NavigatorOptions as TS$NavigatorOptions, Navigator as TS$Navigator } from "../src/navigator";
import { getString as TS$getString, setString as TS$setString } from "../src/strings";
import { Point as TS$Point } from "../src/point";
import { TileSourceOptions as TS$TileSourceOptions, ConfigureOptions as TS$ConfigureOptions, TileSource as TS$TileSource } from "../src/tilesource";
import { IDziTileSourceOptions as TS$IDziTileSourceOptions, DziTileSource as TS$DziTileSource } from "../src/dzitilesource";
import { IIIFTileSourceOptions as TS$IIIFTileSourceOptions, IIIFTileSource as TS$IIIFTileSource } from "../src/iiiftilesource";
import { IIPTileSourceOptions as TS$IIPTileSourceOptions, IIPTileSource as TS$IIPTileSource } from "../src/iiptilesource";
import { IrisTileSourceOptions as TS$IrisTileSourceOptions, IrisTileSource as TS$IrisTileSource } from "../src/iristilesource";
import { OsmTileSourceOptions as TS$OsmTileSourceOptions, OsmTileSource as TS$OsmTileSource } from "../src/osmtilesource";
import { TmsTileSourceOptions as TS$TmsTileSourceOptions, TmsTileSource as TS$TmsTileSource } from "../src/tmstilesource";
import { ZoomifyTileSourceOptions as TS$ZoomifyTileSourceOptions, ZoomifyTileSource as TS$ZoomifyTileSource } from "../src/zoomifytilesource";
import { LegacyTileSourceLevel as TS$LegacyTileSourceLevel, LegacyTileSource as TS$LegacyTileSource } from "../src/legacytilesource";
import { ImageTileSourceOptions as TS$ImageTileSourceOptions, ImageTileSource as TS$ImageTileSource } from "../src/imagetilesource";
import { TileSourceCollection as TS$TileSourceCollection } from "../src/tilesourcecollection";
import { PriorityQueue as TS$PriorityQueue } from "../src/priorityqueue";
import { TypeConverter as TS$TypeConverter, TypeDestructor as TS$TypeDestructor, ConversionStep as TS$ConversionStep, DataTypeConverter as TS$DataTypeConverter, converter as TS$converter } from "../src/datatypeconverter";
import { RawPixels as TS$RawPixels, RawPixelsWindow as TS$RawPixelsWindow, ImageOps as TS$ImageOps } from "../src/imageops";
import { ButtonState as TS$ButtonState, ButtonOptions as TS$ButtonOptions, Button as TS$Button } from "../src/button";
import { ButtonGroupOptions as TS$ButtonGroupOptions, ButtonGroup as TS$ButtonGroup } from "../src/buttongroup";
import { Rect as TS$Rect } from "../src/rectangle";
import { ReferenceStripOptions as TS$ReferenceStripOptions, ReferenceStrip as TS$ReferenceStrip } from "../src/referencestrip";
import { DisplayRect as TS$DisplayRect } from "../src/displayrectangle";
import { TSpringObj as TS$TSpringObj, Spring as TS$Spring } from "../src/spring";
import { TImageJobOptions as TS$TImageJobOptions, ImageJobOptions as TS$ImageJobOptions, BatchImageJobOptions as TS$BatchImageJobOptions, ImageLoaderOptions as TS$ImageLoaderOptions, ImageJob as TS$ImageJob, BatchImageJob as TS$BatchImageJob, ImageLoader as TS$ImageLoader } from "../src/imageloader";
import { Tile as TS$Tile } from "../src/tile";
import { OverlayPlacement as TS$OverlayPlacement, OverlayRotationMode as TS$OverlayRotationMode, OnDrawCallback as TS$OnDrawCallback, OverlayOptions as TS$OverlayOptions, Overlay as TS$Overlay } from "../src/overlay";
import { BaseDrawerOptions as TS$BaseDrawerOptions, DrawerConstructorParameters as TS$DrawerConstructorParameters, DrawerBase as TS$DrawerBase } from "../src/drawerbase";
import { HTMLDrawer as TS$HTMLDrawer } from "../src/htmldrawer";
import { CanvasDrawer as TS$CanvasDrawer } from "../src/canvasdrawer";
import { WebGLDrawerOptions as TS$WebGLDrawerOptions, WebGLDrawer as TS$WebGLDrawer } from "../src/webgldrawer";
import { ViewportMargins as TS$ViewportMargins, ConstrainedRect as TS$ConstrainedRect, ViewportOptions as TS$ViewportOptions, Viewport as TS$Viewport } from "../src/viewport";
import { DrawTileInfo as TS$DrawTileInfo, TiledImageInitOptions as TS$TiledImageInitOptions, TiledImage as TS$TiledImage } from "../src/tiledimage";
import { CacheRecord as TS$CacheRecord, InternalCacheRecord as TS$InternalCacheRecord, TileCacheOptions as TS$TileCacheOptions, CacheTileOptions as TS$CacheTileOptions, TileCache as TS$TileCache } from "../src/tilecache";
import { WorldArrangeOptions as TS$WorldArrangeOptions, World as TS$World } from "../src/world";
import { isFunction as TS$isFunction, isArray as TS$isArray, isWindow as TS$isWindow, type as TS$type, isPlainObject as TS$isPlainObject, isEmptyObject as TS$isEmptyObject, freezeObject as TS$freezeObject, extend as TS$extend } from "../src/util/types";
import { isCanvasTainted as TS$isCanvasTainted, getCurrentPixelDensityRatio as TS$getCurrentPixelDensityRatio } from "../src/util/support";
import { DEFAULT_SETTINGS as TS$DEFAULT_SETTINGS } from "../src/util/settings";
import { BROWSERS as TS$BROWSERS, SUBPIXEL_ROUNDING_OCCURRENCES as TS$SUBPIXEL_ROUNDING_OCCURRENCES } from "../src/util/enums";
import { delegate as TS$delegate, getViewer as TS$getViewer, getElement as TS$getElement, getElementPosition as TS$getElementPosition, getElementOffset as TS$getElementOffset, getElementSize as TS$getElementSize, getElementStyle as TS$getElementStyle, getCssPropertyWithVendorPrefix as TS$getCssPropertyWithVendorPrefix, capitalizeFirstLetter as TS$capitalizeFirstLetter, positiveModulo as TS$positiveModulo, pointInElement as TS$pointInElement, MousePositionEvent as TS$MousePositionEvent, getMousePosition as TS$getMousePosition, getPageScroll as TS$getPageScroll, setPageScroll as TS$setPageScroll, getWindowSize as TS$getWindowSize, makeCenteredNode as TS$makeCenteredNode, makeNeutralElement as TS$makeNeutralElement, makeTransparentImage as TS$makeTransparentImage, setElementOpacity as TS$setElementOpacity, setElementTouchAction as TS$setElementTouchAction, setElementTouchActionNone as TS$setElementTouchActionNone, setElementPointerEvents as TS$setElementPointerEvents, setElementPointerEventsNone as TS$setElementPointerEventsNone, addClass as TS$addClass, removeClass as TS$removeClass } from "../src/util/dom";
import { EventListenerOptionsArgument as TS$EventListenerOptionsArgument, normalizeEventListenerOptions as TS$normalizeEventListenerOptions, cancelEvent as TS$cancelEvent, eventIsCanceled as TS$eventIsCanceled, stopEvent as TS$stopEvent } from "../src/util/events";
import { getUrlParameter as TS$getUrlParameter, AjaxRequestOptions as TS$AjaxRequestOptions, makeAjaxRequest as TS$makeAjaxRequest, JsonpOptions as TS$JsonpOptions, jsonp as TS$jsonp, createFromDZI as TS$createFromDZI, parseXml as TS$parseXml, parseJSON as TS$parseJSON, imageFormatSupported as TS$imageFormatSupported, setImageFormatsSupported as TS$setImageFormatsSupported } from "../src/util/net";
import { now as TS$now, indexOf as TS$indexOf, trace as TS$trace } from "../src/util/misc";
import { ButtonEventMap as TS$ButtonEventMap, TiledImageEventMap as TS$TiledImageEventMap, TileSourceEventMap as TS$TileSourceEventMap, ViewerEventMap as TS$ViewerEventMap, WorldEventMap as TS$WorldEventMap, OSDEvent as TS$OSDEvent, ButtonEvent as TS$ButtonEvent, TiledImageEvent as TS$TiledImageEvent, CompositeOperationChangeTiledImageEvent as TS$CompositeOperationChangeTiledImageEvent, FullyLoadedChangeTiledImageEvent as TS$FullyLoadedChangeTiledImageEvent, OpacityChangeTiledImageEvent as TS$OpacityChangeTiledImageEvent, TileSourceEvent as TS$TileSourceEvent, OpenFailedTileSourceEvent as TS$OpenFailedTileSourceEvent, ReadyTileSourceEvent as TS$ReadyTileSourceEvent, ViewerEvent as TS$ViewerEvent, AddItemFailedEvent as TS$AddItemFailedEvent, AddOverlayEvent as TS$AddOverlayEvent, AfterResizeEvent as TS$AfterResizeEvent, CanvasOriginalEvent as TS$CanvasOriginalEvent, CanvasOriginalKeyEvent as TS$CanvasOriginalKeyEvent, CanvasOriginalPointerEvent as TS$CanvasOriginalPointerEvent, CanvasTrackerEvent as TS$CanvasTrackerEvent, CanvasEvent as TS$CanvasEvent, CanvasClickEvent as TS$CanvasClickEvent, CanvasContextMenuEvent as TS$CanvasContextMenuEvent, CanvasCooperativeGestureEvent as TS$CanvasCooperativeGestureEvent, CanvasDoubleClickEvent as TS$CanvasDoubleClickEvent, CanvasDragEvent as TS$CanvasDragEvent, CanvasEnterExitEvent as TS$CanvasEnterExitEvent, CanvasKeyEvent as TS$CanvasKeyEvent, CanvasNonPrimaryButtonEvent as TS$CanvasNonPrimaryButtonEvent, CanvasPinchEvent as TS$CanvasPinchEvent, CanvasPressEvent as TS$CanvasPressEvent, CanvasReleaseEvent as TS$CanvasReleaseEvent, CanvasScrollEvent as TS$CanvasScrollEvent, ConstrainEvent as TS$ConstrainEvent, ContainerEvent as TS$ContainerEvent, ControlsEnabledEvent as TS$ControlsEnabledEvent, ControlsFadeEvent as TS$ControlsFadeEvent, DrawerErrorEvent as TS$DrawerErrorEvent, FlipEvent as TS$FlipEvent, FullPageEvent as TS$FullPageEvent, FullScreenEvent as TS$FullScreenEvent, FullyLoadedChangeEvent as TS$FullyLoadedChangeEvent, HomeEvent as TS$HomeEvent, KeyboardEnabledEvent as TS$KeyboardEnabledEvent, MouseEnabledEvent as TS$MouseEnabledEvent, NavigatorEvent as TS$NavigatorEvent, NavigatorClickEvent as TS$NavigatorClickEvent, NavigatorDragEvent as TS$NavigatorDragEvent, NavigatorScrollEvent as TS$NavigatorScrollEvent, OpenEvent as TS$OpenEvent, OpenFailedEvent as TS$OpenFailedEvent, PageEvent as TS$PageEvent, PanEvent as TS$PanEvent, PreFullPageEvent as TS$PreFullPageEvent, PreFullScreenEvent as TS$PreFullScreenEvent, RemoveOverlayEvent as TS$RemoveOverlayEvent, ResetSizeEvent as TS$ResetSizeEvent, ResizeEvent as TS$ResizeEvent, RotateEvent as TS$RotateEvent, TileEvent as TS$TileEvent, JobQueueFullEvent as TS$JobQueueFullEvent, TileDrawingEvent as TS$TileDrawingEvent, TiledImageDrawnEvent as TS$TiledImageDrawnEvent, TileInvalidatedEvent as TS$TileInvalidatedEvent, TileLoadFailedEvent as TS$TileLoadFailedEvent, TileLoadedEvent as TS$TileLoadedEvent, TileUnloadedEvent as TS$TileUnloadedEvent, UpdateLevelEvent as TS$UpdateLevelEvent, UpdateOverlayEvent as TS$UpdateOverlayEvent, VisibleEvent as TS$VisibleEvent, ZoomEvent as TS$ZoomEvent, WebGLContextRecoveredEvent as TS$WebGLContextRecoveredEvent, WebGLContextRecoveryFailedEvent as TS$WebGLContextRecoveryFailedEvent, WorldEvent as TS$WorldEvent, AddItemWorldEvent as TS$AddItemWorldEvent, ItemIndexChangeWorldEvent as TS$ItemIndexChangeWorldEvent, RemoveItemWorldEvent as TS$RemoveItemWorldEvent } from "../src/types/events";
import { MouseTrackerOptions as TS$MouseTrackerOptions, MouseTrackerEvent as TS$MouseTrackerEvent, PreProcessMouseTrackerEvent as TS$PreProcessMouseTrackerEvent, KeyMouseTrackerEvent as TS$KeyMouseTrackerEvent, ContextMenuMouseTrackerEvent as TS$ContextMenuMouseTrackerEvent, SimulatedWheelEvent as TS$SimulatedWheelEvent, ScrollMouseTrackerEvent as TS$ScrollMouseTrackerEvent, StopMouseTrackerEvent as TS$StopMouseTrackerEvent, PointerMouseTrackerEvent as TS$PointerMouseTrackerEvent, EnterLeaveMouseTrackerEvent as TS$EnterLeaveMouseTrackerEvent, ReleaseMouseTrackerEvent as TS$ReleaseMouseTrackerEvent, NonPrimaryPressMouseTrackerEvent as TS$NonPrimaryPressMouseTrackerEvent, ClickMouseTrackerEvent as TS$ClickMouseTrackerEvent, DblClickMouseTrackerEvent as TS$DblClickMouseTrackerEvent, DragMouseTrackerEvent as TS$DragMouseTrackerEvent, DragEndMouseTrackerEvent as TS$DragEndMouseTrackerEvent, PinchMouseTrackerEvent as TS$PinchMouseTrackerEvent, PointerType as TS$PointerType, EventPhase as TS$EventPhase, WheelDeltaMode as TS$WheelDeltaMode } from "../src/types/mousetracker-events";
import { Browser as TS$Browser, pixelDensityRatio as TS$pixelDensityRatio, supportsAddEventListener as TS$supportsAddEventListener, supportsCanvas as TS$supportsCanvas, supportsEventListenerOptions as TS$supportsEventListenerOptions, supportsRemoveEventListener as TS$supportsRemoveEventListener, version as TS$version, addEvent as TS$addEvent, removeEvent as TS$removeEvent } from "../src/types/namespace";
import { GestureSettings as TS$GestureSettings, NavImagesValues as TS$NavImagesValues, NavImages as TS$NavImages, DrawerType as TS$DrawerType, DrawerConstructor as TS$DrawerConstructor, Options as TS$Options, DrawerOptions as TS$DrawerOptions, Issue as TS$Issue, ImageOptions as TS$ImageOptions, TileSourceSpecifier as TS$TileSourceSpecifier, SimpleImageOptions as TS$SimpleImageOptions } from "../src/types/options";

declare namespace OpenSeadragon {
    // src/matrix3.ts
    var Mat3: typeof TS$Mat3;
    type Mat3 = TS$Mat3;

    // src/fullscreen.ts
    type FullScreenApi = TS$FullScreenApi;
    var fullScreenApi: typeof TS$fullScreenApi;
    var supportsFullScreen: typeof TS$supportsFullScreen;
    var isFullScreen: typeof TS$isFullScreen;
    var getFullScreenElement: typeof TS$getFullScreenElement;
    var requestFullScreen: typeof TS$requestFullScreen;
    var exitFullScreen: typeof TS$exitFullScreen;
    var cancelFullScreen: typeof TS$cancelFullScreen;
    var fullScreenEventName: typeof TS$fullScreenEventName;
    var fullScreenErrorEventName: typeof TS$fullScreenErrorEventName;

    // src/wasm/loader.ts
    type WasmModuleStatus = TS$WasmModuleStatus;
    type WasmStatus = TS$WasmStatus;
    type WasmMode = TS$WasmMode;
    var wasmStatus: typeof TS$wasmStatus;

    // src/eventsource.ts
    type EventHandler<T> = TS$EventHandler<T>;
    type AsyncEventHandler<T> = TS$AsyncEventHandler<T>;
    var EventSource: typeof TS$EventSource;
    type EventSource<EventMap extends Record<string, any> = any> = TS$EventSource<EventMap>;

    // src/mousetracker.ts
    type GesturePoint = TS$GesturePoint;
    var GesturePointList: typeof TS$GesturePointList;
    type GesturePointList = TS$GesturePointList;
    var MouseTracker: typeof TS$MouseTracker;
    type MouseTracker = TS$MouseTracker;

    // src/control.ts
    var ControlAnchor: typeof TS$ControlAnchor;
    type ControlAnchor = TS$ControlAnchor;
    type TControlOptions = TS$TControlOptions;
    var Control: typeof TS$Control;
    type Control = TS$Control;

    // src/controldock.ts
    type ControlDockCorners = TS$ControlDockCorners;
    type ControlDockControls = TS$ControlDockControls;
    type ControlDockOptions = TS$ControlDockOptions;
    var ControlDock: typeof TS$ControlDock;
    type ControlDock = TS$ControlDock;

    // src/placement.ts
    type PlacementProperties = TS$PlacementProperties;
    var Placement: typeof TS$Placement;
    type Placement = TS$Placement;

    // src/viewer.ts
    type RequestDrawerOptions = TS$RequestDrawerOptions;
    var Viewer: typeof TS$Viewer;
    type Viewer = TS$Viewer;

    // src/navigator.ts
    type NavigatorOptions = TS$NavigatorOptions;
    var Navigator: typeof TS$Navigator;
    type Navigator = TS$Navigator;

    // src/strings.ts
    var getString: typeof TS$getString;
    var setString: typeof TS$setString;

    // src/point.ts
    var Point: typeof TS$Point;
    type Point = TS$Point;

    // src/tilesource.ts
    type TileSourceOptions = TS$TileSourceOptions;
    type ConfigureOptions = TS$ConfigureOptions;
    var TileSource: typeof TS$TileSource;
    type TileSource = TS$TileSource;

    // src/dzitilesource.ts
    type IDziTileSourceOptions = TS$IDziTileSourceOptions;
    var DziTileSource: typeof TS$DziTileSource;
    type DziTileSource = TS$DziTileSource;

    // src/iiiftilesource.ts
    type IIIFTileSourceOptions = TS$IIIFTileSourceOptions;
    var IIIFTileSource: typeof TS$IIIFTileSource;
    type IIIFTileSource = TS$IIIFTileSource;

    // src/iiptilesource.ts
    type IIPTileSourceOptions = TS$IIPTileSourceOptions;
    var IIPTileSource: typeof TS$IIPTileSource;
    type IIPTileSource = TS$IIPTileSource;

    // src/iristilesource.ts
    type IrisTileSourceOptions = TS$IrisTileSourceOptions;
    var IrisTileSource: typeof TS$IrisTileSource;
    type IrisTileSource = TS$IrisTileSource;

    // src/osmtilesource.ts
    type OsmTileSourceOptions = TS$OsmTileSourceOptions;
    var OsmTileSource: typeof TS$OsmTileSource;
    type OsmTileSource = TS$OsmTileSource;

    // src/tmstilesource.ts
    type TmsTileSourceOptions = TS$TmsTileSourceOptions;
    var TmsTileSource: typeof TS$TmsTileSource;
    type TmsTileSource = TS$TmsTileSource;

    // src/zoomifytilesource.ts
    type ZoomifyTileSourceOptions = TS$ZoomifyTileSourceOptions;
    var ZoomifyTileSource: typeof TS$ZoomifyTileSource;
    type ZoomifyTileSource = TS$ZoomifyTileSource;

    // src/legacytilesource.ts
    type LegacyTileSourceLevel = TS$LegacyTileSourceLevel;
    var LegacyTileSource: typeof TS$LegacyTileSource;
    type LegacyTileSource = TS$LegacyTileSource;

    // src/imagetilesource.ts
    type ImageTileSourceOptions = TS$ImageTileSourceOptions;
    var ImageTileSource: typeof TS$ImageTileSource;
    type ImageTileSource = TS$ImageTileSource;

    // src/tilesourcecollection.ts
    var TileSourceCollection: typeof TS$TileSourceCollection;

    // src/priorityqueue.ts
    var PriorityQueue: typeof TS$PriorityQueue;
    type PriorityQueue<K = any, V = any> = TS$PriorityQueue<K, V>;
    namespace PriorityQueue {
        type Node<K = any, V = any> = TS$PriorityQueue.Node<K, V>;
    }

    // src/datatypeconverter.ts
    type TypeConverter<TIn = any, TOut = any> = TS$TypeConverter<TIn, TOut>;
    type TypeDestructor<TIn = any, TOut = any> = TS$TypeDestructor<TIn, TOut>;
    type ConversionStep = TS$ConversionStep;
    var DataTypeConverter: typeof TS$DataTypeConverter;
    type DataTypeConverter = TS$DataTypeConverter;
    var converter: typeof TS$converter;

    // src/imageops.ts
    type RawPixels = TS$RawPixels;
    type RawPixelsWindow = TS$RawPixelsWindow;
    var ImageOps: typeof TS$ImageOps;

    // src/button.ts
    var ButtonState: typeof TS$ButtonState;
    type ButtonState = TS$ButtonState;
    type ButtonOptions = TS$ButtonOptions;
    var Button: typeof TS$Button;
    type Button = TS$Button;

    // src/buttongroup.ts
    type ButtonGroupOptions = TS$ButtonGroupOptions;
    var ButtonGroup: typeof TS$ButtonGroup;
    type ButtonGroup = TS$ButtonGroup;

    // src/rectangle.ts
    var Rect: typeof TS$Rect;
    type Rect = TS$Rect;

    // src/referencestrip.ts
    type ReferenceStripOptions = TS$ReferenceStripOptions;
    var ReferenceStrip: typeof TS$ReferenceStrip;
    type ReferenceStrip = TS$ReferenceStrip;

    // src/displayrectangle.ts
    var DisplayRect: typeof TS$DisplayRect;
    type DisplayRect = TS$DisplayRect;

    // src/spring.ts
    type TSpringObj = TS$TSpringObj;
    var Spring: typeof TS$Spring;
    type Spring = TS$Spring;

    // src/imageloader.ts
    type TImageJobOptions = TS$TImageJobOptions;
    type ImageJobOptions = TS$ImageJobOptions;
    type BatchImageJobOptions = TS$BatchImageJobOptions;
    type ImageLoaderOptions = TS$ImageLoaderOptions;
    var ImageJob: typeof TS$ImageJob;
    type ImageJob = TS$ImageJob;
    var BatchImageJob: typeof TS$BatchImageJob;
    type BatchImageJob = TS$BatchImageJob;
    var ImageLoader: typeof TS$ImageLoader;
    type ImageLoader = TS$ImageLoader;

    // src/tile.ts
    var Tile: typeof TS$Tile;
    type Tile = TS$Tile;

    // src/overlay.ts
    var OverlayPlacement: typeof TS$OverlayPlacement;
    type OverlayPlacement = TS$OverlayPlacement;
    var OverlayRotationMode: typeof TS$OverlayRotationMode;
    type OverlayRotationMode = TS$OverlayRotationMode;
    type OnDrawCallback = TS$OnDrawCallback;
    type OverlayOptions = TS$OverlayOptions;
    var Overlay: typeof TS$Overlay;
    type Overlay = TS$Overlay;

    // src/drawerbase.ts
    type BaseDrawerOptions = TS$BaseDrawerOptions;
    type DrawerConstructorParameters = TS$DrawerConstructorParameters;
    var DrawerBase: typeof TS$DrawerBase;
    type DrawerBase = TS$DrawerBase;

    // src/htmldrawer.ts
    var HTMLDrawer: typeof TS$HTMLDrawer;
    type HTMLDrawer = TS$HTMLDrawer;

    // src/canvasdrawer.ts
    var CanvasDrawer: typeof TS$CanvasDrawer;
    type CanvasDrawer = TS$CanvasDrawer;

    // src/webgldrawer.ts
    type WebGLDrawerOptions = TS$WebGLDrawerOptions;
    var WebGLDrawer: typeof TS$WebGLDrawer;
    type WebGLDrawer = TS$WebGLDrawer;

    // src/viewport.ts
    type ViewportMargins = TS$ViewportMargins;
    type ConstrainedRect = TS$ConstrainedRect;
    type ViewportOptions = TS$ViewportOptions;
    var Viewport: typeof TS$Viewport;
    type Viewport = TS$Viewport;

    // src/tiledimage.ts
    type DrawTileInfo = TS$DrawTileInfo;
    type TiledImageInitOptions = TS$TiledImageInitOptions;
    var TiledImage: typeof TS$TiledImage;
    type TiledImage = TS$TiledImage;

    // src/tilecache.ts
    var CacheRecord: typeof TS$CacheRecord;
    type CacheRecord = TS$CacheRecord;
    var InternalCacheRecord: typeof TS$InternalCacheRecord;
    type InternalCacheRecord = TS$InternalCacheRecord;
    type TileCacheOptions = TS$TileCacheOptions;
    type CacheTileOptions = TS$CacheTileOptions;
    var TileCache: typeof TS$TileCache;
    type TileCache = TS$TileCache;

    // src/world.ts
    type WorldArrangeOptions = TS$WorldArrangeOptions;
    var World: typeof TS$World;
    type World = TS$World;

    // src/util/types.ts
    var isFunction: typeof TS$isFunction;
    var isArray: typeof TS$isArray;
    var isWindow: typeof TS$isWindow;
    var type: typeof TS$type;
    var isPlainObject: typeof TS$isPlainObject;
    var isEmptyObject: typeof TS$isEmptyObject;
    var freezeObject: typeof TS$freezeObject;
    var extend: typeof TS$extend;

    // src/util/support.ts
    var isCanvasTainted: typeof TS$isCanvasTainted;
    var getCurrentPixelDensityRatio: typeof TS$getCurrentPixelDensityRatio;

    // src/util/settings.ts
    var DEFAULT_SETTINGS: typeof TS$DEFAULT_SETTINGS;

    // src/util/enums.ts
    var BROWSERS: typeof TS$BROWSERS;
    type BROWSERS = TS$BROWSERS;
    var SUBPIXEL_ROUNDING_OCCURRENCES: typeof TS$SUBPIXEL_ROUNDING_OCCURRENCES;
    type SUBPIXEL_ROUNDING_OCCURRENCES = TS$SUBPIXEL_ROUNDING_OCCURRENCES;

    // src/util/dom.ts
    var delegate: typeof TS$delegate;
    var getViewer: typeof TS$getViewer;
    var getElement: typeof TS$getElement;
    var getElementPosition: typeof TS$getElementPosition;
    var getElementOffset: typeof TS$getElementOffset;
    var getElementSize: typeof TS$getElementSize;
    var getElementStyle: typeof TS$getElementStyle;
    var getCssPropertyWithVendorPrefix: typeof TS$getCssPropertyWithVendorPrefix;
    var capitalizeFirstLetter: typeof TS$capitalizeFirstLetter;
    var positiveModulo: typeof TS$positiveModulo;
    var pointInElement: typeof TS$pointInElement;
    type MousePositionEvent = TS$MousePositionEvent;
    var getMousePosition: typeof TS$getMousePosition;
    var getPageScroll: typeof TS$getPageScroll;
    var setPageScroll: typeof TS$setPageScroll;
    var getWindowSize: typeof TS$getWindowSize;
    var makeCenteredNode: typeof TS$makeCenteredNode;
    var makeNeutralElement: typeof TS$makeNeutralElement;
    var makeTransparentImage: typeof TS$makeTransparentImage;
    var setElementOpacity: typeof TS$setElementOpacity;
    var setElementTouchAction: typeof TS$setElementTouchAction;
    var setElementTouchActionNone: typeof TS$setElementTouchActionNone;
    var setElementPointerEvents: typeof TS$setElementPointerEvents;
    var setElementPointerEventsNone: typeof TS$setElementPointerEventsNone;
    var addClass: typeof TS$addClass;
    var removeClass: typeof TS$removeClass;

    // src/util/events.ts
    type EventListenerOptionsArgument = TS$EventListenerOptionsArgument;
    var normalizeEventListenerOptions: typeof TS$normalizeEventListenerOptions;
    var cancelEvent: typeof TS$cancelEvent;
    var eventIsCanceled: typeof TS$eventIsCanceled;
    var stopEvent: typeof TS$stopEvent;

    // src/util/net.ts
    var getUrlParameter: typeof TS$getUrlParameter;
    type AjaxRequestOptions = TS$AjaxRequestOptions;
    var makeAjaxRequest: typeof TS$makeAjaxRequest;
    type JsonpOptions = TS$JsonpOptions;
    var jsonp: typeof TS$jsonp;
    var createFromDZI: typeof TS$createFromDZI;
    var parseXml: typeof TS$parseXml;
    var parseJSON: typeof TS$parseJSON;
    var imageFormatSupported: typeof TS$imageFormatSupported;
    var setImageFormatsSupported: typeof TS$setImageFormatsSupported;

    // src/util/misc.ts
    var now: typeof TS$now;
    var indexOf: typeof TS$indexOf;
    var trace: typeof TS$trace;

    // src/types/events.ts
    type ButtonEventMap = TS$ButtonEventMap;
    type TiledImageEventMap = TS$TiledImageEventMap;
    type TileSourceEventMap = TS$TileSourceEventMap;
    type ViewerEventMap = TS$ViewerEventMap;
    type WorldEventMap = TS$WorldEventMap;
    type OSDEvent<T extends EventSource> = TS$OSDEvent<T>;
    type ButtonEvent<T extends UIEvent> = TS$ButtonEvent<T>;
    type TiledImageEvent = TS$TiledImageEvent;
    type CompositeOperationChangeTiledImageEvent = TS$CompositeOperationChangeTiledImageEvent;
    type FullyLoadedChangeTiledImageEvent = TS$FullyLoadedChangeTiledImageEvent;
    type OpacityChangeTiledImageEvent = TS$OpacityChangeTiledImageEvent;
    type TileSourceEvent = TS$TileSourceEvent;
    type OpenFailedTileSourceEvent = TS$OpenFailedTileSourceEvent;
    type ReadyTileSourceEvent = TS$ReadyTileSourceEvent;
    type ViewerEvent = TS$ViewerEvent;
    type AddItemFailedEvent = TS$AddItemFailedEvent;
    type AddOverlayEvent = TS$AddOverlayEvent;
    type AfterResizeEvent = TS$AfterResizeEvent;
    type CanvasOriginalEvent = TS$CanvasOriginalEvent;
    type CanvasOriginalKeyEvent = TS$CanvasOriginalKeyEvent;
    type CanvasOriginalPointerEvent = TS$CanvasOriginalPointerEvent;
    type CanvasTrackerEvent = TS$CanvasTrackerEvent;
    type CanvasEvent = TS$CanvasEvent;
    type CanvasClickEvent = TS$CanvasClickEvent;
    type CanvasContextMenuEvent = TS$CanvasContextMenuEvent;
    type CanvasCooperativeGestureEvent = TS$CanvasCooperativeGestureEvent;
    type CanvasDoubleClickEvent = TS$CanvasDoubleClickEvent;
    type CanvasDragEvent = TS$CanvasDragEvent;
    type CanvasEnterExitEvent = TS$CanvasEnterExitEvent;
    type CanvasKeyEvent = TS$CanvasKeyEvent;
    type CanvasNonPrimaryButtonEvent = TS$CanvasNonPrimaryButtonEvent;
    type CanvasPinchEvent = TS$CanvasPinchEvent;
    type CanvasPressEvent = TS$CanvasPressEvent;
    type CanvasReleaseEvent = TS$CanvasReleaseEvent;
    type CanvasScrollEvent = TS$CanvasScrollEvent;
    type ConstrainEvent = TS$ConstrainEvent;
    type ContainerEvent = TS$ContainerEvent;
    type ControlsEnabledEvent = TS$ControlsEnabledEvent;
    type ControlsFadeEvent = TS$ControlsFadeEvent;
    type DrawerErrorEvent = TS$DrawerErrorEvent;
    type FlipEvent = TS$FlipEvent;
    type FullPageEvent = TS$FullPageEvent;
    type FullScreenEvent = TS$FullScreenEvent;
    type FullyLoadedChangeEvent = TS$FullyLoadedChangeEvent;
    type HomeEvent = TS$HomeEvent;
    type KeyboardEnabledEvent = TS$KeyboardEnabledEvent;
    type MouseEnabledEvent = TS$MouseEnabledEvent;
    type NavigatorEvent = TS$NavigatorEvent;
    type NavigatorClickEvent = TS$NavigatorClickEvent;
    type NavigatorDragEvent = TS$NavigatorDragEvent;
    type NavigatorScrollEvent = TS$NavigatorScrollEvent;
    type OpenEvent = TS$OpenEvent;
    type OpenFailedEvent = TS$OpenFailedEvent;
    type PageEvent = TS$PageEvent;
    type PanEvent = TS$PanEvent;
    type PreFullPageEvent = TS$PreFullPageEvent;
    type PreFullScreenEvent = TS$PreFullScreenEvent;
    type RemoveOverlayEvent = TS$RemoveOverlayEvent;
    type ResetSizeEvent = TS$ResetSizeEvent;
    type ResizeEvent = TS$ResizeEvent;
    type RotateEvent = TS$RotateEvent;
    type TileEvent = TS$TileEvent;
    type JobQueueFullEvent = TS$JobQueueFullEvent;
    type TileDrawingEvent = TS$TileDrawingEvent;
    type TiledImageDrawnEvent = TS$TiledImageDrawnEvent;
    type TileInvalidatedEvent = TS$TileInvalidatedEvent;
    type TileLoadFailedEvent = TS$TileLoadFailedEvent;
    type TileLoadedEvent = TS$TileLoadedEvent;
    type TileUnloadedEvent = TS$TileUnloadedEvent;
    type UpdateLevelEvent = TS$UpdateLevelEvent;
    type UpdateOverlayEvent = TS$UpdateOverlayEvent;
    type VisibleEvent = TS$VisibleEvent;
    type ZoomEvent = TS$ZoomEvent;
    type WebGLContextRecoveredEvent = TS$WebGLContextRecoveredEvent;
    type WebGLContextRecoveryFailedEvent = TS$WebGLContextRecoveryFailedEvent;
    type WorldEvent = TS$WorldEvent;
    type AddItemWorldEvent = TS$AddItemWorldEvent;
    type ItemIndexChangeWorldEvent = TS$ItemIndexChangeWorldEvent;
    type RemoveItemWorldEvent = TS$RemoveItemWorldEvent;

    // src/types/mousetracker-events.ts
    type MouseTrackerOptions = TS$MouseTrackerOptions;
    type MouseTrackerEvent<T> = TS$MouseTrackerEvent<T>;
    type PreProcessMouseTrackerEvent = TS$PreProcessMouseTrackerEvent;
    type KeyMouseTrackerEvent = TS$KeyMouseTrackerEvent;
    type ContextMenuMouseTrackerEvent = TS$ContextMenuMouseTrackerEvent;
    type SimulatedWheelEvent = TS$SimulatedWheelEvent;
    type ScrollMouseTrackerEvent = TS$ScrollMouseTrackerEvent;
    type StopMouseTrackerEvent = TS$StopMouseTrackerEvent;
    type PointerMouseTrackerEvent = TS$PointerMouseTrackerEvent;
    type EnterLeaveMouseTrackerEvent = TS$EnterLeaveMouseTrackerEvent;
    type ReleaseMouseTrackerEvent = TS$ReleaseMouseTrackerEvent;
    type NonPrimaryPressMouseTrackerEvent = TS$NonPrimaryPressMouseTrackerEvent;
    type ClickMouseTrackerEvent = TS$ClickMouseTrackerEvent;
    type DblClickMouseTrackerEvent = TS$DblClickMouseTrackerEvent;
    type DragMouseTrackerEvent = TS$DragMouseTrackerEvent;
    type DragEndMouseTrackerEvent = TS$DragEndMouseTrackerEvent;
    type PinchMouseTrackerEvent = TS$PinchMouseTrackerEvent;
    type PointerType = TS$PointerType;
    type EventPhase = TS$EventPhase;
    type WheelDeltaMode = TS$WheelDeltaMode;

    // src/types/namespace.ts
    var Browser: typeof TS$Browser;
    type Browser = TS$Browser;
    var pixelDensityRatio: typeof TS$pixelDensityRatio;
    var supportsAddEventListener: typeof TS$supportsAddEventListener;
    var supportsCanvas: typeof TS$supportsCanvas;
    var supportsEventListenerOptions: typeof TS$supportsEventListenerOptions;
    var supportsRemoveEventListener: typeof TS$supportsRemoveEventListener;
    var version: typeof TS$version;
    var addEvent: typeof TS$addEvent;
    var removeEvent: typeof TS$removeEvent;

    // src/types/options.ts
    type GestureSettings = TS$GestureSettings;
    type NavImagesValues = TS$NavImagesValues;
    type NavImages = TS$NavImages;
    type DrawerType = TS$DrawerType;
    type DrawerConstructor = TS$DrawerConstructor;
    type Options = TS$Options;
    type DrawerOptions = TS$DrawerOptions;
    type Issue = TS$Issue;
    type ImageOptions = TS$ImageOptions;
    type TileSourceSpecifier = TS$TileSourceSpecifier;
    type SimpleImageOptions = TS$SimpleImageOptions;
}

export as namespace OpenSeadragon;

declare function OpenSeadragon(
    options: OpenSeadragon.Options,
): OpenSeadragon.Viewer;

export = OpenSeadragon;
