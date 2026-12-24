// Vercel function that serves every /api route.
// The votes are kept in this instance's memory, so all routes must share one
// function. They reset whenever Vercel starts a new instance.
const { createApi } = require('../lib/api');
const { createStore } = require('../lib/store');

module.exports = createApi(createStore());
