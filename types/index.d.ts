// The published namespace: an alias for every export of the sources in src/
// (the `var X`/`type X` lines below), each replaced by the declarations tsc
// generates for its source when the published types are bundled
// (scripts/build-types.mjs), plus the callable namespace function at the end.
import { Mat3 as TS$Mat3 } from "../src/matrix3";
import { Point as TS$Point } from "../src/point";
import { Rect as TS$Rect } from "../src/rectangle";
import { DisplayRect as TS$DisplayRect } from "../src/displayrectangle";
import { Spring as TS$Spring } from "../src/spring";
import { PriorityQueue as TS$PriorityQueue } from "../src/priorityqueue";
import { Placement as TS$Placement, PlacementProperties as TS$PlacementProperties } from "../src/placement";
import { getString as TS$getString, setString as TS$setString } from "../src/strings";
import { EventSource as TS$EventSource, EventHandler as TS$EventHandler, AsyncEventHandler as TS$AsyncEventHandler } from "../src/eventsource";
import { TileSource as TS$TileSource, TileSourceOptions as TS$TileSourceOptions, ConfigureOptions as TS$ConfigureOptions } from "../src/tilesource";
import { ImageTileSource as TS$ImageTileSource, ImageTileSourceOptions as TS$ImageTileSourceOptions } from "../src/imagetilesource";
import { TileSourceCollection as TS$TileSourceCollection } from "../src/tilesourcecollection";
import { IIIFTileSource as TS$IIIFTileSource, IIIFTileSourceOptions as TS$IIIFTileSourceOptions } from "../src/iiiftilesource";
import { IIPTileSource as TS$IIPTileSource, IIPTileSourceOptions as TS$IIPTileSourceOptions } from "../src/iiptilesource";
import { IrisTileSource as TS$IrisTileSource, IrisTileSourceOptions as TS$IrisTileSourceOptions } from "../src/iristilesource";
import { DziTileSource as TS$DziTileSource, IDziTileSourceOptions as TS$IDziTileSourceOptions } from "../src/dzitilesource";
import { TmsTileSource as TS$TmsTileSource, TmsTileSourceOptions as TS$TmsTileSourceOptions } from "../src/tmstilesource";
import { OsmTileSource as TS$OsmTileSource, OsmTileSourceOptions as TS$OsmTileSourceOptions } from "../src/osmtilesource";
import { ZoomifyTileSource as TS$ZoomifyTileSource, ZoomifyTileSourceOptions as TS$ZoomifyTileSourceOptions } from "../src/zoomifytilesource";
import { LegacyTileSource as TS$LegacyTileSource, LegacyTileSourceLevel as TS$LegacyTileSourceLevel } from "../src/legacytilesource";
import { ImageJob as TS$ImageJob, TImageJobOptions as TS$TImageJobOptions, ImageJobOptions as TS$ImageJobOptions, BatchImageJob as TS$BatchImageJob, BatchImageJobOptions as TS$BatchImageJobOptions, ImageLoader as TS$ImageLoader, ImageLoaderOptions as TS$ImageLoaderOptions } from "../src/imageloader";
import { TypeConverter as TS$TypeConverter, TypeDestructor as TS$TypeDestructor, ConversionStep as TS$ConversionStep, DataTypeConverter as TS$DataTypeConverter, converter as TS$converter } from "../src/datatypeconverter";
import { CacheRecord as TS$CacheRecord, InternalCacheRecord as TS$InternalCacheRecord, TileCache as TS$TileCache, TileCacheOptions as TS$TileCacheOptions, CacheTileOptions as TS$CacheTileOptions } from "../src/tilecache";
import { Overlay as TS$Overlay, OverlayOptions as TS$OverlayOptions, OnDrawCallback as TS$OnDrawCallback, OverlayPlacement as TS$OverlayPlacement, OverlayRotationMode as TS$OverlayRotationMode } from "../src/overlay";
import { DrawerBase as TS$DrawerBase, BaseDrawerOptions as TS$BaseDrawerOptions, DrawerConstructorParameters as TS$DrawerConstructorParameters } from "../src/drawerbase";
import { HTMLDrawer as TS$HTMLDrawer } from "../src/htmldrawer";
import { CanvasDrawer as TS$CanvasDrawer } from "../src/canvasdrawer";
import { WebGLDrawer as TS$WebGLDrawer, WebGLDrawerOptions as TS$WebGLDrawerOptions } from "../src/webgldrawer";
import { wasmStatus as TS$wasmStatus, WasmStatus as TS$WasmStatus, WasmModuleStatus as TS$WasmModuleStatus, WasmMode as TS$WasmMode } from "../src/wasm/loader";
import { fullScreenApi as TS$fullScreenApi, FullScreenApi as TS$FullScreenApi, supportsFullScreen as TS$supportsFullScreen, isFullScreen as TS$isFullScreen, getFullScreenElement as TS$getFullScreenElement, requestFullScreen as TS$requestFullScreen, exitFullScreen as TS$exitFullScreen, cancelFullScreen as TS$cancelFullScreen, fullScreenEventName as TS$fullScreenEventName, fullScreenErrorEventName as TS$fullScreenErrorEventName } from "../src/fullscreen";
import { Tile as TS$Tile } from "../src/tile";
import { Control as TS$Control, ControlAnchor as TS$ControlAnchor, TControlOptions as TS$TControlOptions } from "../src/control";
import { ControlDock as TS$ControlDock, ControlDockOptions as TS$ControlDockOptions, ControlDockControls as TS$ControlDockControls, ControlDockCorners as TS$ControlDockCorners } from "../src/controldock";
import { Button as TS$Button, ButtonState as TS$ButtonState, ButtonOptions as TS$ButtonOptions } from "../src/button";
import { ReferenceStrip as TS$ReferenceStrip, ReferenceStripOptions as TS$ReferenceStripOptions } from "../src/referencestrip";
import { ButtonGroup as TS$ButtonGroup, ButtonGroupOptions as TS$ButtonGroupOptions } from "../src/buttongroup";
import { Viewport as TS$Viewport, ViewportOptions as TS$ViewportOptions, ViewportMargins as TS$ViewportMargins, ConstrainedRect as TS$ConstrainedRect } from "../src/viewport";
import { World as TS$World, WorldArrangeOptions as TS$WorldArrangeOptions } from "../src/world";
import { TiledImage as TS$TiledImage, TiledImageInitOptions as TS$TiledImageInitOptions, DrawTileInfo as TS$DrawTileInfo } from "../src/tiledimage";
import { MouseTracker as TS$MouseTracker, GesturePoint as TS$GesturePoint, GesturePointList as TS$GesturePointList } from "../src/mousetracker";
import { Viewer as TS$Viewer, RequestDrawerOptions as TS$RequestDrawerOptions } from "../src/viewer";
import { Navigator as TS$Navigator, NavigatorOptions as TS$NavigatorOptions } from "../src/navigator";

import { extend as TS$extend, freezeObject as TS$freezeObject, isArray as TS$isArray, isEmptyObject as TS$isEmptyObject, isFunction as TS$isFunction, isPlainObject as TS$isPlainObject, isWindow as TS$isWindow, type as TS$type } from "../src/util/types";
import { DEFAULT_SETTINGS as TS$DEFAULT_SETTINGS } from "../src/util/settings";
import { getCurrentPixelDensityRatio as TS$getCurrentPixelDensityRatio, isCanvasTainted as TS$isCanvasTainted } from "../src/util/support";
import { BROWSERS as TS$BROWSERS, SUBPIXEL_ROUNDING_OCCURRENCES as TS$SUBPIXEL_ROUNDING_OCCURRENCES } from "../src/util/enums";
import { addClass as TS$addClass, capitalizeFirstLetter as TS$capitalizeFirstLetter, delegate as TS$delegate, getCssPropertyWithVendorPrefix as TS$getCssPropertyWithVendorPrefix, getElement as TS$getElement, getElementOffset as TS$getElementOffset, getElementPosition as TS$getElementPosition, getElementSize as TS$getElementSize, getElementStyle as TS$getElementStyle, getMousePosition as TS$getMousePosition, getPageScroll as TS$getPageScroll, getViewer as TS$getViewer, getWindowSize as TS$getWindowSize, makeCenteredNode as TS$makeCenteredNode, makeNeutralElement as TS$makeNeutralElement, makeTransparentImage as TS$makeTransparentImage, pointInElement as TS$pointInElement, positiveModulo as TS$positiveModulo, removeClass as TS$removeClass, setElementOpacity as TS$setElementOpacity, setElementPointerEvents as TS$setElementPointerEvents, setElementPointerEventsNone as TS$setElementPointerEventsNone, setElementTouchAction as TS$setElementTouchAction, setElementTouchActionNone as TS$setElementTouchActionNone, setPageScroll as TS$setPageScroll, MousePositionEvent as TS$MousePositionEvent } from "../src/util/dom";
import { cancelEvent as TS$cancelEvent, eventIsCanceled as TS$eventIsCanceled, normalizeEventListenerOptions as TS$normalizeEventListenerOptions, stopEvent as TS$stopEvent, EventListenerOptionsArgument as TS$EventListenerOptionsArgument } from "../src/util/events";
import { createFromDZI as TS$createFromDZI, getUrlParameter as TS$getUrlParameter, imageFormatSupported as TS$imageFormatSupported, jsonp as TS$jsonp, makeAjaxRequest as TS$makeAjaxRequest, parseJSON as TS$parseJSON, parseXml as TS$parseXml, setImageFormatsSupported as TS$setImageFormatsSupported, AjaxRequestOptions as TS$AjaxRequestOptions, JsonpOptions as TS$JsonpOptions } from "../src/util/net";
import { indexOf as TS$indexOf, now as TS$now, trace as TS$trace } from "../src/util/misc";
import { Browser as TS$Browser, pixelDensityRatio as TS$pixelDensityRatio, supportsAddEventListener as TS$supportsAddEventListener, supportsCanvas as TS$supportsCanvas, supportsEventListenerOptions as TS$supportsEventListenerOptions, supportsRemoveEventListener as TS$supportsRemoveEventListener, version as TS$version, addEvent as TS$addEvent, removeEvent as TS$removeEvent } from "../src/types/namespace";
import { GestureSettings as TS$GestureSettings, NavImagesValues as TS$NavImagesValues, NavImages as TS$NavImages, DrawerType as TS$DrawerType, DrawerConstructor as TS$DrawerConstructor, Options as TS$Options, DrawerOptions as TS$DrawerOptions, Issue as TS$Issue, ImageOptions as TS$ImageOptions, TileSourceSpecifier as TS$TileSourceSpecifier, SimpleImageOptions as TS$SimpleImageOptions } from "../src/types/options";
import { MouseTrackerOptions as TS$MouseTrackerOptions, MouseTrackerEvent as TS$MouseTrackerEvent, PreProcessMouseTrackerEvent as TS$PreProcessMouseTrackerEvent, KeyMouseTrackerEvent as TS$KeyMouseTrackerEvent, ContextMenuMouseTrackerEvent as TS$ContextMenuMouseTrackerEvent, SimulatedWheelEvent as TS$SimulatedWheelEvent, ScrollMouseTrackerEvent as TS$ScrollMouseTrackerEvent, StopMouseTrackerEvent as TS$StopMouseTrackerEvent, PointerMouseTrackerEvent as TS$PointerMouseTrackerEvent, EnterLeaveMouseTrackerEvent as TS$EnterLeaveMouseTrackerEvent, ReleaseMouseTrackerEvent as TS$ReleaseMouseTrackerEvent, NonPrimaryPressMouseTrackerEvent as TS$NonPrimaryPressMouseTrackerEvent, ClickMouseTrackerEvent as TS$ClickMouseTrackerEvent, DblClickMouseTrackerEvent as TS$DblClickMouseTrackerEvent, DragMouseTrackerEvent as TS$DragMouseTrackerEvent, DragEndMouseTrackerEvent as TS$DragEndMouseTrackerEvent, PinchMouseTrackerEvent as TS$PinchMouseTrackerEvent, PointerType as TS$PointerType, EventPhase as TS$EventPhase, WheelDeltaMode as TS$WheelDeltaMode } from "../src/types/mousetracker-events";
import { ButtonEventMap as TS$ButtonEventMap, TiledImageEventMap as TS$TiledImageEventMap, TileSourceEventMap as TS$TileSourceEventMap, ViewerEventMap as TS$ViewerEventMap, WorldEventMap as TS$WorldEventMap, OSDEvent as TS$OSDEvent, ButtonEvent as TS$ButtonEvent, TiledImageEvent as TS$TiledImageEvent, CompositeOperationChangeTiledImageEvent as TS$CompositeOperationChangeTiledImageEvent, FullyLoadedChangeTiledImageEvent as TS$FullyLoadedChangeTiledImageEvent, OpacityChangeTiledImageEvent as TS$OpacityChangeTiledImageEvent, TileSourceEvent as TS$TileSourceEvent, OpenFailedTileSourceEvent as TS$OpenFailedTileSourceEvent, ReadyTileSourceEvent as TS$ReadyTileSourceEvent, ViewerEvent as TS$ViewerEvent, AddItemFailedEvent as TS$AddItemFailedEvent, AddOverlayEvent as TS$AddOverlayEvent, AfterResizeEvent as TS$AfterResizeEvent, CanvasOriginalEvent as TS$CanvasOriginalEvent, CanvasOriginalKeyEvent as TS$CanvasOriginalKeyEvent, CanvasOriginalPointerEvent as TS$CanvasOriginalPointerEvent, CanvasTrackerEvent as TS$CanvasTrackerEvent, CanvasEvent as TS$CanvasEvent, CanvasClickEvent as TS$CanvasClickEvent, CanvasContextMenuEvent as TS$CanvasContextMenuEvent, CanvasCooperativeGestureEvent as TS$CanvasCooperativeGestureEvent, CanvasDoubleClickEvent as TS$CanvasDoubleClickEvent, CanvasDragEvent as TS$CanvasDragEvent, CanvasEnterExitEvent as TS$CanvasEnterExitEvent, CanvasKeyEvent as TS$CanvasKeyEvent, CanvasNonPrimaryButtonEvent as TS$CanvasNonPrimaryButtonEvent, CanvasPinchEvent as TS$CanvasPinchEvent, CanvasPressEvent as TS$CanvasPressEvent, CanvasReleaseEvent as TS$CanvasReleaseEvent, CanvasScrollEvent as TS$CanvasScrollEvent, ConstrainEvent as TS$ConstrainEvent, ContainerEvent as TS$ContainerEvent, ControlsEnabledEvent as TS$ControlsEnabledEvent, ControlsFadeEvent as TS$ControlsFadeEvent, DrawerErrorEvent as TS$DrawerErrorEvent, FlipEvent as TS$FlipEvent, FullPageEvent as TS$FullPageEvent, FullScreenEvent as TS$FullScreenEvent, FullyLoadedChangeEvent as TS$FullyLoadedChangeEvent, HomeEvent as TS$HomeEvent, JobQueueFullEvent as TS$JobQueueFullEvent, KeyboardEnabledEvent as TS$KeyboardEnabledEvent, MouseEnabledEvent as TS$MouseEnabledEvent, NavigatorEvent as TS$NavigatorEvent, NavigatorClickEvent as TS$NavigatorClickEvent, NavigatorDragEvent as TS$NavigatorDragEvent, NavigatorScrollEvent as TS$NavigatorScrollEvent, OpenEvent as TS$OpenEvent, OpenFailedEvent as TS$OpenFailedEvent, PageEvent as TS$PageEvent, PanEvent as TS$PanEvent, PreFullPageEvent as TS$PreFullPageEvent, PreFullScreenEvent as TS$PreFullScreenEvent, RemoveOverlayEvent as TS$RemoveOverlayEvent, ResetSizeEvent as TS$ResetSizeEvent, ResizeEvent as TS$ResizeEvent, RotateEvent as TS$RotateEvent, TileEvent as TS$TileEvent, TileDrawingEvent as TS$TileDrawingEvent, TiledImageDrawnEvent as TS$TiledImageDrawnEvent, TileInvalidatedEvent as TS$TileInvalidatedEvent, TileLoadFailedEvent as TS$TileLoadFailedEvent, TileLoadedEvent as TS$TileLoadedEvent, TileUnloadedEvent as TS$TileUnloadedEvent, UpdateLevelEvent as TS$UpdateLevelEvent, UpdateOverlayEvent as TS$UpdateOverlayEvent, VisibleEvent as TS$VisibleEvent, ZoomEvent as TS$ZoomEvent, WebGLContextRecoveredEvent as TS$WebGLContextRecoveredEvent, WebGLContextRecoveryFailedEvent as TS$WebGLContextRecoveryFailedEvent, WorldEvent as TS$WorldEvent, AddItemWorldEvent as TS$AddItemWorldEvent, ItemIndexChangeWorldEvent as TS$ItemIndexChangeWorldEvent, RemoveItemWorldEvent as TS$RemoveItemWorldEvent } from "../src/types/events";

declare namespace OpenSeadragon {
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

    var wasmStatus: typeof TS$wasmStatus;
    type WasmStatus = TS$WasmStatus;
    type WasmModuleStatus = TS$WasmModuleStatus;
    type WasmMode = TS$WasmMode;

    var fullScreenApi: typeof TS$fullScreenApi;
    type FullScreenApi = TS$FullScreenApi;
    var supportsFullScreen: typeof TS$supportsFullScreen;
    var isFullScreen: typeof TS$isFullScreen;
    var getFullScreenElement: typeof TS$getFullScreenElement;
    var requestFullScreen: typeof TS$requestFullScreen;
    var exitFullScreen: typeof TS$exitFullScreen;
    var cancelFullScreen: typeof TS$cancelFullScreen;
    var fullScreenEventName: typeof TS$fullScreenEventName;
    var fullScreenErrorEventName: typeof TS$fullScreenErrorEventName;

    var OverlayPlacement: typeof TS$OverlayPlacement;
    type OverlayPlacement = TS$OverlayPlacement;
    var OverlayRotationMode: typeof TS$OverlayRotationMode;
    type OverlayRotationMode = TS$OverlayRotationMode;

    var Placement: typeof TS$Placement;
    type Placement = TS$Placement;
    type PlacementProperties = TS$PlacementProperties;

    var getString: typeof TS$getString;

    var setString: typeof TS$setString;

    // The namespace utilities (src/util/), attached by src/openseadragon.ts.
    var DEFAULT_SETTINGS: typeof TS$DEFAULT_SETTINGS;
    var extend: typeof TS$extend;
    var freezeObject: typeof TS$freezeObject;
    var isArray: typeof TS$isArray;
    var isEmptyObject: typeof TS$isEmptyObject;
    var isFunction: typeof TS$isFunction;
    var isPlainObject: typeof TS$isPlainObject;
    var isWindow: typeof TS$isWindow;
    var type: typeof TS$type;

    var getCurrentPixelDensityRatio: typeof TS$getCurrentPixelDensityRatio;
    var isCanvasTainted: typeof TS$isCanvasTainted;

    var BROWSERS: typeof TS$BROWSERS;
    type BROWSERS = TS$BROWSERS;
    var SUBPIXEL_ROUNDING_OCCURRENCES: typeof TS$SUBPIXEL_ROUNDING_OCCURRENCES;
    type SUBPIXEL_ROUNDING_OCCURRENCES = TS$SUBPIXEL_ROUNDING_OCCURRENCES;

    var addClass: typeof TS$addClass;
    var capitalizeFirstLetter: typeof TS$capitalizeFirstLetter;
    var delegate: typeof TS$delegate;
    var getCssPropertyWithVendorPrefix: typeof TS$getCssPropertyWithVendorPrefix;
    var getElement: typeof TS$getElement;
    var getElementOffset: typeof TS$getElementOffset;
    var getElementPosition: typeof TS$getElementPosition;
    var getElementSize: typeof TS$getElementSize;
    var getElementStyle: typeof TS$getElementStyle;
    var getMousePosition: typeof TS$getMousePosition;
    var getPageScroll: typeof TS$getPageScroll;
    var getViewer: typeof TS$getViewer;
    var getWindowSize: typeof TS$getWindowSize;
    var makeCenteredNode: typeof TS$makeCenteredNode;
    var makeNeutralElement: typeof TS$makeNeutralElement;
    var makeTransparentImage: typeof TS$makeTransparentImage;
    var pointInElement: typeof TS$pointInElement;
    var positiveModulo: typeof TS$positiveModulo;
    var removeClass: typeof TS$removeClass;
    var setElementOpacity: typeof TS$setElementOpacity;
    var setElementPointerEvents: typeof TS$setElementPointerEvents;
    var setElementPointerEventsNone: typeof TS$setElementPointerEventsNone;
    var setElementTouchAction: typeof TS$setElementTouchAction;
    var setElementTouchActionNone: typeof TS$setElementTouchActionNone;
    var setPageScroll: typeof TS$setPageScroll;
    type MousePositionEvent = TS$MousePositionEvent;

    var cancelEvent: typeof TS$cancelEvent;
    var eventIsCanceled: typeof TS$eventIsCanceled;
    var normalizeEventListenerOptions: typeof TS$normalizeEventListenerOptions;
    var stopEvent: typeof TS$stopEvent;
    type EventListenerOptionsArgument = TS$EventListenerOptionsArgument;

    var createFromDZI: typeof TS$createFromDZI;
    var getUrlParameter: typeof TS$getUrlParameter;
    var imageFormatSupported: typeof TS$imageFormatSupported;
    var jsonp: typeof TS$jsonp;
    var makeAjaxRequest: typeof TS$makeAjaxRequest;
    var parseJSON: typeof TS$parseJSON;
    var parseXml: typeof TS$parseXml;
    var setImageFormatsSupported: typeof TS$setImageFormatsSupported;
    type AjaxRequestOptions = TS$AjaxRequestOptions;
    type JsonpOptions = TS$JsonpOptions;

    var indexOf: typeof TS$indexOf;
    var now: typeof TS$now;
    var trace: typeof TS$trace;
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
    type TypeConverter<TIn = any, TOut = any> = TS$TypeConverter<TIn, TOut>;
    type TypeDestructor<TIn = any, TOut = any> = TS$TypeDestructor<TIn, TOut>;

    type TileSourceOptions = TS$TileSourceOptions;

    var ButtonState: typeof TS$ButtonState;
    type ButtonState = TS$ButtonState;
    type ButtonOptions = TS$ButtonOptions;
    var Button: typeof TS$Button;
    type Button = TS$Button;
    var ButtonGroup: typeof TS$ButtonGroup;
    type ButtonGroup = TS$ButtonGroup;
    type ButtonGroupOptions = TS$ButtonGroupOptions;

    var InternalCacheRecord: typeof TS$InternalCacheRecord;
    type InternalCacheRecord = TS$InternalCacheRecord;
    var CacheRecord: typeof TS$CacheRecord;
    type CacheRecord = TS$CacheRecord;

    var Control: typeof TS$Control;
    type Control = TS$Control;
    var ControlAnchor: typeof TS$ControlAnchor;
    type ControlAnchor = TS$ControlAnchor;
    type TControlOptions = TS$TControlOptions;
    var ControlDock: typeof TS$ControlDock;
    type ControlDock = TS$ControlDock;
    type ControlDockOptions = TS$ControlDockOptions;
    type ControlDockControls = TS$ControlDockControls;
    type ControlDockCorners = TS$ControlDockCorners;

    type ConversionStep = TS$ConversionStep;
    var DataTypeConverter: typeof TS$DataTypeConverter;
    type DataTypeConverter = TS$DataTypeConverter;
    var converter: typeof TS$converter;

    var DisplayRect: typeof TS$DisplayRect;
    type DisplayRect = TS$DisplayRect;

    type BaseDrawerOptions = TS$BaseDrawerOptions;
    type DrawerConstructorParameters = TS$DrawerConstructorParameters;
    type WebGLDrawerOptions = TS$WebGLDrawerOptions;

    var DrawerBase: typeof TS$DrawerBase;
    type DrawerBase = TS$DrawerBase;

    var CanvasDrawer: typeof TS$CanvasDrawer;
    type CanvasDrawer = TS$CanvasDrawer;

    var DziTileSource: typeof TS$DziTileSource;
    type DziTileSource = TS$DziTileSource;
    type IDziTileSourceOptions = TS$IDziTileSourceOptions;

    var EventSource: typeof TS$EventSource;
    type EventSource<EventMap extends Record<string, any> = any> = TS$EventSource<EventMap>;

    var HTMLDrawer: typeof TS$HTMLDrawer;
    type HTMLDrawer = TS$HTMLDrawer;

    var IIIFTileSource: typeof TS$IIIFTileSource;
    type IIIFTileSource = TS$IIIFTileSource;
    type IIIFTileSourceOptions = TS$IIIFTileSourceOptions;

    var IIPTileSource: typeof TS$IIPTileSource;
    type IIPTileSource = TS$IIPTileSource;
    type IIPTileSourceOptions = TS$IIPTileSourceOptions;

    var IrisTileSource: typeof TS$IrisTileSource;
    type IrisTileSource = TS$IrisTileSource;
    type IrisTileSourceOptions = TS$IrisTileSourceOptions;

    var ImageJob: typeof TS$ImageJob;
    type ImageJob = TS$ImageJob;
    type TImageJobOptions = TS$TImageJobOptions;
    type ImageJobOptions = TS$ImageJobOptions;
    var BatchImageJob: typeof TS$BatchImageJob;
    type BatchImageJob = TS$BatchImageJob;
    type BatchImageJobOptions = TS$BatchImageJobOptions;
    var ImageLoader: typeof TS$ImageLoader;
    type ImageLoader = TS$ImageLoader;
    type ImageLoaderOptions = TS$ImageLoaderOptions;

    var ImageTileSource: typeof TS$ImageTileSource;
    type ImageTileSource = TS$ImageTileSource;
    type ImageTileSourceOptions = TS$ImageTileSourceOptions;

    var TileSourceCollection: typeof TS$TileSourceCollection;

    var LegacyTileSource: typeof TS$LegacyTileSource;
    type LegacyTileSource = TS$LegacyTileSource;
    type LegacyTileSourceLevel = TS$LegacyTileSourceLevel;

    var Mat3: typeof TS$Mat3;
    type Mat3 = TS$Mat3;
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

    var MouseTracker: typeof TS$MouseTracker;
    type MouseTracker = TS$MouseTracker;
    type GesturePoint = TS$GesturePoint;
    var GesturePointList: typeof TS$GesturePointList;
    type GesturePointList = TS$GesturePointList;

    var Navigator: typeof TS$Navigator;
    type Navigator = TS$Navigator;
    type NavigatorOptions = TS$NavigatorOptions;

    var OsmTileSource: typeof TS$OsmTileSource;
    type OsmTileSource = TS$OsmTileSource;
    type OsmTileSourceOptions = TS$OsmTileSourceOptions;

    type OnDrawCallback = TS$OnDrawCallback;
    type OverlayOptions = TS$OverlayOptions;
    var Overlay: typeof TS$Overlay;
    type Overlay = TS$Overlay;

    var Point: typeof TS$Point;
    type Point = TS$Point;

    var PriorityQueue: typeof TS$PriorityQueue;
    type PriorityQueue<K = any, V = any> = TS$PriorityQueue<K, V>;
    namespace PriorityQueue {
        type Node<K = any, V = any> = TS$PriorityQueue.Node<K, V>;
    }

    var Rect: typeof TS$Rect;
    type Rect = TS$Rect;

    var ReferenceStrip: typeof TS$ReferenceStrip;
    type ReferenceStrip = TS$ReferenceStrip;
    type ReferenceStripOptions = TS$ReferenceStripOptions;

    var Spring: typeof TS$Spring;
    type Spring = TS$Spring;

    var Tile: typeof TS$Tile;
    type Tile = TS$Tile;

    var TileCache: typeof TS$TileCache;
    type TileCache = TS$TileCache;
    type TileCacheOptions = TS$TileCacheOptions;
    type CacheTileOptions = TS$CacheTileOptions;

    var TiledImage: typeof TS$TiledImage;
    type TiledImage = TS$TiledImage;
    type TiledImageInitOptions = TS$TiledImageInitOptions;
    type DrawTileInfo = TS$DrawTileInfo;

    type ConfigureOptions = TS$ConfigureOptions;

    var TileSource: typeof TS$TileSource;
    type TileSource = TS$TileSource;

    var TmsTileSource: typeof TS$TmsTileSource;
    type TmsTileSource = TS$TmsTileSource;
    type TmsTileSourceOptions = TS$TmsTileSourceOptions;

    var Viewer: typeof TS$Viewer;
    type Viewer = TS$Viewer;
    type RequestDrawerOptions = TS$RequestDrawerOptions;

    var Viewport: typeof TS$Viewport;
    type Viewport = TS$Viewport;
    type ViewportOptions = TS$ViewportOptions;
    type ViewportMargins = TS$ViewportMargins;
    type ConstrainedRect = TS$ConstrainedRect;

    var WebGLDrawer: typeof TS$WebGLDrawer;
    type WebGLDrawer = TS$WebGLDrawer;

    var World: typeof TS$World;
    type World = TS$World;
    type WorldArrangeOptions = TS$WorldArrangeOptions;

    var ZoomifyTileSource: typeof TS$ZoomifyTileSource;
    type ZoomifyTileSource = TS$ZoomifyTileSource;
    type ZoomifyTileSourceOptions = TS$ZoomifyTileSourceOptions;

    type EventHandler<T> = TS$EventHandler<T>;
    type AsyncEventHandler<T> = TS$AsyncEventHandler<T>;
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
    type JobQueueFullEvent = TS$JobQueueFullEvent;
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
}

export as namespace OpenSeadragon;

declare function OpenSeadragon(
    options: OpenSeadragon.Options,
): OpenSeadragon.Viewer;

export = OpenSeadragon;
