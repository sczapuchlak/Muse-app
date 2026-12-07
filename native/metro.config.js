// Muse native shares pure domain + data code with the web app (../lib). Metro watches the repo
// root, and every bare package import (even from ../lib) resolves from native/node_modules so
// there is exactly one React, one supabase-js, one copy of everything.
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const nativeRoot = __dirname;
const repoRoot = path.resolve(nativeRoot, '..');
const config = getDefaultConfig(nativeRoot);

// content/whimsy: the fortune library lib/whimsy/fortunes.ts imports. components/lists: pure taskLink.ts (Spaces due line).
config.watchFolders = [path.join(repoRoot, 'lib'), path.join(repoRoot, 'content', 'whimsy'), path.join(repoRoot, 'components', 'lists')];
config.resolver.nodeModulesPaths = [path.join(nativeRoot, 'node_modules')];
config.resolver.blockList = [/\/\.next\/.*/, new RegExp(`^${repoRoot.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/node_modules/.*`)];

const resolve = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  const next = resolve ?? context.resolveRequest;
  // "@/lib/x" is the web app's alias for the repo root; "@native/x" is this app's src/.
  if (moduleName.startsWith('@/')) return next(context, path.join(repoRoot, moduleName.slice(2)), platform);
  if (moduleName.startsWith('@native/')) return next(context, path.join(nativeRoot, 'src', moduleName.slice(8)), platform);
  const fromShared = context.originModulePath.startsWith(repoRoot + path.sep) && !context.originModulePath.startsWith(nativeRoot + path.sep);
  const bare = !moduleName.startsWith('.') && !path.isAbsolute(moduleName);
  if (fromShared && bare) return next({ ...context, originModulePath: path.join(nativeRoot, 'index.js') }, moduleName, platform);
  return next(context, moduleName, platform);
};

module.exports = config;
