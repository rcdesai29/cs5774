/*
 * RecPickup - CS 5774 Project 3
 * Search results, Join buttons, the comment form, and (Project 4B) the
 * PocketBase-backed pages: list, detail, post/edit, sign in. Loaded on every page.
 */
(function ($) {
  'use strict';

  // ----- Search results (search.html) -----

  // Only this phrase returns results
  var SEARCH_KEYPHRASE = 'tennis';

  // Fake results for the keyphrase
  var TENNIS_GAMES = [
    { sport: 'Tennis', time: 'Wed, Sep 30, 5:00–6:30 pm', court: 'Tennis Court 1, Tennis Center', joined: 4, max: 4 },
    { sport: 'Tennis', time: 'Thu, Oct 1, 7:00–8:30 pm', court: 'Tennis Court 3, Tennis Center', joined: 3, max: 4 },
    { sport: 'Tennis', time: 'Fri, Oct 2, 6:00–7:30 pm', court: 'Tennis Court 2, Tennis Center', joined: 1, max: 4 },
    { sport: 'Tennis', time: 'Sun, Oct 4, 9:00–10:30 am', court: 'Tennis Court 3, Tennis Center', joined: 2, max: 4 }
  ];

  // Builds a game row with the same markup as the rows on list.html
  function buildGameRow(game) {
    var isFull = game.joined >= game.max;
    var $button = $('<button>', {
      type: 'button',
      'class': 'btn game-action',
      text: isFull ? 'Full' : 'Join'
    });

    if (isFull) {
      $button.prop('disabled', true);
    } else {
      $button.addClass('join-btn');
    }

    return $('<li>', { 'class': 'game' }).append(
      $('<div>', { 'class': 'game-info' }).append(
        $('<p>', { 'class': 'game-sport', text: game.sport }),
        $('<h3>', { 'class': 'game-time' }).append(
          $('<a>', { href: game.id ? 'detail.html?id=' + encodeURIComponent(game.id) : 'detail.html', text: game.time })
        ),
        $('<p>', { 'class': 'game-court', text: game.court })
      ),
      $('<p>', { 'class': 'game-count', text: game.joined + ' of ' + game.max + ' joined' }),
      $button
    );
  }

  // Shows the no-results box. User input is only ever set as text.
  function showNoResults($section, message) {
    var $box = $('<div>', { 'class': 'panel-box no-results', role: 'status' }).append(
      $('<p>', { text: message }),
      $('<p>', { 'class': 'hint' }).append(
        // fixed text only here
        'Try searching for “' + SEARCH_KEYPHRASE + '”, or ',
        $('<a>', { href: 'list.html', text: 'browse all games' }),
        '.'
      )
    );
    $section.append($box);
  }

  // Reads ?q= from the URL and shows the results or a message
  function initSearchResults() {
    var $results = $('#search-results');
    if (!$results.length) {
      return; // not on search.html
    }

    var rawQuery = (new URLSearchParams(window.location.search).get('q') || '').trim();
    var query = rawQuery.toLowerCase();
    var $note = $('#results-note');

    // put the search back in the header box
    $('#header-search').val(rawQuery);

    switch (query) {
      case SEARCH_KEYPHRASE:
        TENNIS_GAMES.forEach(function (game) {
          $results.append(buildGameRow(game));
        });
        $note.text(TENNIS_GAMES.length + ' tennis games, soonest first');
        break;
      case '':
        $note.text('0 games');
        showNoResults($('.search-results'), 'Enter a search term to find games.');
        break;
      default:
        $note.text('0 games');
        showNoResults($('.search-results'), 'No games match “' + rawQuery + '”.');
    }
  }

  // ----- Join buttons (list.html, search.html) -----

  // One click handler on the list handles every Join button, even rows added later
  function initJoinButtons() {
    // Firefox can keep a button disabled after a reload, so start them enabled
    $('.join-btn').prop('disabled', false);

    $('.game-list').on('click', '.join-btn', function () {
      var $button = $(this);

      // go up to the game row, then down to its count
      var $game = $button.closest('.game');
      var $count = $game.find('.game-count');

      var match = $count.text().match(/(\d+) of (\d+)/);
      if (!match) {
        return;
      }
      var joined = parseInt(match[1], 10) + 1;
      var max = parseInt(match[2], 10);

      // update the count and the button
      $count.text(joined + ' of ' + max + ' joined');
      $button.text('Joined').prop('disabled', true).removeClass('join-btn');

      // add the "You're in" line under the row
      var $status = $('<p>', { 'class': 'joined-status', role: 'status' }).append(
        'You\'re in. ',
        $('<a>', { href: 'home-signed-in.html', text: 'See your games' })
      );
      $game.append($status);
    });
  }

  // ----- Comment form (detail.html) -----

  // signed-in user in this prototype
  var CURRENT_USER = 'Maya';

  // Adds the comment to the list and resets the text box. Empty comments are ignored.
  function initCommentForm() {
    var $form = $('.comment-form');
    if (!$form.length) {
      return; // not on detail.html
    }

    $form.on('submit', function (event) {
      event.preventDefault(); // no server, so stay on this page

      var $input = $('#comment-text');
      var text = String($input.val()).trim();
      if (text === '') {
        $input.trigger('focus');
        return;
      }

      // same markup as the existing comments
      var $comment = $('<li>', { 'class': 'comment' }).append(
        $('<p>', { 'class': 'comment-author', text: CURRENT_USER + ' ' }).append(
          $('<time>', { datetime: new Date().toISOString(), text: 'Just now' })
        ),
        $('<p>', { text: text })
      );
      $('.comment-list').append($comment);

      // clear the box for the next comment
      $input.val('').attr('placeholder', 'Add another comment').trigger('focus');
    });
  }

  // ----- PocketBase (Project 4B) -----

  var PB_URL = 'http://127.0.0.1:8090';
  var AUTH_KEY = 'recpickup_auth';
  var PLAYER_LIMITS = { Basketball: 10, Soccer: 22, Tennis: 4 };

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

  // Sends a request to PocketBase. If it fails, the error message is safe to show on the page.
  function pb(method, path, body) {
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
      throw new Error('Could not reach PocketBase at ' + PB_URL + '. Make sure it is running, then reload.');
    }).then(function (res) {
      // PocketBase rejects every request that carries an expired token, even public ones
      if (res.status === 401 && auth) {
        setAuth(null);
        if (method === 'GET') {
          return pb(method, path, body);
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

  function gameRow(record) {
    return buildGameRow({
      id: record.id,
      sport: record.sport,
      time: record.date + ', ' + record.time,
      court: record.court,
      joined: record.joined,
      max: record.max_players
    });
  }

  function showError($status, err) {
    $status.text(err.message).addClass('is-error').prop('hidden', false);
  }

  // Header: Sign in / Sign out, and hide the Post links when nobody is signed in
  function initAuthHeader() {
    var auth = getAuth();
    var $account = $('.account-link');
    if (auth) {
      $account.text('Sign out').attr('href', 'list.html').on('click', function (event) {
        event.preventDefault();
        setAuth(null);
        window.location.href = 'list.html';
      });
    } else {
      $account.text('Sign in').attr('href', 'login.html');
      $('a[href="add.html"]').each(function () {
        var $link = $(this);
        ($link.parent('li').length ? $link.parent() : $link).prop('hidden', true);
      });
    }
  }

  function initLogin() {
    var $form = $('#login-form');
    if (!$form.length) {
      return;
    }
    var $error = $('#login-error');
    if (getAuth()) {
      $('#login-status').text('You are signed in as ' + getAuth().record.email + '.').prop('hidden', false);
    }
    $form.on('submit', function (event) {
      event.preventDefault();
      $error.text('');
      var $button = $form.find('[type=submit]').prop('disabled', true).text('Signing in…');
      pb('POST', '/collections/users/auth-with-password', {
        identity: String($('#login-email').val()).trim(),
        password: String($('#login-password').val())
      }).then(function (auth) {
        setAuth(auth);
        window.location.href = 'list.html';
      }).catch(function (err) {
        $error.text(err.status === 400 ? 'Wrong email or password.' : err.message);
        $button.prop('disabled', false).text('Sign in');
      });
    });
  }

  function initGameList() {
    var $list = $('#game-list');
    if (!$list.length) {
      return;
    }
    var $status = $('#list-status');
    pb('GET', '/collections/games/records?perPage=200&sort=created').then(function (data) {
      $list.empty().append(data.items.map(gameRow));
      $('#list-note').text(data.items.length + (data.items.length === 1 ? ' game' : ' games'));
      if (data.items.length) {
        $status.prop('hidden', true);
      } else {
        $status.text('No games yet.');
      }
    }).catch(function (err) {
      $('#list-note').text('');
      showError($status, err);
    });
  }

  function initGameDetail() {
    var $detail = $('#game-detail');
    if (!$detail.length) {
      return;
    }
    var $status = $('#detail-status');
    var id = new URLSearchParams(window.location.search).get('id');
    if (!id) {
      // the home and search pages still link here without an id
      window.location.replace('list.html');
      return;
    }
    pb('GET', '/collections/games/records/' + encodeURIComponent(id)).then(function (game) {
      document.title = game.sport + ', ' + game.date + ' | RecPickup';
      $('#detail-sport').text(game.sport);
      $('#detail-time').text(game.date + ', ' + game.time);
      $('#detail-court').text(game.court);
      $('#detail-count').text(game.joined + ' of ' + game.max_players + ' joined');
      $('#detail-needed').text('Needs ' + game.min_players + ' to play');
      $('#detail-notes').text(game.notes || 'No notes.');
      $('#court-panel').prop('hidden', game.sport !== 'Tennis'); // the court photo and caption are tennis-only

      var auth = getAuth();
      if (auth && auth.record.id === game.owner) {
        $('#edit-link').attr('href', 'add.html?id=' + encodeURIComponent(game.id));
        $('#owner-controls').prop('hidden', false);
        $('#delete-btn').on('click', function () {
          if (!window.confirm('Delete this game? This cannot be undone.')) {
            return;
          }
          var $button = $(this).prop('disabled', true);
          pb('DELETE', '/collections/games/records/' + encodeURIComponent(game.id)).then(function () {
            window.location.href = 'list.html';
          }).catch(function (err) {
            $button.prop('disabled', false);
            showError($status, err);
          });
        });
      }
      $status.prop('hidden', true);
      $detail.add('#detail-body').prop('hidden', false);
    }).catch(function (err) {
      showError($status, err.status === 404 ? new Error('That game does not exist. It may have been deleted.') : err);
    });
  }

  // add.html posts a new game, or edits one when the URL has ?id=
  function initGameForm() {
    var $form = $('#game-form');
    if (!$form.length) {
      return;
    }
    var $status = $('#form-status');
    var $error = $('#form-error');
    var id = new URLSearchParams(window.location.search).get('id');
    var auth = getAuth();

    if (!auth) {
      $form.add('#form-required-hint').prop('hidden', true);
      $status.empty().append('You need to ', $('<a>', { href: 'login.html', text: 'sign in' }), ' to post or edit a game.').prop('hidden', false);
      return;
    }

    // keep the player inputs' max in step with the chosen sport
    function applyLimits() {
      var sport = $form.find('[name=sport]:checked').val();
      var limit = PLAYER_LIMITS[sport] || 22;
      $('#min-players, #max-players, #joined-count').attr('max', limit);
      $('#players-hint').text('Minimum can\'t be more than maximum. ' + sport + ' allows 2 to ' + limit + '.');
    }
    $form.on('change', '[name=sport]', applyLimits);
    applyLimits();

    function selectOption($select, value) {
      if (!$select.find('option').filter(function () { return $(this).val() === value; }).length) {
        $select.append($('<option>', { text: value }));
      }
      $select.val(value);
    }

    if (id) {
      $('#form-heading').text('Edit game');
      $('#submit-btn').text('Save changes');
      $('#cancel-link').attr('href', 'detail.html?id=' + encodeURIComponent(id));
      $form.prop('hidden', true);
      $status.text('Loading game…').prop('hidden', false);
      pb('GET', '/collections/games/records/' + encodeURIComponent(id)).then(function (game) {
        if (game.owner !== auth.record.id) {
          throw new Error('Only the person who posted this game can edit it.');
        }
        $form.find('[name=sport]').val([game.sport]);
        selectOption($('#game-date'), game.date);
        selectOption($('#game-court'), game.court);
        var $slot = $form.find('[name=slot]').filter(function () { return this.value === game.time; });
        if (!$slot.length) {
          // the game's time isn't one of the fixed slots, so offer it as its own choice
          $slot = $('<input>', { type: 'radio', id: 'slot-current', name: 'slot', value: game.time });
          $('.slot-grid').prepend($('<div>', { 'class': 'slot' }).append(
            $slot,
            $('<label>', { 'for': 'slot-current' }).append(
              $('<span>', { 'class': 'slot-time', text: game.time }), ' ',
              $('<span>', { 'class': 'slot-status', text: 'Current' })
            )
          ));
        }
        $slot.prop('disabled', false).prop('checked', true);
        $('#min-players').val(game.min_players);
        $('#max-players').val(game.max_players);
        $('#joined-count').val(game.joined);
        $('#game-notes').val(game.notes);
        applyLimits();
        $status.prop('hidden', true);
        $form.prop('hidden', false);
      }).catch(function (err) {
        showError($status, err);
      });
    }

    $form.on('submit', function (event) {
      event.preventDefault();
      $error.text('');
      var data = {
        sport: $form.find('[name=sport]:checked').val(),
        date: $('#game-date').val(),
        court: $('#game-court').val(),
        time: $form.find('[name=slot]:checked').val(),
        min_players: parseInt($('#min-players').val(), 10),
        max_players: parseInt($('#max-players').val(), 10),
        joined: parseInt($('#joined-count').val(), 10) || 0,
        notes: String($('#game-notes').val()).trim()
      };
      var limit = PLAYER_LIMITS[data.sport] || 22;
      var problem = '';
      if (!data.sport) {
        problem = 'Choose a sport.';
      } else if (!data.date) {
        problem = 'Choose a date.';
      } else if (!data.court) {
        problem = 'Choose a court.';
      } else if (!data.time) {
        problem = 'Choose a time slot.';
      } else if (!(data.min_players >= 2 && data.max_players <= limit)) {
        // also catches empty boxes, since parseInt gives NaN
        problem = data.sport + ' allows 2 to ' + limit + ' players.';
      } else if (data.min_players > data.max_players) {
        problem = 'Minimum can\'t be more than maximum.';
      } else if (data.joined < 0 || data.joined > data.max_players) {
        problem = 'Already joined must be between 0 and the maximum.';
      }
      if (problem) {
        $error.text(problem);
        return;
      }

      var $button = $('#submit-btn').prop('disabled', true);
      var request;
      if (id) {
        request = pb('PATCH', '/collections/games/records/' + encodeURIComponent(id), data);
      } else {
        data.owner = auth.record.id;
        request = pb('POST', '/collections/games/records', data);
      }
      request.then(function (game) {
        window.location.href = 'detail.html?id=' + encodeURIComponent(game.id);
      }).catch(function (err) {
        $error.text(err.message);
        $button.prop('disabled', false);
      });
    });
  }

  $(function () {
    initSearchResults();
    initJoinButtons();
    initCommentForm();
    initAuthHeader();
    initLogin();
    initGameList();
    initGameDetail();
    initGameForm();
  });
}(jQuery));
