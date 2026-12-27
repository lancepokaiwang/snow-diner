"""自架雲端同步：假伺服器依 server/src/api.js 的規格回應。整支只開一個瀏覽器，每項都有斷言。"""
from _env import GAME_PATH, THREE, SHOTS
import json, sys, traceback
from playwright.sync_api import sync_playwright
SITE, API = 'http://localhost:4173/', 'http://localhost:8787'
ONLY = sys.argv[1] if len(sys.argv) > 1 else ''


class Server:
    def __init__(s):
        s.saves, s.tokens, s.codes, s.log, s.held, s.mode, s.get, s.claim, s.n = {}, {}, {}, [], [], 'ok', 'ok', 'ok', 0

    def count(s, m, path='/save'):
        return sum(1 for x in s.log if x[0] == m and x[1] == path)

    def last(s, m='PUT'):
        return [x for x in s.log if x[0] == m][-1][2]

    def cloud(s):
        return list(s.saves.values())[-1]

    def seed(s, data, rev=1):
        s.n += 1; i, t = f's{s.n}', f'tok{s.n}'
        s.saves[i] = {'rev': rev, 'data': data}; s.tokens[t] = i
        return t

    def reply(s, r, code, body=None):
        h = {'Access-Control-Allow-Origin': 'http://localhost:4173', 'Access-Control-Allow-Headers': 'authorization, content-type, if-match', 'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE'}
        r.fulfill(status=code, headers=h, body='' if body is None else json.dumps(body), content_type='application/json')

    def route(s, r):
        q = r.request
        if q.method == 'OPTIONS': return s.reply(r, 204)
        path = q.url[len(API):]; body = json.loads(q.post_data) if q.post_data else None
        s.log.append((q.method, path, body))
        if s.mode == 'drop' or (q.method == 'GET' and s.get == 'drop'): return r.abort()
        if s.mode == 'hold' or (q.method == 'GET' and s.get == 'hold'): s.held.append((r, path, body)); return
        if isinstance(s.mode, int): return s.reply(r, s.mode, {'error': 'x'})
        code, out = s.act(q, path, body)
        if s.mode == 'lose' or (path == '/pair/claim' and s.claim == 'lose'): return r.abort()
        s.reply(r, code, out)

    def release(s):
        s.mode = s.get = 'ok'; held, s.held = s.held, []
        for r, path, body in held: s.reply(r, *s.act(r.request, path, body))

    def act(s, q, path, body):
        m = q.method
        if (m, path) == ('POST', '/save'): return 201, {'token': s.seed(body), 'rev': 1}
        if path == '/pair/claim':
            i = s.codes.pop(body['code'].upper().replace('-', '').replace(' ', ''), None)
            if not i: return 404, {'error': 'bad_code'}
            t = body['token']; s.tokens[t] = i
            return 200, {'token': t, **s.saves[i]}
        t = (q.headers.get('authorization') or '')[7:]; i = s.tokens.get(t)
        if i not in s.saves: return 401, {'error': 'unauthorized'}
        if m == 'GET': return 200, s.saves[i]
        if m == 'PUT':
            if str(s.saves[i]['rev']) != q.headers.get('if-match'): return 409, {'error': 'conflict', **s.saves[i]}
            s.saves[i] = {'rev': s.saves[i]['rev'] + 1, 'data': body}
            return 200, {'rev': s.saves[i]['rev']}
        if path == '/pair': s.codes['ABCDEFGH'] = i; return 201, {'code': 'ABCDEFGH', 'expires': 0}
        if path == '/save': del s.saves[i]; return 204, None
        del s.tokens[t]
        if i not in s.tokens.values(): del s.saves[i]
        return 204, None


with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    errs, bad, tests = [], [], []

    class Dev:
        """一台裝置：獨立的 localStorage"""
        def __init__(d, srv, init=None, store=None, size=(390, 844)):
            d.c = b.new_context(viewport={'width': size[0], 'height': size[1]}); d.g = d.c.new_page(); d.srv = srv
            d.g.on('pageerror', lambda x: errs.append(str(x)))
            d.g.route('**/three.min.js', lambda r: r.fulfill(path=THREE, content_type='text/javascript'))
            d.g.route(SITE, lambda r: r.fulfill(path=GAME_PATH, content_type='text/html'))
            d.g.route(API + '/**', srv.route)
            if init: d.g.add_init_script(init)
            d.g.goto(SITE); d.d('CFG.gfx=2;saveCfg();applyGfx();1')
            if store:
                for k, v in store.items(): d.g.evaluate('([k,v])=>localStorage.setItem(k,v)', [k, json.dumps(v)])
                d.g.reload()
            d.g.wait_for_timeout(250); d.d('__game.pause(true);1')

        def d(d, code): return json.loads(d.g.evaluate('c=>JSON.stringify(__game.dev(c)??null)', code))
        def until(d, code, ms=3000):
            for _ in range(ms // 50):
                if d.d(code): return
                d.g.wait_for_timeout(50)
            raise AssertionError('等不到：' + code + ' 狀態 ' + str(d.d('[cState,CL]')))
        def rest(d, ms=300): d.g.wait_for_timeout(ms)
        def play(d, extra=''): d.d("onTitle&&(closeAll(),onTitle=false,document.body.classList.remove('title'));S=freshRun(1,'std');started=true;startDay();S.money=1234;S.run.day=4;S.run.ev=[];" + extra + ';save();1')
        def hidden(d, v):
            d.g.evaluate("v=>{Object.defineProperty(document,'hidden',{value:v,configurable:true});document.dispatchEvent(new Event('visibilitychange'))}", v)
        def modal(d): return d.g.inner_text('#dlg') if d.g.locator('#dlg').evaluate("e=>e.style.display==='flex'") else ''
        def close(d): d.c.close()

    def linked(srv, init=None, **kw):
        """已連接、雲端與本機一致的裝置"""
        d = Dev(srv, init=init, **kw)
        d.play(); t = srv.seed(d.d('bundle()'))
        data = srv.cloud()['data']
        d.g.evaluate('([t,c])=>{localStorage.setItem("snow-diner-link-v1",JSON.stringify({token:t,rev:1,sent:[]}));localStorage.setItem("snow-diner-cloud-v1",JSON.stringify({synced:c,dirty:false,play:false}))}', [t, data['t']])
        d.g.evaluate("window.onbeforeunload=null"); d.g.reload(); d.g.wait_for_timeout(250); d.d('__game.pause(true);1')
        d.until("cState==='ok'"); d.d("CL.sig=sig(cloud);CL.dirty=CL.play=false;clearTimeout(pushT);pushT=0;1"); srv.log.clear(); d.d('lastPush=0;1')
        return d

    def test(fn): tests.append(fn); return fn

    @test
    def 未連接時零請求():
        s = Server(); d = Dev(s); d.play(); d.d('flushCloud();title();1'); d.hidden(True); d.hidden(False); d.rest(1800)
        assert s.log == [] and d.d('cState') == 'none', (s.log, d.d('cState'))
        assert '尚未開始' in d.d("$('syncS').textContent") or d.d("(showCloud(),$('syncS').textContent)") == '雲端同步：尚未開始'
        d.close()

    @test
    def 遊玩中存檔不上傳():
        s = Server(); d = linked(s); d.play(); s.log.clear()
        for i in range(5): d.d(f'lastPush=0;S.money={i};save();1')
        d.rest(1800); assert s.count('PUT') == 0 and d.d('CL.dirty') is True, s.log
        d.close()

    @test
    def 重要節點各上傳一次():
        s = Server(); d = linked(s)
        for name, code, phase in [
            ('打烊', 'S.run.earned=1e9;S.run.t=0;endDay()', 'cards'), ('失敗', 'S.run.earned=0;S.run.used=true;endDay()', 'over'),
            ('通關', "S.run.day=7;S.run.ev=['boss'];S.run.bossHp=0;S.run.earned=1e9;endDay()", 'over'), ('退休', 'retire()', 'over')]:
            d.play(); d.rest(100); s.log.clear(); d.d('lastPush=0;' + code + ';1'); d.until('!CL.dirty&&!pushing'); d.rest(200)
            assert s.count('PUT') == 1, (name, s.log); assert s.last()['run']['run']['phase'] == phase, (name, s.last()['run']['run']['phase'])
        d.close()

    @test
    def 回標題才上傳():
        s = Server(); d = linked(s); d.play(); s.log.clear(); d.d('lastPush=0;title();1'); d.until('!CL.dirty&&!pushing'); assert s.count('PUT') == 1
        d.d('lastPush=0;title();1'); d.rest(1800); assert s.count('PUT') == 1, s.log
        d.close()

    @test
    def 離開頁面先存檔再上傳():
        s = Server(); d = linked(s); d.play(); s.log.clear(); d.d('lastPush=Date.now();S.money=4321;1'); d.hidden(True); d.rest()
        assert s.count('PUT') == 1 and s.last()['run']['money'] == 4321, s.log
        d.close()

    @test
    def 上傳中又打烊會補傳():
        s = Server(); d = linked(s); d.play(); s.log.clear(); s.mode = 'hold'
        d.d('lastPush=0;flushCloud();1'); d.until('pushing'); d.rest(100); d.d('S.money=777;save();lastPush=0;flushCloud();1'); s.release()
        d.until('!pushing'); assert d.d('!!pushT') is True; d.d('clearTimeout(pushT);pushT=0;lastPush=0;queuePush(0);1'); d.until('!CL.dirty&&!pushing')
        assert s.count('PUT') == 2 and s.last()['run']['money'] == 777, s.log
        d.d('S.money=1;save();1'); s.mode = 'hold'; d.d('lastPush=0;flushCloud();1'); d.until('pushing'); d.rest(100); d.d('S.money=2;save();1'); s.release(); d.until('!pushing')
        assert d.d('!pushT&&CL.dirty') is True
        d.close()

    @test
    def 重試間隔():
        s = Server(); d = linked(s); d.play(); s.mode = 'drop'
        d.d('window.__w=[];window.__st=window.setTimeout;window.setTimeout=(f,ms,...a)=>{if(ms>=30000){__w.push(ms/1000);return 0}return __st(f,ms,...a)};1')
        for _ in range(4): d.d('lastPush=0;pushT=0;push();1'); d.until("!pushing&&cState==='err'")
        assert d.d('__w') == [30, 120, 600, 600], d.d('__w')
        s.mode = 'ok'; d.d('lastPush=0;pushT=0;push();1'); d.until("cState==='ok'"); d.d('__w=[];S.money=5;save();1')
        s.mode = 'drop'; d.d('push();1'); d.until("cState==='err'"); assert d.d('__w') == [30], d.d('__w')
        s.mode = 413; d.d('__w=[];push();1'); d.rest(); assert d.d('__w') == [], d.d('__w')
        s.mode = 'ok'; d.d('lastPush=0;flushCloud();1'); d.until("cState==='ok'&&!CL.dirty")
        d.close()

    @test
    def 啟動時斷線():
        s = Server(); d = linked(s); s.mode = 'drop'; d.g.reload(); d.g.wait_for_timeout(300); d.d('__game.pause(true);1')
        d.until("cState==='err'"); d.d('title();1'); assert d.d('cState') == 'err'
        s.mode = 'ok'; d.hidden(True); d.d('cloudLink.refresh(true);1'); d.until("cState==='ok'")
        d.close()

    @test
    def 回應遺失後重開不誤報衝突():
        s = Server(); d = linked(s); d.play(); s.mode = 'lose'; d.d('lastPush=0;push();1'); d.until("cState==='err'")
        d.d('S.money=99;save();1'); s.mode = 'ok'; d.g.reload(); d.g.wait_for_timeout(300); d.d('__game.pause(true);1'); d.until("cState==='ok'&&!CL.dirty")
        assert d.modal() == '' and s.cloud()['data']['run']['money'] == 99, (d.modal(), s.cloud()['data']['run']['money'])
        d.close()

    @test
    def 真正衝突會詢問():
        s = Server(); d = linked(s); d.play(); other = d.d('bundle()'); other['t'] += 5; other['run']['money'] = 50; s.saves['s1'] = {'rev': 2, 'data': other}
        d.d('S.money=60;save();lastPush=0;flushCloud();1'); d.until("cState==='conflict'"); assert d.d('S.money') == 60 and d.modal() == ''
        d.d('title();1'); assert '兩邊的進度不同' in d.modal(); assert s.cloud()['data']['run']['money'] == 50
        d.g.locator('#dlg button', has_text='用這台裝置').click(); d.until("cState==='ok'&&!CL.dirty"); assert s.cloud()['data']['run']['money'] == 60
        d.close()

    # ---- 同步視窗 ----
    def panel(d): d.d("$('syncBtn').onclick();1"); d.rest(100)
    def shown(d): return [i for i in ('cloudStart', 'pairIn', 'pairGo', 'pairNew', 'pairOut', 'cloudUnlink', 'cloudDelete') if d.g.locator('#' + i).is_visible()]
    def prog(d): return d.g.evaluate("['snow-diner-v1','snow-diner-run-v2','snow-diner-meta-v1'].map(k=>localStorage.getItem(k))")
    def join(d, code='abcd-efgh'): panel(d); d.g.fill('#pairIn', code); d.g.click('#pairGo')

    @test
    def 開始同步():
        s = Server(); d = Dev(s); d.play(); panel(d); assert shown(d) == ['cloudStart', 'pairIn', 'pairGo'], shown(d)
        d.d('S.money=888;1'); s.mode = 'hold'; d.g.evaluate("for(let i=0;i<3;i++)document.getElementById('cloudStart').click()"); d.rest(200); s.release()
        d.until("cState==='ok'"); d.rest(1700)
        assert s.count('POST') == 1 and s.count('PUT') == 0 and s.cloud()['data']['run']['money'] == 888, s.log
        assert d.d('CL.dirty') is False and d.modal() == '' and shown(d) == ['pairNew', 'cloudUnlink', 'cloudDelete'], (d.d('CL'), shown(d))
        assert '存檔碼' in d.g.inner_text('#sync') and '無法救回' in d.g.inner_text('#sync')
        d.close()

    @test
    def 開始同步失敗可重試():
        s = Server(); s.mode = 'drop'; d = Dev(s); d.play(); panel(d); d.g.click('#cloudStart'); d.rest()
        assert '連線失敗，請稍後再試' in d.g.inner_text('#sync') and d.d('[cState,CL.dirty,CL.play]') == ['none', True, True]
        s.mode = 'ok'; d.g.click('#cloudStart'); d.until("cState==='ok'"); d.close()

    @test
    def 新裝置配對():
        s = Server(); a = linked(s); panel(a); a.g.click('#pairNew'); a.rest(); assert 'ABCD-EFGH' in a.g.inner_text('#pairOut') and '10 分鐘' in a.g.inner_text('#sync')
        d = Dev(s); join(d); d.until("cState==='ok'&&onTitle"); d.rest(200)
        assert d.d('read(RKEY).money') == 1234 and '兩邊的進度不同' not in d.modal() and d.g.locator('#sync').is_hidden()
        a.close(); d.close()

    @test
    def 兩邊都有進度會詢問並合併解鎖():
        for side, money in [('用雲端', 1234), ('用這台裝置', 55)]:
            s = Server(); a = linked(s); s.codes['ABCDEFGH'] = 's1'; s.saves['s1']['data']['meta'].update(lv=5, best=10)
            d = Dev(s); d.play('META.lv=2;META.best=99;S.money=55;saveMeta()'); join(d); d.until("cState==='conflict'")
            assert '兩邊的進度不同' in d.modal(); d.g.locator('#dlg button', has_text=side).click(); d.until("cState==='ok'&&!CL.dirty&&!pushing", 6000)
            assert d.d('[read(RKEY).money,META.lv,META.best]') == [money, 5, 99] and s.cloud()['data']['meta']['lv'] == 5 and s.cloud()['data']['meta']['best'] == 99, (side, d.d('[read(RKEY).money,META.lv,META.best]'))
            a.close(); d.close()

    @test
    def 曾清除進度的裝置配對():
        for local, cloud in [(9e12, 5), (5, 9e12)]:
            s = Server(); a = linked(s); s.codes['ABCDEFGH'] = 's1'; s.saves['s1']['data']['meta'].update(lv=6, era=cloud, ach={}, col={'combo': 2})
            d = Dev(s, store={'snow-diner-meta-v1': {'lv': 1, 'best': 0, 'era': local, 'st': {}, 'ach': {}, 'col': {'solo': 1}}})
            join(d); d.until("cState==='ok'&&onTitle"); d.until('!CL.dirty&&!pushing', 6000)
            assert d.d('[META.lv,META.col,META.era]') == [6, {'solo': 1, 'combo': 2}, cloud], (local, d.d('[META.lv,META.col,META.era]'))
            m = s.cloud()['data']['meta']; assert m['lv'] == 6 and m['col'] == {'solo': 1, 'combo': 2} and m['era'] == cloud, m
            a.close(); d.close()

    @test
    def 配對失敗不動本機():
        s = Server(); d = Dev(s); d.play(); join(d, 'zzzz'); d.rest(); assert '配對碼錯誤或已過期' in d.g.inner_text('#sync')
        old = prog(d)
        for mode, text in [('drop', '連線失敗，請稍後再試'), (429, '試太多次了，請稍後再試'), (409, '連接的裝置太多，請先解除一台')]:
            s.mode = mode; d.g.click('#pairGo'); d.rest(); assert text in d.g.inner_text('#sync'), (mode, d.g.inner_text('#sync'))
        assert prog(d) == old and d.d('cState') == 'none' and d.g.evaluate("localStorage.getItem('snow-diner-link-v1')") is None
        d.close()

    @test
    def 遊玩中收到別台進度():
        s = Server(); d = linked(s); d.play('S.money=70'); d.d('lastPush=0;flushCloud();1'); d.until('!CL.dirty&&!pushing')
        o = json.loads(json.dumps(s.saves['s1']['data'])); o['t'] += 9; o['run']['money'] = 5; o['run']['run']['day'] = 6; s.saves['s1'] = {'rev': 9, 'data': o}
        d.d('S.money=71;save();cloudLink.refresh(true);1'); d.until("cState==='conflict'"); assert d.d('[S.money,S.run.day,onTitle]') == [71, 4, False]
        d.d('title();1'); assert '兩邊的進度不同' in d.modal(); d.close()

    @test
    def 解除連接():
        s = Server(); d = linked(s); d.play(); old = prog(d); panel(d); d.g.click('#cloudUnlink'); d.rest(100); d.g.screenshot(path=SHOTS + 'cloudconfirm.png')
        assert s.count('DELETE', '/device') == 0 and '再按一次確認' in d.g.inner_text('#cloudUnlink'); d.g.click('#cloudUnlink'); d.until("cState==='none'")
        assert d.g.evaluate("localStorage.getItem('snow-diner-link-v1')") is None and prog(d) == old and s.saves == {} and shown(d)[0] == 'cloudStart'
        d.close()

    @test
    def 刪除雲端存檔():
        s = Server(); a = linked(s); s.codes['ABCDEFGH'] = 's1'; d = Dev(s); join(d); d.until("cState==='ok'&&onTitle"); old = prog(d)
        panel(a); a.g.click('#cloudDelete'); a.d("closeAll();1"); panel(a); assert a.g.inner_text('#cloudDelete') == '刪除雲端存檔'
        a.g.click('#cloudDelete'); a.g.click('#cloudDelete'); a.until("cState==='none'"); assert s.saves == {}
        d.d('cloudLink.refresh(true);1'); d.until("cState==='none'"); assert prog(d) == old and '雲端存檔已不存在' in d.g.inner_text('#toast')
        a.close(); d.close()

    @test
    def Claude版隱藏新按鈕():
        s = Server(); d = Dev(s, init="window.claude={use:async n=>n==='user'?{id:async()=>'u'}:{doc:()=>({set:async()=>{},onSnapshot:f=>f({exists:false})})}}"); panel(d)
        assert shown(d) == [] and d.d('cState') == 'ok' and s.log == [] and '無法救回' not in d.g.inner_text('#sync'); d.close()

    @test
    def 畫面與英文():
        import re
        for i, (w, h) in enumerate([(390, 844), (1280, 640), (1920, 1080)]):
            s = Server(); d = linked(s, size=(w, h))
            for lang in ('zh', 'en'):
                d.d(f"setLang('{lang}');1")
                for st in ('on', 'off'):
                    if st == 'on':
                        panel(d); d.g.click('#pairNew'); d.rest(200)
                    else: d.d("detachCloud();$('syncBtn').onclick();1"); d.rest(100)
                    t = d.g.inner_text('#sync')
                    if lang == 'en': assert not re.search('[\u4e00-\u9fff]', t), t
                    box = d.g.locator('#sync > div').evaluate('e=>[e.scrollWidth-e.clientWidth,e.getBoundingClientRect().top,innerHeight-e.getBoundingClientRect().bottom,getComputedStyle(e).overflowY]')
                    assert box[0] <= 1 and box[1] >= 0 and box[2] >= 0, (w, lang, st, box)
                    d.g.screenshot(path=SHOTS + f'cloud{i}{lang}{st}.png')
                d.d('attachCloud();1'); d.until("cState==='ok'||cState==='conflict'"); d.d('closeAll();1')
            d.close()

    # ---- 審查後補的情境：不可悄悄蓋掉另一台的進度 ----
    def money(s): return s.cloud()['data']['run']['money']

    @test
    def 審查_配對後下載失敗不蓋掉雲端():
        s = Server(); a = linked(s); s.codes['ABCDEFGH'] = 's1'; d = Dev(s); d.play('S.money=5'); s.get = 'drop'; join(d); d.until("cState==='err'")
        d.play('S.money=6'); d.d('lastPush=0;flushCloud();1'); d.until("cState==='conflict'"); assert money(s) == 1234 and d.d('S.money') == 6
        d.d('title();1'); assert '兩邊的進度不同' in d.modal(); a.close(); d.close()

    @test
    def 審查_配對後下載途中離開頁面():
        s = Server(); a = linked(s); s.codes['ABCDEFGH'] = 's1'; d = Dev(s); d.play('S.money=5'); s.get = 'hold'; join(d); d.rest(200)
        d.hidden(True); d.rest(); assert money(s) == 1234, s.log; a.close(); d.close()

    @test
    def 審查_衝突未處理就重開並離開():
        s = Server(); d = linked(s); d.play(); o = json.loads(json.dumps(s.saves['s1']['data'])); o['t'] += 9; o['run']['money'] = 2000; s.saves['s1'] = {'rev': 5, 'data': o}
        d.d('S.money=7;save();cloudLink.refresh(true);1'); d.until("cState==='conflict'"); s.get = 'hold'; d.g.reload(); d.g.wait_for_timeout(300)
        d.hidden(True); d.rest(); assert money(s) == 2000, s.log; d.close()

    @test
    def 審查_另一台時鐘較慢():
        s = Server(); d = linked(s); d.play(); o = json.loads(json.dumps(s.saves['s1']['data'])); o['t'] -= 600000; o['run']['money'] = 2000; s.saves['s1'] = {'rev': 2, 'data': o}
        for i in range(2): d.d(f'S.money={i};save();clearTimeout(pushT);pushT=0;lastPush=0;flushCloud();1'); d.rest(400)
        assert money(s) == 2000 and d.d('cState') == 'conflict', (money(s), d.d('cState')); d.close()

    @test
    def 審查_沒有新進度時也要提醒():
        s = Server(); d = linked(s); d.play(); d.d('lastPush=0;flushCloud();1'); d.until('!CL.dirty&&!pushing')
        o = json.loads(json.dumps(s.saves['s1']['data'])); o['t'] += 9; o['run']['money'] = 2000; s.saves['s1'] = {'rev': 9, 'data': o}
        d.d('cloudLink.refresh(true);1'); d.until("cState==='conflict'"); assert '雲端有另一份進度' in d.g.inner_text('#toast'); d.close()

    @test
    def 審查_關掉分頁後在另一台玩():
        for newer in (False, True):
            s = Server(); d = linked(s); d.play('S.money=100'); s.mode = 'lose'; d.d('lastPush=0;1'); d.hidden(True); d.rest(); s.mode = 'ok'
            assert money(s) == 100; s.codes['ABCDEFGH'] = 's1'; e = Dev(s); join(e); e.until("cState==='ok'&&onTitle"); e.rest(200)
            for m in (2221, 2222): e.play(f'S.money={m}'); e.d('clearTimeout(pushT);pushT=0;lastPush=0;flushCloud();1'); e.until('!CL.dirty&&!pushing')
            if newer: d.d('S.money=101;save();1')
            d.g.reload(); d.g.wait_for_timeout(300); d.until("cState==='ok'||cState==='conflict'"); d.rest(200)
            if newer: assert '兩邊的進度不同' in d.modal() and d.d('read(RKEY).money') == 101
            else: assert d.modal() == '' and d.d('read(RKEY).money') == 2222, (d.modal(), d.d('read(RKEY).money'))
            assert money(s) == 2222; d.close(); e.close()

    @test
    def 審查_上傳途中解除連接():
        s = Server(); d = linked(s); d.play(); s.mode = 'hold'; d.d('lastPush=0;flushCloud();1'); d.until('pushing'); d.rest(100); d.d('detachCloud();1'); s.release(); d.rest()
        assert d.d('[cState,pushing,cloud]') == ['none', False, None], d.d('[cState,pushing,cloud]'); d.close()

    @test
    def 審查_詢問視窗開著又有更新():
        for side in ('用雲端', '用這台裝置'):
            s = Server(); d = linked(s); d.play('S.money=60'); o = json.loads(json.dumps(s.saves['s1']['data']))
            for r, m in ((5, 50), (6, 51)):
                o = json.loads(json.dumps(o)); o['t'] += 9; o['run']['money'] = m; s.saves['s1'] = {'rev': r, 'data': o}
                d.d('cloudLink.refresh(true);1'); d.until(f'cloud&&cloud.run.money==={m}'); d.d('onTitle||title();1')
            d.g.locator('#dlg button', has_text=side).click(); d.rest(200); assert '兩邊的進度不同' in d.modal() and money(s) == 51
            d.g.locator('#dlg button', has_text=side).click(); d.until("cState==='ok'&&!CL.dirty"); assert money(s) == (51 if side == '用雲端' else 60) == d.d('read(RKEY).money'); d.close()

    @test
    def 小修_領取的回應遺失():
        s = Server(); a = linked(s); s.codes['ABCDEFGH'] = 's1'; s.claim = 'lose'; d = Dev(s); join(d); d.until("cState==='ok'&&onTitle"); d.rest(200)
        assert d.d('read(RKEY).money') == 1234 and len(s.tokens) == 2; d.close()
        s.codes['ABCDEFGH'] = 's1'; s.get = 'drop'; d = Dev(s); join(d); d.rest(); assert '連線失敗，請稍後再試' in d.g.inner_text('#sync') and d.d('cState') == 'none'
        s.get = s.claim = 'ok'; d.g.click('#pairGo'); d.until("cState==='ok'&&onTitle"); assert len(s.tokens) == 3, s.tokens; a.close(); d.close()

    @test
    def 小修_未上傳時不顯示已同步():
        s = Server(); d = linked(s); text = "$('syncS').textContent"; mark = "$('cloudT').textContent"
        assert '已同步' in d.d(text) and '已同步' in d.d(mark)
        d.play(); assert '有新進度' in d.d(text) and '已同步' not in d.d(mark), d.d(text)
        panel(d); assert '有新進度' in d.g.inner_text('#syncS'); d.d("setLang('en');showCloud();1"); assert 'uploads' in d.g.inner_text('#syncS'); d.d("setLang('zh');1")
        d.d('lastPush=0;flushCloud();1'); d.until('!CL.dirty&&!pushing'); assert '已同步' in d.d(text) and '已同步' in d.d(mark); d.close()

    # ---- 執行 ----
    for t in tests:
        if ONLY not in t.__name__: continue
        try: t(); print('通過', t.__name__, flush=True)
        except Exception as e:
            bad.append(t.__name__); print('失敗', t.__name__, str(e)[:300] or traceback.format_exc()[-300:], flush=True)
            for c in b.contexts: c.close()
    print('失敗項目', bad); assert not bad
    print(errs)
