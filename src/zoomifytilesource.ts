import $ from "./openseadragon.js";
import { TileSource, type ConfigureOptions, type TileSourceOptions } from "./tilesource";
import { keepEs5PrototypeShape } from "./internal/inherit";

/** Options of {@link OpenSeadragon.ZoomifyTileSource}. */
export interface ZoomifyTileSourceOptions extends TileSourceOptions {
    width?: number;
    height?: number;
    tileSize?: number;
    tilesUrl: string;
    fileFormat?: string;
}

/** Columns and rows (or width and height) of one level. */
interface Size {
    x: number;
    y: number;
}

/** What the constructor adds to the options before passing them on. */
interface ZoomifyConfig extends ZoomifyTileSourceOptions {
    imageSizes: Size[];
    gridSize: Size[];
}

function getGridSize( width: number, height: number, tileSize: number ): Size {
    return {
        x: Math.ceil(width / tileSize),
        y: Math.ceil(height / tileSize)
    };
}

/**
 * @class ZoomifyTileSource
 * @classdesc A tilesource implementation for the zoomify format.
 *
 * A description of the format can be found here:
 * https://ecommons.cornell.edu/bitstream/handle/1813/5410/Introducing_Zoomify_Image.pdf
 *
 * There are two ways of creating a zoomify tilesource for openseadragon
 *
 * 1) Supplying all necessary information in the tilesource object. A minimal example object for this method looks like this:
 *
 * {
 *      type: "zoomifytileservice",
 *      width: 1000,
 *      height: 1000,
 *      tilesUrl: "/test/data/zoomify/"
 * }
 *
 * The tileSize is set to 256 (the usual Zoomify default) when it is not defined. The tileUrl must the path to the image _directory_.
 *
 * 2) Loading image metadata from xml file: (CURRENTLY NOT SUPPORTED)
 *
 * When creating zoomify formatted images one "xml" like file with name ImageProperties.xml
 * will be created as well. Here is an example of such a file:
 *
 * <IMAGE_PROPERTIES WIDTH="1000" HEIGHT="1000" NUMTILES="21" NUMIMAGES="1" VERSION="1.8" TILESIZE="256" />
 *
 * To use this xml file as metadata source you must supply the path to the ImageProperties.xml file and leave out all other parameters:
 * As stated above, this method of loading a zoomify tilesource is currently not supported
 *
 * {
 *      type: "zoomifytileservice",
 *      tilesUrl: "/test/data/zoomify/ImageProperties.xml"
 * }
 *
 * @memberof OpenSeadragon
 * @extends OpenSeadragon.TileSource
 * @param {Number} width - the pixel width of the image.
 * @param {Number} height
 * @param {Number} tileSize
 * @param {String} tilesUrl
 */
export class ZoomifyTileSource extends TileSource {
    /** The prefix of the tile URLs (the image directory). */
    declare tilesUrl: string;
    /** The tile file extension, "jpg" by default. */
    declare fileFormat: string;
    /** @internal Image size of each level, smallest first. */
    declare imageSizes: Size[];
    /** @internal Tile columns and rows of each level, smallest first. */
    declare gridSize: Size[];

    constructor( options: ZoomifyTileSourceOptions ) {
        if(typeof options.tileSize === 'undefined'){
            options.tileSize = 256;
        }

        if(typeof options.fileFormat === 'undefined'){
            // (Copied to the instance by the base constructor.)
            options.fileFormat = 'jpg';
        }

        const config = options as ZoomifyConfig;
        const tileSize = config.tileSize as number;
        const currentImageSize = {
            x: config.width as number,
            y: config.height as number
        };
        config.imageSizes = [{
            x: config.width as number,
            y: config.height as number
        }];
        config.gridSize = [getGridSize(currentImageSize.x, currentImageSize.y, tileSize)];

        while (parseInt(String(currentImageSize.x), 10) > tileSize || parseInt(String(currentImageSize.y), 10) > tileSize) {
            currentImageSize.x = Math.floor(currentImageSize.x / 2);
            currentImageSize.y = Math.floor(currentImageSize.y / 2);
            config.imageSizes.push({
                x: currentImageSize.x,
                y: currentImageSize.y
            });
            config.gridSize.push(getGridSize(currentImageSize.x, currentImageSize.y, tileSize));
        }
        config.imageSizes.reverse();
        config.gridSize.reverse();
        config.minLevel = 0;
        config.maxLevel = config.gridSize.length - 1;

        super(config);
    }

    /** @internal */
    _getGridSize( width: number, height: number, tileSize: number ): Size {
        return getGridSize(width, height, tileSize);
    }

    /** @internal */
    _calculateAbsoluteTileNumber( level: number, x: number, y: number ): number {
        let num = 0;
        let size;

        //Sum up all tiles below the level we want the number of tiles
        for (let z = 0; z < level; z++) {
            size = this.gridSize[z];
            num += size.x * size.y;
        }
        //Add the tiles of the level
        size = this.gridSize[level];
        num += size.x * y + x;
        return num;
    }

    /**
     * Determine if the data and/or url imply the image service is supported by
     * this tile source.
     * @function
     * @param {Object|Array} data
     * @param {String} [url]
     */
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the base signature
    override supports( data: any, url?: string ): boolean {
        return !!(data.type && "zoomifytileservice" === data.type);
    }

    /**
     *
     * @function
     * @param {Object} data - the raw configuration
     * @param {String} url - the url the data was retrieved from if any.
     * @param {String} postData - HTTP POST data in k=v&k2=v2... form or null
     * @returns {Object} options - A dictionary of keyword arguments sufficient
     *      to configure this tile sources constructor.
     */
    override configure(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the base signature
        data: string | object | any[] | Document,
        url?: string,
        postData?: string
    ): ConfigureOptions {
        return data as ConfigureOptions;
    }

    /**
     * @function
     * @param {Number} level
     * @param {Number} x
     * @param {Number} y
     */
    override getTileUrl( level: number, x: number, y: number ): string {
        const num = this._calculateAbsoluteTileNumber(level, x, y);
        const result = Math.floor(num / 256);
        return this.tilesUrl + 'TileGroup' + result + '/' + level + '-' + x + '-' + y + '.' + this.fileFormat;

    }

    /**
     * Equality comparator
     */
    override equals( otherSource: TileSource ): boolean {
        return !!otherSource && this.tilesUrl === ( otherSource as ZoomifyTileSource ).tilesUrl;
    }
}

keepEs5PrototypeShape(ZoomifyTileSource);
$.ZoomifyTileSource = ZoomifyTileSource;
