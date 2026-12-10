import re, sys
from playwright.sync_api import sync_playwright, expect
SHOTS='/home/claude/devtrack-mern-bug-tracking-system/screenshots'
B='http://127.0.0.1:5173'
res=[]
def ok(name): res.append(name); print('PASS',name, flush=True)

def register(page,name,email):
    page.goto(B+'/register')
    page.locator('form input').nth(0).fill(name)
    page.locator('input[type=email]').fill(email)
    page.locator('input[type=password]').fill('password123')
    page.get_by_role('button',name='Create account').click()
    page.wait_for_url(B+'/')

with sync_playwright() as p:
    br=p.chromium.launch()
    A=br.new_context(viewport={'width':1366,'height':800}); Bc=br.new_context(viewport={'width':1366,'height':800})
    pa=A.new_page(); pb=Bc.new_page()
    pa.on('pageerror',lambda e:print('PAGEERROR A',e)); pb.on('pageerror',lambda e:print('PAGEERROR B',e))
    # protected route redirects
    pa.goto(B+'/projects'); expect(pa).to_have_url(re.compile('/login')); ok('protected route redirects to /login')
    register(pa,'Alice Admin','alice@e2e.com'); expect(pa.get_by_text('Hello, Alice')).to_be_visible(); ok('register + login (Alice, first user = admin)')
    register(pb,'Bob Developer','bob@e2e.com'); expect(pb.get_by_text('Hello, Bob')).to_be_visible(); ok('register second user (Bob)')
    # Bob cannot see Create project button
    pb.goto(B+'/projects'); expect(pb.get_by_text('No projects yet')).to_be_visible(); expect(pb.get_by_role('button',name='New project')).to_have_count(0); ok('developer sees no projects and no New project button')
    # Alice creates project with Bob
    pa.goto(B+'/projects'); pa.get_by_role('button',name='New project').first.click()
    d=pa.get_by_role('dialog'); d.locator('input').first.fill('E2E Project'); d.locator('textarea').first.fill('End to end test project')
    d.get_by_role('checkbox',name=re.compile('Bob')).check(); d.get_by_role('button',name='Create project').click()
    expect(pa.get_by_role('link',name='E2E Project')).to_be_visible(); ok('admin creates project with Bob as member')
    # Bob live: project appears? he is on /projects -> project:updated not emitted on create; check notification toast instead
    pb.goto(B+'/'); 
    # Bob on dashboard; Alice reports a bug assigned to Bob
    pa.goto(B+'/bugs'); pa.get_by_role('button',name='Report bug',exact=True).first.click()
    d=pa.get_by_role('dialog'); d.locator('select').nth(0).select_option(label='E2E Project')
    pa.wait_for_timeout(600); d.locator('select').nth(1).select_option(label='Bob Developer')
    d.locator('input').first.fill('Login button does nothing'); d.locator('textarea').first.fill('Clicking login has no effect')
    d.locator('textarea').nth(1).fill('1. open login\n2. click')
    d.locator('select').nth(2).select_option(label='High')
    d.get_by_role('button',name='Report bug').click()
    expect(pa.get_by_role('link',name='Login button does nothing')).to_be_visible(); ok('bug reported with priority, steps and assignee')
    # Bob receives realtime toast + dashboard stat updates without reload
    expect(pb.get_by_text(re.compile('assigned you bug')).first).to_be_visible(timeout=8000); ok('REAL-TIME: Bob got toast notification without refreshing')
    expect(pb.locator('p',has_text='Total bugs').locator('xpath=preceding-sibling::p')).to_have_text('1',timeout=8000); ok('REAL-TIME: Bob dashboard total bugs updated to 1 without reload')
    pb.screenshot(path=SHOTS+'/02-dashboard-light.png')
    # Bob opens bug, Alice also opens bug; comment appears live
    pa.get_by_role('link',name='Login button does nothing').click(); pa.wait_for_url(re.compile('/bugs/'))
    pb.goto(pa.url)
    expect(pb.get_by_text('Clicking login has no effect')).to_be_visible()
    pb.get_by_placeholder('Write a comment').fill('On it, reproducing now'); pb.get_by_role('button',name='Send').click()
    expect(pa.get_by_text('On it, reproducing now')).to_be_visible(timeout=8000); ok('REAL-TIME: comment from Bob appeared on Alice screen instantly')
    # Bob changes status -> Alice sees update + history
    pb.locator('select').first.select_option(label='In progress')
    expect(pa.get_by_text(re.compile('changed status'))).to_be_visible(timeout=8000); ok('REAL-TIME: status change + history visible to Alice')
    pa.screenshot(path=SHOTS+'/04-bug-detail.png',full_page=True)
    # filters
    pa.goto(B+'/bugs'); pa.get_by_label('Search').fill('login'); expect(pa.get_by_role('link',name='Login button does nothing')).to_be_visible()
    pa.get_by_label('Search').fill('zzz-nothing'); expect(pa.get_by_text('No bugs found')).to_be_visible(); pa.get_by_label('Search').fill('')
    pa.get_by_label('Filter by priority').select_option('low'); expect(pa.get_by_text('No bugs found')).to_be_visible()
    pa.get_by_label('Filter by priority').select_option('high'); expect(pa.get_by_role('link',name='Login button does nothing')).to_be_visible(); ok('search and priority filter work')
    pa.screenshot(path=SHOTS+'/03-bugs-list.png')
    # task create + status
    pa.goto(B+'/tasks'); pa.get_by_role('button',name='New task').first.click()
    d=pa.get_by_role('dialog'); d.locator('select').nth(0).select_option(label='E2E Project'); pa.wait_for_timeout(600)
    d.locator('input').first.fill('Write API docs'); d.get_by_role('button',name='Create task').click()
    expect(pa.get_by_text('Write API docs')).to_be_visible()
    pa.get_by_label('Task status').first.select_option(label='Done'); expect(pa.get_by_text('100%')).to_be_visible(timeout=6000); ok('task created; marking Done sets 100% completion')
    # project detail + projects page screenshots
    pa.goto(B+'/projects'); pa.wait_for_timeout(500); pa.screenshot(path=SHOTS+'/05-projects.png')
    pa.get_by_role('link',name='E2E Project').click(); expect(pa.get_by_text('1 bugs · 1 tasks')).to_be_visible(); pa.screenshot(path=SHOTS+'/06-project-detail.png'); ok('project detail shows counts')
    # dark theme + dashboard screenshot
    pa.goto(B+'/'); pa.get_by_label('Toggle theme').click(); pa.wait_for_timeout(800); pa.screenshot(path=SHOTS+'/01-dashboard-dark.png',full_page=True); ok('dark theme toggles')
    # persistence across reload (token in localStorage)
    pa.reload(); expect(pa.get_by_text('Hello, Alice')).to_be_visible(); ok('session persists after reload')
    # logout
    pa.get_by_label('Log out').click(); expect(pa).to_have_url(re.compile('/login')); ok('logout')
    # login again
    pa.locator('input[type=email]').fill('alice@e2e.com'); pa.locator('input[type=password]').fill('password123'); pa.get_by_role('button',name='Sign in').click(); expect(pa.get_by_text('Hello, Alice')).to_be_visible(); ok('login with existing account')
    # wrong password
    pa.get_by_label('Log out').click(); pa.locator('input[type=email]').fill('alice@e2e.com'); pa.locator('input[type=password]').fill('wrongpass1'); pa.get_by_role('button',name='Sign in').click()
    expect(pa.get_by_text('Invalid email or password')).to_be_visible(); ok('wrong password shows error toast')
    # mobile
    m=br.new_context(viewport={'width':390,'height':800}); pm=m.new_page(); pm.goto(B+'/login'); pm.locator('input[type=email]').fill('bob@e2e.com'); pm.locator('input[type=password]').fill('password123'); pm.get_by_role('button',name='Sign in').click()
    expect(pm.get_by_text('Hello, Bob')).to_be_visible(); pm.get_by_label('Open menu').click(); expect(pm.get_by_role('link',name='Projects')).to_be_visible(); pm.screenshot(path=SHOTS+'/07-mobile-menu.png'); ok('mobile drawer navigation')
    br.close()
print('\nE2E checks passed:',len(res))
