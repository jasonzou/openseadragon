/*
 * The viewer options (`OpenSeadragon(options)`, `new Viewer(options)`) and
 * the option types they use. Types only: nothing here exists at runtime.
 */
import type { ControlAnchor } from "../control";
import type { BaseDrawerOptions, DrawerBase, DrawerConstructorParameters } from "../drawerbase";
import type { Placement } from "../placement";
import type { Rect } from "../rectangle";
import type { TileSource, TileSourceOptions } from "../tilesource";
import type { RawPixelsWindow } from "../imageops";
import type { WasmMode } from "../wasm/loader";
import type { WebGLDrawerOptions } from "../webgldrawer";

export interface GestureSettings {
    dragToPan?: boolean;
    scrollToZoom?: boolean;
    clickToZoom?: boolean;
    dblClickToZoom?: boolean;
    dblClickDragToZoom?: boolean;
    pinchToZoom?: boolean;
    zoomToRefPoint?: boolean;
    flickEnabled?: boolean;
    flickMinSpeed?: number;
    flickMomentum?: number;
    pinchRotate?: boolean;
}

export interface NavImagesValues {
    REST: string;
    GROUP: string;
    HOVER: string;
    DOWN: string;
}

export interface NavImages {
    zoomIn: NavImagesValues;
    zoomOut: NavImagesValues;
    home: NavImagesValues;
    fullpage: NavImagesValues;
    rotateleft: NavImagesValues;
    rotateright: NavImagesValues;
    flip: NavImagesValues;
    previous: NavImagesValues;
    next: NavImagesValues;
}

export type DrawerType = "auto" | "html" | "canvas" | "webgl";

export type DrawerConstructor = new (
    options: DrawerConstructorParameters,
) => DrawerBase;

export interface Options {
    id?: string;
    element?: HTMLElement;
    tileSources?:
        string |
        TileSourceOptions |
        {
            type: string;
            levels?: Array<{
                url: string;
                height: number;
                width: number;
            }>;
        } |
        {
            Image: {
                xmlns?: string;
                Url: string;
                Format: string;
                Overlap: string;
                TileSize: string;
                Size: {
                    Width: string;
                    Height: string;
                };
            };
        } |
        Array<string | TileSource | { type: "openstreetmaps" }> |
        (() => string) |
        { getTileUrl: (level: number, x: number, y: number) => string } |
        null;
    tabIndex?: number;
    /** @deprecated Unused; it is only kept in {@link OpenSeadragon.DEFAULT_SETTINGS}. */
    tileHost?: string | null;
    overlays?: any[];
    toolbar?: string | HTMLElement;
    xmlPath?: string | null;
    prefixUrl?: string;
    buttonColors?: { background?: string; icon?: string };
    navImages?: Partial<NavImages>;
    debugMode?: boolean;
    debugGridColor?: string | string[];
    silenceMultiImageWarnings?: boolean;
    blendTime?: number;
    alwaysBlend?: boolean;
    autoHideControls?: boolean;
    immediateRender?: boolean;
    defaultZoomLevel?: number;
    drawer?:
        DrawerType |
        DrawerConstructor |
        Array<DrawerType | DrawerConstructor>;
    drawerOptions?: DrawerOptions;
    opacity?: number;
    preload?: boolean;
    compositeOperation?:
        "source-over" |
        "source-atop" |
        "source-in" |
        "source-out" |
        "destination-over" |
        "destination-atop" |
        "destination-in" |
        "destination-out" |
        "lighter" |
        "copy" |
        "xor" |
        "multiply" |
        "screen" |
        "overlay" |
        "darken" |
        "lighten" |
        "color-dodge" |
        "color-burn" |
        "hard-light" |
        "soft-light" |
        "difference" |
        "exclusion" |
        "hue" |
        "saturation" |
        "color" |
        "luminosity" | null;
    imageSmoothingEnabled?: boolean;
    placeholderFillStyle?: string | CanvasGradient | CanvasPattern | null;
    subPixelRoundingForTransparency?: object | null;
    degrees?: number;
    flipped?: boolean;
    overlayPreserveContentDirection?: boolean;
    minZoomLevel?: number | null;
    maxZoomLevel?: number | null;
    homeFillsViewer?: boolean;
    panHorizontal?: boolean;
    panVertical?: boolean;
    constrainDuringPan?: boolean;
    wrapHorizontal?: boolean;
    wrapVertical?: boolean;
    minZoomImageRatio?: number;
    maxZoomPixelRatio?: number;
    smoothTileEdgesMinZoom?: number;
    iOSDevice?: boolean;
    autoResize?: boolean;
    preserveImageSizeOnResize?: boolean;
    minScrollDeltaTime?: number;
    rotationIncrement?: number;
    maxTilesPerFrame?: number;
    discardLevelsBelowDownsampleRatio?: number;
    pixelsPerWheelLine?: number;
    pixelsPerArrowPress?: number;
    visibilityRatio?: number;
    viewportMargins?: object;
    imageLoaderLimit?: number;
    clickTimeThreshold?: number;
    clickDistThreshold?: number;
    dblClickTimeThreshold?: number;
    dblClickDistThreshold?: number;
    springStiffness?: number;
    animationTime?: number;
    loadDestinationTilesOnAnimation?: boolean;
    cooperativeGestures?: boolean;
    gestureSettingsMouse?: GestureSettings;
    gestureSettingsTouch?: GestureSettings;
    gestureSettingsPen?: GestureSettings;
    gestureSettingsUnknown?: GestureSettings;
    zoomPerClick?: number;
    zoomPerScroll?: number;
    zoomPerDblClickDrag?: number;
    zoomPerSecond?: number;
    showNavigator?: boolean;
    navigatorElement?: HTMLElement | null;
    navigatorId?: string | null;
    navigatorPosition?:
        "TOP_LEFT" |
        "TOP_RIGHT" |
        "BOTTOM_LEFT" |
        "BOTTOM_RIGHT" |
        "ABSOLUTE" | null;
    navigatorSizeRatio?: number;
    navigatorMaintainSizeRatio?: boolean;
    navigatorTop?: number | string | null;
    navigatorLeft?: number | string | null;
    navigatorHeight?: number | string | null;
    navigatorWidth?: number | string | null;
    navigatorAutoFade?: boolean;
    navigatorRotate?: boolean;
    navigatorBackground?: string;
    navigatorOpacity?: number;
    navigatorBorderColor?: string;
    navigatorDisplayRegionColor?: string;
    navigatorDrawer?: string | string[] | null;
    controlsFadeDelay?: number;
    controlsFadeLength?: number;
    maxImageCacheCount?: number;
    wasm?: WasmMode;
    wasmUrl?: string | null;
    /**
     * The default window of high-bit-depth (TIFF) tiles, see
     * {@link OpenSeadragon.TiledImage#setRawPixelsWindow}; null for the full
     * range of the bit depth.
     */
    rawPixelsWindow?: RawPixelsWindow | null;
    timeout?: number;
    tileRetryMax?: number;
    tileRetryDelay?: number;
    /**
     * @deprecated Use the `drawer` option to specify preferred renderer.
     */
    useCanvas?: boolean;
    minPixelRatio?: number;
    mouseNavEnabled?: boolean;
    keyboardNavEnabled?: boolean;
    showNavigationControl?: boolean;
    navigationControlAnchor?: ControlAnchor | null;
    showZoomControl?: boolean;
    showHomeControl?: boolean;
    showFullPageControl?: boolean;
    showRotationControl?: boolean;
    showFlipControl?: boolean;
    showSequenceControl?: boolean;
    sequenceControlAnchor?: ControlAnchor | null;
    navPrevNextWrap?: boolean;
    zoomInButton?: string | Element;
    zoomOutButton?: string | Element;
    homeButton?: string | Element;
    fullPageButton?: string | Element;
    rotateLeftButton?: string | Element;
    rotateRightButton?: string | Element;
    previousButton?: string | Element;
    nextButton?: string | Element;
    sequenceMode?: boolean;
    /**
     * If sequenceMode is true, display this page initially.
     * @default 0
     */
    initialPage?: number;
    preserveViewport?: boolean;
    preserveOverlays?: boolean;
    showReferenceStrip?: boolean;
    referenceStripScroll?: string;
    referenceStripElement?: HTMLElement | null;
    referenceStripHeight?: number | null;
    referenceStripWidth?: number | null;
    referenceStripPosition?: string;
    referenceStripSizeRatio?: number;
    collectionMode?: boolean;
    collectionRows?: number;
    collectionColumns?: number;
    collectionLayout?: "horizontal" | "vertical";
    collectionTileSize?: number;
    collectionTileMargin?: number;
    crossOriginPolicy?: "Anonymous" | "use-credentials" | false;
    ajaxWithCredentials?: boolean;
    loadTilesWithAjax?: boolean;
    ajaxHeaders?: object;
    splitHashDataForPost?: boolean;
    callTileLoadedWithCachedData?: boolean;
}

export interface DrawerOptions {
    webgl?: WebGLDrawerOptions;
    canvas?: BaseDrawerOptions;
    html?: BaseDrawerOptions;
    custom?: BaseDrawerOptions;
    [key: string]: BaseDrawerOptions | undefined;
}

export type Issue = "webgl";

export interface ImageOptions {
    index?: number;
    replace?: boolean;
    x?: number;
    y?: number;
    width?: number;
    height?: number;
    fitBounds?: Rect;
    fitBoundsPlacement?: Placement;
    clip?: Rect;
    opacity?: number;
    preload?: boolean;
    zombieCache?: boolean;
    degrees?: number;
    flipped?: boolean;
    compositeOperation?: string | null;
    crossOriginPolicy?: string;
    ajaxWithCredentials?: boolean;
    loadTilesWithAjax?: boolean;
    ajaxHeaders?: object;
    success?: (event: Event) => void;
    error?: (error: Error) => void;
    collectionImmediately?: boolean;
    placeholderFillStyle?: string | CanvasGradient | CanvasPattern | null;
    /** The window of this image's high-bit-depth (TIFF) tiles; the viewer's `rawPixelsWindow` by default. */
    rawPixelsWindow?: RawPixelsWindow | null;
}

export interface TileSourceSpecifier extends ImageOptions {
    tileSource: string | object;
}

export interface SimpleImageOptions extends ImageOptions {
    url: string;
}
