const fs = require('fs');
const seed = {
    ...require('../data/voters.json'),
    ...require('../data/candidates.json')
};

/** Error with an HTTP status and a message that is safe to show to the voter. */
class VoteError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

/**
 * Election state, starting from the seed files in data/.
 * With `file`, votes are saved there and loaded again on the next start.
 * Without it, votes live in memory only and are lost when the process ends.
 */
function createStore({ file } = {}) {
    let state = file && fs.existsSync(file)
        ? JSON.parse(fs.readFileSync(file, 'utf8'))
        : structuredClone(seed);

    const matchVoter = (voters, voterId) => {
        const wanted = voterId.trim().toUpperCase();
        return voters.find(v => v.voterId.toUpperCase() === wanted);
    };

    return {
        getCandidates: () => state.candidates,
        findVoter: (voterId) => matchVoter(state.voters, voterId),

        /** Record one vote and return the chosen candidate, or throw a VoteError. */
        castVote(voterId, candidateId) {
            // Work on a copy so that a failed save leaves nothing half-recorded.
            const next = structuredClone(state);

            const voter = matchVoter(next.voters, voterId);
            if (!voter) {
                throw new VoteError(404, 'Invalid Voter ID');
            }
            if (voter.hasVoted) {
                throw new VoteError(403, 'You have already voted. Each voter can only vote once.');
            }

            const candidate = next.candidates.find(c => String(c.id) === String(candidateId));
            if (!candidate) {
                throw new VoteError(404, 'Invalid Candidate ID');
            }

            voter.hasVoted = true;
            candidate.votes += 1;

            if (file) {
                fs.writeFileSync(`${file}.tmp`, JSON.stringify(next, null, 2));
                fs.renameSync(`${file}.tmp`, file);
            }
            state = next;
            return candidate;
        }
    };
}

module.exports = { createStore };
