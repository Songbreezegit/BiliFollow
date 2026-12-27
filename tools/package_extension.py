"""Build the unpackable MV3 archive and a self-contained desktop preview."""
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile
from base64 import b64encode
import argparse
import json
import re

ROOT = Path(__file__).resolve().parents[1]
EXT = ROOT / 'extension'


def read(name):
    return (EXT / name).read_text(encoding='utf-8')


def inline(kind, data):
    return 'data:' + kind + ';base64,' + b64encode(data).decode('ascii')


def demo():
    html = read('index.html')
    html = html.replace('<title>B站关注管理器', '<title>离线体验 · B站关注管理器')
    html = html.replace('<link rel="stylesheet" href="app.css">', '<style>' + read('app.css') + '</style>')
    html = html.replace('<meta name="referrer"', '''<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' data:; style-src 'unsafe-inline'; img-src data:; connect-src 'none'">
  <meta name="referrer"''')
    images = {}
    for f in sorted((EXT / 'assets').rglob('*')):
        if f.is_file():
            name = f.relative_to(EXT).as_posix()
            images[name] = inline('image/svg+xml' if f.suffix == '.svg' else 'image/png', f.read_bytes())
            html = html.replace('"' + name + '"', '"' + images[name] + '"')

    # Local HTML cannot import modules from arbitrary file paths. Embed the UI
    # modules by name and provide no live API implementation in the demo.
    imports = {}
    for name in ('icons', 'list', 'dom', 'demo', 'operations', 'paging', 'app', 'api'):
        source = read(name + '.js') if name != 'api' else 'export {};'
        source = re.sub(r"from '\./(\w+)\.js'", r"from 'bili-\1'", source)
        if name == 'dom':
            source = 'const localImages = ' + json.dumps(images) + ';\n' + source.replace(
                'img.src = person.face;', 'img.src = localImages[person.face];')
        if name == 'app':
            source = re.sub(r'const extension = .*?;', 'const extension = false;', source)
        imports['bili-' + name] = inline('text/javascript', source.encode())
    html = html.replace('<script type="module" src="app.js"></script>',
                        '<script type="importmap">' + json.dumps({'imports': imports}) + '</script>\n'
                        """  <script type="module">import 'bili-app';</script>""")
    license_text = (ROOT / 'LICENSE').read_text(encoding='utf-8')
    if '-->' in license_text:
        raise ValueError('Invalid license comment')
    html += ('\n<!-- BiliFollow | Copyright (C) 2026 Songbreezegit\n'
             'SPDX-License-Identifier: GPL-3.0-only\n'
             'Source: https://github.com/Songbreezegit/BiliFollow\n'
             'Bilibili marks belong to their respective owners.\n\n' + license_text + '-->\n')
    path = ROOT / '离线体验.html'
    path.write_bytes(html.encode('utf-8'))
    print(path.name, path.stat().st_size, 'bytes')


def package():
    manifest = json.loads(read('manifest.json'))
    output = ROOT / ('B站关注管理器-v' + manifest['version'] + '.zip')
    files = sorted(f for f in EXT.rglob('*') if f.is_file() and f.suffix in
                   {'.js', '.json', '.html', '.css', '.svg', '.png'})
    with ZipFile(output, 'w', compression=ZIP_DEFLATED, compresslevel=9) as zipfile:
        zipfile.write(ROOT / 'LICENSE', 'LICENSE')
        for f in files:
            zipfile.write(f, f.relative_to(EXT).as_posix())
    with ZipFile(output) as zipfile:
        assert zipfile.testzip() is None
        assert zipfile.read('LICENSE') == (ROOT / 'LICENSE').read_bytes()
        assert json.loads(zipfile.read('manifest.json')) == manifest
        for f in files:
            assert zipfile.read(f.relative_to(EXT).as_posix()) == f.read_bytes()
        resources = [path for rule in manifest['web_accessible_resources'] for path in rule['resources']]
        scripts = [path for rule in manifest['content_scripts'] for path in rule['js']]
        for path in [*manifest['icons'].values(), manifest['background']['service_worker'], *resources, *scripts]:
            assert path in zipfile.namelist()
    print(output.name, output.stat().st_size, 'bytes,', len(files), 'verified files')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--demo-only', action='store_true', help='Build just the standalone HTML demo')
    args = parser.parse_args()
    demo()
    if not args.demo_only:
        package()
