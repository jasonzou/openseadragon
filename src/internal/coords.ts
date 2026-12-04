/*
 * OpenSeadragon - coordinate math of the Viewport
 *
 * Copyright (C) 2009 CodePlex Foundation
 * Copyright (C) 2010-2025 OpenSeadragon contributors
 *
 * Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the following conditions are
 * met:
 *
 * - Redistributions of source code must retain the above copyright notice,
 *   this list of conditions and the following disclaimer.
 *
 * - Redistributions in binary form must reproduce the above copyright
 *   notice, this list of conditions and the following disclaimer in the
 *   documentation and/or other materials provided with the distribution.
 *
 * - Neither the name of CodePlex Foundation nor the names of its
 *   contributors may be used to endorse or promote products derived from
 *   this software without specific prior written permission.
 *
 * THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS
 * "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT
 * LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR
 * A PARTICULAR PURPOSE ARE DISCLAIMED.  IN NO EVENT SHALL THE COPYRIGHT
 * OWNER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
 * SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED
 * TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR
 * PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF
 * LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING
 * NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS
 * SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
 */

/*
 * The scalar math of the Viewport, as pure functions of numbers. Each one
 * keeps the operations, and their order, of the code it came from in
 * viewport.js, so the results are bit-for-bit the same. They are the
 * reference a WebAssembly twin would be checked against.
 *
 * TS-only: nothing here is put on the namespace.
 */

/** The result of {@link constrainAxis}. */
export interface AxisConstraint {
    /** The constrained start of the visible range. */
    start: number;
    /** Whether the start was moved. */
    constrained: boolean;
}

/**
 * Keeps enough of the content visible along one axis (the visibilityRatio
 * constraint). All values are in the same unit (viewer element pixels).
 * @param start - start of the visible range
 * @param size - size of the visible range
 * @param contentStart - start of the content
 * @param contentSize - size of the content
 * @param visibilityRatio - the visibilityRatio option
 */
export function constrainAxis(start: number, size: number, contentStart: number, contentSize: number,
                              visibilityRatio: number): AxisConstraint {
    const boundsEnd = start + size;
    const contentEnd = contentStart + contentSize;

    let threshold;
    if (size > contentSize) {
        threshold = visibilityRatio * contentSize;
    } else {
        threshold = visibilityRatio * size;
    }

    const lowDelta = contentStart - boundsEnd + threshold;
    const highDelta = contentEnd - start - threshold;
    if (threshold > contentSize) {
        return { start: start + (lowDelta + highDelta) / 2, constrained: true };
    } else if (highDelta < 0) {
        return { start: start + highDelta, constrained: true };
    } else if (lowDelta > 0) {
        return { start: start + lowDelta, constrained: true };
    }
    return { start: start, constrained: false };
}

/**
 * The home zoom: the content fits the viewer (or fills it), divided by the
 * content width in viewport units.
 * @param contentAspectRatio - content width / height
 * @param viewerAspectRatio - inner container width / height
 * @param fillsViewer - the homeFillsViewer option
 * @param contentWidth - width of the content bounds in viewport units
 */
export function homeZoom(contentAspectRatio: number, viewerAspectRatio: number, fillsViewer: boolean,
                         contentWidth: number): number {
    const aspectFactor = contentAspectRatio / viewerAspectRatio;
    let output;
    if (fillsViewer) { // fill the viewer and clip the image
        output = aspectFactor >= 1 ? aspectFactor : 1;
    } else {
        output = aspectFactor >= 1 ? 1 : aspectFactor;
    }
    return output / contentWidth;
}

/** `number % modulo`, made non-negative (as `$.positiveModulo`). */
export function positiveModulo(number: number, modulo: number): number {
    let result = number % modulo;
    if (result < 0) {
        result += modulo;
    }
    return result;
}

/**
 * Where an animated rotation to `to` degrees must start so that it takes
 * the short way round from `from` degrees (both may be any angle).
 */
export function rotationStart(from: number, to: number): number {
    const normalizedFrom = positiveModulo(from, 360);
    let normalizedTo = positiveModulo(to, 360);
    const diff = normalizedTo - normalizedFrom;
    if (diff > 180) {
        normalizedTo -= 360;
    } else if (diff < -180) {
        normalizedTo += 360;
    }

    const reverseDiff = normalizedFrom - normalizedTo;
    return to + reverseDiff;
}

/**
 * A viewport coordinate to a viewer element pixel, without rotation.
 * @param value - the viewport coordinate
 * @param boundsStart - start of the visible bounds (viewport units)
 * @param scale - inner container width / bounds width (pixels per viewport unit)
 * @param margin - the left or top margin (pixels)
 */
export function pixelFromPoint(value: number, boundsStart: number, scale: number, margin: number): number {
    return (value - boundsStart) * scale + margin;
}

/** The inverse of {@link pixelFromPoint}. */
export function pointFromPixel(value: number, boundsStart: number, scale: number, margin: number): number {
    return (value - margin) / scale + boundsStart;
}

/**
 * A length in viewport units to image pixels.
 * @param value - the length
 * @param contentWidth - the content width in image pixels
 * @param boundsWidth - the content width in viewport units
 */
export function viewportToImageDelta(value: number, contentWidth: number, boundsWidth: number): number {
    return value * contentWidth / boundsWidth;
}

/** The inverse of {@link viewportToImageDelta}. */
export function imageToViewportDelta(value: number, contentWidth: number, boundsWidth: number): number {
    return value / contentWidth * boundsWidth;
}

/**
 * The image zoom for a viewport zoom.
 * @param viewportZoom - the viewport zoom
 * @param containerWidth - inner container width in pixels
 * @param imageWidth - content width in image pixels
 * @param boundsWidth - content width in viewport units
 */
export function viewportToImageZoom(viewportZoom: number, containerWidth: number, imageWidth: number,
                                    boundsWidth: number): number {
    const ratio = (containerWidth / imageWidth) * boundsWidth;
    return viewportZoom * ratio;
}

/** The inverse of {@link viewportToImageZoom}. */
export function imageToViewportZoom(imageZoom: number, containerWidth: number, imageWidth: number,
                                    boundsWidth: number): number {
    const ratio = (imageWidth / containerWidth) / boundsWidth;
    return imageZoom * ratio;
}
