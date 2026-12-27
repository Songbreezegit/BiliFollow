"""Exercise the floating manager in a disposable, network-isolated MV3 profile."""
import os
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect
from browser_test import EXT, PREVIEW, OWNER, MockAccount


SPACE = 'https://space.bilibili.com'
FOLLOW = f'/{OWNER}/relation/follow'
LAUNCHER = '#bili-follow-launcher'
FIXTURE = """<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<style>
  body {margin:0;color:#222;font:14px "Microsoft YaHei UI",sans-serif;min-height:2200px}
  header {background:#e6f3fa;color:#2a4c63;padding:56px 7% 28px;font-size:22px;font-weight:bold}
  nav {padding:18px 7%;border-bottom:1px solid #eee} nav span {color:#00aeec;float:right}
  main {margin:26px auto;width:86%;max-width:1480px;display:grid;grid-template-columns:20% 1fr;gap:36px}
  section {font-size:15px;line-height:44px} aside {font-size:15px;line-height:50px}
  aside b {background:#00aeec;display:block;color:white;padding-left:14px;border-radius:6px}
  h1 {margin:0;font-size:22px}
  article {display:flex;gap:14px;align-items:center;padding:18px 0;border-bottom:1px solid #eee}
  article img {border-radius:50%;width:54px;height:54px}
  button {background:#f5f6f8;color:#6d757a;border:none;font:inherit;padding:0 14px;margin-left:auto}
  dialog,iframe {display:none!important}
</style><body>
<header>演示账号</header><nav>主页　　 动态　　 投稿　　 收藏　　 设置 <span>关注数　24</span></nav>
<main><aside>我的关注<b>全部关注</b>特别关注<br>默认分组</aside>
<section><h1>全部关注</h1>最近关注　　 最常访问
""" + ''.join(f'<article><img src="/avatar/{n}.svg">{name}<button>已关注</button></article>'
              for n, name in enumerate(['海盐放映室', '柴柴的厨房', '星野观测站', '阿森摄影手记',
                                        '桃子汽水不加冰', '咖啡研究所', '像素航线', '鸡蛋卷同学'], 1)) + '</section></main>'


def run(ctx):
    ctx.set_default_timeout(5000)
    mock = MockAccount()
    errors = []
    held = []
    pause_sync = False

    def route(request):
        url = urlsplit(request.request.url)
        if pause_sync and url.netloc == 'api.bilibili.com' and url.path == '/x/web-interface/nav':
            held.append(request)
        elif url.netloc != 'space.bilibili.com':
            mock.route(request)
        elif url.path.startswith('/avatar/'):
            request.fulfill(path=EXT / 'assets/avatars' / url.path.split('/')[-1], content_type='image/svg+xml')
        else:
            request.fulfill(content_type='text/html', body=FIXTURE)

    ctx.route('**/*', route)
    page = ctx.new_page()
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
    page.goto(f'{SPACE}/{OWNER}')
    launcher = page.locator(LAUNCHER)
    expect(launcher).to_have_count(0)

    def navigate(path):
        page.evaluate('path => history.pushState({}, "", path)', path)

    def shot(name):
        page.mouse.move(1, 1)
        page.screenshot(path=PREVIEW / (name + '.png'), animations='disabled')

    def modal(opened):
        page.wait_for_function("(wanted) => (getComputedStyle(document.documentElement).overflowY === 'hidden') === wanted",
                               arg=opened)
        if opened:
            expect(launcher).not_to_have_attribute('aria-busy', 'true')

    def open_new():
        with page.expect_event('framenavigated', predicate=lambda f: f.url.startswith('chrome-extension://')) as frame:
            launcher.click()
        modal(True)
        expect(frame.value.locator('html')).to_have_class('embedded')
        return frame.value

    navigate(FOLLOW + '?tagid=0')
    expect(launcher).to_be_visible()
    assert launcher.evaluate('el => !el.shadowRoot')
    navigate(FOLLOW + '/?pn=2#all')
    expect(launcher).to_have_count(1)
    navigate(f'/{OWNER}/relation/fans')
    expect(launcher).to_have_count(0)
    page.go_back()
    expect(launcher).to_be_visible()
    page.goto(SPACE + FOLLOW)
    expect(launcher).to_be_visible()
    page.set_viewport_size({'width': 2066, 'height': 1122})
    assert launcher.bounding_box()['width'] > 100
    # A page re-render may drop the extension host while staying on the same UID.
    launcher.evaluate('el => el.remove()')
    expect(launcher).to_be_visible()
    page.evaluate('document.body.replaceWith(document.body.cloneNode(true))')
    expect(launcher).to_have_count(1)
    expect(launcher).to_be_visible()
    # A page re-render can span multiple tasks. Keep the page responsive
    # even when it clears the launcher for a second time.
    page.evaluate("""selector => {
        const rerender = new MutationObserver(() => {
            const host = document.querySelector(selector);
            if (!host) return;
            rerender.disconnect();
            host.remove();
            document.body.setAttribute('data-rerender', 'done');
        });
        rerender.observe(document.body, { childList: true });
        document.querySelector(selector).remove();
    }""", LAUNCHER)
    expect(page.locator('body')).to_have_attribute('data-rerender', 'done')
    expect(launcher).to_be_visible()
    expect(launcher).to_have_count(1)
    page.evaluate("history.replaceState({}, '', location.pathname + '?tagid=-1')")
    page.evaluate("history.replaceState({}, '', location.pathname)")
    expect(launcher).to_have_count(1)
    page.set_viewport_size({'width': 1440, 'height': 900})
    edge = page.locator('article button').first.bounding_box()
    assert launcher.bounding_box()['x'] > edge['x'] + edge['width']
    launcher.hover()
    expect(launcher).to_be_visible()
    page.set_viewport_size({'width': 1920, 'height': 1080})
    assert launcher.bounding_box()['width'] > 100
    edge = page.locator('article button').first.bounding_box()
    assert launcher.bounding_box()['x'] > edge['x'] + edge['width']
    shot('launcher')
    page.set_viewport_size({'width': 1440, 'height': 900})
    page.evaluate('window.scrollTo(0, 288)')
    y = page.evaluate('scrollY')
    assert y == 288
    assert launcher.bounding_box()['y'] > 600
    assert not mock.requests
    print('OK: direct visit, SPA routes, query, history, fixed launcher and no eager sync')

    # A frame inserted by the site cannot start the manager or run a sync.
    worker = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    tab_id = worker.evaluate("""async () => {
        const tabs = await chrome.tabs.query({ url: 'https://space.bilibili.com/*' });
        return tabs.find(tab => tab.url.endsWith('/relation/follow'))?.id;
    }""")
    assert tab_id, 'The extension must be able to find an existing follow tab'
    def recheck():
        return worker.evaluate("""id => chrome.tabs.sendMessage(id,
            { type: 'check-follow-launcher' }, { frameId: 0 })""", tab_id)
    assert recheck()
    assert not mock.requests
    print('OK: host removal, body replacement, same UID navigation and extension site access')
    url = worker.url.rsplit('/', 1)[0] + '/index.html#uninvited'
    page.evaluate("""url => new Promise(done => {
        const f = document.createElement('iframe');
        f.src = url; f.onload = () => done(); document.body.append(f);
    })""", url)
    bad = page.frame(url=url)
    assert bad and bad.locator('body').evaluate('body => body.inert')
    expect(bad.locator('html')).not_to_have_class('embedded')
    page.evaluate('document.querySelector("iframe").remove()')
    assert not mock.requests
    print('OK: uninvited iframe cannot read account data')

    pause_sync = True
    with page.expect_request('**/x/web-interface/nav'):
        loading = open_new()
    expect(loading.locator('#intro-title')).to_have_text('正在连接 B 站')
    with page.expect_event('framedetached', predicate=lambda f: f == loading):
        loading.locator('.welcome-head [data-action=close-panel]').click()
    modal(False)
    assert len(held) == 1
    held.pop().abort()
    pause_sync = False
    print('OK: closing during a sync releases the pending frame')

    detached = open_new()
    expect(detached.locator('#demo')).to_be_visible()
    with page.expect_event('framedetached', predicate=lambda f: f == detached):
        launcher.evaluate('el => el.remove()')
    modal(False)
    expect(launcher).to_be_visible()
    assert page.evaluate('scrollY') == y
    assert mock.requests == ['/x/web-interface/nav']
    print('OK: replacing an open launcher releases scroll lock and restores the entry')

    frame = open_new()
    loc = frame.locator
    expect(loc('#demo')).to_be_visible()
    assert len(ctx.pages) == 2 and page.url == SPACE + FOLLOW
    loc('#demo').click()
    expect(loc('#rows .row')).to_have_count(20)
    worker.evaluate("""id => chrome.scripting.executeScript({
        target: {tabId: id, frameIds: [0]}, files: ['follow-page.js']
    })""", tab_id)
    assert recheck()
    expect(launcher).to_have_count(1)
    assert not frame.is_detached()
    expect(loc('#rows .row')).to_have_count(20)
    expect(loc('#rows .avatar img').first).to_have_js_property('complete', True)
    assert loc('#rows .avatar img').first.evaluate('img => img.naturalWidth > 0')
    for image in loc('#rows .avatar img').all()[:8]:
        expect(image).to_have_js_property('complete', True)
    shot('panel')
    page.mouse.move(800, 550)
    page.mouse.wheel(0, 450)
    expect(loc('.filters')).not_to_be_in_viewport()
    assert page.evaluate('scrollY') == y
    close = loc('#toolbar [data-action=close-panel]')
    expect(close).to_be_in_viewport()
    frame.get_by_role('button', name='2', exact=True).click()
    loc('#rows input').first.check()
    close.click()
    modal(False)
    assert page.evaluate('scrollY') == y
    assert page.evaluate("document.activeElement.id") == LAUNCHER[1:]
    launcher.click()
    modal(True)
    expect(loc('#pages [aria-current=page]')).to_have_text('2')
    expect(loc('#selection')).to_be_hidden()
    loc('#query').fill('摄影')
    page.mouse.click(4, 4)
    modal(False)
    launcher.click()
    modal(True)
    expect(loc('#query')).to_have_value('摄影')
    loc('[data-action=reset-search]').click()
    assert mock.requests == ['/x/web-interface/nav'] * 2
    print('OK: inline open, no new tab, close, backdrop, restore scroll, filter, page, reset selection')

    loc('#rows [data-action=more]').first.click()
    page.keyboard.press('Escape')
    expect(loc('.row-menu').first).to_be_hidden()
    modal(True)
    loc('#sidebar [data-action=help]').click()
    expect(loc('#modal')).to_be_visible()
    page.keyboard.press('Escape')
    expect(loc('#modal')).to_be_hidden()
    modal(True)
    for width, height in [(1920, 1080), (1280, 720), (1100, 720), (980, 840), (770, 510),
                          (590, 790), (390, 844), (360, 640), (320, 568)]:
        page.set_viewport_size({'width': width, 'height': height})
        expect(close).to_be_in_viewport()
        assert frame.evaluate('document.documentElement.scrollWidth <= innerWidth'), width
        assert loc('#title').evaluate('el => el.scrollWidth <= el.clientWidth + 1'), width
        assert loc('#toolbar').evaluate('el => el.scrollWidth <= el.clientWidth + 1'), width
        if width == 390:
            shot('panel-narrow')
    loc('[data-action=open-nav]').click()
    page.keyboard.press('Escape')
    expect(loc('#sidebar')).to_be_hidden()
    modal(True)
    page.keyboard.press('Escape')
    modal(False)
    page.set_viewport_size({'width': 1440, 'height': 900})
    with page.expect_event('framedetached', predicate=lambda f: f == frame):
        navigate(f'/{OWNER}/')
    expect(launcher).to_have_count(0)
    assert len(page.frames) == 1
    print('OK: nested Escape, compact sidebar, portrait and landscape layouts, teardown')

    ctx.add_cookies([dict(domain='.bilibili.com', path='/', secure=True, name='DedeUserID', value=str(OWNER))])
    mock.logged = True
    navigate(FOLLOW)
    frame = open_new()
    loc = frame.locator
    expect(loc('#rows .row')).to_have_count(3)
    expect(loc('#account')).to_contain_text(str(OWNER))
    requests = mock.requests.copy()
    loc('#toolbar [data-action=close-panel]').click()
    modal(False)
    launcher.click()
    modal(True)
    expect(loc('#rows .row')).to_have_count(3)
    assert mock.requests == requests
    page.keyboard.press('Escape')
    modal(False)
    ctx.add_cookies([dict(domain='.bilibili.com', path='/', secure=True, name='DedeUserID', value=str(OWNER+1))])
    launcher.click()
    modal(True)
    expect(loc('#intro-title')).to_have_text('登录状态已变化')
    expect(loc('#rows .row')).to_have_count(0)
    with page.expect_event('framedetached', predicate=lambda f: f == frame):
        navigate(f'/{OWNER}/relation/fans')
    modal(False)
    expect(launcher).to_have_count(0)
    assert len(page.frames) == 1
    assert not mock.posts, mock.posts
    assert not errors, errors
    print('OK: signed-in GET sync, resume without refetch, stale account cleared, no writes or page errors')


if __name__ == '__main__':
    with sync_playwright() as pw, TemporaryDirectory(prefix='bili-panel-test-') as temp:
        opts = dict(user_data_dir=temp, channel='chromium', headless=True, viewport={'width': 1440, 'height': 900},
                    reduced_motion=os.getenv('BILI_TEST_MOTION', 'no-preference'),
                    args=[f'--disable-extensions-except={EXT}', f'--load-extension={EXT}',
                          '--disable-background-networking', '--host-resolver-rules=MAP * ~NOTFOUND'])
        if os.getenv('CHROMIUM_PATH'):
            opts['executable_path'] = os.environ['CHROMIUM_PATH']
        context = pw.chromium.launch_persistent_context(**opts)
        try:
            run(context)
        finally:
            context.close()
