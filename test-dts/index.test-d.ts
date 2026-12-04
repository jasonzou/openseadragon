import { expectType, expectError, expectAssignable, expectNotAssignable } from 'tsd';
import OpenSeadragon from '..';

// Viewer
const viewer = OpenSeadragon({ id: "viewer" });
expectType<OpenSeadragon.Viewer>(viewer);
expectType<OpenSeadragon.Viewer>(OpenSeadragon({ element: document.createElement("div") }));
expectError(OpenSeadragon({ id: 123 }));
expectType<boolean>(viewer.isOpen());
expectType<boolean>(viewer.isFullPage());
expectType<OpenSeadragon.Viewer>(viewer.close());
expectType<OpenSeadragon.Viewer>(OpenSeadragon({ id: "viewer", cooperativeGestures: true }));
expectType<OpenSeadragon.Viewer>(viewer.setCooperativeGestures(true));
expectType<OpenSeadragon.Viewer>(OpenSeadragon({ id: "viewer", buttonColors: { icon: "#000" } }));
expectType<OpenSeadragon.Viewer>(viewer.setButtonColors({ background: "#fff" }));
expectError(viewer.setButtonColors({ icon: 1 }));
expectType<OpenSeadragon.Viewer>(OpenSeadragon({ id: "viewer", navImages: { home: { REST: "home_rest.png", GROUP: "home_grouphover.png", HOVER: "home_hover.png", DOWN: "home_pressed.png" } } }));
viewer.destroy();

// Viewport
expectType<number>(viewer.viewport.getZoom());
expectType<OpenSeadragon.Rect>(viewer.viewport.getBounds());
expectType<OpenSeadragon.Point>(viewer.viewport.getCenter());
expectType<number>(viewer.viewport.getRotation());
expectType<boolean>(viewer.viewport.getFlip());
viewer.viewport.zoomTo(2);
viewer.viewport.panTo(new OpenSeadragon.Point(0.5, 0.5));
viewer.viewport.setRotation(45);
viewer.viewport.setFlip(true);
expectType<OpenSeadragon.Point>(viewer.viewport.viewportToImageCoordinates(0.5, 0.5));
expectType<OpenSeadragon.Point>(viewer.viewport.imageToViewportCoordinates(100, 100));
expectType<OpenSeadragon.Rect>(viewer.viewport.getHomeBounds());
expectType<number>(viewer.viewport.getHomeZoom());
expectType<number>(viewer.viewport.getMinZoom());
expectType<number>(viewer.viewport.getMaxZoom());
expectType<number>(viewer.viewport.getAspectRatio());
expectType<OpenSeadragon.Point>(viewer.viewport.getContainerSize());
expectType<OpenSeadragon.Rect>(viewer.viewport.getBoundsNoRotate());
expectType<OpenSeadragon.Point>(viewer.viewport.deltaPixelsFromPoints(new OpenSeadragon.Point(1, 1)));
expectType<OpenSeadragon.Point>(viewer.viewport.deltaPointsFromPixels(new OpenSeadragon.Point(100, 100)));
expectType<OpenSeadragon.Point>(viewer.viewport.pixelFromPoint(new OpenSeadragon.Point(0.5, 0.5)));
expectType<OpenSeadragon.Point>(viewer.viewport.pointFromPixel(new OpenSeadragon.Point(100, 100)));
expectType<OpenSeadragon.Point>(viewer.viewport.viewerElementToImageCoordinates(new OpenSeadragon.Point(100, 100)));
expectType<OpenSeadragon.Point>(viewer.viewport.imageToViewerElementCoordinates(new OpenSeadragon.Point(100, 100)));
expectType<OpenSeadragon.Point>(viewer.viewport.windowToImageCoordinates(new OpenSeadragon.Point(100, 100)));
expectType<OpenSeadragon.Point>(viewer.viewport.imageToWindowCoordinates(new OpenSeadragon.Point(100, 100)));
expectType<OpenSeadragon.Point>(viewer.viewport.viewportToViewerElementCoordinates(new OpenSeadragon.Point(0.5, 0.5)));
expectType<OpenSeadragon.Point>(viewer.viewport.viewerElementToViewportCoordinates(new OpenSeadragon.Point(100, 100)));
expectType<OpenSeadragon.Viewport>(viewer.viewport.applyConstraints());
expectType<OpenSeadragon.Viewport>(viewer.viewport.ensureVisible());
expectType<OpenSeadragon.Viewport>(viewer.viewport.fitBounds(new OpenSeadragon.Rect(0, 0, 1, 1)));
expectType<OpenSeadragon.Viewport>(viewer.viewport.fitBoundsWithConstraints(new OpenSeadragon.Rect(0, 0, 1, 1)));
expectType<OpenSeadragon.Viewport>(viewer.viewport.fitVertically());
expectType<OpenSeadragon.Viewport>(viewer.viewport.fitHorizontally());
expectType<OpenSeadragon.Viewport>(viewer.viewport.goHome());
expectType<OpenSeadragon.Viewport>(viewer.viewport.panBy(new OpenSeadragon.Point(0.1, 0.1)));
expectType<OpenSeadragon.Viewport>(viewer.viewport.resize(new OpenSeadragon.Point(800, 600)));
expectType<boolean>(viewer.viewport.update());
expectType<OpenSeadragon.Viewport>(viewer.viewport.toggleFlip());
expectType<OpenSeadragon.Rect>(viewer.viewport.viewportToImageRectangle(new OpenSeadragon.Rect(0, 0, 1, 1)));
expectType<OpenSeadragon.Rect>(viewer.viewport.imageToViewportRectangle(new OpenSeadragon.Rect(0, 0, 100, 100)));
expectType<OpenSeadragon.Rect>(viewer.viewport.viewerElementToViewportRectangle(new OpenSeadragon.Rect(0, 0, 100, 100)));
expectType<number>(viewer.viewport.viewportToImageZoom(1));
expectType<number>(viewer.viewport.imageToViewportZoom(1));

// World
expectType<number>(viewer.world.getItemCount());
expectAssignable<OpenSeadragon.TiledImage | undefined>(viewer.world.getItemAt(0));
viewer.world.addHandler("add-item", (ev) => {
    expectType<OpenSeadragon.TiledImage>(ev.item);
});

// TiledImage
viewer.addTiledImage({ tileSource: { width: 800, height: 600, tileSize: 256 } });
const item = viewer.world.getItemAt(0);
if (item) {
    expectType<OpenSeadragon.Rect>(item.getBounds());
    expectType<number>(item.getOpacity());
    expectType<boolean>(item.getFlip());
    expectType<OpenSeadragon.Point>(item.viewportToImageCoordinates(new OpenSeadragon.Point(0, 0)));
    item.setOpacity(0.5);
    item.setFlip(true);
    item.setRotation(90);
    expectType<OpenSeadragon.Point>(item.getContentSize());
    expectType<number>(item.getRotation());
    expectType<OpenSeadragon.Rect | null>(item.getClip());
    expectType<OpenSeadragon.Point>(item.imageToViewportCoordinates(100, 100));
    expectType<OpenSeadragon.Rect>(item.imageToViewportRectangle(new OpenSeadragon.Rect(0, 0, 100, 100)));
    expectType<OpenSeadragon.Rect>(item.viewportToImageRectangle(new OpenSeadragon.Rect(0, 0, 1, 1)));
    expectType<number>(item.imageToViewportZoom(1));
    expectType<number>(item.viewportToImageZoom(1));
    expectType<OpenSeadragon.Point>(item.windowToImageCoordinates(new OpenSeadragon.Point(100, 100)));
    expectType<OpenSeadragon.Point>(item.imageToWindowCoordinates(new OpenSeadragon.Point(100, 100)));
    expectType<OpenSeadragon.Point>(item.viewerElementToImageCoordinates(new OpenSeadragon.Point(100, 100)));
    expectType<OpenSeadragon.Point>(item.imageToViewerElementCoordinates(new OpenSeadragon.Point(100, 100)));
    expectType<void>(item.fitBounds(new OpenSeadragon.Rect(0, 0, 1, 1)));
    expectType<void>(item.setPosition(new OpenSeadragon.Point(0.5, 0.5)));
    expectType<void>(item.setWidth(0.5));
    expectType<void>(item.setHeight(0.5));
    expectType<void>(item.setClip(new OpenSeadragon.Rect(0, 0, 100, 100)));
    expectType<void>(item.resetCroppingPolygons());
    expectType<void>(item.destroy());
}

// Events
viewer.addHandler("open", (ev) => {
    expectType<OpenSeadragon.Viewer>(ev.eventSource);
    expectType<OpenSeadragon.TileSource>(ev.source);
});
viewer.addHandler("zoom", (ev) => {
    expectType<number>(ev.zoom);
    expectType<OpenSeadragon.Point>(ev.refPoint);
});
viewer.addHandler("canvas-click", (ev) => {
    expectType<OpenSeadragon.Point>(ev.position);
    expectType<boolean>(ev.quick);
});
viewer.addHandler("tile-loaded", (ev) => {
    expectType<OpenSeadragon.Tile>(ev.tile);
    expectType<OpenSeadragon.TiledImage>(ev.tiledImage);
});
viewer.addHandler("canvas-cooperative-gesture", (ev) => {
    expectType<"drag" | "scroll">(ev.gesture);
    expectType<string>(ev.message);
    expectType<boolean>(ev.preventDefaultAction);
});
expectError(viewer.addHandler("invalid", () => {}));

// EventSource
interface PingEvents { ping: { count: number } }
const pinger = new OpenSeadragon.EventSource<PingEvents>();
expectType<boolean>(pinger.addHandler("ping", (ev) => { expectType<number>(ev.count); }));
expectType<boolean>(pinger.addOnceHandler("ping", async () => {}, { some: "data" }, 2, 1));
expectError(pinger.addHandler("pong", () => {}));
expectType<boolean>(pinger.raiseEvent("ping", { count: 1 }));
expectType<Promise<any>>(pinger.raiseEventAwaiting("ping", { count: 1 }));
expectType<((source: OpenSeadragon.EventSource<PingEvents>, eventArgs: object) => void) | null>(pinger.getHandler("ping"));
expectType<void>(pinger.removeAllHandlers());
expectType<number>(viewer.numberOfHandlers("open"));
const untyped = new OpenSeadragon.EventSource();
expectType<boolean>(untyped.addHandler("anything", (ev) => { expectType<any>(ev); }));
const plainHandler: OpenSeadragon.EventHandler<{ count: number }> = (ev) => { expectType<number>(ev.count); };
expectType<boolean>(pinger.addHandler("ping", plainHandler));

// Point
const pt = new OpenSeadragon.Point(5, 6);
expectType<number>(pt.x);
expectType<number>(pt.y);
expectType<OpenSeadragon.Point>(pt.plus(new OpenSeadragon.Point(1, 1)));
expectType<OpenSeadragon.Point>(pt.minus(new OpenSeadragon.Point(1, 1)));
expectType<OpenSeadragon.Point>(pt.times(2));
expectType<OpenSeadragon.Point>(pt.divide(2));
expectType<number>(pt.distanceTo(new OpenSeadragon.Point(0, 0)));
expectType<boolean>(pt.equals(new OpenSeadragon.Point(5, 6)));
expectType<OpenSeadragon.Point>(pt.rotate(45));

// Rect
const rect = new OpenSeadragon.Rect(0, 0, 10, 10);
expectType<number>(rect.x);
expectType<number>(rect.y);
expectType<number>(rect.width);
expectType<number>(rect.height);
expectType<OpenSeadragon.Point>(rect.getCenter());
expectType<OpenSeadragon.Point>(rect.getTopLeft());
expectType<OpenSeadragon.Point>(rect.getBottomRight());
expectType<number>(rect.getAspectRatio());
expectType<OpenSeadragon.Rect>(rect.times(2));
expectType<OpenSeadragon.Rect>(rect.union(new OpenSeadragon.Rect(5, 5, 10, 10)));
expectType<boolean>(rect.containsPoint(pt));
expectType<OpenSeadragon.Rect>(rect.rotate(45));

// TileSource
const dziSource = new OpenSeadragon.DziTileSource(1000, 800, 256, 1, "/tiles/", "jpg", []);
expectType<number>(dziSource.aspectRatio);
expectType<OpenSeadragon.Point>(dziSource.dimensions);
expectType<number>(dziSource.maxLevel);
expectType<number>(dziSource.getTileWidth(0));
expectType<OpenSeadragon.Rect>(dziSource.getTileBounds(0, 0, 0));
expectAssignable<string | (() => string)>(dziSource.getTileUrl(0, 0, 0));
expectType<boolean>(dziSource.tileExists(0, 0, 0));
expectType<OpenSeadragon.Point>(dziSource.getTileAtPoint(0, new OpenSeadragon.Point(0.5, 0.5)));
expectType<number>(dziSource.getClosestLevel());
expectType<OpenSeadragon.Point>(dziSource.getNumTiles(0));
expectType<OpenSeadragon.Point>(dziSource.getPixelRatio(0));
expectType<string>(dziSource.getTileUrl(0, 0, 0));
expectType<string>(dziSource.queryParams);
expectType<OpenSeadragon.DisplayRect[]>(dziSource.displayRects);
expectType<OpenSeadragon.DziTileSource>(new OpenSeadragon.DziTileSource({ width: 1000, height: 800, tileSize: 254, tilesUrl: "/x_files/", fileFormat: "jpg", queryParams: "?a=1" }));
expectAssignable<OpenSeadragon.IDziTileSourceOptions>({ displayRects: [new OpenSeadragon.DisplayRect(0, 0, 10, 10, 0, 5)] });
expectType<OpenSeadragon.ConfigureOptions>(dziSource.configure({ Image: {} }, "/x.dzi"));

const iiifSource = new OpenSeadragon.IIIFTileSource({ width: 1000, height: 800, tileSize: 256 });
expectAssignable<OpenSeadragon.TileSource>(iiifSource);
expectType<string>(iiifSource.getTileUrl(0, 0, 0));
expectType<string>(iiifSource.tileFormat);
expectType<number>(iiifSource.version);
expectType<Array<{ width: number; height: number }> | undefined>(iiifSource.levelSizes);
expectType<OpenSeadragon.IIIFTileSource>(new OpenSeadragon.IIIFTileSource({
    "@context": "http://iiif.io/api/image/3/context.json",
    id: "https://example.org/iiif/image",
    width: 6000,
    height: 4000,
    profile: "level1",
    tiles: [{ width: 512, scaleFactors: [1, 2, 4, 8] }],
    sizes: [{ width: 750, height: 500 }],
    preferredFormats: ["webp", "jpg"],
    extraQualities: ["bitonal"],
    tileQuality: "default",
}));
expectAssignable<OpenSeadragon.IIIFTileSourceOptions>({ "@id": "x", identifier: "x", tile_width: 256, scale_factors: [1, 2] });
expectType<OpenSeadragon.ConfigureOptions>(iiifSource.configure({ "@context": "http://iiif.io/api/image/2/context.json" }, "/info.json"));
const imgSource = new OpenSeadragon.ImageTileSource({ url: "image.jpg" });
expectAssignable<OpenSeadragon.TileSource>(imgSource);
expectType<string>(imgSource.getTileUrl(0, 0, 0));
expectType<HTMLImageElement | null>(imgSource.image);
expectType<{ level: number; x: number; y: number }>(imgSource.getTilePostData(1, 2, 3));
expectAssignable<OpenSeadragon.ImageTileSourceOptions>({ url: "a.png", buildPyramid: false, crossOriginPolicy: "Anonymous" });
expectError(new OpenSeadragon.ImageTileSource({ buildPyramid: false }));
expectType<void>(OpenSeadragon.TileSourceCollection());
const zoomifySource = new OpenSeadragon.ZoomifyTileSource({
    width: 1000,
    height: 800,
    tileSize: 256,
    tilesUrl: "/tiles/",
});

// TileSource base
const baseSource = new OpenSeadragon.TileSource({
    width: 1000, height: 800, tileSize: 256,
    success: (source) => { expectType<OpenSeadragon.TileSource>(source); }
});
expectType<OpenSeadragon.TileSource>(new OpenSeadragon.TileSource("/info.json"));
expectType<OpenSeadragon.Point>(baseSource.getPixelRatio(3));
expectType<OpenSeadragon.Point>(baseSource.getTileAtPoint(3, new OpenSeadragon.Point(0.5, 0.5)));
expectType<OpenSeadragon.Point>(baseSource.dimensions);
expectType<string | (() => string)>(baseSource.getTileUrl(1, 0, 0));
expectType<boolean>(baseSource.addHandler("ready", (ev) => { expectType<OpenSeadragon.TileSource>(ev.eventSource); }));
expectAssignable<OpenSeadragon.TileSourceOptions>({ url: "/info.json", ajaxHeaders: { "X-Test": "1" } });
expectAssignable<OpenSeadragon.ConfigureOptions>({ anything: 1 });
expectType<XMLHttpRequest>(OpenSeadragon.makeAjaxRequest({
    url: "/info.json",
    success: (request) => { expectType<XMLHttpRequest>(request); },
    error: (request, exception) => { expectType<unknown>(exception); }
}));
expectType<void>(OpenSeadragon.jsonp({ url: "/info.js", callback: (data) => data }));

// TmsTileSource
const tmsSource = new OpenSeadragon.TmsTileSource({ width: 1000, height: 800, tileSize: 256, tilesUrl: "/tiles/" });
expectType<string>(tmsSource.tilesUrl);
expectType<OpenSeadragon.TmsTileSource>(new OpenSeadragon.TmsTileSource(1000, 800, 256, 0, "/tiles/"));
expectType<string>(tmsSource.getTileUrl(0, 0, 0));
expectType<boolean>(tmsSource.supports({ type: "tiledmapservice" }));
expectAssignable<OpenSeadragon.TileSource>(tmsSource);
expectError(new OpenSeadragon.TmsTileSource({ width: 1000, height: 800 }));

// IIPTileSource (TileSource methods mixed in, not inherited)
const iipSource = new OpenSeadragon.IIPTileSource({ iipsrv: "/fcgi-bin/iipsrv.fcgi", image: "a.tif", transform: { convolution: "sobel", gamma: 1.5 } });
expectAssignable<OpenSeadragon.TileSource>(iipSource);
expectType<string>(iipSource.getMetadataUrl());
expectType<string>(iipSource.getTileUrl(0, 0, 0));
expectType<OpenSeadragon.Point>(iipSource.getNumTiles(0));
expectType<OpenSeadragon.Rect>(iipSource.getTileBounds(0, 0, 0));
expectType<boolean>(iipSource.addHandler("open-failed", (ev) => { expectType<string>(ev.message); }));
expectType<Array<{ width: number; height: number }>>(iipSource.levelSizes);
expectError(new OpenSeadragon.IIPTileSource({ iipsrv: "/fcgi-bin/iipsrv.fcgi" }));

// IrisTileSource
const irisSource = new OpenSeadragon.IrisTileSource({ type: "iris", serverUrl: "http://localhost:3000", slideId: "1" });
expectAssignable<OpenSeadragon.TileSource>(irisSource);
expectType<string>(irisSource.getMetadataUrl());
expectType<number[]>(irisSource.levelScales);
expectType<number>(irisSource.getLevelScale(0));
expectType<string>(irisSource.getTileUrl(0, 0, 0));

// OsmTileSource
const osmSource = new OpenSeadragon.OsmTileSource({ tilesUrl: "/osm/" });
expectType<string>(osmSource.tilesUrl);
expectType<OpenSeadragon.OsmTileSource>(new OpenSeadragon.OsmTileSource(1000, 800));
expectAssignable<OpenSeadragon.OsmTileSourceOptions>({});

// ZoomifyTileSource
expectType<string>(zoomifySource.fileFormat);
expectType<string>(zoomifySource.tilesUrl);
expectType<string>(zoomifySource.getTileUrl(0, 0, 0));
expectAssignable<OpenSeadragon.ZoomifyTileSourceOptions>({ tilesUrl: "/z/", fileFormat: "png" });

// LegacyTileSource
const legacySource = new OpenSeadragon.LegacyTileSource([{ url: "a.jpg", width: 10, height: 10 }]);
expectType<OpenSeadragon.LegacyTileSourceLevel[]>(legacySource.levels);
expectType<number>(legacySource.getLevelScale(0));
expectType<OpenSeadragon.Point>(legacySource.getNumTiles(0));
expectType<boolean>(legacySource.equals(legacySource));
expectError(new OpenSeadragon.LegacyTileSource([{ url: "a.jpg", width: 10 }]));

// Overlay
const div = document.createElement("div");
viewer.addOverlay({ element: div, location: new OpenSeadragon.Rect(0, 0, 1, 1) });
viewer.addOverlay({ element: div, location: new OpenSeadragon.Point(0.5, 0.5) });
expectType<OpenSeadragon.Viewer>(viewer.removeOverlay(div));
viewer.updateOverlay(div, new OpenSeadragon.Rect(0.1, 0.1, 0.5, 0.5));
viewer.clearOverlays();

const overlay = new OpenSeadragon.Overlay({
    element: div,
    location: new OpenSeadragon.Point(0.5, 0.5),
    placement: OpenSeadragon.Placement.CENTER
});
overlay.destroy();
const pointOverlay = new OpenSeadragon.Overlay(div, new OpenSeadragon.Point(0, 0), OpenSeadragon.OverlayPlacement.BOTTOM);
expectType<OpenSeadragon.Point>(pointOverlay.location);
expectType<number | null>(pointOverlay.width);
expectType<OpenSeadragon.OverlayRotationMode>(pointOverlay.rotationMode);
expectType<OpenSeadragon.Rect>(pointOverlay.getBounds(viewer.viewport));
expectType<void>(pointOverlay.update({ placement: OpenSeadragon.Placement.CENTER, rotationMode: OpenSeadragon.OverlayRotationMode.BOUNDING_BOX }));
expectType<void>(pointOverlay.update(new OpenSeadragon.Rect(0, 0, 1, 1)));
expectAssignable<OpenSeadragon.OverlayOptions>({ element: div, location: new OpenSeadragon.Point(0, 0), onDraw: (position: OpenSeadragon.Point, size: OpenSeadragon.Point, element: Element) => undefined });
expectError(new OpenSeadragon.Overlay({ location: new OpenSeadragon.Point(0, 0) }));
expectType<2>(OpenSeadragon.OverlayRotationMode.EXACT);
expectAssignable<OpenSeadragon.OverlayRotationMode>(3);
expectNotAssignable<OpenSeadragon.OverlayRotationMode>(0);
expectType<typeof OpenSeadragon.Placement>(OpenSeadragon.OverlayPlacement);
expectAssignable<OpenSeadragon.OverlayPlacement>(OpenSeadragon.OverlayPlacement.LEFT);

// ControlAnchor: the runtime values (the old enum had BOTTOM_LEFT/BOTTOM_RIGHT swapped)
expectType<3>(OpenSeadragon.ControlAnchor.BOTTOM_RIGHT);
expectType<4>(OpenSeadragon.ControlAnchor.BOTTOM_LEFT);
expectAssignable<OpenSeadragon.ControlAnchor>(5);
expectNotAssignable<OpenSeadragon.ControlAnchor>(6);

// Control
const controlElement = document.createElement("button");
const control = new OpenSeadragon.Control(controlElement, { anchor: OpenSeadragon.ControlAnchor.ABSOLUTE, top: 10, left: "1em", width: 100, height: "50%" }, div);
expectType<OpenSeadragon.ControlAnchor>(control.anchor);
expectType<HTMLElement>(control.wrapper);
expectType<boolean>(control.isVisible());
expectType<void>(control.setVisible(false));
expectType<void>(control.setOpacity(0.5));
expectAssignable<OpenSeadragon.TControlOptions>({ anchor: OpenSeadragon.ControlAnchor.TOP_LEFT, attachToViewer: false, autoFade: false });

// ControlDock
const dock = new OpenSeadragon.ControlDock();
expectType<OpenSeadragon.ControlDock>(new OpenSeadragon.ControlDock({ element: "toolbar", id: "dock", anything: 1 }));
expectType<string>(dock.id);
expectType<OpenSeadragon.Control>(dock.controls[0]);
expectType<HTMLElement>(dock.controls.bottomleft);
expectType<void>(dock.addControl(controlElement, { anchor: OpenSeadragon.ControlAnchor.TOP_RIGHT }));
expectType<OpenSeadragon.ControlDock>(dock.removeControl("button-id"));
expectType<OpenSeadragon.ControlDock>(dock.clearControls().setControlsEnabled(true));
expectType<boolean>(dock.areControlsEnabled());
// The viewer is a ControlDock: the chainable methods return it
expectType<OpenSeadragon.Viewer>(viewer.removeControl(controlElement));
expectType<OpenSeadragon.Viewer>(viewer.setControlsEnabled(false));

// Button
const button = new OpenSeadragon.Button({
    tooltip: "Zoom In",
    onClick: (ev) => expectType<OpenSeadragon.Button>(ev.eventSource)
});
expectType<OpenSeadragon.ButtonState>(button.currentState);
expectType<HTMLElement>(button.element);
button.enable();
button.disable();
button.destroy();
expectType<boolean>(button.isDisabled());
expectType<boolean>(button.addHandler("press", (ev) => expectType<OpenSeadragon.Button>(ev.eventSource)));
expectAssignable<OpenSeadragon.EventSource<OpenSeadragon.ButtonEventMap>>(button);
expectAssignable<OpenSeadragon.ButtonOptions>({ srcRest: "rest.png", fadeDelay: 0, fadeLength: 2000, clickTimeThreshold: 300, clickDistThreshold: 5 });
expectType<0>(OpenSeadragon.ButtonState.REST);
expectType<3>(OpenSeadragon.ButtonState.DOWN);
expectNotAssignable<OpenSeadragon.ButtonState>(4);

// ButtonGroup: buttons is optional (it defaults to none)
const buttonGroup = new OpenSeadragon.ButtonGroup({ clickTimeThreshold: 300 });
expectType<OpenSeadragon.ButtonGroup>(new OpenSeadragon.ButtonGroup({ buttons: [button], element: document.createElement("div") }));
expectType<OpenSeadragon.Button[]>(buttonGroup.buttons);
expectType<HTMLElement>(buttonGroup.element);
expectType<OpenSeadragon.MouseTracker>(buttonGroup.tracker);
expectType<void>(buttonGroup.addButton(button));
expectType<void>(buttonGroup.destroy());

// ReferenceStrip: the viewer is required, every other option is copied onto the strip
const strip = new OpenSeadragon.ReferenceStrip({ viewer, scroll: "vertical", sizeRatio: 0.1, width: 300, height: 70, tileSources: [] });
expectType<HTMLElement>(strip.element);
expectType<OpenSeadragon.Viewer>(strip.viewer);
expectType<void>(strip.setFocus(2));
expectType<boolean>(strip.update());
expectType<void>(strip.destroy());
expectError(new OpenSeadragon.ReferenceStrip({ scroll: "vertical" }));
expectAssignable<OpenSeadragon.ReferenceStripOptions>({ viewer, id: null, width: null });

// MouseTracker
const tracker = new OpenSeadragon.MouseTracker({
    element: document.createElement("div"),
    cooperativeGestureHandling: true,
    clickHandler: (ev) => expectType<OpenSeadragon.MouseTracker>(ev.eventSource)
});
expectType<number>(tracker.getActivePointerCount());
expectType<boolean>(tracker.cooperativeGestureHandling);
expectType<OpenSeadragon.MouseTracker>(tracker.setCooperativeGestureHandling(false));
tracker.setTracking(true);
expectType<boolean>(tracker.isTracking());
expectType<boolean>(tracker.hasGestureHandlers);
const touches = tracker.getActivePointersListByType("touch");
expectType<OpenSeadragon.GesturePointList>(touches);
expectType<OpenSeadragon.GesturePoint | null>(touches.getPrimary());
expectType<typeof OpenSeadragon.GesturePointList>(OpenSeadragon.MouseTracker.GesturePointList);
expectType<OpenSeadragon.MouseTracker>(new OpenSeadragon.MouseTracker(document.createElement("div"), 300, 5));
tracker.pinchHandler = (ev) => expectType<number>(ev.distance);
expectError(tracker.pinchHandler = (ev) => ev.position);
expectError(OpenSeadragon.MouseTracker.subscribeEvents);
tracker.destroy();

// Navigator
if (viewer.navigator) {
    expectType<OpenSeadragon.Navigator>(viewer.navigator);
    viewer.navigator.setFlip(true);
    viewer.navigator.update();
}

// Drawer
expectType<OpenSeadragon.DrawerBase>(viewer.drawer);
expectType<boolean>(viewer.drawer.canRotate());
expectType<OpenSeadragon.Point>(viewer.drawer.viewportCoordToDrawerCoord(new OpenSeadragon.Point(0, 0)));
expectType<string>(viewer.drawer.getId());
expectType<string[]>(viewer.drawer.getSupportedDataFormats());
expectType<OpenSeadragon.BaseDrawerOptions>(viewer.drawer.options);
expectType<boolean>(OpenSeadragon.HTMLDrawer.isSupported());
expectType<string>(OpenSeadragon.HTMLDrawer.imageCacheType);
expectType<string>(OpenSeadragon.HTMLDrawer.canvasCacheType);
expectType<boolean>(OpenSeadragon.CanvasDrawer.isSupported());
expectType<boolean>(OpenSeadragon.WebGLDrawer.isSupported());
const webglDrawerOptions: OpenSeadragon.WebGLDrawerOptions = { usePrivateCache: true, unpackWithPremultipliedAlpha: false };
expectType<OpenSeadragon.WebGLDrawerOptions>(webglDrawerOptions);

// Tile
// postData accepts null (the viewer passes getTilePostData()'s default).
const tile = new OpenSeadragon.Tile(0, 0, 0, new OpenSeadragon.Rect(0, 0, 256, 256), true, "tile.jpg", null as any, false, {}, new OpenSeadragon.Rect(0, 0, 256, 256), null, "key");
// A tile's ajaxHeaders are null unless tiles load with AJAX; hasTransparency accepts that.
expectType<boolean>(baseSource.hasTransparency(null, "tile.png", tile.ajaxHeaders, tile.postData));
expectType<number>(tile.level);
expectType<number>(tile.x);
expectType<number>(tile.y);
expectType<boolean>(tile.loaded);
expectType<string>(tile.getUrl());
expectType<OpenSeadragon.Point>(tile.getTranslationForEdgeSmoothing(1, new OpenSeadragon.Point(256, 256), new OpenSeadragon.Point(256, 256)));
expectType<OpenSeadragon.Point>(tile.getTranslationForEdgeSmoothing(undefined, new OpenSeadragon.Point(256, 256), new OpenSeadragon.Point(256, 256)));
expectType<string>(tile.toString());
expectType<void>(tile.unload());
expectType<string>(tile.cacheKey);
tile.cacheKey = "other";
expectType<string>(tile.originalCacheKey);
expectType<OpenSeadragon.Rect>(tile.sourceBounds);
expectType<boolean>(tile.loadWithAjax);
// null when the tile is not loaded with AJAX / has no POST data
expectType<object | null>(tile.ajaxHeaders);
expectType<string | object | null>(tile.postData);
// getTilePostData may return a FormData
expectType<OpenSeadragon.Tile>(new OpenSeadragon.Tile(0, 0, 0, new OpenSeadragon.Rect(0, 0, 1, 1), true, "t.jpg", undefined, true, {}, new OpenSeadragon.Rect(0, 0, 1, 1), new FormData(), "k"));
// processing was published before the conversion and still is
expectType<boolean | number>(tile.processing);
// undefined when the key has no cache; null without one
expectType<OpenSeadragon.CacheRecord | undefined>(tile.getCache());
expectType<OpenSeadragon.CacheRecord | undefined>(tile.getCache("other"));
expectType<number>(tile.getCacheSize());
expectType<boolean>(tile.equals(tile));
expectType<number>(tile.getScaleForEdgeSmoothing());
// the deprecated accessors, as the code behaves
expectType<object | undefined>(tile.image);
expectType<object | undefined>(tile.getImage());
expectType<CanvasRenderingContext2D | undefined>(tile.context2D);
expectType<CanvasRenderingContext2D | undefined>(tile.getCanvasContext());
expectType<OpenSeadragon.CacheRecord | undefined>(tile.cacheImageRecord);
expectType<HTMLElement | null>(tile.element);
expectType<Element | null>(tile.imgElement);
expectType<CSSStyleDeclaration | null>(tile.style);

// Spring
const spring = new OpenSeadragon.Spring({ springStiffness: 5, animationTime: 1.5 });
expectType<number>(spring.current.value);
spring.springTo(1);
spring.update();
expectType<boolean>(spring.isAtTargetValue());
expectType<OpenSeadragon.TSpringObj>(spring.target);
spring.resetTo(2);
spring.shiftBy(1);
spring.setExponential(true);
// the legacy ( initialValue, config ) constructor is not part of the typed API
expectError(new OpenSeadragon.Spring(1, { springStiffness: 5, animationTime: 1.5 }));

// Mat3
const mat = OpenSeadragon.Mat3.makeIdentity();
expectType<OpenSeadragon.Mat3>(mat);
expectType<OpenSeadragon.Mat3>(OpenSeadragon.Mat3.makeRotation(Math.PI / 4));
expectType<OpenSeadragon.Mat3>(mat.multiply(OpenSeadragon.Mat3.makeScaling(2, 2)));

// Enums - verify they exist and are accessible
const _enumTest1 = OpenSeadragon.ButtonState.REST;
const _enumTest2 = OpenSeadragon.ControlAnchor.TOP_LEFT;
const _enumTest3 = OpenSeadragon.Placement.CENTER;
const _enumTest4 = OpenSeadragon.OverlayRotationMode.EXACT;

// Placement: a frozen object of numbers (value) and their union (type)
expectType<0>(OpenSeadragon.Placement.CENTER);
expectAssignable<OpenSeadragon.Placement>(OpenSeadragon.Placement.BOTTOM_LEFT);
expectAssignable<OpenSeadragon.Placement>(8);
const placementValue = OpenSeadragon.Placement.LEFT as OpenSeadragon.Placement;
expectType<0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8>(placementValue);
expectError(((): OpenSeadragon.Placement => 9)());
expectError(OpenSeadragon.Placement.CENTER = 1);
expectType<OpenSeadragon.PlacementProperties>(OpenSeadragon.Placement.properties[OpenSeadragon.Placement.TOP]);
expectType<boolean>(OpenSeadragon.Placement.properties[placementValue].isHorizontallyCentered);
expectError(OpenSeadragon.Placement.properties[0].isTop = true);

// PriorityQueue
const queue = new OpenSeadragon.PriorityQueue<string, number>();
expectType<void>(queue.insert("item1", 10));
expectType<OpenSeadragon.PriorityQueue.Node<string, number> | undefined>(queue.remove());
expectType<number | undefined>(queue.peek());
expectType<number>(queue.getCount());
expectType<boolean>(queue.isEmpty());
expectType<void>(queue.clear());

// CacheRecord
const cacheRecord = new OpenSeadragon.CacheRecord();
expectType<boolean>(cacheRecord.loaded);
expectType<any>(cacheRecord.data);
expectType<string>(cacheRecord.type);
expectType<void>(cacheRecord.destroy());
expectType<Promise<any>>(cacheRecord.await());
expectType<Promise<any>>(cacheRecord.setDataAs("test", "image"));
expectType<Promise<any>>(cacheRecord.getDataAs("image"));
expectType<any>(cacheRecord.getImage());
expectType<any>(cacheRecord.getRenderedContext());
expectType<Promise<any>>(cacheRecord.transformTo(["context2d", "image"]));
expectType<number>(cacheRecord.getTileCount());
expectType<string>(cacheRecord.toString());

// InternalCacheRecord
const internalRecord = new OpenSeadragon.InternalCacheRecord({}, "drawer-1", (data: any) => undefined);
expectType<number>(internalRecord.tstamp);
expectType<boolean>(internalRecord.failed);
expectType<string>(internalRecord.type);
expectType<Promise<any>>(internalRecord.await());
expectType<void>(internalRecord.destroy());

// TileCache
const tileCache = new OpenSeadragon.TileCache();
expectType<OpenSeadragon.TileCache>(new OpenSeadragon.TileCache({ maxImageCacheCount: 50 }));
expectAssignable<OpenSeadragon.TileCacheOptions>({});
declare const someTile: OpenSeadragon.Tile;
expectType<OpenSeadragon.CacheRecord>(tileCache.cacheTile({ tile: someTile, data: {}, dataType: "context2d", cutoff: 0 }));
expectAssignable<OpenSeadragon.CacheTileOptions>({ tile: someTile, image: new Image() });
expectError(tileCache.cacheTile({ data: {} }));
expectType<OpenSeadragon.CacheRecord | undefined>(tileCache.getCacheRecord("key"));
expectType<OpenSeadragon.Tile[]>(tileCache.getLoadedTilesFor(null));
expectType<number>(tileCache.numCachesLoaded());
expectType<void>(tileCache.unloadTile(someTile, true));
expectType<void>(tileCache.clear());

// Utilities
expectType<any>(OpenSeadragon.extend({}, { a: 1 }));
expectType<any>(OpenSeadragon.extend(true, {}, { a: { b: 1 } }, { c: 2 }));
expectType<Readonly<{ a: number }>>(OpenSeadragon.freezeObject({ a: 1 }));

// Options and DEFAULT_SETTINGS (src/types/options.ts, src/util/settings.ts):
// the options whose default is null accept null.
expectType<OpenSeadragon.Options>(OpenSeadragon.DEFAULT_SETTINGS);
expectAssignable<OpenSeadragon.Options>({ tileSources: null, xmlPath: null, minZoomLevel: null, navigatorPosition: null, navigatorTop: null });
expectAssignable<OpenSeadragon.Options>({ compositeOperation: null, placeholderFillStyle: null, navigationControlAnchor: null });
expectAssignable<OpenSeadragon.Options>({ navigatorPosition: "BOTTOM_LEFT", compositeOperation: "multiply" });
expectNotAssignable<OpenSeadragon.Options>({ navigatorPosition: "MIDDLE" });
expectAssignable<OpenSeadragon.ImageOptions>({ compositeOperation: null, placeholderFillStyle: null });
expectType<OpenSeadragon.BROWSERS>(OpenSeadragon.Browser.vendor);
expectType<string>(OpenSeadragon.version.versionStr);
expectType<boolean>(OpenSeadragon.supportsCanvas);

// Namespace utilities (src/util/), now generated from the sources
const maybeFunction: unknown = () => 1;
if (OpenSeadragon.isFunction(maybeFunction)) {
    expectType<(...args: any[]) => any>(maybeFunction);
}
expectType<boolean>(OpenSeadragon.isArray([]));
expectType<string>(OpenSeadragon.type(null));
expectType<boolean>(OpenSeadragon.isPlainObject({}));
expectType<boolean>(OpenSeadragon.isWindow(window));
expectType<boolean>(OpenSeadragon.isEmptyObject({}));
expectType<boolean>(OpenSeadragon.isCanvasTainted(document.createElement("canvas")));
expectType<void>(OpenSeadragon.trace("message"));
expectType<number>(OpenSeadragon.indexOf([1, 2], 2));
expectType<never>(OpenSeadragon.createFromDZI());
// The enum-like objects: frozen values and the union of them.
expectType<0>(OpenSeadragon.BROWSERS.UNKNOWN);
expectType<OpenSeadragon.BROWSERS>(OpenSeadragon.Browser.vendor);
expectAssignable<OpenSeadragon.BROWSERS>(OpenSeadragon.BROWSERS.CHROMEEDGE);
expectNotAssignable<OpenSeadragon.BROWSERS>(8);
expectType<2>(OpenSeadragon.SUBPIXEL_ROUNDING_OCCURRENCES.ALWAYS);
expectAssignable<OpenSeadragon.SUBPIXEL_ROUNDING_OCCURRENCES>(OpenSeadragon.SUBPIXEL_ROUNDING_OCCURRENCES.ONLY_AT_REST);
expectNotAssignable<OpenSeadragon.SUBPIXEL_ROUNDING_OCCURRENCES>(3);
// DOM and events
expectType<OpenSeadragon.Point>(OpenSeadragon.getMousePosition(new MouseEvent("click")));
expectType<OpenSeadragon.Point>(OpenSeadragon.getMousePosition({ pageX: 1, pageY: 2 }));
expectAssignable<OpenSeadragon.MousePositionEvent>({ clientX: 1, clientY: 2 });
expectType<HTMLImageElement>(OpenSeadragon.makeTransparentImage("a.png"));
expectType<OpenSeadragon.Viewer>(OpenSeadragon.getViewer("viewer"));
expectType<void>(OpenSeadragon.cancelEvent(new Event("click")));
expectType<boolean>(OpenSeadragon.eventIsCanceled(new Event("click")));
expectType<void>(OpenSeadragon.stopEvent(new Event("click")));
expectError(OpenSeadragon.stopEvent());
expectType<boolean | AddEventListenerOptions>(OpenSeadragon.normalizeEventListenerOptions());
expectType<boolean | AddEventListenerOptions>(OpenSeadragon.normalizeEventListenerOptions({ passive: true }));
expectAssignable<OpenSeadragon.EventListenerOptionsArgument>(true);
// URLs and AJAX
expectType<string | null>(OpenSeadragon.getUrlParameter("id"));
expectType<XMLHttpRequest>(OpenSeadragon.makeAjaxRequest("/info.json", (request) => {
    expectType<XMLHttpRequest>(request);
}, (request, exception) => { expectType<unknown>(exception); }));
expectError(OpenSeadragon.makeAjaxRequest("/info.json"));
expectAssignable<OpenSeadragon.AjaxRequestOptions>({ url: "/info.json", postData: "a=1", withCredentials: true });
expectAssignable<OpenSeadragon.JsonpOptions>({ url: "/info.js", callback: () => undefined });
expectType<Document>(OpenSeadragon.parseXml("<a/>"));
expectType<boolean>(OpenSeadragon.imageFormatSupported("png"));

// strings
expectType<string>(OpenSeadragon.getString("Errors.Dzi"));
expectType<string>(OpenSeadragon.getString("Errors.OpenFailed", "url", 404));
expectType<void>(OpenSeadragon.setString("Tooltips.Home", "Start"));
expectError(OpenSeadragon.getString());

// WebAssembly
expectType<OpenSeadragon.WasmStatus>(OpenSeadragon.wasmStatus());
expectType<OpenSeadragon.WasmModuleStatus>(OpenSeadragon.wasmStatus().core);
expectType<OpenSeadragon.WasmModuleStatus>(OpenSeadragon.wasmStatus().codecs.jxl);
expectAssignable<OpenSeadragon.Options>({ wasm: "auto", wasmUrl: "/static/osd/wasm/" });
expectAssignable<OpenSeadragon.Options>({ wasm: false, wasmUrl: null });
expectError(OpenSeadragon({ id: "viewer", wasm: "always" }));
expectAssignable<OpenSeadragon.WasmMode>(true);
expectType<OpenSeadragon.WasmModuleStatus>(OpenSeadragon.wasmStatus().codecs.osd_tiff);

// High-bit-depth tiles and ImageOps
const rawWindow: OpenSeadragon.RawPixelsWindow = { center: 2048, width: 4096 };
expectAssignable<OpenSeadragon.Options>({ rawPixelsWindow: rawWindow });
expectAssignable<OpenSeadragon.Options>({ rawPixelsWindow: null });
expectAssignable<OpenSeadragon.TileSourceSpecifier>({ tileSource: "/slide.dzi", rawPixelsWindow: rawWindow });
expectError(OpenSeadragon({ id: "viewer", rawPixelsWindow: { center: 1 } }));
const tiledItem = viewer.world.getItemAt(0);
expectType<OpenSeadragon.RawPixelsWindow | null>(tiledItem.rawPixelsWindow);
expectType<void>(tiledItem.setRawPixelsWindow(rawWindow));
expectType<void>(tiledItem.setRawPixelsWindow(null));
const imageData = new ImageData(4, 4);
const raw16: OpenSeadragon.RawPixels = { width: 1, height: 1, channels: 1, bitDepth: 16, data: new Uint16Array(1) };
expectNotAssignable<OpenSeadragon.RawPixels>({ width: 1, height: 1, channels: 5, bitDepth: 16, data: new Uint16Array(1) });
expectType<ImageData>(OpenSeadragon.ImageOps.brightness(imageData, 10));
expectType<ImageData>(OpenSeadragon.ImageOps.contrast(imageData, -20));
expectType<ImageData>(OpenSeadragon.ImageOps.invert(imageData));
expectType<ImageData>(OpenSeadragon.ImageOps.greyscale(imageData));
expectType<ImageData>(OpenSeadragon.ImageOps.threshold(imageData, 128));
expectType<ImageData>(OpenSeadragon.ImageOps.levels(imageData, 10, 240));
expectType<ImageData>(OpenSeadragon.ImageOps.levels(imageData, 10, 240, 1.2));
expectType<ImageData>(OpenSeadragon.ImageOps.colormap(imageData, new Uint8Array(768)));
expectType<ImageData>(OpenSeadragon.ImageOps.windowLevel(raw16));
expectType<ImageData>(OpenSeadragon.ImageOps.windowLevel(raw16, 2048, 4096));
expectType<Promise<ImageData>>(OpenSeadragon.ImageOps.brightnessAsync(imageData, 10));
expectType<Promise<ImageData>>(OpenSeadragon.ImageOps.windowLevelAsync(raw16, 2048, 4096));
expectType<OpenSeadragon.WasmMode>(OpenSeadragon.ImageOps.wasm);
OpenSeadragon.ImageOps.wasmUrl = "/static/osd/wasm/";
expectError(OpenSeadragon.ImageOps.brightness(imageData));
expectError(OpenSeadragon.ImageOps.colormap(imageData, [0, 0, 0]));

// full screen
expectType<boolean>(OpenSeadragon.supportsFullScreen);
expectType<boolean>(OpenSeadragon.isFullScreen());
expectType<Element | null>(OpenSeadragon.getFullScreenElement());
expectType<Promise<void> | void>(OpenSeadragon.requestFullScreen(document.body));
expectError(OpenSeadragon.requestFullScreen());
expectType<void>(OpenSeadragon.exitFullScreen());
expectType<string>(OpenSeadragon.fullScreenEventName);
expectType<OpenSeadragon.FullScreenApi>(OpenSeadragon.fullScreenApi);
expectType<boolean>(OpenSeadragon.fullScreenApi.isFullScreen());
expectType<Element>(OpenSeadragon.getElement("id"));
expectType<OpenSeadragon.Point>(OpenSeadragon.getElementOffset(document.createElement("div")));
expectType<OpenSeadragon.Point>(OpenSeadragon.getWindowSize());
expectType<void>(OpenSeadragon.setElementTouchAction("id", "pan-x pan-y"));
expectType<string>(OpenSeadragon.version.versionStr);
expectType<boolean>(OpenSeadragon.supportsCanvas);

// ImageLoader, ImageJob, BatchImageJob
const imageLoader = new OpenSeadragon.ImageLoader({ jobLimit: 4, timeout: 1000, tileRetryMax: 2, tileRetryDelay: 100 });
expectType<number>(imageLoader.jobLimit);
expectType<number>(imageLoader.tileRetryMax);
expectType<Array<OpenSeadragon.ImageJob | OpenSeadragon.BatchImageJob>>(imageLoader.jobQueue);
expectType<OpenSeadragon.ImageJob[]>(imageLoader.failedTiles);
expectType<boolean>(imageLoader.canAcceptNewJob());
expectType<void>(imageLoader.clear());
expectType<void>(imageLoader.clear(true));
const jobSource = new OpenSeadragon.TileSource({ width: 10, height: 10 });
expectType<boolean>(imageLoader.addJob({
    src: "tile.png",
    source: jobSource,
    crossOriginPolicy: false,
    ajaxHeaders: null,
    postData: { k: "v" },
    callback: (data, errorMsg, request, dataType, tries) => {
        expectType<string | null>(errorMsg);
        expectType<XMLHttpRequest | null>(request);
        expectType<string | null | undefined>(dataType);
        expectType<number>(tries);
    },
    abort: () => {},
}));
expectType<boolean>(imageLoader.addJob({ source: jobSource, callback: () => {} }));
expectError(imageLoader.addJob({ source: jobSource, callback: (data: unknown, errorMsg: number) => {} }));
expectError(new OpenSeadragon.ImageLoader({ jobLimit: "4" }));

const imageJob = new OpenSeadragon.ImageJob({ src: "tile.png", source: jobSource, callback: (job) => expectType<OpenSeadragon.ImageJob>(job) });
expectType<string>(imageJob.src);
expectType<number | null>(imageJob.jobId);
expectType<string | null>(imageJob.errorMsg);
expectType<string | null | undefined>(imageJob.dataType);
expectType<string | boolean>(imageJob.crossOriginPolicy);
expectType<void>(imageJob.finish(new Image(), null, "image"));
expectType<void>(imageJob.finish(new Image(), null));
expectType<void>(imageJob.fail("failed", null));
expectType<void>(imageJob.abort());
expectType<void>(imageJob.abort("reason"));

const batchJob = new OpenSeadragon.BatchImageJob({ source: jobSource, jobs: [imageJob] });
expectType<OpenSeadragon.ImageJob[]>(batchJob.jobs);
expectType<void>(batchJob.start());
expectType<void>(batchJob.abort());
expectType<void>(batchJob.fail("failed", null));
expectError(new OpenSeadragon.BatchImageJob({ jobs: [imageJob] }));

// DataTypeConverter
expectType<OpenSeadragon.DataTypeConverter>(OpenSeadragon.converter);
expectType<OpenSeadragon.DataTypeConverter>(new OpenSeadragon.DataTypeConverter());
expectType<void>(OpenSeadragon.converter.learn("myType", "image", (tile, data: string) => {
    expectType<OpenSeadragon.Tile>(tile);
    return new Image();
}, 1, 2));
expectType<void>(OpenSeadragon.converter.learn("myType", "context2d", async () => document.createElement("canvas").getContext("2d")));
expectError(OpenSeadragon.converter.learn("myType", "image", "not a function"));
expectType<void>(OpenSeadragon.converter.learnDestroy("myType", (data: unknown) => undefined));
const conversionTile = {} as OpenSeadragon.Tile;
expectType<Promise<HTMLImageElement | undefined>>(OpenSeadragon.converter.convert<HTMLImageElement>(conversionTile, "x", "myType", "image", "context2d"));
expectType<Promise<any>>(OpenSeadragon.converter.copy(conversionTile, "x", "myType"));
expectType<Promise<any> | undefined>(OpenSeadragon.converter.destroy("x", "myType"));
const conversionPath = OpenSeadragon.converter.getConversionPath("image", ["context2d", "rasterBlob"]);
expectType<OpenSeadragon.ConversionStep[] | undefined>(conversionPath);
if (conversionPath) {
    expectType<string>(conversionPath[0].target.value);
    expectType<number>(conversionPath[0].weight);
    expectType<OpenSeadragon.TypeConverter>(conversionPath[0].transform);
}
expectType<string | undefined>(OpenSeadragon.converter.getConversionPathFinalType(conversionPath));
expectType<string[]>(OpenSeadragon.converter.getKnownTypes());
expectType<boolean>(OpenSeadragon.converter.existsType("image"));
expectType<string>(OpenSeadragon.converter.guessType(new Image()));
const typedConverter: OpenSeadragon.TypeConverter<string, number> = (tile, data) => data.length;
expectAssignable<OpenSeadragon.TypeDestructor<number>>((data: number) => data);

// Viewport (src/viewport.ts)
const standaloneViewport = new OpenSeadragon.Viewport({
    containerSize: new OpenSeadragon.Point(800, 600),
    margins: { left: 10 },
    visibilityRatio: 0.5,
    viewer: null
});
expectType<OpenSeadragon.Viewer | null>(standaloneViewport.viewer);
expectType<OpenSeadragon.Point>(standaloneViewport.containerSize);
expectType<OpenSeadragon.ViewportMargins>(standaloneViewport.getMargins());
standaloneViewport.setMargins({ top: 5 });
const constrained = standaloneViewport.getConstrainedBounds();
expectAssignable<OpenSeadragon.Rect>(constrained);
expectType<boolean>(constrained.constraintApplied);
expectType<boolean>(constrained.xConstrained);
expectType<OpenSeadragon.Viewport>(standaloneViewport.zoomTo(2, null, true));
expectType<OpenSeadragon.Viewport>(standaloneViewport.rotateTo(90, null, true));
expectType<OpenSeadragon.Rect>(standaloneViewport.imageToViewportRectangle(0, 0, 10, 10));
expectType<OpenSeadragon.Point>(standaloneViewport.viewportToImageCoordinates(new OpenSeadragon.Point(0, 0)));
expectType<number>(standaloneViewport.degrees);
// The deprecated positional form.
expectType<OpenSeadragon.Viewport>(new OpenSeadragon.Viewport(new OpenSeadragon.Point(800, 600), new OpenSeadragon.Point(1, 1)));
expectError(standaloneViewport.zoomSpring);
expectError(standaloneViewport._contentBounds);

// World (src/world.ts)
expectType<OpenSeadragon.Viewer>(viewer.world.viewer);
viewer.world.arrange();
viewer.world.arrange({ layout: "vertical", rows: 2, immediately: true });
expectAssignable<OpenSeadragon.WorldArrangeOptions>({ tileSize: 10, tileMargin: 2 });
expectType<Promise<void>>(viewer.world.requestInvalidate());
expectType<Promise<void>>(viewer.world.requestTileInvalidateEvent([]));
expectType<boolean>(viewer.world.tileSelectionChanged());
expectError(viewer.world._items);
expectError(viewer.world.arrange({ layout: "diagonal" }));

// TiledImage (src/tiledimage.ts)
expectType<OpenSeadragon.DrawTileInfo[]>(item.lastDrawn);
expectType<OpenSeadragon.DrawTileInfo[]>(item.getTilesToDraw());
expectType<OpenSeadragon.Rect | null | false>(item.getDrawArea());
expectType<OpenSeadragon.Rect | null>(item.getLoadArea());
expectType<string | null>(item.getCompositeOperation());
expectType<Promise<void>>(item.requestInvalidate());
item.setCroppingPolygons([[{ x: 1, y: 2 }, { x: 3, y: 4 }, { x: 5, y: 1 }]]);
expectType<OpenSeadragon.Point>(item.viewportToImageCoordinates(new OpenSeadragon.Point(0, 0), true));
expectType<OpenSeadragon.Rect>(item.imageToViewportRectangle(new OpenSeadragon.Rect(0, 0, 10, 10), true));
expectAssignable<Partial<OpenSeadragon.TiledImageInitOptions>>({ animationTime: 1.2, degrees: 90, flipped: true });
expectError(item._tilesToDraw);
expectError(item.opacity);
expectError(OpenSeadragon.TiledImage.computeVisibleTiles);
