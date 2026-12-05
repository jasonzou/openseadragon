// Native replacements for the small subset of jQuery used by the tests.
// Numbers and positions follow jQuery 1.9 semantics so the assertions in
// test/modules keep their expected values while Phase 1 converts the callers.

export function makeElement(html: string): HTMLElement {
    const template = document.createElement("template");
    template.innerHTML = html.trim();
    return template.content.firstElementChild as HTMLElement;
}

export function appendTo(html: string, parent: Element | string): HTMLElement {
    const target = typeof parent === "string" ? document.querySelector(parent) : parent;
    if (!target) {
        throw new Error("No element matches " + parent);
    }
    const element = makeElement(html);
    target.appendChild(element);
    return element;
}

export function setHtml(element: Element, html: string): void {
    element.innerHTML = html;
}

export function empty(element: Element): void {
    element.replaceChildren();
}

export function remove(element: Element): void {
    element.remove();
}

export function count(root: ParentNode, selector: string): number {
    return root.querySelectorAll(selector).length;
}

export function findOne(root: ParentNode, selector: string): HTMLElement {
    const element = root.querySelector(selector);
    if (!element) {
        throw new Error("No element matches " + selector);
    }
    return element as HTMLElement;
}

// jQuery's .width()/.height() are content-box numbers, even when the element
// has padding or a border. getBoundingClientRect() includes both, so subtract
// them (getComputedStyle returns used values in px in Chromium).
// <html> and <body> are measured like any element, as jQuery does (it only
// special-cases window and document, which this helper does not take).
export function size(element: HTMLElement): { width: number; height: number } {
    // offsetWidth/Height are the layout box: unlike getBoundingClientRect()
    // they ignore CSS transforms, which is what jQuery .width() measures.
    const style = getComputedStyle(element);
    const paddingX = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
    const paddingY = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
    const borderX = parseFloat(style.borderLeftWidth) + parseFloat(style.borderRightWidth);
    const borderY = parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth);
    // An element that is not rendered (display: none, or inside such an
    // element) has no layout box: jQuery then falls back to its CSS size,
    // which is already a content-box number.
    // Like jQuery, the inline style is used only when there is no computed
    // number (a rendered element of height 0 measures 0).
    const cssSize = (value: string, inline: string) => {
        const computed = parseFloat(value);
        return (computed >= 0 ? computed : parseFloat(inline)) || 0;
    };
    return {
        width: element.offsetWidth > 0 ? element.offsetWidth - paddingX - borderX : cssSize(style.width, element.style.width),
        height: element.offsetHeight > 0 ? element.offsetHeight - paddingY - borderY : cssSize(style.height, element.style.height)
    };
}

export function setSize(element: HTMLElement, width: number, height: number): void {
    element.style.width = width + "px";
    element.style.height = height + "px";
}

// jQuery's .position(): offsetLeft/offsetTop relative to offsetParent.
export function position(element: HTMLElement): { left: number; top: number } {
    return { left: element.offsetLeft, top: element.offsetTop };
}

// jQuery's .offset(): viewport coordinates plus the document scroll offset.
export function offset(element: Element): { left: number; top: number } {
    const rect = element.getBoundingClientRect();
    return {
        left: rect.left + window.pageXOffset,
        top: rect.top + window.pageYOffset
    };
}

export function scroll(element: Element | Document, left: number, top: number): void {
    if (element === document) {
        // jQuery 1.9's $(document).scrollLeft/top use documentElement.
        document.documentElement.scrollLeft = left;
        document.documentElement.scrollTop = top;
        return;
    }
    (element as HTMLElement).scrollLeft = left;
    (element as HTMLElement).scrollTop = top;
}

export function scrollPosition(element: Element | Document): { left: number; top: number } {
    if (element === document) {
        return { left: document.documentElement.scrollLeft, top: document.documentElement.scrollTop };
    }
    return { left: (element as HTMLElement).scrollLeft, top: (element as HTMLElement).scrollTop };
}

export function classes(element: Element): DOMTokenList {
    return element.classList;
}

export type NativeDom = {
    makeElement: typeof makeElement;
    appendTo: typeof appendTo;
    setHtml: typeof setHtml;
    empty: typeof empty;
    remove: typeof remove;
    count: typeof count;
    findOne: typeof findOne;
    size: typeof size;
    setSize: typeof setSize;
    position: typeof position;
    offset: typeof offset;
    scroll: typeof scroll;
    scrollPosition: typeof scrollPosition;
    classes: typeof classes;
};

export const Dom: NativeDom = {
    makeElement, appendTo, setHtml, empty, remove, count, findOne, size, setSize, position, offset, scroll, scrollPosition, classes
};

window.Dom = Dom;
