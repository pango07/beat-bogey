# TEST ONLY, never merge: every test, on an ordinary build in a folder of its own, the way npm test does it
mkdir -p /tmp/t && tar -cf - --exclude=./.next --exclude=./public/library --exclude=./.git --exclude=./public/sw.js . | tar -xf - -C /tmp/t && cd /tmp/t
for v in $(env | grep -oE '^(VERCEL|NEXT|NOW|TURBO)[A-Z_0-9]*'); do unset "$v"; done; unset COURSES
npm run ready >/tmp/r.log 2>&1; npx next build >/tmp/b.log 2>&1 || tail -20 /tmp/b.log
node --test --test-force-exit --test-reporter=tap $(ls test/*.test.ts | grep -v accounts) 2>&1 | grep -E '^not ok|^# (tests|pass|fail|skipped)|^  error:' ; echo TESTS DONE
