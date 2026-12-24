const express = require('express');
const path = require('path');
const { createApi } = require('./lib/api');
const { createStore } = require('./lib/store');

// Send the same security headers as the Vercel deployment
const { headers } = require('./vercel.json').routes.find(route => route.headers);

/** Local server: the static pages plus the API. */
function createServer(store) {
    const app = express();
    app.disable('x-powered-by');

    app.use((req, res, next) => {
        res.set(headers);
        next();
    });
    // `extensions` serves ballot.html at /ballot, and so on
    app.use(express.static(path.join(__dirname, 'public'), { extensions: ['html'] }));
    app.use(createApi(store));

    return app;
}

if (require.main === module) {
    const PORT = process.env.PORT || 3000;
    const store = createStore({ file: path.join(__dirname, 'data', 'local-votes.json') });

    createServer(store).listen(PORT, (error) => {
        if (error) {
            throw error;
        }
        console.log(`
  🗳️  Online Voting System is running

  Login:    http://localhost:${PORT}/
  Ballot:   http://localhost:${PORT}/ballot
  Results:  http://localhost:${PORT}/results

  Sample Voter IDs: VOTER001 to VOTER030
`);
    });
}

module.exports = { createServer };
