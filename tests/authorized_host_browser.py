"""Optional local check: python3 -m tests.authorized_host_browser.

Uses an installed Chromium and Python Playwright. The only page and snapshot
route are intercepted in memory. No server, account or deployment is needed.
"""
import shutil
import subprocess

from playwright.sync_api import expect, sync_playwright
from tests.host_projection import projected


ORIGIN = 'https://workspace.invalid'
BUILD = """
import { build } from 'vite';
const [result] = await build({
  configFile: false, logLevel: 'silent', define: { 'process.env.NODE_ENV': '"production"' },
  build: { write: false, lib: {
    entry: 'src/TrustedWorkspaceHost.tsx', name: 'WorkspaceHost', formats: ['iife'],
  } },
});
process.stdout.write(result.output.find(chunk => chunk.type === 'chunk' && chunk.isEntry).code);
"""


def check(page):
    requests, errors = [], []
    page.on('pageerror', lambda error: errors.append(str(error)))
    response = projected('A', details=True)
    code = 200

    def intercept(route):
        req = route.request
        if req.url == ORIGIN + '/' and req.resource_type == 'document':
            return route.fulfill(content_type='text/html', body='<div id="panel"></div>')
        requests.append((req.method, req.url))
        if req.url == ORIGIN + '/workspace/api/snapshot' and req.method == 'GET':
            return route.fulfill(status=code, content_type='application/json', body=response)
        return route.abort()

    page.route('**/*', intercept)
    page.goto(ORIGIN)
    bundle = subprocess.check_output(['node', '--input-type=module', '-e', BUILD], text=True)
    page.add_script_tag(content=bundle)
    page.evaluate("""() => {
        // Hold an already delivered response independently of the request's
        // abort signal. This also exercises the generation guard in the DOM.
        const get = window.fetch.bind(window);
        window.fetch = async (...args) => {
          const result = await get(...args);
          if (!window.holdRead) return result;
          window.holdRead = false;
          const bytes = await result.arrayBuffer();
          await new Promise(resolve => { window.releaseRead = resolve; });
          return new Response(bytes, result);
        };
        window.panelHost = WorkspaceHost.mountTrustedWorkspaceHost(
          document.getElementById('panel'), {snapshotPath: '/workspace/api/snapshot'});
        panelHost.setAuthorizedProject('A');
    }""")
    panel = page.locator('#panel')
    read = page.get_by_role('button', name='读当前项目')

    def hold_read():
        page.evaluate('window.holdRead = true')
        read.click()
        page.wait_for_function("typeof window.releaseRead === 'function'")

    def finish_read():
        page.evaluate('''() => new Promise(resolve => {
            window.releaseRead();
            delete window.releaseRead;
            requestAnimationFrame(() => resolve());
        })''')

    assert not requests
    read.click()
    page.get_by_role('button', name='列表').click()
    page.get_by_role('searchbox').fill('TASK-42')
    page.get_by_role('button', name='TASK-42').click()
    expect(panel.locator('.facts code')).to_have_text('TASK-42')
    panel.get_by_text('业务计划（Markdown 原文）').click()
    panel.get_by_text('清单说明').click()
    expect(panel.locator('.business-detail pre')).to_have_text(['## 计划 A\n- 校对 🗂️', '文档 A <text>'])
    expect(panel.locator('.dependency-list')).to_contain_text('确认日期')
    expect(panel.locator('.dependency-list')).to_contain_text('已满足')
    assert 'hidden-' not in panel.inner_html()

    # A new session may retain its project ID while losing access to details.
    page.evaluate("panelHost.setAuthorizedProject('A')")
    assert 'TASK-42' not in panel.inner_html()
    hold_read()
    page.evaluate("panelHost.setAuthorizedProject('A')")
    assert 'TASK-42' not in panel.inner_html()
    response = projected('A', details=False)
    read.click()
    page.get_by_role('button', name='列表').click()
    expect(page.get_by_role('searchbox')).to_have_value('')
    page.get_by_role('button', name='TASK-42').click()
    expect(panel.locator('.business-detail pre')).to_have_count(0)
    finish_read()
    expect(panel.locator('.facts code')).to_have_text('TASK-42')
    expect(panel.locator('.business-detail pre')).to_have_count(0)
    assert '文档 A' not in panel.inner_html()

    page.evaluate("panelHost.setAuthorizedProject('B')")
    read.click()  # Project A data cannot be rendered under B.
    expect(page.get_by_role('alert')).to_be_visible()
    assert 'TASK-42' not in panel.inner_html()
    response = projected('B', details=True)
    read.click()
    expect(panel.get_by_role('button', name='列表')).to_be_visible()
    expect(panel).to_contain_text('准备材料')
    page.evaluate('panelHost.setAuthorizedProject(null)')
    assert '准备材料' not in panel.inner_html()
    page.evaluate("panelHost.setAuthorizedProject('B')")
    hold_read()
    page.evaluate('panelHost.setAuthorizedProject(null)')
    finish_read()
    expect(panel.get_by_text('当前没有可用的项目读取授权。')).to_be_visible()
    assert '准备材料' not in panel.inner_html()
    expect(read).to_have_count(0)
    for code in (401, 403):
        page.evaluate("panelHost.setAuthorizedProject('B')")
        read.click()
        expect(panel.get_by_text('当前没有可用的项目读取授权。')).to_be_visible()
        expect(read).to_have_count(0)
    page.evaluate('panelHost.unmount()')
    expect(panel).to_be_empty()
    assert not errors, errors
    assert requests == [('GET', ORIGIN + '/workspace/api/snapshot')] * 8, requests


if __name__ == '__main__':
    with sync_playwright() as driver:
        browser = driver.chromium.launch(headless=True, executable_path=shutil.which('chromium'))
        try:
            page = browser.new_page(service_workers='block')
            page.set_default_timeout(4000)
            check(page)
            print('Isolated trusted Workspace panel passed')
        finally:
            browser.close()
