// jquery.simulate as vendored in test/lib/jquery.simulate.js: returns the
// jQuery object (each()), so calls can be chained.
interface JQuery {
    simulate(type: string, options?: object): this;
}
