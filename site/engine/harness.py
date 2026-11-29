"""prac Python harness: runs learner code against test snippets.

Shared by the browser (Pyodide, in engine/pyworker.js) and the build
(tools/pyrun.py), so expected values and grading always agree.

A test is a snippet whose last line is an expression; its value is the
test's result. Each test runs on a fresh copy of the learner's code, so one
test can't leak state into the next.
"""
import ast
import contextlib
import io
import json
import math
import sys
import time
import traceback

MAX_REPR = 4000
MAX_OUT = 4000


def _short(s, n):
    return s if len(s) <= n else s[:n] + '… (%d more characters)' % (len(s) - n)


def _eq(a, b):
    if isinstance(a, float) or isinstance(b, float):
        try:
            return math.isclose(float(a), float(b), rel_tol=1e-6, abs_tol=1e-9)
        except (TypeError, ValueError):
            return False
    if isinstance(a, (list, tuple)) and isinstance(b, (list, tuple)):
        return type(a) is type(b) and len(a) == len(b) and all(_eq(x, y) for x, y in zip(a, b))
    if isinstance(a, dict) and isinstance(b, dict):
        return a.keys() == b.keys() and all(_eq(a[k], b[k]) for k in a)
    try:
        return bool(a == b)
    except Exception:
        return False


def _user_line(tb, filename):
    for frame in reversed(traceback.extract_tb(tb)):
        if frame.filename == filename:
            return frame.lineno
    return None


def _error(e, tb):
    kind = type(e).__name__
    line = getattr(e, 'lineno', None) if isinstance(e, SyntaxError) else _user_line(tb, '<your code>')
    msg = str(e)
    if isinstance(e, SyntaxError):
        msg = e.msg
    return {'type': kind, 'message': _short(msg, 400), 'line': line,
            'where': 'code' if line else 'test'}


def _split(snippet):
    """Returns (statements, final expression or None) for a test snippet."""
    tree = ast.parse(snippet, '<test>', 'exec')
    if tree.body and isinstance(tree.body[-1], ast.Expr):
        last = ast.Expression(tree.body.pop().value)
        return compile(tree, '<test>', 'exec'), compile(last, '<test>', 'eval')
    return compile(tree, '<test>', 'exec'), None


def run_one(code_obj, snippet, limit):
    ns = {'__name__': '__main__'}
    out = io.StringIO()
    res = {'ok': None, 'stdout': '', 'value': None, 'error': None, 'ms': 0}
    start = time.perf_counter()
    try:
        with contextlib.redirect_stdout(out):
            exec(code_obj, ns)
            body, last = _split(snippet)
            exec(body, ns)
            value = eval(last, ns) if last is not None else None
        res['value'] = value
    except BaseException as e:  # noqa: BLE001 - learners can raise anything
        if isinstance(e, KeyboardInterrupt):
            raise
        res['error'] = _error(e, e.__traceback__)
    res['ms'] = round((time.perf_counter() - start) * 1000, 1)
    res['stdout'] = _short(out.getvalue(), MAX_OUT)
    if limit and res['ms'] > limit * 1000 and not res['error']:
        res['error'] = {'type': 'TooSlow', 'message': 'took %.2f s; the limit is %g s' % (res['ms'] / 1000, limit),
                        'line': None, 'where': 'test'}
    return res


def run(code, tests, expected=None, limit=None):
    """tests: list of snippets. expected: list of repr strings, or None to just report values."""
    try:
        code_obj = compile(code, '<your code>', 'exec')
    except SyntaxError as e:
        err = _error(e, None)
        return {'compile_error': err, 'results': []}
    results = []
    for i, snippet in enumerate(tests):
        r = run_one(code_obj, snippet, limit)
        value = r.pop('value')
        r['repr'] = _short(repr(value), MAX_REPR)
        if expected is not None and not r['error']:
            try:
                want = eval(expected[i], {'__builtins__': {}, 'inf': math.inf, 'nan': math.nan})
            except Exception:
                want = expected[i]
            r['ok'] = _eq(value, want)
        elif r['error']:
            r['ok'] = False
        results.append(r)
    return {'compile_error': None, 'results': results}


def run_script(code):
    """Runs a lesson snippet and returns its output, like `python3 file.py`."""
    out = io.StringIO()
    err = None
    try:
        code_obj = compile(code, '<your code>', 'exec')
        with contextlib.redirect_stdout(out):
            exec(code_obj, {'__name__': '__main__'})
    except BaseException as e:  # noqa: BLE001
        if isinstance(e, KeyboardInterrupt):
            raise
        err = _error(e, e.__traceback__)
    return {'stdout': _short(out.getvalue(), 20000), 'error': err}


def handle(request_json):
    req = json.loads(request_json)
    sys.setrecursionlimit(max(1000, int(req.get('recursion', 1000))))
    if req.get('op') == 'script':
        return json.dumps(run_script(req['code']))
    return json.dumps(run(req['code'], req['tests'], req.get('expected'), req.get('limit')))
