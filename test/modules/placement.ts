import { describe, expect, test } from "vitest";
/* global OpenSeadragon */
describe('Placement', function() {
    'use strict';

    const Placement = OpenSeadragon.Placement;
    const horizontalFlags = ['isLeft', 'isHorizontallyCentered', 'isRight'];
    const verticalFlags = ['isTop', 'isVerticallyCentered', 'isBottom'];


    test('all nine positions expose the correct horizontal and vertical anchors', function () {
        // Horizontal: left = 0, center = 1, right = 2.
        // Vertical: top = 0, center = 1, bottom = 2.
        const positions = [
            ['CENTER', 0, 1, 1],
            ['TOP_LEFT', 1, 0, 0],
            ['TOP', 2, 1, 0],
            ['TOP_RIGHT', 3, 2, 0],
            ['RIGHT', 4, 2, 1],
            ['BOTTOM_RIGHT', 5, 2, 2],
            ['BOTTOM', 6, 1, 2],
            ['BOTTOM_LEFT', 7, 0, 2],
            ['LEFT', 8, 0, 1]
        ];

        positions.forEach(function (entry) {
            const name = entry[0];
            const id = entry[1];
            const horizontal = entry[2];
            const vertical = entry[3];
            const properties = Placement.properties[id];

            expect.soft(Placement[name], name + ' enumeration value').toBe(id);
            expect.soft(properties, name + ' has properties').toBeTruthy();

            horizontalFlags.forEach(function (flag, index) {
                expect.soft(properties[flag], name + ' ' + flag).toBe(index === horizontal);
            });
            verticalFlags.forEach(function (flag, index) {
                expect.soft(properties[flag], name + ' ' + flag).toBe(index === vertical);
            });
        });
    });

    test('the property table has no out-of-range entries', function () {
        expect(Object.keys(Placement.properties).length, 'exactly nine placements').toBe(9);
        expect(Placement.properties[-1], 'negative id is absent').toBe(undefined);
        expect(Placement.properties[9], 'id after LEFT is absent').toBe(undefined);
        expect(Placement.properties[Placement.TOP_LEFT], 'different placements have distinct descriptors').not.toBe(Placement.properties[Placement.BOTTOM_LEFT]);
    });

    test('keys are the nine positions in order, then properties', function () {
        expect(Object.keys(Placement), 'own enumerable keys (no enum reverse mapping)').toStrictEqual([
            'CENTER', 'TOP_LEFT', 'TOP', 'TOP_RIGHT', 'RIGHT', 'BOTTOM_RIGHT', 'BOTTOM', 'BOTTOM_LEFT', 'LEFT', 'properties'
        ]);
    });

    test('is frozen', function () {
        expect(Object.isFrozen(Placement), 'frozen').toBe(true);
        expect(() => {
            (Placement as unknown as Record<string, number>).CENTER = 5;
        }, 'assignment throws in strict mode').toThrow(TypeError);
        expect(Placement.CENTER, 'unchanged').toBe(0);
    });
});
