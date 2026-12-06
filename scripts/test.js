const fs = require('fs');
const path = require('path');
const { root, walk, compile, compileWatch, copyAssets } = require('./utils');

const buildDir = path.join(root, '.jest-build');
const args = process.argv.slice(2);
const e2e = args.includes('--e2e');
const watch = args.includes('--watch');
const jestArgs = args.filter(arg => arg !== '--e2e' && arg !== '--');

const prefix = '<rootDir>/.jest-build';
const moduleNameMapper = {
  '^@/(.*)$': `${prefix}/src/$1`,
  '^@domain/(.*)$': `${prefix}/src/domain/$1`,
  '^@data/(.*)$': `${prefix}/src/data/$1`,
  '^@infra/(.*)$': `${prefix}/src/infra/$1`,
  '^@presentation/(.*)$': `${prefix}/src/presentation/$1`,
  '^@main/(.*)$': `${prefix}/src/main/$1`,
  '^@workers/(.*)$': `${prefix}/src/workers/$1`,
  '^@test/(.*)$': `${prefix}/test/$1`,
};

function rebaseCoverageGlob(glob) {
  return glob
    .replace(/^(!?)src\//, '$1.jest-build/src/')
    .replace(/\.\(t\|j\)s$/, '.js')
    .replace(/\.ts$/, '.js');
}

function hoistMocks(content) {
  const lines = content.split('\n');
  const hoisted = [];
  const rest = [];
  for (let i = 0; i < lines.length; i++) {
    if (!/^jest\.(mock|unmock)\(/.test(lines[i])) {
      rest.push(lines[i]);
      continue;
    }
    let depth = 0;
    const block = [];
    for (; i < lines.length; i++) {
      block.push(lines[i]);
      depth += (lines[i].match(/\(/g) || []).length;
      depth -= (lines[i].match(/\)/g) || []).length;
      if (depth <= 0) break;
    }
    hoisted.push(...block);
  }
  if (!hoisted.length) return content;
  const strictIndex = rest.findIndex(line => line === '"use strict";');
  rest.splice(strictIndex + 1, 0, ...hoisted);
  return rest.join('\n');
}

function hoistAllMocks() {
  for (const file of walk(path.join(buildDir, 'test'))) {
    if (!file.endsWith('.js')) continue;
    const content = fs.readFileSync(file, 'utf8');
    const updated = hoistMocks(content);
    if (updated !== content) fs.writeFileSync(file, updated);
  }
}

function buildConfig() {
  if (e2e) {
    return {
      rootDir: root,
      roots: [`${prefix}/test`],
      testEnvironment: 'node',
      testRegex: '.e2e-spec.js$',
      moduleFileExtensions: ['js', 'json'],
      transform: {},
      moduleNameMapper,
    };
  }
  const base = require(path.join(root, 'jest.config.js'));
  return {
    ...base,
    roots: [`${prefix}/test`],
    testRegex: '.*\\.spec\\.js$',
    moduleFileExtensions: ['js', 'json'],
    transform: {},
    moduleNameMapper,
    setupFilesAfterEnv: [`${prefix}/test/setup.js`],
    collectCoverageFrom: base.collectCoverageFrom.map(rebaseCoverageGlob),
    coverageProvider: 'v8',
  };
}

function runJest() {
  const config = buildConfig();
  return require('jest').run([...jestArgs, '--config', JSON.stringify(config)]);
}

if (!compile('tsconfig.test.json')) process.exit(1);
copyAssets(path.join(buildDir, 'src'));
hoistAllMocks();

if (watch) {
  const child = compileWatch('tsconfig.test.json', hoistAllMocks);
  process.on('exit', () => child.kill());
}

runJest();
