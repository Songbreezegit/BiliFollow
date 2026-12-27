"""Test the real worker in a disposable profile where static injection is absent."""
from pathlib import Path
from shutil import copytree
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit
import json
import os
from playwright.sync_api import sync_playwright, expect
from panel_test import EXT, SPACE, FOLLOW, LAUNCHER, OWNER


def run(ctx):
    worker = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    calls = []

    def mock(route):
        req = route.request
        if urlsplit(req.url).scheme == 'chrome-extension':
            route.continue_()
        elif req.resource_type == 'document' and req.url.startswith(SPACE + '/'):
            route.fulfill(content_type='text/html',
                          body='<html><body><main>个人空间</main></body></html>')
        else:
            calls.append((req.method, req.url))
            route.abort()

    ctx.route('**/*', mock)
    # Let tabs finish before the worker checks them, as during an update.
    worker.evaluate('chrome.tabs.onUpdated.removeListener(checkNavigation)')
    follow, profile, fans = (ctx.new_page() for _ in range(3))
    follow.goto(SPACE + FOLLOW + '?tagid=-1')
    profile.goto(SPACE + f'/{OWNER}/')
    fans.goto(SPACE + f'/{OWNER}/relation/fans')
    assert follow.locator(LAUNCHER).count() == 0
    assert worker.evaluate('chrome.runtime.onInstalled.hasListener(restoreOpenFollowPages)')
    worker.evaluate('restoreOpenFollowPages()')
    expect(follow.locator(LAUNCHER)).to_be_visible()
    worker.evaluate('restoreOpenFollowPages()')
    expect(follow.locator(LAUNCHER)).to_have_count(1)
    expect(profile.locator(LAUNCHER)).to_have_count(0)
    expect(fans.locator(LAUNCHER)).to_have_count(0)
    print('OK: update restores only existing follow tabs and creates a single launcher')

    worker.evaluate('chrome.tabs.onUpdated.addListener(checkNavigation)')
    profile.evaluate('path => history.pushState({}, "", path)', FOLLOW)
    expect(profile.locator(LAUNCHER)).to_be_visible()
    profile.go_back()
    expect(profile.locator(LAUNCHER)).to_have_count(0)
    fans.goto(SPACE + FOLLOW + '/?pn=2#all')
    expect(fans.locator(LAUNCHER)).to_be_visible()
    expect(fans.locator(LAUNCHER)).to_have_count(1)
    assert not calls, calls
    print('OK: missing script recovered on navigation and cold load, no requests to account APIs')


if __name__ == '__main__':
    with sync_playwright() as pw, TemporaryDirectory(prefix='bili-repair-test-') as temp:
        ext = copytree(EXT, Path(temp) / 'extension')
        manifest = ext / 'manifest.json'
        config = json.loads(manifest.read_text(encoding='utf-8'))
        del config['content_scripts']
        manifest.write_text(json.dumps(config), encoding='utf-8')
        opts = dict(user_data_dir=Path(temp) / 'profile', channel='chromium', headless=True,
                    args=[f'--disable-extensions-except={ext}', f'--load-extension={ext}',
                          '--disable-background-networking', '--host-resolver-rules=MAP * ~NOTFOUND'])
        if os.getenv('CHROMIUM_PATH'):
            opts['executable_path'] = os.environ['CHROMIUM_PATH']
        context = pw.chromium.launch_persistent_context(**opts)
        try:
            context.set_default_timeout(5500)
            run(context)
        finally:
            context.close()
