/*
 * OpenSeadragon - Queue
 *
 * Copyright (C) 2024 OpenSeadragon contributors (modified)
 * Copyright (C) Google Inc., The Closure Library Authors.
 * https://github.com/google/closure-library
 *
 * SPDX-License-Identifier: Apache-2.0
 */

import $ from "./openseadragon.js";

// The published type is `OpenSeadragon.PriorityQueue.Node<K, V>`, a class
// nested in the PriorityQueue namespace; this declares it, and the class
// below implements it (checked by the annotation on `Node`).
// eslint-disable-next-line @typescript-eslint/no-namespace
export declare namespace PriorityQueue {
    /**
     * @private
     */
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the published defaults, unchanged
    class Node<K = any, V = any> {
        constructor(key: K, value: V);
        /** The key. */
        key: K;
        /** The value. */
        value: V;
        /** The node index value. Updated in the heap. */
        index?: number;
        clone(): PriorityQueue.Node<K, V>;
    }
}

/**
 * @class OpenSeadragon.PriorityQueue
 * @classdesc Fast priority queue. Implemented as a Heap.
 * @param {?OpenSeadragon.PriorityQueue} optHeap Optional Heap
 *     to initialize heap with.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the published defaults, unchanged
export class PriorityQueue<K = any, V = any> {
    /**
     * The nodes of the heap.
     *
     * This is a densely packed array containing all nodes of the heap, using
     * the standard flat representation of a tree as an array (i.e. element [0]
     * at the top, with [1] and [2] as the second row, [3] through [6] as the
     * third, etc). Thus, the children of element `i` are `2i+1` and `2i+2`, and
     * the parent of element `i` is `⌊(i-1)/2⌋`.
     *
     * The only invariant is that children's keys must be greater than parents'.
     *
     * @private
     * @internal
     */
    // eslint-disable-next-line no-use-before-define -- a type reference, which the core rule cannot tell apart from a value
    nodes_: PriorityQueue.Node<K, V>[];

    constructor(optHeap: PriorityQueue<K, V> | undefined = undefined) {
        this.nodes_ = [];

        if (optHeap) {
            this.insertAll(optHeap);
        }
    }

    /**
     * Insert the given value into the heap with the given key.
     * @param {K} key The key.
     * @param {V} value The value.
     */
    insert(key: K, value: V): void {
        this.insertNode(new PriorityQueue.Node(key, value));
    }

    /**
     * Insert node item.
     * @param node
     */
    insertNode(node: PriorityQueue.Node<K, V>): void {
        const nodes = this.nodes_;
        node.index = nodes.length;
        nodes.push(node);
        this.moveUp_(node.index);
    }

    /**
     * Adds multiple key-value pairs from another Heap
     * @param {?OpenSeadragon.PriorityQueue} heap Object containing the data to add.
     */
    insertAll(heap: PriorityQueue<K, V>): void {
        let keys: K[], values: V[];
        if (heap instanceof PriorityQueue) {
            keys = heap.getKeys();
            values = heap.getValues();

            // If it is a heap and the current heap is empty, I can rely on the fact
            // that the keys/values are in the correct order to put in the underlying
            // structure.
            if (this.getCount() <= 0) {
                const nodes = this.nodes_;
                for (let i = 0; i < keys.length; i++) {
                    const node = new PriorityQueue.Node(keys[i], values[i]);
                    node.index = nodes.length;
                    nodes.push(node);
                }
                return;
            }
        } else {
            throw "insertAll supports only OpenSeadragon.PriorityQueue object!";
        }

        for (let i = 0; i < keys.length; i++) {
            this.insert(keys[i], values[i]);
        }
    }

    /**
     * Retrieves and removes the root value of this heap.
     * @return {Node} The root node item removed from the root of the heap. Returns
     *     undefined if the heap is empty.
     */
    remove(): PriorityQueue.Node<K, V> | undefined {
        const nodes = this.nodes_;
        const count = nodes.length;
        const rootNode = nodes[0];
        if (count <= 0) {
            return undefined;
        } else if (count == 1) {  // eslint-disable-line
            nodes.length = 0;
        } else {
            nodes[0] = nodes.pop() as PriorityQueue.Node<K, V>;
            if (nodes[0]) {
                nodes[0].index = 0;
            }
            this.moveDown_(0);
        }
        if (rootNode) {
            delete rootNode.index;
        }
        return rootNode;
    }

    /**
     * Retrieves but does not remove the root value of this heap.
     * @return {V} The value at the root of the heap. Returns
     *     undefined if the heap is empty.
     */
    peek(): V | undefined {
        const nodes = this.nodes_;
        if (nodes.length == 0) {  // eslint-disable-line
            return undefined;
        }
        return nodes[0].value;
    }

    /**
     * Retrieves but does not remove the key of the root node of this heap.
     * @return {string} The key at the root of the heap. Returns undefined if the
     *     heap is empty.
     */
    peekKey(): K | undefined {
        return this.nodes_[0] && this.nodes_[0].key;
    }

    /**
     * Move the node up in hierarchy
     * @param {Node} node the node
     * @param {K} key new ley, must be smaller than current key
     */
    decreaseKey(node: PriorityQueue.Node<K, V>, key: K): void {
        if (node.index === undefined) {
            node.key = key;
            this.insertNode(node);
        } else {
            node.key = key;
            this.moveUp_(node.index);
        }
    }

    /**
     * Moves the node at the given index down to its proper place in the heap.
     * @param {number} index The index of the node to move down.
     * @private
     * @internal
     */
    moveDown_(index: number): void {
        const nodes = this.nodes_;
        const count = nodes.length;

        // Save the node being moved down.
        const node = nodes[index];
        // While the current node has a child.
        while (index < (count >> 1)) {
            const leftChildIndex = this.getLeftChildIndex_(index);
            const rightChildIndex = this.getRightChildIndex_(index);

            // Determine the index of the smaller child.
            const smallerChildIndex = rightChildIndex < count &&
            nodes[rightChildIndex].key < nodes[leftChildIndex].key ?
                rightChildIndex :
                leftChildIndex;

            // If the node being moved down is smaller than its children, the node
            // has found the correct index it should be at.
            if (nodes[smallerChildIndex].key > node.key) {
                break;
            }

            // If not, then take the smaller child as the current node.
            nodes[index] = nodes[smallerChildIndex];
            nodes[index].index = index;
            index = smallerChildIndex;
        }
        nodes[index] = node;
        if (node) {
            node.index = index;
        }
    }

    /**
     * Moves the node at the given index up to its proper place in the heap.
     * @param {number} index The index of the node to move up.
     * @private
     * @internal
     */
    moveUp_(index: number): void {
        const nodes = this.nodes_;
        const node = nodes[index];

        // While the node being moved up is not at the root.
        while (index > 0) {
            // If the parent is greater than the node being moved up, move the parent
            // down.
            const parentIndex = this.getParentIndex_(index);
            if (nodes[parentIndex].key > node.key) {
                nodes[index] = nodes[parentIndex];
                nodes[index].index = index;
                index = parentIndex;
            } else {
                break;
            }
        }
        nodes[index] = node;
        if (node) {
            node.index = index;
        }
    }

    /**
     * Gets the index of the left child of the node at the given index.
     * @param {number} index The index of the node to get the left child for.
     * @return {number} The index of the left child.
     * @private
     * @internal
     */
    getLeftChildIndex_(index: number): number {
        return index * 2 + 1;
    }

    /**
     * Gets the index of the right child of the node at the given index.
     * @param {number} index The index of the node to get the right child for.
     * @return {number} The index of the right child.
     * @private
     * @internal
     */
    getRightChildIndex_(index: number): number {
        return index * 2 + 2;
    }

    /**
     * Gets the index of the parent of the node at the given index.
     * @param {number} index The index of the node to get the parent for.
     * @return {number} The index of the parent.
     * @private
     * @internal
     */
    getParentIndex_(index: number): number {
        return (index - 1) >> 1;
    }

    /**
     * Gets the values of the heap.
     * @return {!Array<*>} The values in the heap.
     */
    getValues(): V[] {
        return this.nodes_.map(n => n.value);
    }

    /**
     * Gets the keys of the heap.
     * @return {!Array<string>} The keys in the heap.
     */
    getKeys(): K[] {
        return this.nodes_.map(n => n.key);
    }

    /**
     * Whether the heap contains the given value.
     * @param {V} val The value to check for.
     * @return {boolean} Whether the heap contains the value.
     */
    containsValue(val: V): boolean {
        return this.nodes_.some((node) => node.value == val);  // eslint-disable-line
    }

    /**
     * Whether the heap contains the given key.
     * @param {string} key The key to check for.
     * @return {boolean} Whether the heap contains the key.
     */
    containsKey(key: K): boolean {
        return this.nodes_.some((node) => node.key == key);  // eslint-disable-line
    }

    /**
     * Clones a heap and returns a new heap
     * @return {!OpenSeadragon.PriorityQueue} A new Heap with the same key-value pairs.
     */
    clone(): PriorityQueue<K, V> {
        return new PriorityQueue(this);
    }

    /**
     * The number of key-value pairs in the map
     * @return {number} The number of pairs.
     */
    getCount(): number {
        return this.nodes_.length;
    }

    /**
     * Returns true if this heap contains no elements.
     * @return {boolean} Whether this heap contains no elements.
     */
    isEmpty(): boolean {
        return this.nodes_.length === 0;
    }

    /**
     * Removes all elements from the heap.
     */
    clear(): void {
        this.nodes_.length = 0;
    }
}


/**
 * @private
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the published defaults, unchanged
const Node: typeof PriorityQueue.Node = class Node<K = any, V = any> {
    key: K;
    value: V;
    index?: number;

    constructor(key: K, value: V) {
        /**
         * The key.
         * @type {K}
         * @private
         */
        this.key = key;

        /**
         * The value.
         * @type {V}
         * @private
         */
        this.value = value;

        /**
         * The node index value. Updated in the heap.
         * @type {number}
         * @private
         */
        this.index = 0;
    }

    clone(): PriorityQueue.Node<K, V> {
        return new Node(this.key, this.value);
    }
};

(PriorityQueue as { Node: typeof PriorityQueue.Node }).Node = Node;

$.PriorityQueue = PriorityQueue;
