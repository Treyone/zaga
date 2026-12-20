// Contraintes Yarn (`yarn constraints`, corrigées par `yarn constraints --fix`)
/** @type {import('@yarnpkg/types')} */
const { defineConfig } = require('@yarnpkg/types');

module.exports = defineConfig({
  async constraints({ Yarn }) {
    // Une dépendance utilisée dans plusieurs workspaces a partout la même plage de versions
    for (const dep of Yarn.dependencies()) {
      if (dep.type === 'peerDependencies') continue;
      for (const other of Yarn.dependencies({ ident: dep.ident })) {
        if (other.type === 'peerDependencies') continue;
        dep.update(other.range);
      }
    }
    // Tous les workspaces sont privés et en modules ES
    for (const ws of Yarn.workspaces()) {
      ws.set('private', true);
      if (ws.cwd !== '.') ws.set('type', 'module');
    }
  },
});
