"""Run the packaged userscript against a local fake GM runtime, with all network traffic blocked."""
from pathlib import Path
from base64 import b64decode
import json
import os
from playwright.sync_api import sync_playwright, expect
from panel_test import SPACE, OWNER, FOLLOW, FIXTURE

ROOT = Path(__file__).resolve().parents[1]
SOURCE = (ROOT / 'BiliFollow.user.js').read_text(encoding='utf-8')
PREVIEW = ROOT / 'preview'
ID = '#bili-follow-userscript'
SHIM = """
const fake = window.fake = { reads: [], pages: [], relations: [], writes: [], groups: [], commands: new Map(), values: new Map(),
  n: 24, hold: false, aborts: 0, logged: true, id: 3101010, postRequests: [] };
const GM_registerMenuCommand = (label, f) => { fake.commands.set(label, f); return label; };
const GM_unregisterMenuCommand = label => fake.commands.delete(label);
const GM_getValue = (key, def) => structuredClone(fake.values.get(key) || def);
const GM_setValue = (key, value) => fake.values.set(key, structuredClone(value));
const GM_deleteValue = key => fake.values.delete(key);
const GM_xmlhttpRequest = options => {
  const url = new URL(options.url);
  if (url.origin !== 'https://api.bilibili.com' || options.redirect !== 'error') throw Error('Unexpected destination');
  const path = url.pathname;
  if (options.method !== 'GET') {
    fake.writes.push(path);
    const form = new URLSearchParams(options.data);
    if (!fake.removals || path!=='/x/relation/modify' || options.method!=='POST' ||
        form.get('act')!=='2' || form.get('csrf')!=='mock-only') throw Error('Write attempted on fixture');
    fake.removals.push(form.get('fid'));
    setTimeout(()=>options.onload({status:200,responseText:JSON.stringify({code:fake.writeCode || 0})}),1);
    return {abort(){}};
  }
  fake.reads.push(path);
  if (path==='/x/v2/medialist/resource/list') {
    const id=Number(url.searchParams.get('biz_id'));
    fake.postRequests.push(id);
    if (!fake.postDays || url.searchParams.get('ps')!=='1' || url.searchParams.get('type')!=='1' ||
        url.searchParams.get('desc')!=='true' || options.data) throw Error('Unexpected video request');
    const days=fake.postDays[id-5000000];
    const data=days===null?{media_list:null,total_count:0}:
      {media_list:[{index:0,type:2,upper:{mid:id},pubtime:Math.floor(Date.now()/1000)-days*86400}],total_count:5};
    const reply=()=>options.onload({status:200,responseText:JSON.stringify({code:fake.postError || 0,data})});
    if (fake.holdPost===id) fake.releasePost=reply;
    const timer=fake.holdPost===id?null:setTimeout(reply,3);
    return {abort(){fake.aborts++;clearTimeout(timer);options.onabort()}};
  }
  const person = id => ({ mid:id, uname:'测试用户' + id, sign:'测试简介', tag:id%3===0?[41]:[],
    attribute:id%2===0?2:6, mtime:1772900000-id });
  let data;
  switch (path) {
    case '/x/web-interface/nav': data={isLogin:fake.logged, mid:fake.id, uname:'演示账号'}; break;
    case '/x/relation/tags': data=[{tagid:0,name:'默认分组'},{tagid:-10,name:'特别关注',count:0},
      {tagid:41,name:'美食',count:Math.floor((fake.n+1)/3)}]; break;
    case '/x/web-interface/nav/stat': data={following:fake.n}; break;
    case '/x/relation/tag': {
      const size=Number(url.searchParams.get('ps'));
      const page=Number(url.searchParams.get('pn'));
      const tag=Number(url.searchParams.get('tagid'));
      fake.pages.push([tag,page,size]);
      fake.onPage?.(page);
      const start=(page-1)*size;
      const profiles=Array.from({length:fake.n}, (_,i)=>({mid:5000000+i,uname:'测试用户'+(i+1),sign:'测试简介'}));
      data=profiles.filter(row=> tag===-20 || person(row.mid).tag.includes(tag)).slice(start,start+size);
      break;
    }
    case '/x/relation/relations': {
      const ids=url.searchParams.get('fids').split(',');
      fake.relations.push(ids.length);
      data=Object.fromEntries(ids.map(id=>[id,person(Number(id))]));
      break;
    }
    default: throw Error(path);
  }
  const reply = () => fake.offline ? options.onerror() : options.onload({status:200, responseText:JSON.stringify({
    code:fake.logged?(fake.fail||0):-101,data})});
  if (fake.hold) fake.release = reply;
  const timer = fake.hold ? null : setTimeout(reply, fake.delay || 1);
  return { abort(){ fake.aborts++; clearTimeout(timer); options.onabort(); } };
};
"""


def fixture(ctx, inspect=False):
    # Use the published file intact. For locator-based tests only, expose closed
    # roots in the disposable fake host so Playwright can access the controls.
    hook = """
    const original = Element.prototype.attachShadow;
    Element.prototype.attachShadow = function(options) { return original.call(this,{mode:'open'}); };
    """ if inspect else ''
    ctx.add_cookies([dict(name='DedeUserID', value=str(OWNER), domain='.bilibili.com', path='/', secure=True)])
    ctx.add_init_script("document.addEventListener('DOMContentLoaded',()=>{\n" + SHIM + hook + SOURCE + "\n});")
    calls = []
    errors = []
    def serve(route):
        request = route.request
        if request.resource_type == 'document' and request.url.startswith(SPACE+'/'):
            route.fulfill(content_type='text/html',body=FIXTURE)
        elif request.url.startswith(SPACE+'/avatar/'):
            route.fulfill(path=ROOT/'extension'/'assets'/'avatars'/request.url.split('/')[-1],content_type='image/svg+xml')
        else:
            calls.append(request.url)
            route.abort()
    ctx.route('**/*', serve)
    ctx.set_default_timeout(5000)
    page = ctx.new_page()
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(SPACE + FOLLOW)
    return page, errors, calls


def test_closed(ctx):
    p, errors, calls = fixture(ctx)
    root = p.locator(ID)
    expect(root).to_be_visible()
    assert root.evaluate('el=>!el.shadowRoot')
    assert root.bounding_box()['width'] > 100
    assert p.evaluate('fake.commands.size===1 && fake.reads.length===0')
    p.screenshot(path=PREVIEW/'userscript-entry.png')
    p.evaluate('window.scrollTo(0,300)')
    root.click()
    p.wait_for_function("fake.reads.length===5")
    p.wait_for_function("getComputedStyle(document.documentElement).overflowY==='hidden'")
    assert len(ctx.pages) == 1 and p.url == SPACE + FOLLOW
    assert not p.locator('iframe').count()
    p.keyboard.press('Escape')
    p.wait_for_function("getComputedStyle(document.documentElement).overflowY!=='hidden'")
    assert p.evaluate('scrollY===300')
    assert not errors and not calls and not p.evaluate('fake.writes'), (errors,calls)
    print('OK: exact package, closed shadow, desktop button, no eager requests, GETs only, same tab, Escape')


def check_wordmark(image):
    expect(image).to_be_in_viewport()
    expect(image).to_have_js_property('naturalWidth', 90)
    expect(image).to_have_js_property('naturalHeight', 40)
    prefix, data = image.get_attribute('src').split(',', 1)
    assert prefix == 'data:image/svg+xml;base64'
    assert b64decode(data) == (ROOT/'extension'/'assets'/'bilibili.svg').read_bytes()
    assert image.evaluate('el=>Math.abs(el.clientWidth / el.clientHeight - 2.25)<.1')


def test_features(ctx):
    p, errors, calls = fixture(ctx, True)
    find = p.locator
    root = find(ID)
    opener = find(ID+' .launcher')
    pane = find(ID+' .page')
    route = lambda path: p.evaluate("path => history.pushState({},'',path)",path)
    route('/'+str(OWNER)+'/relation/fans')
    expect(root).to_have_count(0)
    assert p.evaluate('fake.commands.size') == 0
    route('/'+str(OWNER))
    expect(root).to_have_count(0)
    route(FOLLOW+'/?tagid=-1')
    expect(opener).to_be_visible()
    tv = opener.locator('img')
    expect(tv).to_have_js_property('naturalWidth', 32)
    expect(tv).to_have_js_property('naturalHeight', 32)
    expect(tv).to_have_css('width', '25px')
    expect(tv).to_have_css('height', '25px')
    prefix, data = tv.get_attribute('src').split(',', 1)
    assert prefix == 'data:image/x-icon;base64'
    assert b64decode(data) == (ROOT/'userscript'/'bilibili-tv.ico').read_bytes()
    opener.screenshot(path=PREVIEW/'launcher-blue.png', animations='disabled')
    root.evaluate('el=>el.remove()')
    expect(opener).to_be_visible()
    p.evaluate('document.body.replaceWith(document.body.cloneNode(true))')
    expect(opener).to_be_visible()
    expect(root).to_have_count(1)
    route(FOLLOW)
    p.evaluate("document.body.insertAdjacentHTML('beforeend','<div id=bili-follow-launcher></div>')")
    expect(root).to_have_attribute('data-offset','')
    p.evaluate("document.querySelector('#bili-follow-launcher').remove()")
    expect(root).not_to_have_attribute('data-offset','')
    opener.evaluate('button=>button.click()')
    assert p.evaluate('!fake.reads.length && fake.commands.size===1')
    print('OK: single page routes, menu registration, self repair, coexistence, synthetic clicks ignored')
    p.evaluate("fake.hold=true;fake.commands.get('打开关注管理器')()")
    expect(pane).to_be_visible()
    expect(find('#intro-title')).to_have_text('正在连接 B 站')
    check_wordmark(find('.welcome-head .brand img'))
    expect(find('#welcome footer')).to_have_count(0)
    expect(find('#intro-actions [data-action=cancel-sync]')).to_be_visible()
    find('.welcome-head [data-action=close-panel]').click()
    expect(pane).to_have_count(0)
    assert p.evaluate('fake.aborts===1')
    p.evaluate('fake.hold=false;fake.logged=false')
    opener.click()
    expect(find('#demo')).to_be_visible()
    find('#demo').click()
    expect(find('#rows .row')).to_have_count(20)
    expect(find('#subtitle')).to_have_text('演示模式')
    expect(find('#account .identity')).to_have_text('演示账号')
    expect(find('.avatar img').first).to_be_visible()
    p.wait_for_function("document.querySelector('#bili-follow-userscript').shadowRoot.querySelector('.view').shadowRoot.querySelector('#rows img').naturalWidth>0")
    p.mouse.move(5,5)
    p.screenshot(path=PREVIEW/'userscript-panel.png')
    shell = find(ID + ' dialog[aria-label="B站关注管理器"]')
    check_wordmark(find('#sidebar .brand img'))
    shell.screenshot(path=PREVIEW/'manager-ui.png', animations='disabled')
    find('[data-action=cards]').click()
    expect(find('[data-action=cards]')).to_have_attribute('aria-pressed','true')
    p.mouse.move(5,5)
    shell.screenshot(path=PREVIEW/'manager-cards.png', animations='disabled')
    find('[data-action=list]').click()
    p.mouse.move(5,5)
    print('OK: menu, loading, embedded brand artwork, example avatars, list and card views')
    for width,height in [(2066,1066),(1440,900),(1160,768),(1024,720),(760,650),(390,844),(320,568)]:
        p.set_viewport_size({'width':width,'height':height})
        expect(find('#toolbar [data-action=close-panel]')).to_be_in_viewport()
        assert pane.evaluate('el=>el.scrollWidth<=el.clientWidth'), width
        assert find('#toolbar').evaluate('el=>el.scrollWidth<=el.clientWidth+1'), width
        if find('#sidebar').is_visible():
            assert find('#sidebar .brand').evaluate('el=>el.scrollWidth<=el.clientWidth'), width
        else:
            check_wordmark(find('#toolbar .brand-toggle img'))
        if width==390:
            p.screenshot(path=PREVIEW/'userscript-mobile.png')
            shell.screenshot(path=PREVIEW/'manager-390.png', animations='disabled')
    find('[data-action=open-nav]').click()
    check_wordmark(find('#sidebar .brand img'))
    p.keyboard.press('Escape')
    expect(find('#sidebar')).to_be_hidden()
    p.set_viewport_size({'width':1440,'height':900})
    find('#rows [data-action=more]').first.click()
    expect(find('.row-menu').first).to_be_visible()
    p.keyboard.press('Escape')
    expect(find('.row-menu').first).to_be_hidden()
    expect(pane).to_be_visible()
    find('#sidebar [data-action=help]').click()
    expect(find('#modal')).to_be_visible()
    expect(find('#modal .help h3')).to_have_count(5)
    p.keyboard.press('Escape')
    expect(find('#modal')).to_be_hidden()
    expect(pane).to_be_visible()
    p.get_by_role('button', name='2', exact=True).click()
    find('#rows input').first.check()
    expect(find('#selection')).to_be_in_viewport()
    find('#toolbar [data-action=close-panel]').click()
    expect(opener).to_be_visible()
    opener.click()
    expect(find('#selection')).to_be_hidden()
    expect(find('#pages [aria-current=page]')).to_have_text('2')
    p.mouse.click(4,4)
    expect(opener).to_be_visible()
    print('OK: desktop/mobile, nested popovers/dialogs, sticky controls, dismissal, page retained, selection reset')
    route('/'+str(OWNER))
    route(FOLLOW+'?tagid=0')
    p.evaluate("fake.logged=true;fake.reads=[];fake.n=48")
    opener.click()
    expect(find('#total')).to_have_text('共 48 位')
    p.wait_for_function('fake.relations.length===2')
    find('#export').click()
    expect(find('#modal .hint')).to_have_text('导出当前列表中的 48 位 UP 主。')
    p.keyboard.press('Escape')
    find('#sidebar [data-action=help]').click()
    expect(find('#modal [data-action=clear-notes]')).to_have_text('清空全部备注')
    p.keyboard.press('Escape')
    find('#query').fill('测试用户48')
    expect(find('#coverage')).to_be_visible()
    expect(find('#rows .row')).to_have_count(0)
    assert p.evaluate('fake.pages') == [[-20,1,20],[-20,2,20]]
    find('#coverage [data-action=read-all]').click()
    expect(find('#rows .row')).to_have_count(1)
    expect(find('#coverage')).to_be_hidden()
    assert p.evaluate('fake.pages') == [[-20,1,20],[-20,2,20],[-20,1,50]]
    find('#rows [data-action=more]').first.click()
    find('#rows [data-action=note]').first.click()
    expect(find('#dialog-title')).to_have_text('添加备注')
    expect(find('#modal .hint')).to_have_count(0)
    expect(find('#modal textarea')).to_have_attribute('aria-label', '备注')
    find('#modal textarea').fill('测试备注')
    find('#modal [data-action=confirm]').click()
    expect(find('.remark')).to_have_text('测试备注')
    assert p.evaluate('fake.values.size===1')
    find('#rows [data-action=more]').first.click()
    find('#rows [data-action=note]').first.click()
    expect(find('#dialog-title')).to_have_text('编辑备注')
    expect(find('#modal textarea')).to_have_value('测试备注')
    p.keyboard.press('Escape')
    p.keyboard.press('Escape')
    expect(opener).to_be_visible()
    opener.click()
    expect(find('#query')).to_have_value('测试用户48')
    assert len(p.evaluate('fake.reads')) == 10
    find('[data-action=reset-search]').click()
    find('#rows [data-action=more]').first.click()
    find('#rows [data-action=unfollow]').first.click()
    find('#modal [data-action=confirm]').evaluate('btn=>btn.click()')
    expect(find('#modal')).to_be_visible()
    p.keyboard.press('Escape')
    assert not p.evaluate('fake.writes')
    expect(find('#total')).to_have_text('共 48 位')
    p.keyboard.press('Escape')
    expect(opener).to_be_visible()
    ctx.add_cookies([dict(name='DedeUserID',value=str(OWNER+1),domain='.bilibili.com',path='/',secure=True)])
    opener.click()
    expect(find('#intro-title')).to_have_text('登录状态已变化')
    expect(find('#rows .row')).to_have_count(0)
    route('/'+str(OWNER)+'/relation/fans')
    expect(root).to_have_count(0)
    assert p.evaluate("getComputedStyle(document.documentElement).overflowY!=='hidden'")
    assert not errors and not calls and not p.evaluate('fake.writes'), (errors,calls)
    print('OK: simulated sync, search, notes in GM storage, no refetch, no synthetic confirmation, account revalidation, no writes')


def test_page_actions(ctx):
    p, errors, calls = fixture(ctx, True)
    f = p.locator
    rows = f('#rows .row')
    p.evaluate('fake.n=0')
    f('.launcher').click()
    expect(f('#empty')).to_be_visible()
    expect(f('#cleanup')).to_be_disabled()
    assert not p.evaluate('fake.pages')
    p.evaluate('fake.n=24')
    f('#sync').click()
    expect(rows).to_have_count(20)
    p.evaluate('fake.offline=true')
    p.wait_for_function('fake.pages.length===2')
    p.wait_for_timeout(500)
    expect(f('#toast')).to_be_hidden()
    expect(f('#results')).not_to_have_attribute('aria-busy','true')
    assert len(p.evaluate('fake.pages')) == 2
    f('#pages').get_by_role('button',name='下一页').click()
    expect(f('#toast')).to_contain_text('连接 B 站失败')
    expect(rows).to_have_count(20)
    expect(f('#pages [aria-current=page]')).to_have_text('1')
    p.evaluate('fake.offline=false')
    f('#pages').get_by_role('button',name='下一页').click()
    expect(rows).to_have_count(4)
    expect(rows.last.locator('.name')).to_have_text('测试用户24')
    expect(f('#scopes [data-scope=mutual] small')).to_have_text('12')
    assert p.evaluate('fake.pages') == [[-20,1,20],[-20,2,20],[-20,2,20],[-20,2,20]]
    p.evaluate('fake.n=51;fake.pages=[]')
    f('#sync').click()
    expect(f('#total')).to_have_text('共 51 位')
    p.wait_for_function('fake.pages.length===2')
    f('#export').click()
    expect(f('#modal .hint')).to_have_text('导出当前列表中的 51 位 UP 主。')
    p.keyboard.press('Escape')
    assert p.evaluate('fake.pages') == [[-20,1,20],[-20,2,20]]
    f('#page-check').check()
    f('[data-action=select-all]').click()
    expect(f('#modal')).to_contain_text('已读取 50 / 51 位')
    f('[data-action=stop-read]').click()
    expect(f('#selection')).to_contain_text('已选 20 位')
    expect(f('#modal')).to_be_hidden()
    f('[data-action=clear]').click()
    f('#export').click()
    with p.expect_download() as file:
        f('[data-action=export-json]').click()
    data = json.loads(file.value.path().read_text(encoding='utf-8'))
    assert len(data['items']) == 51 and len({row['id'] for row in data['items']}) == 51
    assert p.evaluate('fake.pages') == [[-20,1,20],[-20,2,20],[-20,1,50],[-20,1,50],[-20,2,50]]
    assert not p.evaluate('fake.writes') and not errors and not calls, (errors,calls)
    print('OK: zero follows, offline page retry, partial last page, interruptible selection and explicit complete export')


def test_post_demo(ctx):
    p, errors, calls = fixture(ctx, True)
    f = p.locator
    p.evaluate('fake.logged=false')
    f('.launcher').click()
    f('#demo').click()
    f('#cleanup').click()
    expect(f('#cleanup-inactive')).to_have_value('0')
    expect(f('.cleanup-scan')).to_be_hidden()
    expect(f('.cleanup-date-label')).to_have_text('关注日期')
    f('#cleanup-range').select_option('list')
    f('#cleanup-inactive').select_option('6')
    expect(f('.cleanup-date-label')).to_have_text('最后投稿')
    expect(f('.cleanup-scan')).to_contain_text('已查 13 / 13 位')
    expect(f('.cleanup-scan')).to_contain_text('1 位暂无公开视频')
    expect(f('.cleanup-count')).to_have_text('已选 0 位')
    expect(f('#modal [data-action=confirm]')).to_be_disabled()
    expect(f('.cleanup-row input[value="80100010"]')).to_have_count(0)
    assert f('.cleanup-row').count() >= 5
    p.mouse.move(5,5)
    for width,height in [(1440,900),(1024,720),(740,660),(390,844),(320,568),(736,370)]:
        p.set_viewport_size({'width':width,'height':height})
        expect(f('#modal [data-action=confirm]')).to_be_in_viewport()
        assert f('#modal').evaluate('el=>el.scrollWidth<=el.clientWidth+1'), width
        assert f('.dialog-body').evaluate('el=>el.scrollWidth<=el.clientWidth+1'), width
        if width in (1440,390):
            name='last-post.png' if width==1440 else 'last-post-mobile.png'
            f('#modal').screenshot(path=PREVIEW/name,animations='disabled')
    p.set_viewport_size({'width':1440,'height':900})
    f('#cleanup-inactive').select_option('12')
    f('.cleanup-head input').check()
    chosen=f('.cleanup-row').count()
    dates=f('.cleanup-row time').all_inner_texts()
    f('#modal [data-action=confirm]').click()
    expect(f('.review-item')).to_have_count(chosen)
    assert f('.review-date').all_inner_texts()==['最后投稿 '+date for date in dates]
    expect(f('#modal [data-action=confirm]')).to_be_disabled()
    f('#modal footer [data-action=cancel]').click()
    expect(f('#cleanup-inactive')).to_have_value('12')
    expect(f('.cleanup-count')).to_have_text('已选 '+str(chosen)+' 位')
    p.keyboard.press('Escape')
    expect(f('#total')).to_have_text('共 24 位')
    assert not p.evaluate('fake.writes.length || fake.postRequests.length') and not calls and not errors, (calls,errors)
    print('OK: offline preview at six viewport sizes, latest-date labels, review and back, no requests or writes')


def test_post_scan(ctx):
    p, errors, calls = fixture(ctx, True)
    f=p.locator
    p.evaluate('fake.n=12;fake.postDays=[440,0,232,0,5,0,null,0,"invalid",0,900,0];fake.holdPost=5000004')
    f('.launcher').click()
    f('#cleanup').click()
    assert p.evaluate('fake.postRequests.length===0')
    f('#cleanup-inactive').select_option('6')
    p.wait_for_function('!!fake.releasePost')
    expect(f('.cleanup-row')).to_have_count(2)
    expect(f('.cleanup-head input')).to_be_disabled()
    expect(f('#modal [data-action=confirm]')).to_be_disabled()
    f('#cleanup-inactive').select_option('12')
    expect(f('.cleanup-row')).to_have_count(1)
    assert p.evaluate('fake.postRequests')==[5000000,5000002,5000004]
    f('[data-action=toggle-scan]').click()
    expect(f('[data-action=toggle-scan]')).to_have_text('继续查询')
    expect(f('.cleanup-head input')).to_be_enabled()
    p.evaluate('fake.holdPost=0;fake.releasePost()')
    assert p.evaluate('fake.aborts')==1
    f('[data-action=toggle-scan]').click()
    expect(f('.cleanup-scan')).to_contain_text('已查 6 / 6 位',timeout=10000)
    expect(f('.cleanup-scan')).to_contain_text('1 位暂无公开视频')
    expect(f('.cleanup-scan')).to_contain_text('1 位日期未知')
    assert f('.cleanup-row .name').all_inner_texts()==['测试用户1','测试用户11']
    expected=[5000000,5000002,5000004,5000004,5000006,5000008,5000010]
    assert p.evaluate('fake.postRequests')==expected
    f('.cleanup-head input').check()
    f('#cleanup-inactive').select_option('6')
    expect(f('.cleanup-count')).to_have_text('已选 2 位')
    expect(f('.cleanup-row input[value="5000002"]')).not_to_be_checked()
    f('#cleanup-inactive').select_option('24')
    expect(f('.cleanup-count')).to_have_text('已选 1 位')
    expect(f('.cleanup-row .name')).to_have_text('测试用户11')
    f('#cleanup-inactive').select_option('0')
    expect(f('.cleanup-row')).to_have_count(6)
    expect(f('.cleanup-scan')).to_be_hidden()
    p.keyboard.press('Escape')
    f('#cleanup').click()
    f('#cleanup-inactive').select_option('12')
    expect(f('.cleanup-row')).to_have_count(2)
    assert p.evaluate('fake.postRequests')==expected
    p.keyboard.press('Escape')
    expect(f('#total')).to_have_text('共 12 位')
    assert not p.evaluate('fake.writes') and not calls and not errors, (calls,errors)
    print('OK: on-demand video reads, pause/resume, switch thresholds in flight, missing dates skipped, cache and no writes')


def test_post_scope(ctx):
    p, errors, calls = fixture(ctx, True)
    f=p.locator
    p.evaluate("""() => {
      fake.n=1429;
      fake.postDays=Array(50).fill(800);
      fake.postDays[2]=12;
      fake.holdPost=5000004;
      fake.values.set('notes:'+fake.id,{'5000006':'不要清理'});
    }""")
    f('.launcher').click()
    p.wait_for_function('fake.relations.length===2')
    f('#cleanup').click()
    expect(f('#cleanup-range')).to_have_value('page')
    f('#cleanup-inactive').select_option('6')
    expect(f('.cleanup-row .name')).to_have_text('测试用户1')
    first=f('.cleanup-row').first.element_handle()
    p.wait_for_function('!!fake.releasePost')
    assert first.evaluate('el=>el.isConnected')
    expect(f('.cleanup-scan')).to_contain_text('已查 2 / 9 位')
    assert p.evaluate('fake.postRequests')==[5000000,5000002,5000004]
    f('#cleanup-inactive').select_option('0')
    expect(f('.cleanup-scan')).to_be_hidden()
    expect(f('.cleanup-row')).to_have_count(9)
    p.evaluate('fake.releasePost()')
    assert p.evaluate('fake.aborts')==1
    p.keyboard.press('Escape')
    f('#rows input').first.check()
    f('#rows input').nth(2).check()
    f('#cleanup').click()
    f('#cleanup-inactive').select_option('6')
    expect(f('.cleanup-count')).to_have_text('已选 1 位')
    expect(f('.cleanup-row .name')).to_have_text('测试用户1')
    assert p.evaluate('fake.postRequests.length')==3
    p.keyboard.press('Escape')
    f('#sync').click()
    # The previous hidden list has the same total and its first box is still
    # checked. Wait for the refreshed list before choosing the single row.
    expect(f('#manager')).to_be_visible()
    expect(f('#total')).to_have_text('共 1429 位')
    expect(f('#rows input').first).not_to_be_checked()
    f('#rows input').first.check()
    f('#cleanup').click()
    expect(f('#cleanup-range')).to_have_value('picked')
    f('#cleanup-inactive').select_option('6')
    expect(f('.cleanup-scan')).to_contain_text('已查 1 / 1 位')
    assert p.evaluate('fake.postRequests')==[5000000,5000002,5000004,5000000]
    assert not p.evaluate('fake.writes') and not calls and not errors, (calls,errors)
    print('OK: 1429 follows, current page only, skipped notes and mutuals, stable rows, cancel, preselection and refresh')


def test_post_search(ctx):
    p, errors, calls = fixture(ctx, True)
    f=p.locator
    p.evaluate('fake.n=51;fake.postDays=Array(51).fill(400)')
    f('.launcher').click()
    p.wait_for_function('fake.relations.length===2')
    f('#query').fill('测试用户51')
    expect(f('#rows .row')).to_have_count(0)
    f('#cleanup').click()
    f('#cleanup-inactive').select_option('6')
    expect(f('.cleanup-empty')).to_be_visible()
    assert p.evaluate('fake.postRequests')==[]
    f('#cleanup-range').select_option('list')
    expect(f('.cleanup-scan')).to_contain_text('已查 1 / 1 位')
    expect(f('.cleanup-row .name')).to_have_text('测试用户51')
    expect(f('.cleanup-count')).to_have_text('已选 0 位')
    f('#cleanup-inactive').select_option('12')
    expect(f('.cleanup-row .name')).to_have_text('测试用户51')
    assert p.evaluate('fake.postRequests')==[5000050]
    assert p.evaluate('fake.pages')==[[-20,1,20],[-20,2,20],[-20,1,50],[-20,2,50]]
    p.keyboard.press('Escape')
    expect(f('#query')).to_have_value('测试用户51')
    assert not p.evaluate('fake.writes') and not calls and not errors, (calls,errors)
    print('OK: full search includes an unseen final-page match, only its video queried, no write')


def test_post_interrupt(ctx):
    p, errors, calls = fixture(ctx, True)
    f=p.locator
    p.evaluate('fake.n=24;fake.postDays=[800,800,800,800,800];fake.postError=-412')
    f('.launcher').click()
    expect(f('#total')).to_have_text('共 24 位')
    p.wait_for_function('fake.relations.length===2')
    f('#rows input').first.check()
    f('#rows input').nth(2).check()
    f('#cleanup').click()
    f('#cleanup-inactive').select_option('6')
    expect(f('.cleanup-scan')).to_contain_text('限制')
    expect(f('.cleanup-row')).to_have_count(0)
    expect(f('#modal [data-action=confirm]')).to_be_disabled()
    p.wait_for_timeout(800)
    assert p.evaluate('fake.postRequests')==[5000000]
    p.evaluate('fake.postError=0;fake.holdPost=5000002')
    f('[data-action=toggle-scan]').click()
    p.wait_for_function('!!fake.releasePost')
    p.keyboard.press('Escape')
    expect(f('#modal')).to_be_hidden()
    p.wait_for_function('fake.aborts===1')
    p.evaluate('fake.releasePost();fake.releasePost=null')
    f('#cleanup').click()
    f('#cleanup-inactive').select_option('12')
    p.wait_for_function('!!fake.releasePost')
    assert p.evaluate('fake.postRequests')==[5000000,5000000,5000002,5000002]
    ctx.add_cookies([dict(name='DedeUserID',value=str(OWNER+1),domain='.bilibili.com',path='/',secure=True)])
    p.evaluate('fake.releasePost()')
    expect(f('#intro-title')).to_have_text('登录状态已变化')
    expect(f('#rows .row')).to_have_count(0)
    assert not p.evaluate('fake.writes') and not calls and not errors, (calls,errors)
    print('OK: selection scope, limit stops, close cancels lookup, late results ignored, account switch and zero writes')


def test_cleanup_demo(ctx):
    p, errors, calls = fixture(ctx, True)
    f = p.locator
    modal = f('#modal')
    submit = f('#modal [data-action=confirm]')
    p.evaluate('fake.logged=false')
    f('.launcher').click()
    f('#demo').click()
    f('#cleanup').click()
    expect(f('#dialog-title')).to_have_text('批量清理')
    expect(f('.cleanup-row')).to_have_count(10)
    expect(submit).to_be_disabled()
    f('.cleanup-head input').check()
    f('.cleanup-row input[value="80100008"]').uncheck()
    f('.cleanup-skip input[value=grouped]').check()
    expect(f('.cleanup-count')).to_have_text('已选 1 位')
    f('.cleanup-skip input[value=grouped]').uncheck()
    expect(f('.cleanup-count')).to_have_text('已选 1 位')
    f('#cleanup-range').select_option('list')
    expect(f('.cleanup-row')).to_have_count(13)
    f('.cleanup-head input').click()
    expect(f('.cleanup-count')).to_have_text('已选 13 位')
    f('.cleanup-row input').nth(1).uncheck()
    p.mouse.move(3,3)
    for width,height in [(1440,900),(1024,720),(740,660),(390,844),(320,568),(736,370)]:
        p.set_viewport_size({'width':width,'height':height})
        expect(submit).to_be_in_viewport()
        assert modal.evaluate('el=>el.scrollWidth<=el.clientWidth'), width
        assert f('.dialog-body').evaluate('el=>el.scrollWidth<=el.clientWidth+1'), width
        if width in (1440,390):
            modal.screenshot(path=PREVIEW/('cleanup.png' if width==1440 else 'cleanup-mobile.png'),animations='disabled')
    p.set_viewport_size({'width':1440,'height':900})
    f('#cleanup-age').select_option('12')
    expect(f('.cleanup-count')).to_have_text('已选 5 位')
    f('.cleanup-row input').first.uncheck()
    submit.click()
    expect(f('.review-item')).to_have_count(4)
    expect(submit).to_be_disabled()
    f('#modal footer [data-action=cancel]').click()
    expect(f('#cleanup-age')).to_have_value('12')
    expect(f('.cleanup-count')).to_have_text('已选 4 位')
    expect(f('.cleanup-row input').first).not_to_be_checked()
    submit.click()
    f('#modal .ack input').check()
    submit.click()
    expect(f('#title-count')).to_have_text('20')
    expect(f('#rows .row[data-id="80100019"]')).to_have_count(1)
    expect(f('#rows .row[data-id="80100021"]')).to_have_count(1)
    expect(f('#rows .row[data-id="80100020"]')).to_have_count(0)
    assert not p.evaluate('fake.writes') and not errors and not calls, (errors,calls)
    print('OK: demo cleanup, accessible layouts, filters, exclusion, review and edit, simulated completion')


def test_cleanup_scope(ctx):
    p, errors, calls = fixture(ctx, True)
    f = p.locator
    p.evaluate('fake.n=140')
    f('.launcher').click()
    f('#groups [data-scope="group:41"]').click()
    expect(f('#total')).to_have_text('共 47 位')
    f('#query').fill('测试用户137')
    expect(f('#coverage')).to_be_visible()
    expect(f('#rows .row')).to_have_count(0)
    f('#cleanup').click()
    expect(f('.cleanup-empty')).to_be_visible()
    f('#cleanup-range').select_option('list')
    expect(f('.cleanup-row')).to_have_count(1)
    expect(f('.cleanup-row .name')).to_have_text('测试用户137')
    assert [req for req in p.evaluate('fake.pages') if req[2]==50] == [[41,1,50]]
    expect(f('.cleanup-count')).to_have_text('已选 0 位')
    f('.cleanup-head input').check()
    f('.cleanup-skip input[value=grouped]').check()
    expect(f('.cleanup-empty')).to_be_visible()
    expect(f('#modal [data-action=confirm]')).to_be_disabled()
    f('.cleanup-skip input[value=grouped]').uncheck()
    expect(f('.cleanup-count')).to_have_text('已选 0 位')
    f('.cleanup-head input').check()
    f('#modal [data-action=confirm]').click()
    expect(f('.review-item')).to_have_count(1)
    ctx.add_cookies([dict(name='DedeUserID',value=str(OWNER+1),domain='.bilibili.com',path='/',secure=True)])
    f('#modal [data-action=confirm]').click()
    expect(f('#intro-title')).to_have_text('登录状态已变化')
    assert not p.evaluate('fake.writes') and not calls and not errors, (calls,errors)
    print('OK: full search respects current group, no implicit selections, account change blocks queued submit')


def test_cleanup(ctx):
    p, errors, calls = fixture(ctx, True)
    f = p.locator
    submit = f('#modal [data-action=confirm]')
    ctx.add_cookies([dict(name='bili_jct',value='mock-only',domain='.bilibili.com',path='/',secure=True)])
    p.evaluate('fake.n=88;fake.removals=[]')
    f('.launcher').click()
    expect(f('#total')).to_have_text('共 88 位')
    p.wait_for_function('fake.relations.length===2')
    f('#page-check').check()
    f('#cleanup').click()
    expect(f('#cleanup-range')).to_have_value('picked')
    expect(f('.cleanup-count')).to_have_text('已选 10 位')
    p.keyboard.press('Escape')
    expect(f('#selection')).to_contain_text('已选 20 位')
    f('[data-action=clear]').click()
    f('#cleanup').click()
    assert p.evaluate('fake.pages')==[[-20,1,20],[-20,2,20]]
    f('#cleanup-range').select_option('list')
    expect(f('#modal')).to_contain_text('已读取 50 / 88 位')
    f('[data-action=stop-read]').click()
    expect(f('#modal')).to_be_hidden()
    expect(f('#total')).to_have_text('共 88 位')
    f('#cleanup').click()
    f('#cleanup-range').select_option('list')
    expect(f('.cleanup-head')).to_contain_text('全选符合条件的 44 位')
    f('.cleanup-row input').first.check()
    f('[data-action=cleanup-next]').click()
    expect(f('.cleanup-row input').first).not_to_be_checked()
    f('.cleanup-row input').first.check()
    submit.click()
    assert [row.inner_text() for row in f('#modal .review-item small').all()]==['UID 5000000','UID 5000040']
    f('#modal .ack input').check()
    submit.evaluate('btn=>btn.click()')
    expect(f('.review-item')).to_have_count(2)
    assert not p.evaluate('fake.writes')
    submit.click()
    expect(f('#total')).to_have_text('共 86 位')
    assert p.evaluate('fake.removals')==['5000000','5000040']
    f('#cleanup').click()
    f('.cleanup-head input').check()
    submit.click()
    f('#modal .ack input').check()
    submit.click()
    p.wait_for_function('fake.removals.length===3')
    f('[data-action=stop]').click()
    expect(f('#total')).to_have_text('共 85 位')
    assert p.evaluate('fake.removals')==['5000000','5000040','5000002']
    p.evaluate('fake.writeCode=-412')
    f('#cleanup').click()
    f('.cleanup-head input').check()
    submit.click()
    f('#modal .ack input').check()
    submit.click()
    expect(f('#warning')).to_contain_text('限制')
    expect(f('#cleanup')).to_be_disabled()
    expect(f('#total')).to_have_text('共 85 位')
    assert p.evaluate('fake.removals')==['5000000','5000040','5000002','5000004']
    assert p.evaluate('fake.writes')==['/x/relation/modify']*4 and not calls and not errors, (calls,errors)
    print('OK: mocked cleanup, previous picks, scan cancellation, cross-page IDs, trusted submit, stop and rate limit')


def test_prefetch(ctx):
    p, errors, calls = fixture(ctx, True)
    f = p.locator
    pager = f('#pages')
    first = f('#rows .row .name').first
    def turn(n):
        pager.get_by_role('button', name=str(n), exact=True).click()
    def hold_next():
        p.evaluate('fake.release = null; fake.hold=true')
        p.wait_for_function('!!fake.release')
        expect(f('#results')).not_to_have_attribute('aria-busy','true')
    p.evaluate('fake.n=1429')
    f('.launcher').click()
    expect(first).to_have_text('测试用户1')
    hold_next()
    expect(first).to_have_text('测试用户1')
    assert p.evaluate('fake.pages') == [[-20,1,20],[-20,2,20]]
    turn(2)
    expect(f('#results')).to_have_attribute('aria-busy','true')
    pager.get_by_role('button',name='下一页').click()
    assert p.evaluate('fake.aborts===0 && fake.pages.length===2')
    p.evaluate('fake.hold=false;fake.release()')
    expect(first).to_have_text('测试用户21')
    hold_next()
    assert p.evaluate('fake.pages')[-1]==[-20,3,20]
    p.evaluate('fake.hold=false')
    turn(72)
    expect(first).to_have_text('测试用户1421')
    assert p.evaluate('fake.aborts')==1
    p.evaluate('fake.release()')
    p.wait_for_timeout(600)
    expect(first).to_have_text('测试用户1421')
    assert p.evaluate('fake.pages')==[[-20,1,20],[-20,2,20],[-20,3,20],[-20,72,20]]
    print('OK: reuse in-flight next page, direct jump cancels background work, late reply ignored, no read past last page')
    turn(1)
    expect(first).to_have_text('测试用户1')
    p.evaluate('fake.offline=true')
    turn(2)
    expect(first).to_have_text('测试用户21')
    p.evaluate('fake.offline=false')
    hold_next()
    f('#toolbar [data-action=close-panel]').click()
    expect(f('.launcher')).to_be_visible()
    assert p.evaluate('fake.aborts')==2
    p.evaluate('fake.release=null')
    f('.launcher').click()
    p.wait_for_function('!!fake.release')
    expect(first).to_have_text('测试用户21')
    p.evaluate("""() => {
      Object.defineProperty(document, 'hidden', {value:true,configurable:true});
      document.dispatchEvent(new Event('visibilitychange'));
    }""")
    assert p.evaluate('fake.aborts')==3
    before=p.evaluate('fake.pages.length')
    p.wait_for_timeout(550)
    assert p.evaluate('fake.pages.length')==before
    p.evaluate("""() => {
      fake.release=null;
      delete document.hidden;
      document.dispatchEvent(new Event('visibilitychange'));
    }""")
    p.wait_for_function('!!fake.release')
    f('#query').fill('测试用户21')
    expect(f('#coverage')).to_contain_text('已加载 49 / 1429')
    assert p.evaluate('fake.aborts')==4
    p.evaluate('fake.hold=false;fake.release()')
    f('#query').fill('')
    expect(first).to_have_text('测试用户1')
    turn(2)
    expect(first).to_have_text('测试用户21')
    hold_next()
    ctx.add_cookies([dict(name='DedeUserID',value=str(OWNER+1),domain='.bilibili.com',path='/',secure=True)])
    p.evaluate('fake.hold=false;fake.release()')
    expect(f('#intro-title')).to_have_text('登录状态已变化')
    expect(f('#rows .row')).to_have_count(0)
    assert not p.evaluate('fake.writes') and not errors and not calls, (errors,calls)
    print('OK: cached page works offline, close and hide abort, reopen resumes, query and account switch cancel safely')


def test_large(ctx):
    p, errors, calls = fixture(ctx, True)
    find = p.locator
    rows = find('#rows .row')
    pager = find('#pages')
    def pages():
        return p.evaluate('fake.pages')
    def turn(n, first, count):
        pager.get_by_role('button', name=str(n), exact=True).click()
        expect(find('#pages [aria-current=page]')).to_have_text(str(n))
        expect(rows).to_have_count(count)
        expect(rows.first.locator('.name')).to_have_text('测试用户'+str(first))
    # Keep the first page pending while taking the loading screenshot. Observe
    # the visible rows when prefetch starts, independent of screenshot duration.
    p.evaluate("""() => {
      fake.n=1429;
      fake.onPage=page => {
        if (page===1) fake.hold=true;
        if (page!==2) return;
        const root=document.querySelector('#bili-follow-userscript').shadowRoot.querySelector('.view').shadowRoot;
        fake.atPrefetch={
          rows:[...root.querySelectorAll('#rows .row')].filter(row=>row.getClientRects().length).length,
          current:root.querySelector('#pages [aria-current=page]')?.textContent,
          relations:fake.relations.slice()
        };
        fake.onPage=null;
      };
    }""")
    find('.launcher').click()
    expect(find('#intro-title')).to_have_text('正在加载关注')
    expect(find('#intro-note')).to_contain_text('第 1 页')
    expect(find('#welcome footer')).to_have_count(0)
    shell = find(ID + ' dialog[aria-label="B站关注管理器"]')
    shell.screenshot(path=PREVIEW/'userscript-sync.png', animations='disabled')
    p.wait_for_function('!!fake.release')
    assert pages() == [[-20,1,20]]
    p.evaluate('fake.hold=false; fake.release()')
    expect(find('#total')).to_have_text('共 1429 位')
    expect(find('#title-count')).to_have_text('1429')
    expect(find('#scopes [data-scope=mutual] small')).to_have_count(0)
    expect(rows).to_have_count(20)
    expect(rows.last.locator('.name')).to_have_text('测试用户20')
    expect(pager).to_be_in_viewport()
    expect(find('#coverage')).to_be_hidden()
    expect(find('#warning')).to_be_hidden()
    p.mouse.move(5,5)
    shell.screenshot(path=PREVIEW/'userscript-pages.png', animations='disabled')
    for width in (1024, 782, 760, 447, 390, 375, 320):
        p.set_viewport_size({'width':width, 'height':720})
        for node in ['#toolbar', '#title', '#title-count', '#subtitle']:
            assert find(node).evaluate('el=>el.clientWidth>0 && el.scrollWidth<=el.clientWidth'), (width, node)
    p.set_viewport_size({'width':2066, 'height':1066})
    # The next page should be ready without navigating or fetching page 3.
    p.wait_for_function('fake.relations.length===2')
    observed=p.evaluate('fake.atPrefetch')
    assert observed == dict(rows=20, current='1', relations=[20]), observed
    p.wait_for_timeout(900)
    assert pages() == [[-20,1,20],[-20,2,20]] and p.evaluate('fake.relations') == [20,20]
    expect(find('#pages [aria-current=page]')).to_have_text('1')
    expect(find('#results')).not_to_have_attribute('aria-busy','true')
    print('OK: 1429 accounts, first paint before page 2, one-page lookahead only')
    rows.first.locator('input').check()
    turn(2,21,20)
    rows.first.locator('input').check()
    p.wait_for_function('fake.relations.length===3')
    expect(find('#selection')).to_contain_text('已选 2 位')
    expect(find('#selection')).to_contain_text('全选 1429 位')
    turn(72,1421,9)
    expect(rows.last.locator('.name')).to_have_text('测试用户1429')
    expect(pager.get_by_role('button', name='下一页')).to_be_disabled()
    assert pages() == [[-20,1,20],[-20,2,20],[-20,3,20],[-20,72,20]]
    assert p.evaluate('fake.relations') == [20,20,20,9]
    turn(1,1,20)
    expect(rows.first.locator('input')).to_be_checked()
    find('[data-action=clear]').click()
    turn(2,21,20)
    assert len(pages()) == 4
    p.keyboard.press('Escape')
    find('.launcher').click()
    expect(find('#pages [aria-current=page]')).to_have_text('2')
    assert len(pages()) == 4
    find('#query').fill('测试用户1429')
    expect(rows).to_have_count(1)
    expect(find('#coverage')).to_contain_text('已加载 69 / 1429')
    find('[data-action=reset-search]').click()
    expect(rows).to_have_count(20)
    assert len(pages()) == 4
    find('#size').select_option('30')
    expect(rows).to_have_count(30)
    assert len(pages()) == 4
    turn(48,1411,19)
    assert pages()[-1] == [-20,48,30]
    expect(rows.last.locator('.name')).to_have_text('测试用户1429')
    print('OK: cross-page selection, direct final page, return from cache, search and 30 per page')
    find('#sort').select_option('oldest')
    expect(rows.first.locator('.name')).to_have_text('测试用户1429')
    expect(rows.last.locator('.name')).to_have_text('测试用户1400')
    assert pages()[-1] == [-20,47,30]
    find('#sort').select_option('recent')
    expect(rows.first.locator('.name')).to_have_text('测试用户1')
    find('#groups [data-scope="group:41"]').click()
    expect(find('#title')).to_have_text('美食')
    expect(find('#total')).to_have_text('共 476 位')
    expect(rows.first.locator('.name')).to_have_text('测试用户2')
    assert pages()[-1] == [41,1,30]
    turn(2,92,30)
    assert pages()[-1] == [41,2,30]
    before=len(pages())
    find('[data-scope=mutual]').click()
    expect(find('#coverage')).to_be_visible()
    find('[data-scope=all]').click()
    expect(find('#title-count')).to_have_text('1429')
    assert len(pages()) == before
    find('#sync').click()
    p.wait_for_function('len=>fake.pages.length > len',arg=before)
    expect(rows).to_have_count(30)
    expect(find('#manager')).to_be_visible()
    assert pages()[before:] == [[-20,1,30]]
    print('OK: reverse order, group-only paging, no eager scans on filtering or refresh')
    p.evaluate('fake.fail=-412')
    pager.get_by_role('button', name='2', exact=True).click()
    expect(find('#toast')).to_contain_text('限制')
    expect(find('#pages [aria-current=page]')).to_have_text('1')
    expect(rows.first.locator('.name')).to_have_text('测试用户1')
    p.evaluate('fake.fail=0; fake.hold=true')
    pager.get_by_role('button', name='2', exact=True).click()
    expect(find('#results')).to_have_attribute('aria-busy','true')
    p.evaluate('fake.hold=false')
    turn(48,1411,19)
    assert p.evaluate('fake.aborts') == 1
    p.evaluate('fake.hold=true')
    pager.get_by_role('button', name='47', exact=True).click()
    expect(find('#results')).to_have_attribute('aria-busy','true')
    find('#toolbar [data-action=close-panel]').click()
    expect(find('.launcher')).to_be_visible()
    p.evaluate('fake.hold=false')
    find('.launcher').click()
    expect(find('#pages [aria-current=page]')).to_have_text('48')
    assert p.evaluate('fake.aborts') == 2
    ctx.add_cookies([dict(name='DedeUserID',value=str(OWNER+1),domain='.bilibili.com',path='/',secure=True)])
    pager.get_by_role('button', name='1', exact=True).click()
    expect(find('#intro-title')).to_have_text('登录状态已变化')
    expect(rows).to_have_count(0)
    assert not p.evaluate('fake.writes') and not errors and not calls, (errors,calls)
    print('OK: load failure preserves previous page, superseded or closed reads abort, account switch, zero writes')


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True, executable_path=os.getenv('CHROMIUM_PATH') or None,
            args=['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND'])
        tests = [test_large,test_prefetch] if os.getenv('LARGE_TEST') else [test_closed,test_features,test_page_actions]
        if os.getenv('CLEANUP_TEST'):
            tests = [test_cleanup_demo,test_cleanup_scope,test_cleanup]
        if os.getenv('LAST_POST_TEST'):
            tests = [test_post_demo,test_post_scan,test_post_scope,test_post_search,test_post_interrupt]
        for test in tests:
            ctx = browser.new_context(viewport={'width':2066, 'height':1066},service_workers='block')
            try:
                test(ctx)
            finally:
                ctx.close()
        browser.close()
