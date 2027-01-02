// Lets the tests use saved copies of the two outside libraries, so a weak connection can't fail them.
// Used on a test's temporary copy of the site only. The copies live in the computer's temporary folder.
const fs = require('fs'), os = require('os'), p = require('path'), { execFileSync } = require('child_process');
const keep = p.join(os.tmpdir(), 'gravity-grudge-libs'), LIBS = [['index.html', /https:\/\/cdnjs[^"']*three\.min\.js/, 'three.min.js'], ['net.js', /https:\/\/cdnjs[^"']*peerjs\.min\.js/, 'peerjs.min.js']];
module.exports = game => {
  fs.mkdirSync(keep, { recursive: true });
  for (const [page, find, name] of LIBS) {
    const f = p.join(game, page), t = fs.readFileSync(f, 'utf8'), url = (find.exec(t) || [])[0], saved = p.join(keep, name); if (!url) continue;
    if (!fs.existsSync(saved)) try { execFileSync('curl', ['-sf', '--retry', '4', '-m', '40', '-o', saved + '.part', url]); fs.renameSync(saved + '.part', saved); } catch (e) { continue; }
    fs.copyFileSync(saved, p.join(game, name)); fs.writeFileSync(f, t.replace(url, name));
  }
};
