const fs = require('fs');
const path = require('path');
const { spawn, spawnSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const src = path.join(root, 'src');
const dist = path.join(root, 'dist');
const assetDirs = ['infra/ai/centralmind', 'infra/email/templates'];

const tscBin = path.join(
  path.dirname(require.resolve('typescript/package.json')),
  'bin',
  'tsc',
);

function tscArgs(project, extra = []) {
  return [tscBin, '-p', project, ...extra];
}

function compile(project) {
  const result = spawnSync(process.execPath, tscArgs(project), {
    cwd: root,
    stdio: 'inherit',
  });
  return result.status === 0;
}

function compileWatch(project, onSuccess) {
  const child = spawn(
    process.execPath,
    tscArgs(project, ['--watch', '--preserveWatchOutput']),
    { cwd: root, stdio: ['ignore', 'pipe', 'inherit'] },
  );
  child.stdout.on('data', chunk => {
    const text = chunk.toString();
    process.stdout.write(text);
    if (/Found 0 errors/.test(text) && onSuccess) onSuccess();
  });
  return child;
}

function walk(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, files);
    } else {
      files.push(full);
    }
  }
  return files;
}

function readAliases(outDir) {
  const { paths } = JSON.parse(
    fs.readFileSync(path.join(root, 'tsconfig.json'), 'utf8'),
  ).compilerOptions;
  return Object.entries(paths)
    .map(([alias, [target]]) => ({
      prefix: alias.replace(/\*$/, ''),
      target: path.join(
        outDir,
        path.relative(src, path.resolve(root, target.replace(/\*$/, ''))),
      ),
    }))
    .filter(({ target }) => !path.relative(outDir, target).startsWith('..'));
}

function rewriteAliases(outDir) {
  const aliases = readAliases(outDir);
  const pattern = /(\brequire\(\s*|\bfrom\s*|\bimport\(\s*)(["'])([^"']+)\2/g;
  for (const file of walk(outDir)) {
    if (!/\.(js|d\.ts)$/.test(file)) continue;
    const content = fs.readFileSync(file, 'utf8');
    const updated = content.replace(pattern, (match, lead, quote, spec) => {
      const alias = aliases.find(({ prefix }) => spec.startsWith(prefix));
      if (!alias) return match;
      let relative = path
        .relative(
          path.dirname(file),
          path.join(alias.target, spec.slice(alias.prefix.length)),
        )
        .split(path.sep)
        .join('/');
      if (!relative.startsWith('.')) relative = `./${relative}`;
      return `${lead}${quote}${relative}${quote}`;
    });
    if (updated !== content) fs.writeFileSync(file, updated);
  }
}

function copyAssets(outDir) {
  for (const dir of assetDirs) {
    const from = path.join(src, dir);
    if (!fs.existsSync(from)) continue;
    fs.cpSync(from, path.join(outDir, dir), { recursive: true });
  }
}

function buildApp() {
  if (!compile('tsconfig.build.json')) return false;
  rewriteAliases(dist);
  copyAssets(dist);
  return true;
}

module.exports = {
  root,
  src,
  dist,
  walk,
  compile,
  compileWatch,
  rewriteAliases,
  copyAssets,
  buildApp,
};
