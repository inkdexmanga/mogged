#!/usr/bin/env python3
"""Build: bundles every js/*.js script listed in dev.html into js/app.min.js and writes index.html.
Edit files in js/ and dev.html, then run:  python3 tools/build.py"""
import re, subprocess, pathlib, hashlib
root = pathlib.Path(__file__).resolve().parent.parent
dev = (root/'dev.html').read_text()
block = dev[dev.index('<!--app:start-->'):dev.index('<!--app:end-->')+len('<!--app:end-->')]
files = re.findall(r'<script src="(js/[^"]+)"></script>', block)
src = '\n;\n'.join((root/f).read_text() for f in files)
(root/'js'/'_bundle.js').write_text(src)
esb = '/tmp/tools/node_modules/.bin/esbuild'
subprocess.run([esb, str(root/'js'/'_bundle.js'), '--minify', '--target=es2020', '--legal-comments=none', '--outfile=' + str(root/'js'/'app.min.js')], check=True)
(root/'js'/'_bundle.js').unlink()
ver = hashlib.sha1((root/'js'/'app.min.js').read_bytes()).hexdigest()[:8]
html = dev.replace(block, f'<script src="js/app.min.js?v={ver}"></script>')
(root/'index.html').write_text(html)
sw = (root/'sw.js').read_text()
sw = re.sub(r"const V = 'mogged-[^']*';", f"const V = 'mogged-{ver}';", sw)
sw = re.sub(r"const BUNDLE = '[^']*';", f"const BUNDLE = 'js/app.min.js?v={ver}';", sw)
(root/'sw.js').write_text(sw)
print('bundled', len(files), 'files ->', (root/'js'/'app.min.js').stat().st_size, 'bytes, version', ver)
