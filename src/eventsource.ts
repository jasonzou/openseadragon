/*
 * OpenSeadragon - EventSource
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

import $ from "./openseadragon.js";

/**
 * @typedef {Object} OpenSeadragon.Event
 * @memberof OpenSeadragon
 * @property {boolean|function} [stopPropagation=undefined] - If set to true or the functional predicate returns true,
 *   the event exits after handling the current call.
 */

/**
 * Event handler method signature used by all OpenSeadragon events.
 *
 * @typedef {function(OpenSeadragon.Event): void} OpenSeadragon.EventHandler
 * @memberof OpenSeadragon
 * @param {OpenSeadragon.Event} event - The event object containing event-specific properties.
 * @returns {void} This handler does not return a value.
 */

/**
 * Event handler method signature used by all OpenSeadragon events.
 *
 * @typedef {function(OpenSeadragon.Event): Promise<void>} OpenSeadragon.AsyncEventHandler
 * @memberof OpenSeadragon
 * @param {OpenSeadragon.Event} event - The event object containing event-specific properties.
 * @returns {Promise<void>} This handler does not return a value.
 */

/** A handler of events with payload `T`. */
export type EventHandler<T> = (event: T) => void;

/** A handler of events with payload `T` that raiseEventAwaiting waits for. */
export type AsyncEventHandler<T> = (event: T) => Promise<void>;

/**
 * A registered handler.
 * @internal
 */
export interface EventHandlerEntry {
    handler: (event: EventArgs) => unknown;
    userData: object | null;
    priority: number;
}

/**
 * The payload handlers receive: the event arguments plus the source, the
 * handler's userData and stopPropagation.
 * @internal
 */
export type EventArgs = Record<string, unknown> & {
    eventSource?: unknown;
    userData?: unknown;
    stopPropagation?: boolean | (() => boolean);
};

/**
 * @class EventSource
 * @classdesc For use by classes which want to support custom, non-browser events.
 *
 * @memberof OpenSeadragon
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the published default, unchanged
export class EventSource<EventMap extends Record<string, any> = any> {
    /** @internal */
    events: Record<string, EventHandlerEntry[]>;
    /** @internal */
    _rejectedEventList: Record<string, string>;

    constructor() {
        this.events = {};
        this._rejectedEventList = {};
    }

    /**
     * Add an event handler to be triggered only once (or a given number of times)
     * for a given event. It is not removable with removeHandler().
     * @function
     * @param {String} eventName - Name of event to register.
     * @param {OpenSeadragon.EventHandler|OpenSeadragon.AsyncEventHandler} handler - Function to call when event
     * is triggered.
     * @param {Object} [userData=null] - Arbitrary object to be passed unchanged
     * to the handler.
     * @param {Number} [times=1] - The number of times to handle the event
     * before removing it.
     * @param {Number} [priority=0] - Handler priority. By default, all priorities are 0. Higher number = priority.
     * @returns {Boolean} - True if the handler was added, false if it was rejected
     */
    addOnceHandler<K extends keyof EventMap>(
        eventName: K,
        handler: EventHandler<EventMap[K]> | AsyncEventHandler<EventMap[K]>,
        userData?: object,
        times?: number,
        priority?: number
    ): boolean {
        times = times || 1;
        let count = 0;
        const onceHandler = (event: EventMap[K]) => {
            count++;
            if (count === times) {
                this.removeHandler(eventName, onceHandler);
            }
            return handler(event);
        };
        return this.addHandler(eventName, onceHandler, userData, priority);
    }

    /**
     * Add an event handler for a given event.
     * @function
     * @param {String} eventName - Name of event to register.
     * @param {OpenSeadragon.EventHandler|OpenSeadragon.AsyncEventHandler} handler - Function to call when event is triggered.
     * @param {Object} [userData=null] - Arbitrary object to be passed unchanged to the handler.
     * @param {Number} [priority=0] - Handler priority. By default, all priorities are 0. Higher number = priority.
     * @returns {Boolean} - True if the handler was added, false if it was rejected
     */
    addHandler<K extends keyof EventMap>(
        eventName: K,
        handler: EventHandler<EventMap[K]> | AsyncEventHandler<EventMap[K]>,
        userData?: object,
        priority?: number
    ): boolean {
        const name = eventName as string;
        if(Object.prototype.hasOwnProperty.call(this._rejectedEventList, name)){
            $.console.error(`Error adding handler for ${name}. ${this._rejectedEventList[name]}`);
            return false;
        }

        let events = this.events[ name ];
        if ( !events ) {
            this.events[ name ] = events = [];
        }
        if ( handler && $.isFunction( handler ) ) {
            let index = events.length;
            const event: EventHandlerEntry = {
                handler: handler as EventHandlerEntry["handler"],
                userData: userData || null,
                priority: priority || 0
            };
            events[ index ] = event;
            while ( index > 0 && events[ index - 1 ].priority < events[ index ].priority ) {
                events[ index ] = events[ index - 1 ];
                events[ index - 1 ] = event;
                index--;
            }
        }
        return true;
    }

    /**
     * Remove a specific event handler for a given event.
     * @function
     * @param {String} eventName - Name of event for which the handler is to be removed.
     * @param {OpenSeadragon.EventHandler|OpenSeadragon.AsyncEventHandler} handler - Function to be removed.
     */
    removeHandler<K extends keyof EventMap>(
        eventName: K,
        handler: EventHandler<EventMap[K]> | AsyncEventHandler<EventMap[K]>
    ): void {
        const name = eventName as string;
        const events = this.events[ name ];
        const handlers: EventHandlerEntry[] = [];
        if ( !events ) {
            return;
        }
        if ( $.isArray( events ) ) {
            for ( let i = 0; i < events.length; i++ ) {
                if ( events[i].handler !== handler ) {
                    handlers.push( events[ i ] );
                }
            }
            this.events[ name ] = handlers;
        }
    }

    /**
     * Get the amount of handlers registered for a given event.
     * @param {String} eventName - Name of event to inspect.
     * @returns {number} amount of events
     */
    numberOfHandlers<K extends keyof EventMap>(eventName: K): number {
        const events = this.events[ eventName as string ];
        if ( !events ) {
            return 0;
        }
        return events.length;
    }

    /**
     * Remove all event handlers for a given event type. If no type is given all
     * event handlers for every event type are removed.
     * @function
     * @param {String} [eventName] - Name of event for which all handlers are to be removed.
     */
    removeAllHandlers<K extends keyof EventMap>(eventName?: K): void {
        if ( eventName ){
            this.events[ eventName as string ] = [];
        } else{
            for ( const eventType in this.events ) {
                this.events[ eventType ] = [];
            }
        }
    }

    /**
     * Get a function which iterates the list of all handlers registered for a given event, calling the handler for each.
     * @function
     * @param {String} eventName - Name of event to get handlers for.
     * @returns {?Function} null if the event has no handlers
     */
    getHandler<K extends keyof EventMap>(
        eventName: K
    ): ((source: EventSource<EventMap>, eventArgs: object) => void) | null {
        let events = this.events[ eventName as string ];
        if ( !events || !events.length ) {
            return null;
        }
        // A copy: handlers may add or remove handlers while the event runs.
        events = events.slice();
        return function ( source, eventArgs ) {
            const args = eventArgs as EventArgs;
            const length = events.length;
            for ( let i = 0; i < length; i++ ) {
                if ( events[ i ] ) {
                    args.eventSource = source;
                    args.userData = events[ i ].userData;
                    events[ i ].handler( args );

                    if (args.stopPropagation && (typeof args.stopPropagation !== "function" || args.stopPropagation() === true)) {
                        break;
                    }
                }
            }
        };
    }

    /**
     * Get a function which iterates the list of all handlers registered for a given event,
     * calling the handler for each and awaiting async ones.
     * @function
     * @param {String} eventName - Name of event to get handlers for.
     * @param {any} bindTarget - Bound target to return with the promise on finish
     * @returns {?Function} null if the event has no handlers
     */
    getAwaitingHandler<K extends keyof EventMap>(
        eventName: K,
        bindTarget: unknown
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the published type, unchanged
    ): ((source: EventSource<EventMap>, eventArgs: object) => Promise<any>) | null {
        let events = this.events[ eventName as string ];
        if ( !events || !events.length ) {
            return null;
        }
        // A copy: handlers may add or remove handlers while the event runs.
        events = events.slice();

        return function ( source, eventArgs ) {
            const args = eventArgs as EventArgs;
            // We return a promise that gets resolved after all the events finish.
            // Returning loop result is not correct, loop promises chain dynamically
            // and outer code could process finishing logics in the middle of event loop.
            return new $.Promise<unknown>((resolve, reject) => {
                const length = events.length;
                function loop(index: number): Promise<unknown> | null | void {
                    if ( index >= length || !events[ index ] ) {
                        resolve(bindTarget);
                        return null;
                    }
                    args.eventSource = source;
                    args.userData = events[ index ].userData;
                    let result: unknown;
                    try {
                        result = events[ index ].handler( args );
                    } catch (e) {
                        return reject(e);
                    }
                    const promise = (!result || $.type(result) !== "promise") ?
                        $.Promise.resolve() :
                        result as Promise<unknown>;
                    return promise.then(() => {
                        if (!args.stopPropagation || (typeof args.stopPropagation === "function" && args.stopPropagation() === false)) {
                            return loop(index + 1);
                        }
                        return loop(length);
                    });
                }
                (loop(0) as Promise<unknown>).catch(reject);
            });
        };
    }

    /**
     * Trigger an event, optionally passing additional information. Does not await async handlers, i.e.
     * OpenSeadragon.AsyncEventHandler.
     * @function
     * @param {String} eventName - Name of event to register.
     * @param {Object|undefined} eventArgs - Event-specific data.
     * @returns {Boolean} True if the event was fired, false if it was rejected because of rejectEventHandler(eventName)
     */
    raiseEvent<K extends keyof EventMap>(eventName: K, eventArgs?: object): boolean {
        //uncomment if you want to get a log of all events
        //$.console.log( "Event fired:", eventName );

        const name = eventName as string;
        if(Object.prototype.hasOwnProperty.call(this._rejectedEventList, name)){
            $.console.error(`Error adding handler for ${name}. ${this._rejectedEventList[name]}`);
            return false;
        }

        const handler = this.getHandler( eventName );
        if ( handler ) {
            handler( this, eventArgs || {} );
        }
        return true;
    }

    /**
     * Trigger an event, optionally passing additional information.
     * This events awaits every asynchronous or promise-returning function, i.e.
     * OpenSeadragon.AsyncEventHandler.
     * @param {String} eventName - Name of event to register.
     * @param {Object|undefined} eventArgs - Event-specific data.
     * @param {?} [bindTarget = null] - Promise-resolved value on the event finish
     * @return {OpenSeadragon.Promise|undefined} - Promise resolved upon the event completion.
     */
    raiseEventAwaiting<K extends keyof EventMap>(
        eventName: K,
        eventArgs?: object,
        bindTarget: unknown = null
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the published type, unchanged
    ): Promise<any> {
        //uncomment if you want to get a log of all events
        //$.console.log( "Awaiting event fired:", eventName );

        const awaitingHandler = this.getAwaitingHandler(eventName, bindTarget);
        if (awaitingHandler) {
            return awaitingHandler(this, eventArgs || {});
        }
        return $.Promise.resolve(bindTarget);
    }

    /**
     * Set an event name as being disabled, and provide an optional error message
     * to be printed to the console
     * @param {String} eventName - Name of the event
     * @param {String} [errorMessage] - Optional string to print to the console
     * @private
     * @internal
     */
    rejectEventHandler(eventName: string, errorMessage = ''): void {
        this._rejectedEventList[eventName] = errorMessage;
    }

    /**
     * Explicitly allow an event handler to be added for this event type, undoing
     * the effects of rejectEventHandler
     * @param {String} eventName - Name of the event
     * @private
     * @internal
     */
    allowEventHandler(eventName: string): void {
        delete this._rejectedEventList[eventName];
    }
}

$.EventSource = EventSource;
