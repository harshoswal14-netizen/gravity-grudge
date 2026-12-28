// Stamps sw.js with a hash of the game files, so installed copies notice the update.
const fs = require('fs'), p = require('path'), g = p.join(__dirname, '..', 'game'), h = require('crypto').createHash('sha1');
const walk = d => fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : 1).flatMap(e => e.isDirectory() ? walk(p.join(d, e.name)) : [p.join(d, e.name)]);
const sw = p.join(g, 'sw.js'), src = fs.readFileSync(sw, 'utf8').replace(/const VERSION = '[^']*'/, "const VERSION = 'dev'");
for (const f of walk(g)) h.update(p.relative(g, f)).update(f === sw ? src : fs.readFileSync(f));
const v = h.digest('hex').slice(0, 10); fs.writeFileSync(sw, src.replace("const VERSION = 'dev'", `const VERSION = '${v}'`)); console.log('release', v);
