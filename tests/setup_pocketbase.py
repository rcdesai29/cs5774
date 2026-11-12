"""Builds pb_data from scratch: test user, games collection with its API rules, and 6 seed games.
Run once against an empty pb_data with a superuser already created. Usage: python3 setup_pocketbase.py creds.env"""
import json, sys, urllib.request
env = dict(l.strip().split('=', 1) for l in open(sys.argv[1]) if '=' in l)
API = 'http://127.0.0.1:8090/api'
def call(method, path, body=None, token=None):
    req = urllib.request.Request(API + path, method=method,
        data=json.dumps(body).encode() if body is not None else None,
        headers={'Content-Type': 'application/json', **({'Authorization': token} if token else {})})
    try:
        return json.load(urllib.request.urlopen(req))
    except urllib.error.HTTPError as e:
        sys.exit(f'{method} {path} -> {e.code} {e.read().decode()}')
tok = call('POST', '/collections/_superusers/auth-with-password', {'identity': env['SU_EMAIL'], 'password': env['SU_PASS']})['token']
users = call('GET', '/collections/users', token=tok)
user = call('POST', '/collections/users/records', {'email': env['TEST_EMAIL'], 'password': env['TEST_PASS'], 'passwordConfirm': env['TEST_PASS'], 'name': 'Test Player', 'verified': True}, tok)
owner_only = 'owner = @request.auth.id'
call('POST', '/collections', {
  'name': 'games', 'type': 'base',
  'listRule': '', 'viewRule': '',
  'createRule': '@request.auth.id != "" && @request.body.owner = @request.auth.id',
  'updateRule': owner_only + ' && (@request.body.owner:isset = false || @request.body.owner = @request.auth.id)',
  'deleteRule': owner_only,
  'fields': [
    {'name': 'sport', 'type': 'select', 'required': True, 'maxSelect': 1, 'values': ['Basketball', 'Soccer', 'Tennis']},
    {'name': 'date', 'type': 'text', 'required': True, 'max': 40},
    {'name': 'time', 'type': 'text', 'required': True, 'max': 40},
    {'name': 'court', 'type': 'text', 'required': True, 'max': 80},
    {'name': 'min_players', 'type': 'number', 'required': True, 'onlyInt': True, 'min': 2, 'max': 22},
    {'name': 'max_players', 'type': 'number', 'required': True, 'onlyInt': True, 'min': 2, 'max': 22},
    {'name': 'joined', 'type': 'number', 'onlyInt': True, 'min': 0, 'max': 22},
    {'name': 'notes', 'type': 'text', 'max': 2000},
    {'name': 'owner', 'type': 'relation', 'required': True, 'maxSelect': 1, 'collectionId': users['id']},
    {'name': 'created', 'type': 'autodate', 'onCreate': True, 'onUpdate': False},
    {'name': 'updated', 'type': 'autodate', 'onCreate': True, 'onUpdate': True},
  ]}, tok)
seed = [
  ('Basketball', 'Mon, Sep 28', '6:00–7:30 pm', 'Court 1, North Gym', 6, 10, 7, 'Full-court 5v5. Winners stay on.'),
  ('Soccer', 'Tue, Sep 29', '8:00–9:00 pm', 'Turf Field, Field House', 10, 14, 12, 'Bring a light and a dark shirt.'),
  ('Tennis', 'Wed, Sep 30', '5:00–6:30 pm', 'Tennis Court 1, Tennis Center', 2, 4, 4, 'Doubles, all levels.'),
  ('Basketball', 'Wed, Sep 30', '9:00–10:00 pm', 'Court 1, North Gym', 6, 10, 4, 'Half-court 3v3.'),
  ('Tennis', 'Thu, Oct 1', '7:00–8:30 pm', 'Tennis Court 3, Tennis Center', 4, 4, 3, "Casual doubles and beginners are welcome. Bring your own racket; I'll bring a new can of balls."),
  ('Soccer', 'Fri, Oct 2', '4:00–5:00 pm', 'Turf Field, Field House', 10, 14, 9, 'Small-sided, no slide tackles.'),
]
for s, d, t, c, mn, mx, j, n in seed:
    call('POST', '/collections/games/records', {'sport': s, 'date': d, 'time': t, 'court': c, 'min_players': mn, 'max_players': mx, 'joined': j, 'notes': n, 'owner': user['id']}, tok)
print('ok', len(call('GET', '/collections/games/records')['items']), 'games public')
