

let touches;
let identifier;
let target;

// ----------
export const TouchUtil = {
    reset: function () {
        touches = [];
        identifier = 0;
    },

    initTracker: function ( tracker ) {
        // for testing in other touch-enabled browsers
        if ( !('ontouchstart' in window) ) {
            tracker.setTracking( false );
            OpenSeadragon.MouseTracker.subscribeEvents.push( 'touchstart', 'touchend' );
            tracker.setTracking( true );
        }

        target = tracker.element;
    },

    resetTracker: function ( tracker ) {
        // for testing in other touch-enabled browsers
        if ( !('ontouchstart' in window) ) {
            tracker.setTracking( false );
            ['touchstart', 'touchend'].forEach(function ( type ) {
                const index = OpenSeadragon.MouseTracker.subscribeEvents.indexOf( type );
                if ( index > -1 ) {
                  OpenSeadragon.MouseTracker.subscribeEvents.splice( index, 1 );
                }
            });
            tracker.setTracking( true );
        }

        target = null;
    },

    start: function ( ...points: number[][] ) {
        let touch;
        const newTouches = [];

        for ( const point of points ) {
            touch = createTouch(
                target.offsetLeft + point[ 0 ],
                target.offsetTop  + point[ 1 ]
            );

            touches.push( touch );
            newTouches.push( touch );
        }

        const event = createTouchEvent( 'touchstart', newTouches );
        target.dispatchEvent( event );
        return newTouches.length === 1 ? newTouches[ 0 ] : newTouches;
    },

    end: function ( changedTouches ) {
        if ( !Array.isArray( changedTouches ) ) {
            changedTouches = [ changedTouches ];
        }

        touches = touches.filter(function ( touch ) {
            return changedTouches.indexOf( touch ) === -1;
        });

        const event = createTouchEvent( 'touchend', changedTouches );
        target.dispatchEvent( event );
    }

};

// ----------
function createTouch( x, y ) {
    try {
        // new spec
        return new Touch({
            identifier: identifier++,
            target: target,
            pageX: target.offsetLeft + x,
            pageY: target.offsetTop + y
        } );
    } catch (e) {
        // legacy
        return legacyDocument.createTouch( window, target, identifier++, x, y, x, y );
    }
}

// Pre-standard touch APIs (old WebKit), used only where the Touch and
// TouchEvent constructors are missing; they are not in the DOM typings.
const legacyDocument = document as Document & {
    createTouch( view: Window, target: EventTarget, identifier: number,
        pageX: number, pageY: number, screenX: number, screenY: number ): Touch;
    createTouchList( ...touches: Touch[] ): TouchList;
};
type LegacyTouchEvent = TouchEvent & { initTouchEvent( ...args: unknown[] ): void };

function createTouchList( touches ) {
    // legacy
    return legacyDocument.createTouchList.apply( document, touches );
}

function createTouchEvent( type, changedTouches ) {
    try {
        // new spec
        return new TouchEvent( type, {
            view: window,
            bubbles: true,
            cancelable: true,
            touches: touches,
            targetTouches: touches,
            changedTouches: changedTouches
        } );
    } catch (e) {
        // legacy
        const touchEvent = document.createEvent( 'TouchEvent' ) as LegacyTouchEvent;
        const touch1 = changedTouches[ 0 ];
        touchEvent.initTouchEvent(
            createTouchList( touches ),         // touches
            createTouchList( touches ),         // targetTouches
            createTouchList( changedTouches ),  // changedTouches
            type,                               // type
            window,                             // view
            touch1.screenX,                     // screenX
            touch1.screenY,                     // screenY
            touch1.clientX,                     // clientX
            touch1.clientY,                     // clientY
            false,                              // ctrlKey
            false,                              // altKey
            false,                              // shiftKey
            false                               // metaKey
        );
        return touchEvent;
    }
}

window.TouchUtil = TouchUtil;
