const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { JSDOM } = require('jsdom');

const publicDir = path.join(__dirname, '..', 'public');
const script = fs.readFileSync(path.join(publicDir, 'app.js'), 'utf8');
const { candidates } = require('../data/candidates.json');

const settle = () => new Promise(resolve => setTimeout(resolve, 20));

/** Load a page and run app.js in it. `api` maps a URL to a reply or a function. */
async function open(t, page, { session = {}, api = {} } = {}) {
    const dom = new JSDOM(fs.readFileSync(path.join(publicDir, page), 'utf8'), {
        url: 'http://localhost/', runScripts: 'outside-only'
    });
    const { window } = dom;
    t.after(() => window.close());

    // jsdom has no <dialog> methods, fetch or alert
    window.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
    window.HTMLDialogElement.prototype.close = function () { this.open = false; };
    window.console.error = () => {};
    const alerts = [];
    window.alert = (message) => alerts.push(message);
    const sent = [];
    window.fetch = async (url, options) => {
        sent.push({ url, body: options?.body && JSON.parse(options.body) });
        const reply = typeof api[url] === 'function' ? await api[url]() : api[url];
        if (!reply) {
            throw new TypeError('Failed to fetch');
        }
        return { status: reply.status ?? 200, json: async () => reply };
    };
    for (const [key, value] of Object.entries(session)) {
        window.sessionStorage.setItem(key, value);
    }

    window.eval(script);
    await settle();
    return { window, alerts, sent, $: (selector) => window.document.querySelector(selector) };
}

const voter = { voterId: 'VOTER003', voterName: 'Amit Singh' };

test('every candidate on the ballot can be chosen', async (t) => {
    const { window, $ } = await open(t, 'ballot.html', {
        session: voter, api: { '/api/candidates': { success: true, candidates } }
    });
    const buttons = window.document.querySelectorAll('.btn-vote');
    assert.equal(buttons.length, candidates.length);

    // "People's Voice" used to break its button because of the apostrophe
    candidates.forEach((candidate, index) => {
        buttons[index].click();
        assert.ok($('#confirmModal').open);
        assert.equal($('#modalPartyName').textContent, candidate.party);
        $('#cancelBtn').click();
        assert.ok(!$('#confirmModal').open);
    });
});

test('candidate details are shown as text, not HTML', async (t) => {
    const name = '<img src=x>';
    const candidate = { id: 1, name, party: name, symbol: name, votes: 1, percentage: '100.00' };
    const ballot = await open(t, 'ballot.html', {
        session: voter, api: { '/api/candidates': { success: true, candidates: [candidate] } }
    });
    assert.equal(ballot.$('.candidate-row h4').textContent, name);
    assert.equal(ballot.$('.candidate-row img'), null);

    const results = await open(t, 'results.html', {
        api: { '/api/results': { success: true, totalVotes: 1, results: [candidate] } }
    });
    assert.equal(results.$('.result-name').textContent, name);
    assert.equal(results.$('main img'), null);
});

test('a vote that fails can be tried again', async (t) => {
    let vote = null;
    const { window, $, alerts, sent } = await open(t, 'ballot.html', {
        session: voter,
        api: { '/api/candidates': { success: true, candidates }, '/api/vote': () => vote }
    });
    $('.btn-vote').click();
    $('#confirmBtn').click();
    await settle();
    assert.deepEqual(alerts, ['Unable to record vote. Please try again.']);
    assert.equal($('#confirmBtn').disabled, false);
    assert.match($('#confirmBtn').textContent, /Confirm Vote/);

    vote = { success: true, candidateName: candidates[0].name };
    $('.btn-vote').click();
    $('#confirmBtn').click();
    $('#confirmBtn').click(); // a double click must not send a second vote
    await settle();
    assert.equal(sent.filter(r => r.url === '/api/vote').length, 2);
    assert.deepEqual(sent.at(-1).body, { voterId: 'VOTER003', candidateId: 1 });
    assert.equal(window.sessionStorage.getItem('votedCandidate'), candidates[0].name);
});

test('the receipt is only shown after a vote', async (t) => {
    const direct = await open(t, 'thankyou.html', { session: voter });
    assert.equal(direct.$('#receiptVoterId').textContent, '-');
    assert.equal(direct.window.sessionStorage.getItem('voterId'), 'VOTER003');

    const voted = await open(t, 'thankyou.html', { session: { ...voter, votedCandidate: 'Arun Verma' } });
    assert.equal(voted.$('#receiptCandidate').textContent, 'Arun Verma');
    assert.equal(voted.window.sessionStorage.length, 0);
});

test('results give tied candidates the same rank and no medal without votes', async (t) => {
    const results = [2, 0, 2, 1].map((votes, i) => ({
        ...candidates[i], votes, percentage: ((votes / 5) * 100).toFixed(2)
    }));
    const { window } = await open(t, 'results.html', {
        api: { '/api/results': { success: true, totalVotes: 5, results } }
    });
    const badges = [...window.document.querySelectorAll('.rank-badge')];
    assert.deepEqual(badges.map(b => b.textContent), ['1', '1', '3', '4']);
    assert.deepEqual(badges.map(b => b.classList[1]), ['gold', 'gold', 'bronze', undefined]);
    assert.equal(window.document.querySelector('.result-bar').style.width, '40%');
});

test('results show an error when the server cannot be reached', async (t) => {
    let reply = null;
    const { $ } = await open(t, 'results.html', { api: { '/api/results': () => reply } });
    assert.ok(!$('#errorMessage').classList.contains('hidden'));
    assert.equal($('.loading'), null);

    reply = { success: true, totalVotes: 0, results: candidates };
    $('#refreshBtn').click();
    await settle();
    assert.ok($('#errorMessage').classList.contains('hidden'));
    assert.equal($('#totalVotes').textContent, '0');
});

test('pages have no inline scripts, handlers or styles, which the CSP would block', () => {
    for (const page of fs.readdirSync(publicDir).filter(f => f.endsWith('.html'))) {
        const { document } = new JSDOM(fs.readFileSync(path.join(publicDir, page), 'utf8')).window;
        assert.equal(document.querySelectorAll('script:not([src]), style, [style]').length, 0, page);
        for (const element of document.querySelectorAll('*')) {
            assert.ok(!element.getAttributeNames().some(name => name.startsWith('on')), page);
        }
    }
});
