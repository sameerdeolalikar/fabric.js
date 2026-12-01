const path = require('node:path');
if (!process.env.FABRIC_REPO) throw new Error('Set FABRIC_REPO to the Fabric checkout');
const repo = path.resolve(process.env.FABRIC_REPO);
require('esbuild').buildSync({entryPoints:['main.ts'],outfile:'bundle.js',bundle:true,alias:{candidate:path.join(repo,'packages/browser/src/index.ts'),'@fabricjs/core':path.join(repo,'packages/core/src/index.ts')},define:{'process.env.NODE_ENV':'"development"'}});
