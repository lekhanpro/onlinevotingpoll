/**
 * Online Voting System - Client-Side JavaScript
 * Handles login, voting, and session management
 */

// API Base URL - empty for same-origin requests
const API_BASE = '';

/**
 * Escape text for use inside an HTML template
 */
function escapeHtml(value) {
    const element = document.createElement('div');
    element.textContent = value;
    return element.innerHTML;
}

// ==================== SESSION MANAGEMENT ====================

/**
 * Check if voter is logged in and redirect if not
 */
function checkVoterSession() {
    const voterId = sessionStorage.getItem('voterId');
    const voterName = sessionStorage.getItem('voterName');

    if (!voterId || !voterName) {
        // Not logged in, redirect to login page
        window.location.href = '/';
        return false;
    }

    // Update UI with voter info
    const voterNameElement = document.getElementById('voterName');
    if (voterNameElement) {
        voterNameElement.textContent = voterName;
    }

    return true;
}

/**
 * Logout the current voter
 */
function logout() {
    sessionStorage.clear();
    window.location.href = '/';
}

// ==================== LOGIN ====================

/**
 * Handle login form submission
 */
async function handleLogin(event) {
    event.preventDefault();

    const voterIdInput = document.getElementById('voterId');
    const loginBtn = document.getElementById('loginBtn');

    const voterId = voterIdInput.value.trim().toUpperCase();

    if (!voterId) {
        showError('Please enter your Voter ID');
        return;
    }

    // Show loading state
    loginBtn.disabled = true;
    loginBtn.innerHTML = '<span class="spinner-small"></span> Verifying...';
    hideError();

    try {
        const response = await fetch(`${API_BASE}/api/login`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ voterId })
        });

        const data = await response.json();

        if (data.success) {
            // Store voter info in session
            sessionStorage.setItem('voterId', data.voter.voterId);
            sessionStorage.setItem('voterName', data.voter.name);

            // Redirect to ballot page
            window.location.href = '/ballot';
        } else {
            showError(data.message);
        }
    } catch (error) {
        console.error('Login error:', error);
        showError('Unable to connect to server. Please try again.');
    } finally {
        // Reset button state
        loginBtn.disabled = false;
        loginBtn.innerHTML = '<span class="btn-text">Proceed to Vote</span><span class="btn-icon">→</span>';
    }
}

/**
 * Show error message
 */
function showError(message) {
    const errorMessage = document.getElementById('errorMessage');
    const errorText = errorMessage.querySelector('.error-text');
    errorText.textContent = message;
    errorMessage.classList.remove('hidden');

    // Shake animation
    errorMessage.style.animation = 'none';
    setTimeout(() => {
        errorMessage.style.animation = 'shake 0.5s ease';
    }, 10);
}

/**
 * Hide error message
 */
function hideError() {
    const errorMessage = document.getElementById('errorMessage');
    if (errorMessage) {
        errorMessage.classList.add('hidden');
    }
}

// ==================== BALLOT / VOTING ====================

// Store selected candidate info
let selectedCandidate = null;

// True while a vote is being sent
let submittingVote = false;

/**
 * Load candidates from server
 */
async function loadCandidates() {
    const candidatesList = document.getElementById('candidatesList');

    try {
        const response = await fetch(`${API_BASE}/api/candidates`);
        const data = await response.json();

        if (data.success) {
            displayCandidates(data.candidates);
        } else {
            candidatesList.innerHTML = `
                <div class="error-message">
                    <span class="error-icon">⚠️</span>
                    <span>Unable to load candidates. Please refresh the page.</span>
                </div>
            `;
        }
    } catch (error) {
        console.error('Error loading candidates:', error);
        candidatesList.innerHTML = `
            <div class="error-message">
                <span class="error-icon">⚠️</span>
                <span>Unable to connect to server. Please try again.</span>
            </div>
        `;
    }
}

/**
 * Display candidates in the ballot
 */
function displayCandidates(candidates) {
    const candidatesList = document.getElementById('candidatesList');

    candidatesList.innerHTML = candidates.map((candidate, index) => `
        <div class="candidate-row">
            <div class="candidate-info">
                <div class="candidate-serial">${index + 1}</div>
                <div class="candidate-symbol">${escapeHtml(candidate.symbol)}</div>
                <div class="candidate-details">
                    <h4>${escapeHtml(candidate.name)}</h4>
                    <p>${escapeHtml(candidate.party)}</p>
                </div>
            </div>
            <div class="vote-button-container">
                <button type="button" class="btn btn-vote">VOTE</button>
            </div>
        </div>
    `).join('');

    candidatesList.querySelectorAll('.btn-vote').forEach((button, index) => {
        button.setAttribute('aria-label', `Vote for ${candidates[index].name}`);
        button.addEventListener('click', () => selectCandidate(candidates[index]));
    });
}

/**
 * Select a candidate and show confirmation modal
 */
function selectCandidate(candidate) {
    selectedCandidate = candidate;

    // Update modal content
    document.getElementById('modalSymbol').textContent = candidate.symbol;
    document.getElementById('modalCandidateName').textContent = candidate.name;
    document.getElementById('modalPartyName').textContent = candidate.party;

    // Show modal
    document.getElementById('confirmModal').showModal();
}

/**
 * Close the confirmation modal
 */
function closeModal() {
    document.getElementById('confirmModal').close();
}

/**
 * Confirm and submit the vote
 */
async function confirmVote() {
    if (submittingVote) {
        return;
    }

    const voterId = sessionStorage.getItem('voterId');
    if (!voterId) {
        alert('Session expired. Please login again.');
        window.location.href = '/';
        return;
    }

    // Disable confirm button
    const confirmBtn = document.getElementById('confirmBtn');
    const confirmBtnContent = confirmBtn.innerHTML;
    submittingVote = true;
    confirmBtn.disabled = true;
    confirmBtn.innerHTML = '<span class="spinner-small"></span> Recording Vote...';

    try {
        const response = await fetch(`${API_BASE}/api/vote`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                voterId: voterId,
                candidateId: selectedCandidate.id
            })
        });

        const data = await response.json();

        if (data.success) {
            // Store vote info for receipt
            sessionStorage.setItem('votedCandidate', data.candidateName);

            // Redirect to thank you page
            window.location.href = '/thankyou';
            return;
        }

        closeModal();
        alert(data.message);

        // If already voted, redirect to home
        if (response.status === 403) {
            sessionStorage.clear();
            window.location.href = '/';
        }
    } catch (error) {
        console.error('Voting error:', error);
        closeModal();
        alert('Unable to record vote. Please try again.');
    }

    // The vote was not recorded, so let the voter try again
    submittingVote = false;
    confirmBtn.disabled = false;
    confirmBtn.innerHTML = confirmBtnContent;
}

// ==================== RECEIPT ====================

/**
 * Show the receipt for the vote that was just cast
 */
function loadReceipt() {
    const votedCandidate = sessionStorage.getItem('votedCandidate');

    if (!votedCandidate) {
        // No vote was just cast, so there is nothing to confirm
        window.location.href = '/';
        return;
    }

    document.getElementById('receiptVoterId').textContent = sessionStorage.getItem('voterId');
    document.getElementById('receiptCandidate').textContent = votedCandidate;
    document.getElementById('receiptTime').textContent = new Date().toLocaleString();

    // Clear session
    sessionStorage.clear();

    // Prevent going back after voting
    history.pushState(null, null, location.href);
    window.onpopstate = function () {
        history.go(1);
    };
}

// ==================== RESULTS ====================

/**
 * Load the current vote counts
 */
async function loadResults() {
    try {
        const response = await fetch(`${API_BASE}/api/results`);
        const data = await response.json();

        if (!data.success) {
            throw new Error(data.message);
        }
        displayResults(data);
        hideError();
    } catch (error) {
        console.error('Error loading results:', error);

        // Stop the first-load spinner, but keep any results already on screen
        const chart = document.getElementById('resultsChart');
        if (chart.querySelector('.loading')) {
            chart.replaceChildren();
        }
        if (document.getElementById('errorMessage').classList.contains('hidden')) {
            showError('Unable to load the latest results. Trying again every 10 seconds.');
        }
    }
}

/**
 * Display vote counts as a chart and a table
 */
function displayResults(data) {
    document.getElementById('totalVotes').textContent = data.totalVotes;
    document.getElementById('lastUpdated').textContent = new Date().toLocaleString();

    // Sort by votes (descending). Candidates with equal votes share a rank.
    const sortedResults = [...data.results]
        .sort((a, b) => b.votes - a.votes)
        .map(candidate => ({
            id: candidate.id,
            name: escapeHtml(candidate.name),
            party: escapeHtml(candidate.party),
            symbol: escapeHtml(candidate.symbol),
            votes: Number(candidate.votes),
            percentage: Number(candidate.percentage).toFixed(2),
            rank: 1 + data.results.filter(other => other.votes > candidate.votes).length
        }));

    // Update chart
    const chartContainer = document.getElementById('resultsChart');
    chartContainer.innerHTML = sortedResults.map(candidate => `
        <div class="result-bar-container">
            <div class="result-candidate">
                <span class="result-rank">#${candidate.rank}</span>
                <span class="result-symbol">${candidate.symbol}</span>
                <div class="result-info">
                    <span class="result-name">${candidate.name}</span>
                    <span class="result-party">${candidate.party}</span>
                </div>
            </div>
            <div class="result-bar-wrapper">
                <div class="result-bar">
                    <span class="result-votes">${candidate.votes} ${candidate.votes === 1 ? 'vote' : 'votes'}</span>
                </div>
                <span class="result-percentage">${candidate.percentage}%</span>
            </div>
        </div>
    `).join('');

    // Update table. Medals only go to candidates who have votes.
    const medals = { 1: 'gold', 2: 'silver', 3: 'bronze' };
    const tableBody = document.getElementById('resultsTableBody');
    tableBody.innerHTML = sortedResults.map(candidate => `
        <tr class="${candidate.rank === 1 && candidate.votes > 0 ? 'leading' : ''}">
            <td><span class="rank-badge ${candidate.votes > 0 ? medals[candidate.rank] ?? '' : ''}">${candidate.rank}</span></td>
            <td>
                <div class="candidate-cell">
                    <span class="symbol">${candidate.symbol}</span>
                    <span>${candidate.name}</span>
                </div>
            </td>
            <td>${candidate.party}</td>
            <td><strong>${candidate.votes}</strong></td>
            <td>
                <div class="percentage-cell">
                    <div class="mini-bar"></div>
                    <span>${candidate.percentage}%</span>
                </div>
            </td>
        </tr>
    `).join('');

    // The Content-Security-Policy blocks style attributes, so set widths here
    const bars = chartContainer.querySelectorAll('.result-bar');
    const miniBars = tableBody.querySelectorAll('.mini-bar');
    sortedResults.forEach((candidate, index) => {
        bars[index].style.width = `${candidate.percentage}%`;
        miniBars[index].style.width = `${candidate.percentage}%`;
    });
}

// ==================== PAGE SETUP ====================

// Login page
document.getElementById('loginForm')?.addEventListener('submit', handleLogin);

// Ballot page
const confirmModal = document.getElementById('confirmModal');
if (confirmModal) {
    document.getElementById('logoutBtn').addEventListener('click', logout);
    document.getElementById('cancelBtn').addEventListener('click', closeModal);
    document.getElementById('confirmBtn').addEventListener('click', confirmVote);

    // Close modal when clicking outside. Escape is handled by <dialog>.
    confirmModal.addEventListener('click', (event) => {
        if (event.target === confirmModal) {
            closeModal();
        }
    });

    if (checkVoterSession()) {
        loadCandidates();
    }
}

// Thank you page
if (document.getElementById('receiptVoterId')) {
    loadReceipt();
}

// Results page
if (document.getElementById('resultsChart')) {
    document.getElementById('refreshBtn').addEventListener('click', loadResults);
    loadResults();

    // Auto-refresh every 10 seconds
    setInterval(loadResults, 10000);
}
