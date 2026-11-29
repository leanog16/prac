"""Build helper: runs Python exercise jobs through the same harness the browser uses.

Reads a JSON list of jobs on stdin: {"code", "tests", "expected"?, "limit"?, "op"?}
and writes a JSON list of harness results to stdout.

Exercise code is run on purpose with bugs in it (starters, debug exercises), so
it can loop forever or grow without bound. The browser stops that with a worker
timeout; here every test gets a wall-clock limit and the process an address
space cap, so a runaway test fails instead of taking the machine down.
"""
import json
import os
import resource
import signal
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'site', 'engine'))
import harness  # noqa: E402

TEST_SECONDS = float(os.environ.get('PRAC_PY_TEST_SECONDS', '10'))
MEMORY_BYTES = int(os.environ.get('PRAC_PY_MEMORY_MB', '1536')) * 1024 * 1024


class Timeout(BaseException):
    """Raised inside a test that runs too long. A BaseException, so learner code
    with a bare `except Exception` can't swallow it and keep looping."""


def _alarm(signum, frame):
    raise Timeout('ran for more than %g s, so it was stopped (an infinite loop?)' % TEST_SECONDS)


def _bounded(fn):
    def wrapper(*args, **kwargs):
        signal.setitimer(signal.ITIMER_REAL, TEST_SECONDS)
        try:
            return fn(*args, **kwargs)
        finally:
            signal.setitimer(signal.ITIMER_REAL, 0)
    return wrapper


signal.signal(signal.SIGALRM, _alarm)
soft, hard = resource.getrlimit(resource.RLIMIT_AS)
if hard == resource.RLIM_INFINITY or hard > MEMORY_BYTES:
    resource.setrlimit(resource.RLIMIT_AS, (MEMORY_BYTES, hard))
# harness.run and harness.handle look these up as module globals at call time.
harness.run_one = _bounded(harness.run_one)
harness.run_script = _bounded(harness.run_script)

jobs = json.load(sys.stdin)
out = []
for job in jobs:
    try:
        out.append(json.loads(harness.handle(json.dumps(job))))
    except (Exception, Timeout) as e:  # a crash in the harness itself is a build problem
        out.append({'harness_error': '%s: %s' % (type(e).__name__, e)})
json.dump(out, sys.stdout)
