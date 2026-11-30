/*
 * RecPickup - every PocketBase call goes through here (sign-in state, games, closures).
 * Errors thrown from these functions have messages that are safe to show on the page.
 */
(function (root) {
  'use strict';

  var PB_URL = 'http://127.0.0.1:8090';
  var AUTH_KEY = 'recpickup_auth';

  // The login token isn't refreshed. PocketBase tokens last 7 days, so after that you have to sign in again.
  function getAuth() {
    try {
      return JSON.parse(localStorage.getItem(AUTH_KEY)) || null;
    } catch (e) {
      return null;
    }
  }

  function setAuth(auth) {
    if (auth) {
      localStorage.setItem(AUTH_KEY, JSON.stringify({ token: auth.token, record: auth.record }));
    } else {
      localStorage.removeItem(AUTH_KEY);
    }
  }

  function request(method, path, body) {
    var auth = getAuth();
    var headers = { 'Content-Type': 'application/json' };
    if (auth) {
      headers.Authorization = auth.token;
    }
    return fetch(PB_URL + '/api' + path, {
      method: method,
      headers: headers,
      body: body ? JSON.stringify(body) : undefined
    }).catch(function () {
      throw new Error('Could not reach PocketBase at ' + PB_URL + '. Make sure it is running, then try again.');
    }).then(function (res) {
      // PocketBase rejects every request that carries an expired token, even public ones
      if (res.status === 401 && auth) {
        setAuth(null);
        if (method === 'GET') {
          return request(method, path, body);
        }
        throw new Error('Your sign-in expired. Please sign in again.');
      }
      if (res.status === 204) {
        return null;
      }
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok) {
          var err = new Error(data.message || ('PocketBase error ' + res.status));
          err.status = res.status;
          throw err;
        }
        return data;
      });
    });
  }

  function gamePath(id) {
    return '/collections/games/records' + (id ? '/' + encodeURIComponent(id) : '');
  }

  // Filter values are quoted for PocketBase's filter syntax
  function quote(value) {
    return '"' + String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';
  }

  // Games and staff closures on one date, as {court, start, end, kind, id, game} items for RecCourts.problemAt
  function dayItems(date) {
    var q = '?perPage=500&filter=' + encodeURIComponent('date=' + quote(date));
    return Promise.all([
      request('GET', gamePath() + q),
      request('GET', '/collections/closures/records' + q)
    ]).then(function (res) {
      var games = res[0].items.filter(function (g) { return g.end_min > g.start_min; }).map(function (g) {
        return { kind: 'game', id: g.id, court: g.court, start: g.start_min, end: g.end_min, game: g };
      });
      var closures = res[1].items.map(function (c) {
        return { kind: 'closure', id: c.id, court: c.court, start: c.start_min, end: c.end_min, reason: c.reason };
      });
      return games.concat(closures);
    });
  }

  root.RecPB = {
    url: PB_URL,
    getAuth: getAuth,
    setAuth: setAuth,
    signIn: function (email, password) {
      return request('POST', '/collections/users/auth-with-password', { identity: email, password: password }).then(function (auth) {
        setAuth(auth);
        return auth;
      });
    },
    listGames: function () { return request('GET', gamePath() + '?perPage=200&sort=created'); },
    getGame: function (id) { return request('GET', gamePath(id)); },
    createGame: function (data) { return request('POST', gamePath(), data); },
    updateGame: function (id, data) { return request('PATCH', gamePath(id), data); },
    deleteGame: function (id) { return request('DELETE', gamePath(id)); },
    // { gameId: joinId } for each game the signed-in user joined; the API only returns their own joins
    myJoinedIds: function () {
      if (!getAuth()) {
        return Promise.resolve({});
      }
      return request('GET', '/collections/joins/records?perPage=200&fields=id,game').then(function (res) {
        var ids = {};
        res.items.forEach(function (j) { ids[j.game] = j.id; });
        return ids;
      });
    },
    joinGame: function (gameId) {
      return request('POST', '/collections/joins/records', { game: gameId, user: getAuth().record.id });
    },
    leaveGame: function (joinId) {
      return request('DELETE', '/collections/joins/records/' + encodeURIComponent(joinId));
    },
    dayItems: dayItems
  };
}(this));
