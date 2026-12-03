import { afterEach, describe, expect, test } from "vitest";

describe("ButtonGroup", function () {
    const imageBase = "/build/openseadragon/images/zoomin_";
    let group;

    function makeButton(tooltip) {
        return new OpenSeadragon.Button({
            tooltip: tooltip,
            srcRest: imageBase + "rest.png",
            srcGroup: imageBase + "grouphover.png",
            srcHover: imageBase + "hover.png",
            srcDown: imageBase + "pressed.png"
        });
    }

    afterEach(function () {
        if (group) {
            group.destroy();
            group = null;
        }
    });

    test("contains its buttons and appends added ones", function () {
        const first = makeButton("first");
        const second = makeButton("second");
        group = new OpenSeadragon.ButtonGroup({ buttons: [first] });

        expect(group.buttons, "starts with the given buttons").toEqual([first]);
        expect(group.element.contains(first.element), "button element is in the group").toBe(true);

        group.addButton(second);
        expect(group.buttons, "addButton appends").toEqual([first, second]);
        expect(group.element.contains(second.element), "added element is in the group").toBe(true);
    });

    test("destroy removes and destroys its buttons", function () {
        const first = makeButton("first");
        group = new OpenSeadragon.ButtonGroup({ buttons: [first] });
        const element = group.element;

        group.destroy();

        expect(group.buttons, "buttons are removed").toHaveLength(0);
        expect(element.childNodes, "group element is emptied").toHaveLength(0);
        expect(first.element, "button element is released").toBeNull();
        group = null;
    });
});
