"""依序跑 test_*.py。判定失敗的條件：程式中斷，或最後一行的 JS 錯誤清單不是 []。
用 check() 印的數值會自動比對；其餘用 print 印的是給人看的，改動相關功能時請自己看一下。
用法：python3 tests/run_all.py [關鍵字]"""
import os, pathlib, subprocess, sys, time
here = pathlib.Path(__file__).resolve().parent
key = sys.argv[1] if len(sys.argv) > 1 else ''
bad = []
for f in sorted(here.glob('test_*.py')):
    if key not in f.name:
        continue
    t = time.time()
    try:
        r = subprocess.run([sys.executable, str(f)], cwd=here, capture_output=True, text=True, encoding='utf-8', timeout=400,
                           env={**os.environ, 'PYTHONUTF8': '1'})
        out, code = r.stdout.strip(), r.returncode
        err = r.stderr.strip()
    except subprocess.TimeoutExpired:
        out, code, err = '', 1, '逾時'
    last = out.splitlines()[-1] if out else ''
    ok = code == 0 and last.endswith('[]')
    print(f"{'通過' if ok else '失敗'}  {f.name}  {time.time() - t:.0f}s", flush=True)
    if not ok:
        bad.append(f.name)
        print('\n'.join((out + '\n' + err).splitlines()[-12:]))
print('失敗：' + '、'.join(bad) if bad else '全部通過')
sys.exit(bool(bad))
