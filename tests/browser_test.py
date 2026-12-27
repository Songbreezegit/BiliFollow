"""End-to-end checks in an isolated MV3 profile with a simulated Bilibili account."""
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit, parse_qs
import os
import json
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
EXT = ROOT / 'extension'
PREVIEW = ROOT / 'preview'
PREVIEW.mkdir(exist_ok=True)
BASE = 'https://api.bilibili.com'
OWNER = 3101010
USERS = [
    dict(mid=610001, uname='阿海的厨房', sign='生活', tag=[41, -10], attribute=6, mtime=1772900000),
    dict(mid=610002, uname='摄影日志', sign='手机摄影', tag=[], attribute=2, mtime=1772800000),
    dict(mid=610003, uname='<img onerror=alert(1)>', sign='风景', tag=[42], attribute=2, mtime=1772700000),
]


class MockAccount:
    def __init__(self):
        self.logged = False
        self.posts = []
        self.requests = []
        self.fail = False
        self.users = {str(row['mid']): dict(row) for row in USERS}
        self.groups = [dict(tagid=i, name=n) for i, n in [(0, '默认分组'), (-10, '特别关注'), (41, '美食'), (42, '创作')]]

    def route(self, route):
        req = route.request
        url = urlsplit(req.url)
        if url.scheme == 'chrome-extension':
            route.continue_()
            return
        if url.netloc != 'api.bilibili.com':
            route.abort()
            return
        path = url.path
        self.requests.append(path)
        result = None
        code = 0
        if not self.logged:
            code = -101
        elif req.method == 'POST':
            fields = {k: vs[0] for k, vs in parse_qs(req.post_data).items()}
            assert fields.pop('csrf') == 'example-only'
            self.posts.append((path, fields))
            if self.fail:
                code = -412
            elif path == '/x/relation/tags/addUsers':
                self.users[fields['fids']]['tag'] = [int(i) for i in fields['tagids'].split(',') if i != '0']
            elif path == '/x/relation/modify':
                assert fields['act'] == '2'
                self.users.pop(fields['fid'])
            elif path == '/x/relation/tag/create':
                result = dict(tagid=100)
                self.groups.append(dict(tagid=100, name=fields['tag']))
            else:
                raise AssertionError(path)
        elif path == '/x/web-interface/nav':
            result = dict(isLogin=True, mid=OWNER, uname='测试账号')
        elif path == '/x/web-interface/nav/stat':
            result = dict(following=len(self.users))
        elif path == '/x/relation/tags':
            result = self.groups
        elif path == '/x/relation/tag':
            result = list(self.users.values())
        elif path == '/x/relation/relations':
            result = self.users
        else:
            raise AssertionError(path)
        route.fulfill(json=dict(code=code, data=result))


def run(ctx, temp):
    ctx.set_default_timeout(5500)
    ctx.set_default_navigation_timeout(10000)
    mock = MockAccount()
    ctx.route('**/*', mock.route)
    workers = ctx.service_workers
    worker = workers[0] if workers else ctx.wait_for_event('serviceworker')
    url = worker.url.rsplit('/', 1)[0] + '/index.html'
    errors = []
    page = ctx.new_page()
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('console', lambda msg: print('browser', msg.type, msg.text) if msg.type == 'error' else None)
    page.goto(url, wait_until='networkidle')
    loc = page.locator
    click = page.click
    shot = lambda name: page.screenshot(path=PREVIEW / (name + '.png'), animations='disabled')
    def row_action(action):
        first = loc('#rows .row').first
        first.locator('[data-action=more]').click()
        expect(first.locator('.row-menu')).to_be_visible()
        first.locator(f'[data-action={action}]').click()
        expect(first.locator('.row-menu')).to_be_hidden()
    expect(loc('#demo')).to_be_visible()
    expect(loc('#intro-title')).to_contain_text('整理')
    shot('welcome')
    prev = len(mock.requests)
    click('#demo')
    expect(loc('#rows .row')).to_have_count(20)
    expect(loc('#rows .avatar img').first).to_be_visible()
    page.wait_for_load_state('networkidle')
    page.mouse.move(1, 1)
    shot('manager')
    expect(loc('#sync')).to_have_css('background-color', 'rgb(231, 45, 72)')
    expect(loc('.table-head')).to_have_css('border-bottom-color', 'rgb(221, 221, 221)')
    loc('#rows [data-action=more]').first.click()
    shot('menu')
    page.keyboard.press('Escape')
    expect(loc('.row-menu').first).to_be_hidden()
    click('[data-action=cards]')
    page.mouse.move(1, 1)
    shot('cards')
    row_action('edit-groups')
    page.keyboard.press('Escape')
    click('[data-action=list]')
    loc('#page-check').check()
    click('[data-page="2"]')
    expect(loc('#selection')).to_contain_text('已选 20 位')
    click('[data-action=select-all]')
    expect(loc('#selection')).to_contain_text('已选 24 位')
    click('#selection [data-action=edit-groups]')
    expect(loc('#modal input[value="-10"]')).to_have_js_property('indeterminate', True)
    shot('groups')
    page.keyboard.press('Escape')
    click('[data-action=clear]')
    click('[data-page="1"]')
    for width in [320, 390, 590, 741, 768, 980, 1024, 1170, 1440]:
        page.set_viewport_size(dict(width=width, height=844))
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), width
        if width == 390:
            row_action('note')
            page.keyboard.press('Escape')
            loc('#rows input').first.check()
            shot('phone')
            click('[data-action=clear]')
        loc('#rows [data-action=more]').last.click()
        # Allow any scroll caused by bringing the last row into view to settle.
        page.evaluate('new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))')
        last_menu = loc('.row-menu').last
        expect(last_menu).to_be_visible()
        box = last_menu.bounding_box()
        assert 0 <= box['x'] and box['x'] + box['width'] <= width, (width, box)
        assert 0 <= box['y'] and box['y'] + box['height'] <= 844, (width, box)
        page.keyboard.press('Escape')
    page.set_viewport_size(dict(width=1400, height=900))
    loc('#query').fill('摄影')
    assert 0 < loc('#rows .row').count() < 20
    loc('#query').fill('does not exist')
    expect(loc('#empty')).to_be_visible()
    click('#empty button')
    row_action('unfollow')
    click('#modal [data-action=confirm]')
    expect(loc('#title-count')).to_have_text('23')
    assert len(mock.requests) == prev
    click('#sync')
    print('OK: MV3 worker, signed-out screen and offline demo, layout, multi-page selection')

    ctx.add_cookies([dict(domain='.bilibili.com', path='/', secure=True, name=name, value=value) for name, value in
                     [('DedeUserID', str(OWNER)), ('bili_jct', 'example-only')]])
    mock.logged = True
    click('#intro-actions [data-action=sync]')
    rows = loc('#rows .row')
    expect(rows).to_have_count(3)
    expect(rows.last.locator('.name')).to_have_text(USERS[2]['uname'])
    expect(rows.last.locator('.name img')).to_have_count(0)
    loc('#query').fill('610002')
    expect(rows).to_have_count(1)
    row_action('note')
    loc('#modal textarea').fill('特别喜欢的老师')
    click('#modal [data-action=confirm]')
    expect(loc('#modal')).to_be_hidden()
    page.reload(wait_until='networkidle')
    loc('#query').fill('老师')
    expect(rows).to_have_count(1)
    expect(rows.first).to_contain_text('特别喜欢的老师')
    for fmt in ['json', 'csv']:
        click('#export')
        with page.expect_download() as download:
            click('#modal [data-action=export-' + fmt + ']')
        target = Path(temp) / ('follow.' + fmt)
        download.value.save_as(target)
        data = target.read_text(encoding='utf-8-sig')
        assert '特别喜欢的老师' in data and '610001' not in data and 'example-only' not in data
        if fmt == 'json':
            assert json.loads(data)['items'][0]['id'] == '610002'
    click('[data-action=reset-search]')
    assert not mock.posts
    print('OK: sign-in, safe text, notes across refresh, scoped CSV and JSON downloads')

    click('[data-action=new-group]')
    loc('#modal input').fill('新朋友')
    click('#modal [data-action=confirm]')
    expect(loc('#groups')).to_contain_text('新朋友')
    rows.nth(0).locator('input').check()
    rows.nth(1).locator('input').check()
    click('#selection [data-action=edit-groups]')
    loc('#modal input[value="100"]').check()
    click('#modal [data-action=confirm]')
    expect(loc('#modal')).to_be_hidden()
    assert set(mock.users['610001']['tag']) == {41, -10, 100}
    assert mock.users['610002']['tag'] == [100]
    assert len(mock.posts) == 3
    row_action('unfollow')
    click('#modal footer [data-action=cancel]')
    assert len(mock.posts) == 3
    row_action('unfollow')
    click('#modal [data-action=confirm]')
    expect(rows).to_have_count(2)
    assert mock.posts[-1][1]['fid'] == '610001'
    mock.fail = True
    loc('#page-check').check()
    click('#selection [data-action=unfollow]')
    expect(loc('#modal [data-action=confirm]')).to_be_disabled()
    loc('#modal input').check()
    click('#modal [data-action=confirm]')
    expect(loc('#warning')).to_contain_text('停止')
    expect(loc('#rows [data-action=unfollow]').first).to_be_disabled()
    assert len(mock.posts) == 5
    click('#export')
    ctx.add_cookies([dict(domain='.bilibili.com', path='/', secure=True, name='DedeUserID', value='3101011')])
    if loc('#modal').is_visible():
        click('#modal [data-action=export-json]')
    expect(loc('#welcome')).to_be_visible()
    expect(rows).to_have_count(0)
    ctx.add_cookies([dict(domain='.bilibili.com', path='/', secure=True, name='DedeUserID', value=str(OWNER))])
    click('#intro-actions [data-action=sync]')
    expect(rows).to_have_count(2)
    other = ctx.new_page()
    other.bring_to_front()
    ctx.add_cookies([dict(domain='.bilibili.com', path='/', secure=True, name='DedeUserID', value='3101012')])
    page.bring_to_front()
    # Headless targets may remain focused even while a different tab is active.
    page.evaluate("window.dispatchEvent(new Event('focus'))")
    expect(loc('#welcome')).to_be_visible()
    expect(rows).to_have_count(0)
    ctx.add_cookies([dict(domain='.bilibili.com', path='/', secure=True, name='DedeUserID', value=str(OWNER))])
    click('#intro-actions [data-action=sync]')
    expect(rows).to_have_count(2)
    ctx.add_cookies([dict(domain='.bilibili.com', path='/', secure=True, name='DedeUserID', value='3101013')])
    expect(loc('#welcome')).to_be_visible(timeout=13000)
    expect(rows).to_have_count(0)
    assert not errors, errors
    print('OK: group creation and mixed memberships, cancel, single unfollow, rate limit, account change')


if __name__ == '__main__':
    with sync_playwright() as pw, TemporaryDirectory(prefix='bili-follow-test-') as temp:
        opts = dict(user_data_dir=temp, channel='chromium', headless=True, viewport={'width': 1400, 'height': 900},
                    args=[f'--disable-extensions-except={EXT}', f'--load-extension={EXT}',
                          '--disable-background-networking', '--host-resolver-rules=MAP * ~NOTFOUND'])
        if os.getenv('CHROMIUM_PATH'):
            opts['executable_path'] = os.environ['CHROMIUM_PATH']
        context = pw.chromium.launch_persistent_context(**opts)
        try:
            run(context, temp)
        finally:
            context.close()
