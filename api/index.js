// ============================================================
// VERCEL ENTRY POINT (live hosting only)
// On Vercel there is no always-running server. Instead,
// Vercel runs this file as a "serverless function": it loads
// our Express app from ../server.js and calls it whenever a
// visitor opens the website or the website calls /api/...
// On your own computer this file is not used at all —
// there you simply run:  node server.js
// ============================================================

const app = require('../server.js');

// Hand the Express app to Vercel.
module.exports = app;
