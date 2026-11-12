"""Checks the games API rules. Needs PocketBase running on 127.0.0.1:8090.
Usage: python3 rules_test.py creds.env"""
import json, sys, urllib.request
env = dict(l.strip().split('=', 1) for l in open(sys.argv[1]) if '=' in l)
API = 'http://127.0.0.1:8090/api'
def call(method, path, body=None, token=None):
    req = urllib.request.Request(API + path, method=method, data=json.dumps(body).encode() if body is not None else None,
        headers={'Content-Type': 'application/json', **({'Authorization': token} if token else {})})
    try:
        r = urllib.request.urlopen(req); return r.status, (json.load(r) if r.status != 204 else None)
    except urllib.error.HTTPError as e:
        return e.code, None
su = call('POST', '/collections/_superusers/auth-with-password', {'identity': env['SU_EMAIL'], 'password': env['SU_PASS']})[1]['token']
_, other = call('POST', '/collections/users/records', {'email': 'other@recpickup.test', 'password': 'otherpass123', 'passwordConfirm': 'otherpass123'}, su)
otok = call('POST', '/collections/users/auth-with-password', {'identity': 'other@recpickup.test', 'password': 'otherpass123'})[1]['token']
ttok_r = call('POST', '/collections/users/auth-with-password', {'identity': env['TEST_EMAIL'], 'password': env['TEST_PASS']})[1]
ttok, tid = ttok_r['token'], ttok_r['record']['id']
game = call('GET', '/collections/games/records?perPage=1')[1]['items'][0]
gid = game['id']
body = {'sport': 'Tennis', 'date': 'x', 'time': 'x', 'court': 'x', 'min_players': 2, 'max_players': 4, 'owner': tid}
checks = [
  ('anon create', call('POST', '/collections/games/records', body)[0], {400, 403}),
  ('anon update', call('PATCH', f'/collections/games/records/{gid}', {'notes': 'hack'})[0], {404, 403}),
  ('anon delete', call('DELETE', f'/collections/games/records/{gid}')[0], {404, 403}),
  ('other create as test user', call('POST', '/collections/games/records', body, otok)[0], {400, 403}),
  ('other update', call('PATCH', f'/collections/games/records/{gid}', {'notes': 'hack'}, otok)[0], {404, 403}),
  ('other delete', call('DELETE', f'/collections/games/records/{gid}', None, otok)[0], {404, 403}),
  ('owner steals to other', call('PATCH', f'/collections/games/records/{gid}', {'owner': other['id']}, ttok)[0], {400, 403, 404}),
  # writes the same notes back, so the data does not change
  ('owner update', call('PATCH', f'/collections/games/records/{gid}', {'notes': game['notes']}, ttok)[0], {200}),
]
call('DELETE', f"/collections/users/records/{other['id']}", None, su)
bad = [(n, c) for n, c, ok in checks if c not in ok]
for n, c, _ in checks: print(f'{n}: {c}')
assert not bad, bad
print('ALL RULE CHECKS PASS')
