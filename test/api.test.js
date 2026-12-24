const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const { createServer } = require('../server');
const { createStore } = require('../lib/store');

/** Start a server with a fresh election and return a function that calls it. */
async function start(t, store = createStore()) {
    const server = createServer(store).listen(0);
    t.after(() => server.close());
    await new Promise(resolve => server.once('listening', resolve));

    return async (url, body, options = {}) => {
        const response = await fetch(`http://localhost:${server.address().port}${url}`, {
            ...(body !== undefined && {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: typeof body === 'string' ? body : JSON.stringify(body)
            }),
            ...options
        });
        const text = await response.text();
        const isJson = response.headers.get('content-type')?.includes('json');
        return { status: response.status, headers: response.headers, body: isJson ? JSON.parse(text) : text };
    };
}

test('a voter can log in, vote once and see the result', async (t) => {
    const call = await start(t);

    const login = await call('/api/login', { voterId: ' voter003 ' });
    assert.equal(login.status, 200);
    assert.equal(login.body.voter.voterId, 'VOTER003');

    const vote = await call('/api/vote', { voterId: 'VOTER003', candidateId: 4 });
    assert.equal(vote.status, 200);
    assert.equal(vote.body.candidateName, 'Lakshmi Menon');

    assert.equal((await call('/api/vote', { voterId: 'voter003', candidateId: 1 })).status, 403);
    assert.equal((await call('/api/login', { voterId: 'VOTER003' })).status, 403);

    const { body } = await call('/api/results');
    assert.equal(body.totalVotes, 1);
    assert.deepEqual(body.results.map(r => r.votes), [0, 0, 0, 1]);
    assert.equal(body.results[3].percentage, '100.00');
});

test('every voter starts unvoted and every candidate starts at zero', async (t) => {
    const call = await start(t);
    const { body } = await call('/api/results');
    assert.equal(body.totalVotes, 0);
    assert.ok(body.results.every(r => r.votes === 0));
    // The IDs suggested on the login page must work
    for (const id of ['VOTER001', 'VOTER002', 'VOTER003', 'VOTER004', 'VOTER005']) {
        assert.equal((await call('/api/login', { voterId: id })).status, 200, id);
    }
});

test('candidates are listed without vote counts', async (t) => {
    const call = await start(t);
    const { body } = await call('/api/candidates');
    assert.equal(body.candidates.length, 4);
    assert.deepEqual(Object.keys(body.candidates[0]), ['id', 'name', 'party', 'symbol']);
});

test('vote status works with a query string and with a path', async (t) => {
    const call = await start(t);
    await call('/api/vote', { voterId: 'VOTER007', candidateId: 1 });
    for (const url of ['/api/check-voted?voterId=voter007', '/api/check-voted/VOTER007']) {
        assert.deepEqual((await call(url)).body, { success: true, hasVoted: true });
    }
    assert.equal((await call('/api/check-voted')).status, 400);
    assert.equal((await call('/api/check-voted?voterId=a&voterId=b')).status, 400);
    assert.equal((await call('/api/check-voted?voterId=NOBODY')).status, 404);
});

test('bad requests get a JSON error and record nothing', async (t) => {
    const call = await start(t);
    const cases = [
        ['/api/login', {}, 400],
        ['/api/login', { voterId: 123 }, 400],
        ['/api/login', { voterId: '   ' }, 400],
        ['/api/login', '{not json', 400],
        ['/api/login', 'null', 400],
        ['/api/login', { voterId: 'NOBODY' }, 404],
        ['/api/vote', { voterId: 'VOTER001' }, 400],
        ['/api/vote', { voterId: { a: 1 }, candidateId: 1 }, 400],
        ['/api/vote', { voterId: 'NOBODY', candidateId: 1 }, 404],
        ['/api/vote', { voterId: 'VOTER001', candidateId: 99 }, 404],
        ['/api/vote', { voterId: 'VOTER001', candidateId: '1abc' }, 404],
        ['/api/vote', { voterId: 'VOTER001', candidateId: [1] }, 400],
        ['/api/unknown', {}, 404]
    ];
    for (const [url, body, status] of cases) {
        const response = await call(url, body);
        assert.equal(response.status, status, `${url} ${JSON.stringify(body)}`);
        assert.equal(response.body.success, false);
        assert.equal(typeof response.body.message, 'string');
    }
    assert.equal((await call('/api/login', undefined, { method: 'POST' })).status, 400);
    assert.equal((await call('/api/vote')).status, 405);
    assert.equal((await call('/api/results', {})).status, 405);
    assert.equal((await call('/api/results')).body.totalVotes, 0);
});

test('other websites cannot call the API from a browser', async (t) => {
    const call = await start(t);
    const { headers } = await call('/api/results', undefined, { headers: { Origin: 'https://example.com' } });
    assert.equal(headers.get('access-control-allow-origin'), null);
});

test('votes saved to a file survive a restart', (t) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'votes-'));
    t.after(() => fs.rmSync(dir, { recursive: true }));
    const file = path.join(dir, 'votes.json');

    createStore({ file }).castVote('VOTER001', 2);

    const reopened = createStore({ file });
    assert.equal(reopened.getCandidates()[1].votes, 1);
    assert.throws(() => reopened.castVote('VOTER001', 2), { status: 403 });
});

test('a vote that cannot be saved is not counted', async (t) => {
    t.mock.method(console, 'error', () => {});
    const call = await start(t, createStore({ file: '/nonexistent-dir/votes.json' }));

    const vote = await call('/api/vote', { voterId: 'VOTER001', candidateId: 1 });
    assert.equal(vote.status, 500);
    assert.doesNotMatch(vote.body.message, /nonexistent/);
    assert.equal((await call('/api/results')).body.totalVotes, 0);
    assert.equal((await call('/api/check-voted/VOTER001')).body.hasVoted, false);
});
