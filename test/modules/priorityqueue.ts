import { describe, expect, test } from "vitest";

// PriorityQueue is a binary min-heap keyed by `key`, used by the data type
// converter's shortest-path search (DataTypeConverter.dijkstra).
describe('PriorityQueue', function() {
    const PriorityQueue = OpenSeadragon.PriorityQueue;
    type Queue = OpenSeadragon.PriorityQueue<number, string>;
    type QueueNode = OpenSeadragon.PriorityQueue.Node<number, string>;

    // Heap invariant: every node is at the index it records, and no child has
    // a smaller key than its parent.
    function expectValidHeap(queue: Queue, message: string) {
        const nodes = (queue as unknown as { nodes_: QueueNode[] }).nodes_;
        nodes.forEach((node, i) => {
            expect.soft(node.index, message + ': index of node ' + i).toBe(i);
            if (i > 0) {
                expect.soft(nodes[(i - 1) >> 1].key <= node.key, message + ': parent of node ' + i + ' has a smaller or equal key').toBe(true);
            }
        });
    }

    function drain(queue: Queue): number[] {
        const keys: number[] = [];
        while (!queue.isEmpty()) {
            keys.push(queue.remove().key);
        }
        return keys;
    }

    test('an empty queue', function() {
        const queue: Queue = new PriorityQueue();
        expect(queue.isEmpty(), 'isEmpty').toBe(true);
        expect(queue.getCount(), 'getCount').toBe(0);
        expect(queue.peek(), 'peek').toBe(undefined);
        expect(queue.peekKey(), 'peekKey').toBe(undefined);
        expect(queue.remove(), 'remove').toBe(undefined);
        expect([queue.getKeys(), queue.getValues()], 'keys and values').toStrictEqual([[], []]);
    });

    test('removes in ascending key order, duplicates included', function() {
        const queue: Queue = new PriorityQueue();
        const keys = [5, 3, 8, 1, 9, 3, 7, 2, 6, 4, 0, 8];
        keys.forEach(key => queue.insert(key, 'v' + key));
        expectValidHeap(queue, 'after inserts');
        expect(queue.getCount(), 'count').toBe(keys.length);
        expect(queue.peekKey(), 'smallest key at the root').toBe(0);
        expect(queue.peek(), 'its value').toBe('v0');
        expect(drain(queue), 'drained').toStrictEqual([...keys].sort((a, b) => a - b));
    });

    test('remove returns the node and detaches it', function() {
        const queue: Queue = new PriorityQueue();
        queue.insert(2, 'b');
        queue.insert(1, 'a');
        const node = queue.remove();
        expect([node.key, node.value], 'root node').toStrictEqual([1, 'a']);
        expect('index' in node, 'index is deleted from a removed node').toBe(false);
        expectValidHeap(queue, 'after remove');
        expect(queue.getCount(), 'count').toBe(1);
    });

    test('remove keeps the heap valid at every step', function() {
        const queue: Queue = new PriorityQueue();
        // a fixed pseudo-random sequence
        let seed = 7;
        for (let i = 0; i < 64; i++) {
            seed = (seed * 31 + 11) % 101;
            queue.insert(seed, String(i));
        }
        let previous = -Infinity;
        while (!queue.isEmpty()) {
            const key = queue.remove().key;
            expect.soft(key >= previous, 'non-decreasing').toBe(true);
            previous = key;
            expectValidHeap(queue, 'after removing ' + key);
        }
    });

    test('decreaseKey moves an inserted node up', function() {
        const queue: Queue = new PriorityQueue();
        [5, 6, 7, 8].forEach(key => queue.insert(key, 'v' + key));
        const node = new PriorityQueue.Node(9, 'late');
        queue.insertNode(node);
        expect(queue.peek(), 'not at the root yet').toBe('v5');

        queue.decreaseKey(node, 1);
        expect([queue.peekKey(), queue.peek()], 'now the root').toStrictEqual([1, 'late']);
        expectValidHeap(queue, 'after decreaseKey');
    });

    test('decreaseKey re-inserts a removed node', function() {
        const queue: Queue = new PriorityQueue();
        queue.insert(1, 'a');
        queue.insert(2, 'b');
        const removed = queue.remove();

        queue.decreaseKey(removed, 0);
        expect(queue.getCount(), 'back in the queue').toBe(2);
        expect([queue.peekKey(), queue.peek()], 'with its new key').toStrictEqual([0, 'a']);
        expectValidHeap(queue, 'after re-insert');
    });

    test('a new Node has index 0, so decreaseKey does not insert it until index is cleared', function() {
        // Existing behaviour, relied upon carefully: DataTypeConverter.dijkstra
        // deletes `index` from every vertex before the search.
        const queue: Queue = new PriorityQueue();
        queue.insert(5, 'five');
        const node = new PriorityQueue.Node(9, 'fresh');
        expect(node.index, 'initial index').toBe(0);

        queue.decreaseKey(node, 1);
        expect(queue.getCount(), 'not inserted while index is 0').toBe(1);

        delete node.index;
        queue.decreaseKey(node, 1);
        expect([queue.getCount(), queue.peek()], 'inserted once index is cleared').toStrictEqual([2, 'fresh']);
    });

    test('insertAll copies another queue, in order when the target is empty', function() {
        const source: Queue = new PriorityQueue();
        [4, 2, 6, 1].forEach(key => source.insert(key, 'v' + key));

        const empty: Queue = new PriorityQueue();
        empty.insertAll(source);
        expect(empty.getKeys(), 'same layout as the source').toStrictEqual(source.getKeys());
        expectValidHeap(empty, 'copied into an empty queue');

        const filled: Queue = new PriorityQueue();
        filled.insert(3, 'v3');
        filled.insertAll(source);
        expectValidHeap(filled, 'merged into a non-empty queue');
        expect(drain(filled), 'merged keys').toStrictEqual([1, 2, 3, 4, 6]);

        expect(source.getCount(), 'source unchanged').toBe(4);
    });

    test('insertAll and the constructor only accept a PriorityQueue', function() {
        const queue: Queue = new PriorityQueue();
        expect(() => queue.insertAll([1, 2] as unknown as Queue), 'array').toThrow('insertAll supports only OpenSeadragon.PriorityQueue object!');
        expect(() => new PriorityQueue({} as unknown as Queue), 'constructor with a plain object').toThrow();
    });

    test('clone and the constructor copy, without sharing nodes', function() {
        const queue: Queue = new PriorityQueue();
        [3, 1, 2].forEach(key => queue.insert(key, 'v' + key));

        const clone = queue.clone();
        const constructed: Queue = new PriorityQueue(queue);
        expect(clone instanceof PriorityQueue, 'clone is a PriorityQueue').toBe(true);
        expect(clone.getKeys(), 'clone keys').toStrictEqual(queue.getKeys());
        expect(constructed.getValues(), 'constructed values').toStrictEqual(queue.getValues());

        clone.remove();
        clone.insert(0, 'only in the clone');
        expect(queue.getCount(), 'original count unchanged').toBe(3);
        expect(queue.containsValue('only in the clone'), 'original contents unchanged').toBe(false);
        expect(queue.peek(), 'original root unchanged').toBe('v1');
    });

    test('containsValue and containsKey', function() {
        const queue: Queue = new PriorityQueue();
        queue.insert(1, 'one');
        queue.insert(2, 'two');

        expect(queue.containsValue('one'), 'value present').toBe(true);
        expect(queue.containsValue('three'), 'value absent').toBe(false);
        expect(queue.containsKey(2), 'key present').toBe(true);
        expect(queue.containsKey(3), 'key absent').toBe(false);
        expect(queue.containsKey('one' as unknown as number), 'a value is not a key').toBe(false);
    });

    test('getKeys and getValues follow the heap layout', function() {
        const queue: Queue = new PriorityQueue();
        [3, 1, 2].forEach(key => queue.insert(key, 'v' + key));
        const keys = queue.getKeys();
        expect(keys[0], 'root first').toBe(1);
        expect([...keys].sort(), 'all keys').toStrictEqual([1, 2, 3]);
        expect(queue.getValues(), 'values match the keys').toStrictEqual(keys.map(key => 'v' + key));
    });

    test('clear empties the queue', function() {
        const queue: Queue = new PriorityQueue();
        queue.insert(1, 'a');
        queue.insert(2, 'b');
        queue.clear();
        expect([queue.isEmpty(), queue.getCount(), queue.peek()], 'empty').toStrictEqual([true, 0, undefined]);
        queue.insert(3, 'c');
        expect(queue.peek(), 'usable after clear').toBe('c');
    });

    test('Node.clone copies key and value only', function() {
        const node = new PriorityQueue.Node(4, 'four');
        node.index = 7;
        const copy = node.clone();
        expect(copy, 'a new node').not.toBe(node);
        expect(copy instanceof PriorityQueue.Node, 'a Node').toBe(true);
        expect([copy.key, copy.value, copy.index], 'key, value, fresh index').toStrictEqual([4, 'four', 0]);
    });

    test('keeps the ES5 constructor shape', function() {
        expect(typeof PriorityQueue, 'a constructor function').toBe('function');
        expect(Object.keys(PriorityQueue.prototype).sort(), 'public and heap methods are own enumerable prototype members')
            .toStrictEqual(['clear', 'clone', 'containsKey', 'containsValue', 'decreaseKey', 'getCount',
                'getKeys', 'getLeftChildIndex_', 'getParentIndex_', 'getRightChildIndex_', 'getValues',
                'insert', 'insertAll', 'insertNode', 'isEmpty', 'moveDown_', 'moveUp_', 'peek', 'peekKey', 'remove']);
        const self = {} as Record<string, unknown>;
        expect(() => (PriorityQueue as unknown as () => void).call(self), 'callable without new').not.toThrow();
        expect(self.nodes_, 'fields set through call').toStrictEqual([]);
        expect(Object.keys(PriorityQueue.Node.prototype), 'Node methods are enumerable').toStrictEqual(['clone']);
    });
});
