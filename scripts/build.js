const fs = require('fs');
const { dist, buildApp } = require('./utils');

fs.rmSync(dist, { recursive: true, force: true });
if (!buildApp()) process.exit(1);
