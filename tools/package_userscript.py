"""Build a self-contained Tampermonkey script from the same UI, data and API sources."""
from base64 import b64encode
from html.parser import HTMLParser
from pathlib import Path
from textwrap import indent
import json
import re

ROOT = Path(__file__).resolve().parents[1]
EXT = ROOT / 'extension'
TM = ROOT / 'userscript'
OUTPUT = ROOT / 'BiliFollow.user.js'


class Markup(HTMLParser):
    """Encode the fixed UI as elements, never as executable HTML or remote scripts."""
    def __init__(self):
        super().__init__()
        self.children = []
        self.stack = [('', self.children)]

    def handle_starttag(self, tag, attrs):
        assert tag not in ('script', 'style', 'iframe')
        children = []
        self.stack[-1][1].append([tag, {k: v or '' for k, v in attrs}, children])
        if tag not in ('img', 'input', 'br', 'hr'):
            self.stack.append((tag, children))

    def handle_endtag(self, tag):
        assert self.stack.pop()[0] == tag

    def handle_data(self, data):
        if data.strip():
            self.stack[-1][1].append(data)


def read(path):
    return path.read_text(encoding='utf-8')


def sub(source, old, new, count=1):
    if source.count(old) != count:
        raise ValueError('Shared source changed, review userscript adapter for ' + old)
    return source.replace(old, new)


def section(source, start, end, replace):
    a = source.index(start)
    b = source.index(end, a + len(start))
    return source[:a] + replace + source[b:]


def part(name):
    text = read(EXT / (name + '.js'))
    return re.sub(r'^import .*?;\n', '', text, flags=re.M).replace('export ', '').strip()


def scoped(name, source):
    original = read(EXT / (name + '.js'))
    names = re.findall(r'^export (?:async )?(?:function|const) ([\w$]+)', original, flags=re.M)
    assert names
    target = 'api' if name == 'api' else '{ ' + ', '.join(names) + ' }'
    return 'const ' + target + ' = (() => {\n' + indent(source, '  ') + '\n  return { ' + ', '.join(names) + ' };\n})();'


def modules():
    api = part('api')
    api = api[api.index('const ORIGIN'):]
    api = section(api, 'async function cookie(', 'async function checkOwner(', read(TM / 'transport.js') + '\n')
    api = sub(api, 'await fetch(url,', 'await apiRequest(url,')
    api = api.replace('扩展的网站访问权限', '油猴脚本访问 B 站的权限')
    dom = part('dom')
    dom = sub(dom, 'document.querySelector(selector)', 'pane.querySelector(selector)')
    dom = sub(dom, 'img.src = person.face;', 'img.src = images[person.face] || person.face;')
    dom = sub(dom, 'confirm.onclick = async () => {', '''confirm.onclick = async event => {
      if (!event.isTrusted || !panelVisible || disposed || !dialog.open) return;''')
    app = part('app')
    app = section(app, 'const extension =', 'const home =', 'const extension = true;\nconst embedded = true;\n')
    app = section(app, 'function onAccountChange(', 'function expireSession()', '')
    app = section(app, '// A parent-domain cookie change', 'async function validateSession()', '')
    app = app[:app.index("window.addEventListener('beforeunload'")].strip()
    app = sub(app, 'chrome.storage.local.', 'storage.', 4)
    app = sub(app, 'window.scrollTo(0, 0)', 'pane.scrollTo(0, 0)', 2)
    app = sub(app, "window.addEventListener('scroll',", "pane.addEventListener('scroll',")
    app = sub(app, "window.addEventListener('resize', repositionOpenMenu);\n", '')
    app = sub(app, "document.addEventListener('click', event => {", """pane.addEventListener('click', event => {
  if (!event.isTrusted) return;""")
    app = sub(app, "document.addEventListener('keydown', event => {", """pane.addEventListener('keydown', event => {
  if (!event.isTrusted || !panelVisible) return;
  event.stopPropagation();""")
    app = sub(app, """$('#modal [data-action="confirm"]')?.click();""",
              """$('#modal [data-action="confirm"]')?.focus();""")
    app = sub(app, '也可以使用浏览器工具栏图标', '也可以从油猴菜单选择「打开关注管理器」')
    app = sub(app, '请在 Chrome 或 Edge 加载扩展，连接你的 B 站账号。', '请先登录 B 站。')
    app = sub(app, 'if (writing || state.locked || !jobs.length) return;',
              'if (disposed || !panelVisible || !dialog.open || writing || state.locked || !jobs.length) return;')
    return '\n\n'.join([scoped('icons', part('icons')), scoped('dom', dom), scoped('list', part('list')),
                        scoped('operations', part('operations')), scoped('demo', part('demo')),
                        scoped('paging', part('paging')),
                        scoped('api', api), app])


def css():
    # Container queries follow the modal's actual size. No selectors target the host page.
    base = read(EXT / 'app.css').replace(':root', '.page')
    base = re.sub(r'(?<![-\w])body\b', '.page', base)
    base = base.replace('@media (max-', '@container (max-')
    base = re.sub(r'(?<=\d)d?v([wh])\b', r'cq\1', base)
    return base + """
:host { width: 100%; height: 100%; display: block; color-scheme: light; }
.embedded { width: 100%; height: 100%; container-type: size; transform: translateZ(0); }
.page { width: 100%; height: 100%; overflow: auto; overscroll-behavior: contain; }
.page:has(#modal[open]) { overflow: hidden; }
#modal { max-width: calc(100vw - 24px); }
"""


def shell():
    source = read(EXT / 'follow-page.js')
    text = source.split('styles.replaceSync(' + chr(96), 1)[1].split(chr(96) + ');', 1)[0]
    text = text.replace('1599px', '1250px')
    return text + """
    :host([data-offset]) { margin-bottom: 60px !important; }
    .view { width: 100%; height: 100%; }
    .launcher { box-sizing: border-box; }
    .launcher img { flex-shrink: 0; }
    """


def assemble():
    markup = Markup()
    markup.feed(read(EXT / 'index.html').split('<body>')[1].split('</body>')[0])
    markup.close()
    assert len(markup.stack) == 1
    assets = {path.relative_to(EXT).as_posix(): 'data:image/svg+xml;base64,' + b64encode(path.read_bytes()).decode()
              for path in sorted((EXT / 'assets').rglob('*.svg')) if path != EXT / 'assets' / 'logo.svg'}
    assets['bilibili-tv.ico'] = 'data:image/x-icon;base64,' + b64encode((TM / 'bilibili-tv.ico').read_bytes()).decode()
    source = read(TM / 'main.js')
    for key, value in [('IMAGES', assets), ('SHELL_CSS', shell()), ('APP_CSS', css()), ('HTML', markup.children)]:
        source = sub(source, '/* BUILD:' + key + ' */', json.dumps(value, ensure_ascii=False, separators=(',', ':')))
    source = sub(source, '    /* BUILD:MODULES */', indent(modules(), '    '))
    assert source.startswith('// ==UserScript==') and '/* BUILD:' not in source
    for forbidden in ('chrome.', 'chrome-extension:', 'unsafeWindow', 'eval(', 'innerHTML', '@require ', '@connect *'):
        assert forbidden not in source, forbidden
    license_text = read(ROOT / 'LICENSE').rstrip()
    if '*/' in license_text:
        raise ValueError('Invalid license comment')
    return (source.rstrip() + '\n\n/* BiliFollow | Copyright (C) 2026 Songbreezegit\n'
            'SPDX-License-Identifier: GPL-3.0-only\n'
            'Source: https://github.com/Songbreezegit/BiliFollow\n'
            'Bilibili marks belong to their respective owners.\n\n' + license_text + '\n*/')


if __name__ == '__main__':
    content = assemble()
    OUTPUT.write_bytes((content.rstrip() + '\n').encode('utf-8'))
    print(OUTPUT.name, OUTPUT.stat().st_size, 'bytes')
