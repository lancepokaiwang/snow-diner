"""打烊後的「明天二選一」。"""
from _env import GAME, THREE, SHOTS, check
from playwright.sync_api import sync_playwright

ROAD = "[{ev:['fox'],rw:'card'},{ev:['jam'],rw:'rare'}]"
# 停在打烊選卡，還有一張可選
CLOSE = ("S=freshRun(%d,'std');leaveTitle();startDay();Object.assign(S.run,{phase:'cards',day:3,picks:1,rr:0,earned:3000,calm:2,"
         "seen:true,offer:[{id:'x01',r:0},{id:'x07',r:1},{id:'x08',r:2}],road:" + ROAD + "});S.money=5000;save();showCards();")

with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    pg = b.new_page(viewport={'width': 390, 'height': 844}, reduced_motion='reduce')
    e = []
    pg.on('pageerror', lambda x: e.append(str(x)))
    pg.route('**/three.min.js', lambda r: r.fulfill(path=THREE, content_type='text/javascript'))

    def load():
        pg.goto(GAME)
        pg.wait_for_timeout(900)
        pg.evaluate('c=>__game.dev(c)', '__game.pause(true);1')

    D = lambda c: pg.evaluate('c=>JSON.stringify(__game.dev(c))', f'(()=>{{{c}}})()')
    state = 'return [S.run.day,S.run.phase,S.run.ev,S.run.rw,S.run.road.length]'
    load()

    D(CLOSE % 1)
    t = pg.inner_text('#dlgIn')
    check('選卡時先列出兩個選項', ['雪狐偷湯' in t, '設備故障' in t, '多 1 張卡' in t], [True, True, True])
    check('選卡時還不能點選項', pg.locator('.road').count(), 0)
    pg.wait_for_timeout(200)
    pg.locator('.draw').first.click()
    pg.wait_for_selector('.road')
    check('選完卡片後出現兩個選項，天數不變', [pg.locator('.road').count(), int(D('return S.run.day'))], [2, 3])
    pg.wait_for_timeout(450)
    pg.locator('.road').nth(1).click()
    check('選第二個就開店', D(state), [4, 'play', ['jam'], 'rare', 0])

    # 減少動態效果時選卡沒有延遲，第二下會落在剛出現的選項上
    D(CLOSE % 1)
    pg.wait_for_timeout(200)
    box = pg.locator('.draw').nth(1).bounding_box()
    x, y = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
    pg.mouse.click(x, y)
    pg.wait_for_timeout(120)
    pg.mouse.click(x, y)
    check('連點最後一張卡，不會順便選了明天', D(state), [3, 'cards', [], '', 2])

    D(CLOSE % 1 + 'S.run.picks=0;showCards();')
    pg.wait_for_timeout(450)
    D('const b=document.querySelector(".road");b.click();b.click();')
    check('連點兩次只前進一天', D(state), [4, 'play', ['fox'], 'card', 0])

    D(CLOSE % 1 + 'S.run.picks=0;showCards();save();')
    load()
    pg.locator('#titleBtns button').first.click()
    pg.wait_for_selector('.road')
    check('重新整理後選項不變', D('return S.run.road'), [{'ev': ['fox'], 'rw': 'card'}, {'ev': ['jam'], 'rw': 'rare'}])

    D(CLOSE % 1 + "S.run.picks=0;for(const k of ['road','rw','nextRw','calm'])delete S.run[k];S.run.next=['storm'];save();")
    load()
    pg.locator('#titleBtns button').first.click()
    pg.get_by_text('開始第 4 天').click()
    check('舊存檔照原本的預報開店', D('return [S.run.day,S.run.ev,S.run.rw]'), [4, ['storm'], ''])
    D('S.run.target=100;S.run.earned=9999;S.run.done=true;S.run.picks=1;S.run.t=1;endDay();')
    check('舊存檔下一次打烊就有二選一', D('return S.run.road.length'), 2)

    D(CLOSE % 1 + 'S.run.picks=0;showCards();')
    cost = int(D('return preCost()'))
    pg.wait_for_timeout(450)
    pg.locator('#dlgIn button', has_text='花錢消災').click()
    check('花錢消災：沒有事件與獎勵，只扣一次', D(state + '.concat(5000-S.money)'), [4, 'play', [], '', 0, cost])
    D(CLOSE % 1 + "S.run.picks=0;S.run.road=[{ev:[],rw:''},{ev:['fox'],rw:'card'}];showCards();")
    check('可以選平穩時，不出現花錢消災', pg.locator('#dlgIn button', has_text='花錢消災').count(), 0)
    D(CLOSE % 1 + 'S.run.picks=0;S.money=0;showCards();')
    check('錢不夠時，不出現花錢消災', pg.locator('#dlgIn button', has_text='花錢消災').count(), 0)
    D(CLOSE % 1 + 'S.run.picks=0;S.run.day=8;showCards();')
    check('無盡營業可以見好就收', pg.locator('#dlgIn button', has_text='見好就收').count(), 1)

    END = "S=freshRun(2,'std');leaveTitle();startDay();Object.assign(S.run,{day:%d,rw:'%s',earned:99999,picks:%d,push:%d,done:true,t:0});S.run.target=%d;endDay();return [S.run.picks,S.run.od,S.run.road.length,S.run.next]"
    check('達標：多 1 張卡', D(END % (3, 'card', 1, 0, 100)), [2, 0, 2, []])
    check('達標：機率提高', D(END % (3, 'rare', 1, 0, 100)), [1, 1, 2, []])
    check('加碼失敗：獎勵一起失去', D((END % (3, 'card', 0, 1, 999999)).replace('done:true', 'done:false')), [0, 1, 2, []])
    check('隔天是魚王日就沒有二選一', D(END % (6, '', 1, 0, 100)), [1, 0, 0, ['boss']])
    check('達標提示的張數包含事件獎勵', D("S=freshRun(2,'std');leaveTitle();startDay();S.run.rw='card';S.run.picks=1;S.run.phase='choice';showChoice();return document.querySelector('#dlgIn p b').textContent"), '2 張')

    for lang in ('zh', 'en'):
        for w, h in ((390, 844), (1280, 640), (1920, 1080)):
            pg.set_viewport_size({'width': w, 'height': h})
            D(f"CFG.lang='{lang}';" + CLOSE % 5 + "S.run.picks=0;S.run.day=9;S.own.grill=true;S.run.road=[{ev:['fox','storm'],rw:'card'},{ev:['taste','jam'],rw:'rare'}];S.own.grill=true;$('toast').style.opacity=0;showCards();draw();")
            pg.wait_for_timeout(150)
            r = pg.evaluate("""() => { const d = document.querySelector('#dlg > div'), f = (e) => { const r = e.getBoundingClientRect();
              return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; };
              return [[...document.querySelectorAll('.road')].every(f), d.scrollWidth <= d.clientWidth + 1]; }""")
            check(f'{lang} {w}×{h} 選項完整、不橫捲', r, [True, True])
            if lang == 'en':
                check('英文沒有漏翻', pg.evaluate("/[\\u3400-\\u9fff]/.test(document.querySelector('#dlgIn').textContent)"), False)
            pg.screenshot(path=SHOTS + f'road-{lang}-{w}.png')
    print(e)
    assert not e, e
