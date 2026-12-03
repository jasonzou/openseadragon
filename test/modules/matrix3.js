import { describe, expect, test } from "vitest";
/* global OpenSeadragon */

describe('Mat3', function() {
    // 0 * -2 leaves -0 in the homogeneous column; it is equal to 0 for these
    // checks (QUnit's deepEqual compared numbers with ===).
    const withoutNegativeZero = values => Array.from(values, v => v === 0 ? 0 : v);

    const Mat3 = OpenSeadragon.Mat3;
    const epsilon = 1e-12;

    function assertMatrixClose(matrix, expected, message) {
        expect.soft(matrix.values.length, message + ': matrix has nine entries').toBe(9);
        expected.forEach(function(value, index) {
            expect.soft(Math.abs(matrix.values[index] - value) < epsilon, message + ': entry ' + index + ' should be ' + value +
                ', received ' + matrix.values[index]).toBeTruthy();
        });
    }


    test('construction and affine factories', function() {
        expect(new Mat3().values, 'default constructor creates a zero matrix').toStrictEqual([0, 0, 0, 0, 0, 0, 0, 0, 0]);

        const supplied = [1, 2, 3, 4, 5, 6, 7, 8, 9];
        expect(new Mat3(supplied).values, 'constructor accepts all nine entries').toStrictEqual(supplied);

        expect(Mat3.makeIdentity().values, 'identity has ones on its diagonal').toStrictEqual([1, 0, 0, 0, 1, 0, 0, 0, 1]);
        expect(Mat3.makeTranslation(-3, 4).values, 'translation supports negative offsets').toStrictEqual([1, 0, 0, 0, 1, 0, -3, 4, 1]);
        expect(Mat3.makeScaling(0, -2).values, 'scaling supports zero and negative factors').toStrictEqual([0, 0, 0, 0, -2, 0, 0, 0, 1]);
    });

    test('rotation factories handle positive and negative quarter turns', function() {
        assertMatrixClose(Mat3.makeRotation(Math.PI / 2),
            [0, -1, 0, 1, 0, 0, 0, 0, 1], 'positive quarter turn');
        assertMatrixClose(Mat3.makeRotation(-Math.PI / 2),
            [0, 1, 0, -1, 0, 0, 0, 0, 1], 'negative quarter turn');
    });

    test('multiply preserves transform order and operands', function() {
        const translation = Mat3.makeTranslation(3, -4);
        const scaling = Mat3.makeScaling(2, -3);

        expect(translation.multiply(scaling).values, 'scaling applied before translation leaves the offset unchanged').toStrictEqual([2, 0, 0, 0, -3, 0, 3, -4, 1]);
        expect(scaling.multiply(translation).values, 'translation applied before scaling scales the offset').toStrictEqual([2, 0, 0, 0, -3, 0, 6, 12, 1]);
        expect(Mat3.makeIdentity().multiply(translation).values, 'identity on the left changes nothing').toStrictEqual(translation.values);
        expect(translation.multiply(Mat3.makeIdentity()).values, 'identity on the right changes nothing').toStrictEqual(translation.values);
        expect(translation.values, 'multiplication does not mutate its inputs').toStrictEqual([1, 0, 0, 0, 1, 0, 3, -4, 1]);
        expect(scaling.values, 'right operand is unchanged').toStrictEqual([2, 0, 0, 0, -3, 0, 0, 0, 1]);
    });

    test('multiply handles all entries of a general matrix', function() {
        const first = new Mat3([1, 2, 3, 4, 5, 6, 7, 8, 9]);
        const second = new Mat3([9, 8, 7, 6, 5, 4, 3, 2, 1]);

        expect(first.multiply(second).values, 'full 3x3 multiplication includes off-diagonal and bottom-row terms').toStrictEqual([90, 114, 138, 54, 69, 84, 18, 24, 30]);
        expect(first.values, 'first operand remains unchanged').toStrictEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
        expect(second.values, 'second operand remains unchanged').toStrictEqual([9, 8, 7, 6, 5, 4, 3, 2, 1]);
    });

    test('setValues updates the existing nine-entry storage', function() {
        const matrix = Mat3.makeIdentity();
        const values = matrix.values;

        matrix.setValues(4, -2, 9, 6, 1, -3, 5, 0, 8);

        expect(matrix.values, 'setValues retains the array').toBe(values);
        expect(matrix.values, 'all nine entries are replaced').toStrictEqual([4, -2, 9, 6, 1, -3, 5, 0, 8]);
    });

    test('scaleAndTranslate returns a new matrix for linear-only input', function() {
        const matrix = new Mat3([1, 2, 3, 4, 5, 6, 0, 0, 0]);
        const result = matrix.scaleAndTranslate(-2, 3, 7, -1);

        expect(result, 'method returns a new matrix').not.toBe(matrix);
        expect(result.values, 'linear rows are scaled and combined with translation').toStrictEqual([-2, -4, -6, 12, 15, 18, 3, 9, 15]);
        expect(matrix.values, 'source remains unchanged').toStrictEqual([1, 2, 3, 4, 5, 6, 0, 0, 0]);
    });

    test('scaleAndTranslateSelf preserves existing translation in place', function() {
        const matrix = new Mat3([1, 2, 0, -1, 3, 0, 7, -4, 1]);
        const values = matrix.values;

        matrix.scaleAndTranslateSelf(-2, 3, 5, -1);

        expect(matrix.values, 'storage is updated in place').toBe(values);
        expect(withoutNegativeZero(matrix.values), 'new translation combines both linear rows and old translation').toStrictEqual([-2, -4, 0, -3, 9, 0, 13, 3, 1]);

        const collapsed = Mat3.makeIdentity();
        collapsed.scaleAndTranslateSelf(0, 0, 3, -2);
        expect(collapsed.values, 'zero scale collapses axes but retains homogeneous and translation terms').toStrictEqual([0, 0, 0, 0, 0, 0, 3, -2, 1]);
    });

    test('scaleAndTranslateOtherSetSelf keeps the other matrix intact', function() {
        const tile = new Mat3([2, 0, 0, 0, 3, 0, 5, -2, 1]);
        const other = new Mat3([1, 2, 0, -1, 3, 0, 7, -4, 1]);
        const values = tile.values;

        tile.scaleAndTranslateOtherSetSelf(other);

        expect(tile.values, 'receiver storage is reused').toBe(values);
        expect(tile.values, 'receiver scale and translation compose with all other affine rows').toStrictEqual([2, 4, 0, -3, 9, 0, 14, 0, 1]);
        expect(other.values, 'source matrix is not mutated').toStrictEqual([1, 2, 0, -1, 3, 0, 7, -4, 1]);
    });

    test('scaleAndTranslate retains existing affine offsets', function() {
        const matrix = new Mat3([1, 2, 0, -1, 3, 0, 7, -4, 1]);
        const original = matrix.values.slice();
        const result = matrix.scaleAndTranslate(-2, 3, 5, -1);
        const inPlace = new Mat3(original.slice());
        inPlace.scaleAndTranslateSelf(-2, 3, 5, -1);
        const general = matrix.multiply(new Mat3([
            -2, 0, 0,
            0, 3, 0,
            5, -1, 1
        ]));

        expect(result, 'result is a new matrix').not.toBe(matrix);
        expect(withoutNegativeZero(result.values), 'translation composes with the existing offset, including homogeneous 1').toStrictEqual([-2, -4, 0, -3, 9, 0, 13, 3, 1]);
        expect(result.values, 'allocating and in-place compositions agree for the same affine input').toStrictEqual(inPlace.values);
        expect(withoutNegativeZero(result.values), 'optimized composition agrees with general matrix multiplication').toStrictEqual(withoutNegativeZero(general.values));
        expect(matrix.values, 'source is unchanged').toStrictEqual(original);
    });

    test('scaleAndTranslate retains all existing homogeneous-row values', function() {
        const matrix = new Mat3([1, 2, 3, 4, 5, 6, 7, 8, 9]);
        const original = matrix.values.slice();
        const result = matrix.scaleAndTranslate(2, -3, 4, 5);
        const general = matrix.multiply(new Mat3([
            2, 0, 0,
            0, -3, 0,
            4, 5, 1
        ]));

        expect(result.values, 'all nine entries agree with translation plus preexisting third row').toStrictEqual([2, 4, 6, -12, -15, -18, 31, 41, 51]);
        expect(result.values, 'optimized result agrees with full multiplication for a general 3x3').toStrictEqual(general.values);
        expect(matrix.values, 'source is unchanged').toStrictEqual(original);

        const translated = Mat3.makeTranslation(7, -4);
        const collapsed = translated.scaleAndTranslate(0, 0, 0, 0);
        expect(collapsed.values, 'zero scaling does not erase the existing translation').toStrictEqual([0, 0, 0, 0, 0, 0, 7, -4, 1]);
    });
});
