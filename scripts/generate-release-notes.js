const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');

const root = path.resolve(__dirname, '..');
// Build 12 predates generated build numbers and anchors the existing release history.
const baseline = '17849761ad86cee50083c74afdb706817403c6ac';
const baselineBuild = 12;

function git(args) {
  return execFileSync('git', args, {
    cwd: root,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe']
  }).trim();
}

function buildCommits() {
  return git(['rev-list', '--first-parent', '--reverse', baseline + '..HEAD'])
    .split('\n').filter(Boolean);
}

function nextBuildNumber() {
  return baselineBuild + buildCommits().length + 1;
}

function readAppInfo(source) {
  const context = { window: {} };
  vm.runInNewContext(source, context);
  return context.window.SSC_APP_INFO;
}

function stageReleaseFiles(destination = root, { archiveAllowed = false } = {}) {
  const versionPath = path.join(destination, 'js', 'version.js');
  const notesPath = path.join(destination, 'js', 'release-notes.js');
  const serviceWorkerPath = path.join(destination, 'sw.js');
  const source = fs.readFileSync(versionPath, 'utf8');
  const notesContext = { window: {} };
  vm.runInNewContext(fs.readFileSync(notesPath, 'utf8'), notesContext);
  const notes = new Map(notesContext.window.SSC_RELEASES.map(release => [
    release.version + ':' + release.build, release
  ]));

  let commits;
  try {
    commits = buildCommits();
  } catch (error) {
    if (!archiveAllowed) throw error;
  }

  let info = readAppInfo(source);
  if (commits) {
    for (const [index, commit] of commits.entries()) {
      const metadata = readAppInfo(git(['show', commit + ':js/version.js']));
      const build = baselineBuild + index + 1;
      const key = metadata.version + ':' + build;
      if (!notes.has(key)) {
        notes.set(key, {
          version: metadata.version,
          build,
          changes: [git(['show', '-s', '--format=%s', commit])]
        });
      }
    }

    const committedSource = git(['show', 'HEAD:js/version.js']);
    const committed = readAppInfo(committedSource);
    const build = baselineBuild + commits.length;
    // A native staging run can also package a prepared, uncommitted release.
    if (!archiveAllowed || source.trim() === committedSource || info.build <= build) {
      info = {
        version: committed.version,
        build,
        updatedAt: committed.build === build ? committed.updatedAt : git(['show', '-s', '--format=%cI', 'HEAD'])
      };
    }
  }

  const currentKey = info.version + ':' + info.build;
  if (!notes.has(currentKey)) {
    notes.set(currentKey, {
      version: info.version,
      build: info.build,
      changes: ['Release details are unavailable in this source copy.']
    });
  }
  const releases = Array.from(notes.values()).filter(release => release.build <= info.build)
    .sort((first, second) => second.build - first.build);
  fs.writeFileSync(versionPath, 'window.SSC_APP_INFO = ' + JSON.stringify(info, null, 2) + ';\n');
  fs.writeFileSync(notesPath, 'window.SSC_RELEASES = ' + JSON.stringify(releases, null, 2) + ';\n');
  const serviceWorker = fs.readFileSync(serviceWorkerPath, 'utf8');
  fs.writeFileSync(serviceWorkerPath, serviceWorker.replace(
    /var CACHE_NAME = CACHE_PREFIX \+ '[^']+';/,
    `var CACHE_NAME = CACHE_PREFIX + 'b${info.build}';`
  ));
}

if (require.main === module) stageReleaseFiles();
module.exports = { nextBuildNumber, stageReleaseFiles };
