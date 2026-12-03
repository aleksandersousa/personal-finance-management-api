const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const {
  dist,
  compileWatch,
  rewriteAliases,
  copyAssets,
} = require('./utils');

const args = process.argv.slice(2);
const debug = args.includes('--debug');
const entry = args.find(arg => !arg.startsWith('--')) || 'main';

let app = null;
let restarting = false;

function stop(callback) {
  if (!app) return callback();
  const current = app;
  app = null;
  current.once('exit', callback);
  current.kill();
}

function start() {
  const nodeArgs = [];
  if (debug) nodeArgs.push('--inspect');
  nodeArgs.push(path.join(dist, `${entry}.js`));
  app = spawn(process.execPath, nodeArgs, { stdio: 'inherit' });
  app.on('exit', () => {
    if (!restarting) app = null;
  });
}

function restart() {
  rewriteAliases(dist);
  copyAssets(dist);
  restarting = true;
  stop(() => {
    restarting = false;
    start();
  });
}

fs.rmSync(dist, { recursive: true, force: true });
const compiler = compileWatch('tsconfig.build.json', restart);

function shutdown() {
  compiler.kill();
  stop(() => process.exit(0));
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
