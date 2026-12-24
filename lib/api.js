const express = require('express');

const isBlank = (value) => typeof value !== 'string' || value.trim() === '';

const isCandidateId = (value) => typeof value === 'number' || !isBlank(value);

const methodNotAllowed = (req, res) => {
    res.status(405).json({ success: false, message: 'Method not allowed' });
};

/** The /api routes, shared by the local server and the Vercel function. */
function createApi(store) {
    const api = express();
    api.disable('x-powered-by');

    api.use('/api', (req, res, next) => {
        res.set('Cache-Control', 'no-store');
        next();
    }, express.json({ limit: '10kb' }));

    // Validate a Voter ID and check that it has not been used. Body: { voterId }
    api.route('/api/login').post((req, res) => {
        const { voterId } = req.body ?? {};

        if (isBlank(voterId)) {
            return res.status(400).json({
                success: false,
                message: 'Please enter a valid Voter ID'
            });
        }

        const voter = store.findVoter(voterId);
        if (!voter) {
            return res.status(404).json({
                success: false,
                message: 'Invalid Voter ID. Please check and try again.'
            });
        }
        if (voter.hasVoted) {
            return res.status(403).json({
                success: false,
                message: 'You have already voted. Each voter can only vote once.'
            });
        }

        res.json({
            success: true,
            message: 'Login successful',
            voter: { voterId: voter.voterId, name: voter.name }
        });
    }).all(methodNotAllowed);

    // Candidates without their vote counts
    api.route('/api/candidates').get((req, res) => {
        res.json({
            success: true,
            candidates: store.getCandidates().map(({ id, name, party, symbol }) => (
                { id, name, party, symbol }
            ))
        });
    }).all(methodNotAllowed);

    // Cast a vote. Body: { voterId, candidateId }
    api.route('/api/vote').post((req, res) => {
        const { voterId, candidateId } = req.body ?? {};

        if (isBlank(voterId) || !isCandidateId(candidateId)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid request: Voter ID and Candidate ID are required'
            });
        }

        const candidate = store.castVote(voterId, candidateId);
        res.json({
            success: true,
            message: 'Your vote has been recorded successfully!',
            candidateName: candidate.name
        });
    }).all(methodNotAllowed);

    // Vote status, as ?voterId=X or /X
    api.route(['/api/check-voted', '/api/check-voted/:voterId']).get((req, res) => {
        const voterId = req.params.voterId ?? req.query.voterId;

        if (isBlank(voterId)) {
            return res.status(400).json({ success: false, message: 'Voter ID is required' });
        }

        const voter = store.findVoter(voterId);
        if (!voter) {
            return res.status(404).json({ success: false, message: 'Voter not found' });
        }
        res.json({ success: true, hasVoted: voter.hasVoted });
    }).all(methodNotAllowed);

    // Current vote counts
    api.route('/api/results').get((req, res) => {
        const candidates = store.getCandidates();
        const totalVotes = candidates.reduce((sum, c) => sum + c.votes, 0);

        res.json({
            success: true,
            totalVotes,
            results: candidates.map(({ id, name, party, symbol, votes }) => ({
                id, name, party, symbol, votes,
                percentage: totalVotes > 0 ? ((votes / totalVotes) * 100).toFixed(2) : 0
            }))
        });
    }).all(methodNotAllowed);

    api.use('/api', (req, res) => {
        res.status(404).json({ success: false, message: 'Not found' });
    });

    // Express recognises an error handler by its four parameters
    api.use((err, req, res, next) => {
        const status = err.status >= 400 && err.status < 500 ? err.status : 500;
        if (status === 500) {
            console.error(err);
        }
        let message = err.message;
        if (status === 500) {
            message = 'Server error: Unable to process the request';
        } else if (err.type) {
            message = 'Invalid request body'; // raised by express.json()
        }
        res.status(status).json({ success: false, message });
    });

    return api;
}

module.exports = { createApi };
