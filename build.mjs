// node build.mjs <folder that has node_modules/three and esbuild>
import path from 'path'; import { pathToFileURL } from 'url';
const nm = path.resolve(process.argv[2], 'node_modules'), here = path.dirname(new URL(import.meta.url).pathname.slice(1)), es = await import(pathToFileURL(nm + '/esbuild/lib/main.js'));
await es.build({ entryPoints: [here + '/src/main.js'], bundle: true, minify: true, format: 'iife', outfile: here + '/app.js', nodePaths: [nm], target: 'es2022', legalComments: 'none' }); console.log('built');
