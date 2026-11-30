"""Checks the games API rules. Needs PocketBase running on 127.0.0.1:8090.
Usage: python3 rules_test.py creds.env   (set PB_API to test another server, e.g. http://127.0.0.1:8091/api)
Run it against a copy of pb_data: the join checks add a join and bump a game's count."""
import json, os, sys, urllib.request
env = dict(l.strip().split('=', 1) for l in open(sys.argv[1]) if '=' in l)
API = os.environ.get('PB_API', 'http://127.0.0.1:8090/api')
def call(method, path, body=None, token=None):
    req = urllib.request.Request(API + path, method=method, data=json.dumps(body).encode() if body is not None else None,
        headers={'Content-Type': 'application/json', **({'Authorization': token} if token else {})})
    try:
        r = urllib.request.urlopen(req); return r.status, (json.load(r) if r.status != 204 else None)
    except urllib.error.HTTPError as e:
        return e.code, None
OTHER = f'other{os.getpid()}@recpickup.test'  # fresh each run, so a crashed run can't block the next
su = call('POST', '/collections/_superusers/auth-with-password', {'identity': env['SU_EMAIL'], 'password': env['SU_PASS']})[1]['token']
_, other = call('POST', '/collections/users/records', {'email': OTHER, 'password': 'otherpass123', 'passwordConfirm': 'otherpass123'}, su)
otok = call('POST', '/collections/users/auth-with-password', {'identity': OTHER, 'password': 'otherpass123'})[1]['token']
ttok_r = call('POST', '/collections/users/auth-with-password', {'identity': env['TEST_EMAIL'], 'password': env['TEST_PASS']})[1]
ttok, tid = ttok_r['token'], ttok_r['record']['id']
game = next(g for g in call('GET', '/collections/games/records?perPage=200')[1]['items'] if g['owner'] == tid)  # one of the test user's games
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

# Joins: signed-in users join other people's games once, never their own or a full one
items = call('GET', '/collections/games/records?perPage=200')[1]['items']
open_game = next(g for g in items if g['owner'] != tid and g['joined'] < g['max_players'])
own_game = next(g for g in items if g['owner'] == tid and g['joined'] < g['max_players'])
full_game = next(g for g in items if g['owner'] != other['id'] and g['joined'] >= g['max_players'])
oid = other['id']
join = lambda gid, uid, tok: call('POST', '/collections/joins/records', {'game': gid, 'user': uid}, tok)[0]
checks += [
  ('anon join', join(open_game['id'], tid, None), {400, 403}),
  ('other joins as test user', join(open_game['id'], tid, otok), {400, 403}),
  ('owner joins own game', join(own_game['id'], tid, ttok), {400}),
  ('other joins full game', join(full_game['id'], oid, otok), {400}),
  ('other joins open game', join(open_game['id'], oid, otok), {200}),
  ('other joins it twice', join(open_game['id'], oid, otok), {400}),
  ('joined count went up by one', call('GET', f"/collections/games/records/{open_game['id']}")[1]['joined'] - open_game['joined'], {1}),
  ('other sees own join', call('GET', '/collections/joins/records', None, otok)[1]['totalItems'], {1}),
  ('test user cannot see other\'s join', call('GET', f"/collections/joins/records?filter=user='{oid}'", None, ttok)[1]['totalItems'], {0}),
  ('anon cannot see joins', call('GET', '/collections/joins/records')[1]['totalItems'], {0}),
]

# Leaving: only the player who joined can remove their join, and the count goes back down
my_join = (call('GET', '/collections/joins/records', None, otok)[1] or {}).get('items', [{'id': 'missing'}])[0]['id']
checks += [
  ('anon cannot remove a join', call('DELETE', f'/collections/joins/records/{my_join}')[0], {403, 404}),
  ('test user cannot remove other\'s join', call('DELETE', f'/collections/joins/records/{my_join}', None, ttok)[0], {403, 404}),
  ('other leaves the game', call('DELETE', f'/collections/joins/records/{my_join}', None, otok)[0], {204}),
  ('joined count back to start', call('GET', f"/collections/games/records/{open_game['id']}")[1]['joined'] - open_game['joined'], {0}),
  ('other can join again', join(open_game['id'], oid, otok), {200}),
]
call('DELETE', f"/collections/users/records/{other['id']}", None, su)
bad = [(n, c) for n, c, ok in checks if c not in ok]
for n, c, _ in checks: print(f'{n}: {c}')
assert not bad, bad
print('ALL RULE CHECKS PASS')
