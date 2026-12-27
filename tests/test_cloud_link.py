"""自架雲端同步：假伺服器依 server/src/api.js 的規格回應。整支只開一個瀏覽器，每項都有斷言。"""
from _env import GAME_PATH, THREE, SHOTS
import json, sys, traceback
from playwright.sync_api import sync_playwright
SITE, API = 'http://localhost:4173/', 'http://localhost:8787'
ONLY = sys.argv[1] if len(sys.argv) > 1 else ''


class Server:
    def __init__(s):
        s.saves, s.tokens, s.codes, s.log, s.held, s.mode, s.n = {}, {}, {}, [], [], 'ok', 0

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
        if s.mode == 'drop': return r.abort()
        if s.mode == 'hold': s.held.append((r, path, body)); return
        if isinstance(s.mode, int): return s.reply(r, s.mode, {'error': 'x'})
        code, out = s.act(q, path, body)
        if s.mode == 'lose': return r.abort()
        s.reply(r, code, out)

    def release(s):
        s.mode = 'ok'; held, s.held = s.held, []
        for r, path, body in held: s.reply(r, *s.act(r.request, path, body))

    def act(s, q, path, body):
        m = q.method
        if (m, path) == ('POST', '/save'): return 201, {'token': s.seed(body), 'rev': 1}
        if path == '/pair/claim':
            i = s.codes.pop(body['code'].upper().replace('-', '').replace(' ', ''), None)
            if not i: return 404, {'error': 'bad_code'}
            s.n += 1; t = f'tok{s.n}'; s.tokens[t] = i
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
            d.g.route(SITE + '**', lambda r: r.fulfill(path=GAME_PATH, content_type='text/html'))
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

    # ---- 執行 ----
    for t in tests:
        if ONLY not in t.__name__: continue
        try: t(); print('通過', t.__name__, flush=True)
        except Exception as e:
            bad.append(t.__name__); print('失敗', t.__name__, str(e)[:300] or traceback.format_exc()[-300:], flush=True)
            for c in b.contexts: c.close()
    print('失敗項目', bad); assert not bad
    print(errs)
