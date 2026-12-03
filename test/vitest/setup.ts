// Loaded before every test file (vitest.config.mjs `setupFiles`): the global
// libraries and helpers the tests use, in dependency order, and the
// #test-fixture element tests render into.
import { beforeEach } from "vitest";
import "./globals";
import "../lib/jquery-1.9.1.min.js";
import "../lib/jquery-ui-1.10.2/js/jquery-ui-1.10.2.min.js";
import "../lib/jquery.simulate.js";
import "../helpers/legacy.mouse.shim";
import "../helpers/mocks";
import "../helpers/test";
import "../helpers/touch";
import "../lib/jquery-ui-1.10.2/css/smoothness/jquery-ui-1.10.2.min.css";
import "../helpers/test.css";

const fixture = document.createElement("div");
fixture.id = "test-fixture";
document.body.appendChild(fixture);

// Every test starts with an empty fixture: replacing the element (rather than
// clearing it) also drops listeners and data left on it by the previous test.
beforeEach(() => {
    document.getElementById("test-fixture")!.replaceWith(fixture.cloneNode(false));
});
