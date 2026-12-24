const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { builds, routes } = require('../vercel.json');

/** The file that vercel.json sends a URL to. */
function resolve(url) {
    for (const route of routes) {
        const match = new RegExp(`^${route.src}$`).exec(url);
        if (match && !route.continue) {
            return route.dest.replace(/\$(\d)/g, (_, n) => match[n]);
        }
    }
}

test('vercel.json sends every URL the site uses to a file that exists', () => {
    const urls = [
        '/', '/ballot', '/thankyou', '/results', '/app.js', '/style.css',
        '/api/login', '/api/candidates', '/api/vote', '/api/results',
        '/api/check-voted', '/api/check-voted/VOTER001'
    ];
    for (const url of urls) {
        const file = resolve(url);
        assert.ok(file && fs.statSync(path.join(__dirname, '..', file), { throwIfNoEntry: false })?.isFile(),
            `${url} -> ${file}`);
    }
});

test('all API routes share one function, because votes are kept in its memory', () => {
    assert.deepEqual(builds.filter(b => b.use === '@vercel/node').map(b => b.src), ['api/index.js']);
    assert.equal(typeof require('../api/index.js'), 'function');
});
