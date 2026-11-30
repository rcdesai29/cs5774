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
      if ($button.attr('data-game-id')) {
        joinFromRow($button, $button.attr('data-game-id'));
        return;
      }
      // below: the Project 3 mock rows on search.html, which aren't saved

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

  // ----- PocketBase pages (Project 4B, Project 5). All PocketBase calls go through js/pb.js. -----

  var getAuth = RecPB.getAuth;
  var PLAYER_LIMITS = RecCourts.PLAYER_LIMITS;

  // Replaces the Join button on games you posted or already joined
  function stateTag(text) {
    return $('<p>', { 'class': 'game-action game-state', text: text });
  }

  function joinButton(gameId) {
    return $('<button>', { type: 'button', 'class': 'btn game-action join-btn', text: 'Join', 'data-game-id': gameId });
  }

  function leaveRow(joinId) {
    return $('<p>', { 'class': 'leave-row' }).append(
      $('<button>', { type: 'button', 'class': 'leave-btn', text: 'Leave this game', 'data-join-id': joinId })
    );
  }

  // joinedIds: { gameId: joinId } from RecPB.myJoinedIds()
  function gameRow(record, joinedIds) {
    var $row = buildGameRow({
      id: record.id,
      sport: record.sport,
      time: record.date + ', ' + record.time,
      court: record.court,
      joined: record.joined,
      max: record.max_players
    });
    var auth = getAuth();
    var $action = $row.find('.game-action');
    if (auth && record.owner === auth.record.id) {
      $row.addClass('is-mine').find('.game-sport').append(' · ', $('<span>', { 'class': 'own-tag', text: 'Posted by you' }));
      $action.replaceWith(stateTag('Your game'));
    } else if (joinedIds && joinedIds[record.id]) {
      $row.addClass('is-joined').attr('data-game-id', record.id).append(leaveRow(joinedIds[record.id]));
      $action.replaceWith(stateTag('You\'re in'));
    } else {
      $action.attr('data-game-id', record.id);
    }
    return $row;
  }

  function loadGames() {
    return Promise.all([RecPB.listGames(), RecPB.myJoinedIds()]).then(function (res) {
      return { items: res[0].items, joined: res[1] };
    });
  }

  // Saves a Join from a PocketBase game row; signed-out users go to sign in first
  function joinFromRow($button, gameId) {
    if (!getAuth()) {
      window.location.href = 'login.html';
      return;
    }
    var $game = $button.closest('.game');
    $game.find('.join-error').remove();
    $button.prop('disabled', true).text('Joining…');
    RecPB.joinGame(gameId).then(function (join) {
      bumpCount($game, 1);
      $button.replaceWith(stateTag('You\'re in'));
      $game.addClass('is-joined').attr('data-game-id', gameId).append(leaveRow(join.id));
    }).catch(function (err) {
      $button.prop('disabled', false).text('Join');
      $game.append($('<p>', { 'class': 'join-error', role: 'alert', text: err.message }));
    });
  }

  function bumpCount($game, by) {
    var $count = $game.find('.game-count');
    var match = $count.text().match(/(\d+) of (\d+)/);
    if (match) {
      $count.text((parseInt(match[1], 10) + by) + ' of ' + match[2] + ' joined');
    }
  }

  // Leave a joined game: the row goes back to a Join button (or off the profile's joined list)
  function initLeaveButtons() {
    $('.game-list').on('click', '.leave-btn', function () {
      var $button = $(this);
      var $game = $button.closest('.game');
      $game.find('.join-error').remove();
      $button.prop('disabled', true).text('Leaving…');
      RecPB.leaveGame($button.attr('data-join-id')).then(function () {
        var $joinedList = $game.closest('#joined-games');
        if ($joinedList.length) {
          $game.remove();
          if (!$joinedList.children().length) {
            $('#joined-games-status').empty().append('You haven\'t joined any games yet. ', $('<a>', { href: 'list.html', text: 'Browse games' }), '.').prop('hidden', false);
          }
          return;
        }
        bumpCount($game, -1);
        $game.removeClass('is-joined').find('.leave-row').remove();
        $game.find('.game-state').replaceWith(joinButton($game.attr('data-game-id')));
      }).catch(function (err) {
        $button.prop('disabled', false).text('Leave this game');
        $game.append($('<p>', { 'class': 'join-error', role: 'alert', text: err.message }));
      });
    });
  }

  function dayOrder(g) {
    return RecCourts.DAYS.indexOf(g.date) * 1440 + (g.start_min || 0);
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
        RecPB.setAuth(null);
        window.location.href = 'list.html';
      });
    } else {
      $account.text('Sign in').attr('href', 'login.html');
    }
    if (!RecStudy.baseline) {
      $('a[href="add.html"]').attr('href', 'schedule.html'); // Post opens the drag-to-schedule grid
    }
    if (!auth) {
      $('a[href="add.html"], a[href="schedule.html"]').each(function () {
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
      RecPB.signIn(String($('#login-email').val()).trim(), String($('#login-password').val())).then(function () {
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
    // Filters submit to this page as ?sport=&date=&court=&open=1 and are applied here
    var params = new URLSearchParams(window.location.search);
    var filter = { sport: params.get('sport') || '', date: params.get('date') || '', court: params.get('court') || '', open: params.get('open') === '1' };
    $('#filter-date').append(RecCourts.DAYS.map(function (d) { return $('<option>', { text: d }); }));
    $('#filter-sport').val(filter.sport);
    $('#filter-date').val(filter.date);
    $('#filter-court').val(filter.court);
    $('#filter-open').prop('checked', filter.open);
    $('.filters form').on('reset', function () {
      window.location.href = 'list.html'; // Clear filters shows every game again
    });
    var filtered = filter.sport || filter.date || filter.court || filter.open;
    loadGames().then(function (data) {
      var games = data.items.filter(function (g) {
        return (!filter.sport || g.sport === filter.sport) && (!filter.date || g.date === filter.date) &&
          (!filter.court || g.court === filter.court) && (!filter.open || g.joined < g.max_players);
      }).sort(function (a, b) { return dayOrder(a) - dayOrder(b); });
      $list.empty().append(games.map(function (g) { return gameRow(g, data.joined); }));
      $('#list-note').text(games.length + (games.length === 1 ? ' game' : ' games') + (filtered ? (games.length === 1 ? ' matches' : ' match') + ' your filters' : ''));
      if (games.length) {
        $status.prop('hidden', true);
      } else {
        $status.text(filtered ? 'No games match these filters. Try Clear filters.' : 'No games yet.');
      }
    }).catch(function (err) {
      $('#list-note').text('');
      showError($status, err);
    });
  }

  // Profile (home-signed-in.html): games the signed-in user posted and games they joined
  function initMyGames() {
    var $posted = $('#my-games');
    var $joined = $('#joined-games');
    if (!$posted.length) {
      return;
    }
    var $postedStatus = $('#my-games-status');
    var $joinedStatus = $('#joined-games-status');
    var auth = getAuth();
    if (!auth) {
      [$postedStatus, $joinedStatus].forEach(function ($s) {
        $s.empty().append($('<a>', { href: 'login.html', text: 'Sign in' }), ' to see your games.');
      });
      return;
    }
    var fill = function ($list, $status, games, joinedIds, emptyMessage) {
      games.sort(function (a, b) { return dayOrder(a) - dayOrder(b); });
      $list.empty().append(games.map(function (g) { return gameRow(g, joinedIds); }));
      if (games.length) {
        $status.prop('hidden', true);
      } else {
        $status.empty().append(emptyMessage);
      }
    };
    loadGames().then(function (data) {
      fill($posted, $postedStatus, data.items.filter(function (g) { return g.owner === auth.record.id; }), data.joined,
        ['You haven\'t posted any games yet. ', $('<a>', { href: $('a.btn-primary').attr('href'), text: 'Post a game' }), '.']);
      fill($joined, $joinedStatus, data.items.filter(function (g) { return data.joined[g.id]; }), data.joined,
        ['You haven\'t joined any games yet. ', $('<a>', { href: 'list.html', text: 'Browse games' }), '.']);
    }).catch(function (err) {
      showError($postedStatus, err);
      showError($joinedStatus, err);
    });
  }

  // Join or Leave on a game page for a game you didn't post
  function initDetailJoin(game, $detail) {
    var $join = $('#join-btn');
    var $state = $('#detail-state');
    var joinId = null;
    function render() {
      $detail.toggleClass('is-joined', !!joinId);
      $state.text('You\'re in').prop('hidden', !joinId);
      $join.text(joinId ? 'Leave this game' : 'Join game').toggleClass('btn-primary', !joinId).prop('hidden', false).prop('disabled', false);
    }
    function setCount(by) {
      game.joined += by;
      $('#detail-count').text(game.joined + ' of ' + game.max_players + ' joined');
    }
    $join.on('click', function () {
      if (!getAuth()) {
        window.location.href = 'login.html';
        return;
      }
      $('#detail-status').prop('hidden', true).removeClass('is-error');
      $join.prop('disabled', true).text(joinId ? 'Leaving…' : 'Joining…');
      var request = joinId ? RecPB.leaveGame(joinId).then(function () { joinId = null; setCount(-1); })
        : RecPB.joinGame(game.id).then(function (join) { joinId = join.id; setCount(1); });
      request.then(render, function (err) {
        render();
        showError($('#detail-status'), err);
      });
    });
    RecPB.myJoinedIds().then(function (ids) {
      joinId = ids[game.id] || null;
      render();
    }, render);
  }

  // add.html sends ?saved=posted or ?saved=changed after a save; shown once, then dropped from the URL
  function showSavedNote() {
    var params = new URLSearchParams(window.location.search);
    var text = { posted: 'Game posted.', changed: 'Changes saved.' }[params.get('saved')];
    if (!text) {
      return;
    }
    $('#detail-saved').text(text).prop('hidden', false);
    params.delete('saved');
    history.replaceState(null, '', '?' + params.toString());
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
    RecPB.getGame(id).then(function (game) {
      document.title = game.sport + ', ' + game.date + ' | RecPickup';
      $('#detail-sport').text(game.sport);
      $('#detail-time').text(game.date + ', ' + game.time);
      $('#detail-court').text(game.court);
      $('#detail-count').text(game.joined + ' of ' + game.max_players + ' joined');
      $('#detail-needed').text('Needs ' + game.min_players + ' to play');
      $('#detail-notes').text(game.notes || 'No notes.');
      $('#court-panel').prop('hidden', game.sport !== 'Tennis'); // the court photo and caption are tennis-only

      var auth = getAuth();
      var isMine = auth && auth.record.id === game.owner;
      $detail.toggleClass('is-mine', !!isMine);
      if (isMine) {
        $('#detail-state').text('Your game').prop('hidden', false);
        // each study condition gets one way to change a game: the grid's Move, or the form's Edit
        if (RecStudy.baseline || !(game.end_min > game.start_min)) {
          $('#edit-link').attr('href', 'add.html?id=' + encodeURIComponent(game.id));
        } else {
          $('#edit-link').prop('hidden', true);
          $('#move-link').attr('href', 'schedule.html?' + $.param({ sport: game.sport, date: game.date, move: game.id })).prop('hidden', false);
        }
        $('#owner-controls').prop('hidden', false);
        $('#delete-btn').on('click', function () {
          if (!window.confirm('Delete this game? This cannot be undone.')) {
            return;
          }
          var $button = $(this).prop('disabled', true);
          RecPB.deleteGame(game.id).then(function () {
            window.location.href = 'list.html';
          }).catch(function (err) {
            $button.prop('disabled', false);
            showError($status, err);
          });
        });
      } else {
        initDetailJoin(game, $detail);
      }
      showSavedNote();
      $status.prop('hidden', true);
      $detail.add('#detail-body').prop('hidden', false);
    }).catch(function (err) {
      showError($status, err.status === 404 ? new Error('That game does not exist. It may have been deleted.') : err);
    });
  }

  // add.html posts a new game, or edits one when the URL has ?id=. This is the study's baseline:
  // it lists one court's times at a time, with booked and closed slots disabled.
  function initGameForm() {
    var $form = $('#game-form');
    if (!$form.length) {
      return;
    }
    var C = RecCourts;
    var $status = $('#form-status');
    var $error = $('#form-error');
    var $date = $('#game-date');
    var $court = $('#game-court');
    var $length = $('#game-length');
    var $slots = $('.slot-grid');
    var $slotHint = $('#slot-hint');
    var id = new URLSearchParams(window.location.search).get('id');
    var auth = getAuth();
    var original = null; // the game being edited
    var dayCache = {};

    if (!auth) {
      $form.add('#form-required-hint').prop('hidden', true);
      $status.empty().append('You need to ', $('<a>', { href: 'login.html', text: 'sign in' }), ' to post or edit a game.').prop('hidden', false);
      return;
    }

    $date.append(C.DAYS.map(function (d) { return $('<option>', { text: d }); }));
    $length.append(C.LENGTHS.map(function (m) { return $('<option>', { value: m, text: (m / 60) + (m === 60 ? ' hour' : ' hours') }); }));

    function sport() {
      return $form.find('[name=sport]:checked').val();
    }

    function length() {
      return parseInt($length.val(), 10);
    }

    // keep the player inputs' max and the court list in step with the chosen sport
    function applySport() {
      var limit = PLAYER_LIMITS[sport()] || 22;
      $('#min-players, #max-players, #joined-count').attr('max', limit);
      $('#players-hint').text('Minimum can\'t be more than maximum. ' + sport() + ' allows 2 to ' + limit + '.');
      var current = $court.val();
      $court.find('option:not(:first)').remove();
      $court.append(C.COURTS[sport()].map(function (c) { return $('<option>', { text: c }); }));
      $court.val(C.COURTS[sport()].indexOf(current) >= 0 ? current : '');
    }

    // Lists every start time for the chosen date, court and length. Taken ones are disabled.
    function renderSlots() {
      var date = $date.val();
      var court = $court.val();
      var picked = parseInt($form.find('[name=slot]:checked').val(), 10);
      $slots.empty();
      if (!date || !court) {
        $slotHint.text('Choose a date and a court to see open times.');
        return;
      }
      $slotHint.text('Loading open times for ' + C.shortCourt(court) + '…');
      var load = dayCache[date] || (dayCache[date] = RecPB.dayItems(date));
      load.then(function (items) {
        if (date !== $date.val() || court !== $court.val()) {
          return; // the choice changed while loading
        }
        var len = length();
        var unchanged = original && original.date === date && original.court === court && original.end_min - original.start_min === len;
        C.startTimes(date, len).forEach(function (start) {
          var problem = C.problemAt(items, date, court, start, len, id);
          var isCurrent = unchanged && start === original.start_min;
          var label = isCurrent ? (problem ? 'Current, court now closed' : 'Current') : !problem ? 'Open' : /closed/.test(problem) ? 'Closed by staff' : 'Booked';
          var inputId = 'slot-' + start;
          $slots.append($('<div>', { 'class': 'slot' }).append(
            $('<input>', { type: 'radio', id: inputId, name: 'slot', value: start, 'aria-describedby': 'slot-hint' })
              .prop('disabled', !!problem && !isCurrent).prop('checked', start === picked && (!problem || isCurrent)),
            $('<label>', { 'for': inputId }).append(
              $('<span>', { 'class': 'slot-time', text: C.fmtRange(start, start + len) }), ' ',
              $('<span>', { 'class': 'slot-status' + (label === 'Closed by staff' ? ' is-closed' : ''), text: label })
            )
          ));
        });
        $slotHint.text('Times for ' + C.shortCourt(court) + ' on ' + date + '. Booked and closed slots can\'t be picked.');
      }).catch(function (err) {
        delete dayCache[date];
        $slotHint.empty().append($('<span>', { 'class': 'form-error-inline', text: err.message + ' ' }),
          $('<button>', { type: 'button', 'class': 'btn', text: 'Try again' }).on('click', renderSlots));
      });
    }

    $form.on('change', '[name=sport]', function () {
      applySport();
      // same starting counts as the grid's dialog, so both study conditions post the same game
      $('#min-players').val(C.PLAYER_DEFAULTS[sport()][0]);
      $('#max-players').val(C.PLAYER_DEFAULTS[sport()][1]);
      renderSlots();
    });
    $date.add($court).add($length).on('change', renderSlots);
    applySport();
    renderSlots();

    function selectOption($select, value, text) {
      if (!$select.find('option').filter(function () { return $(this).val() === String(value); }).length) {
        $select.append($('<option>', { value: value, text: text || value }));
      }
      $select.val(String(value));
    }

    if (id) {
      document.title = 'Edit game | RecPickup';
      $('#form-heading').text('Edit game');
      $('#submit-btn').text('Save changes');
      $('#cancel-link').attr('href', 'detail.html?id=' + encodeURIComponent(id));
      $form.prop('hidden', true);
      $status.text('Loading game…').prop('hidden', false);
      RecPB.getGame(id).then(function (game) {
        if (game.owner !== auth.record.id) {
          throw new Error('Only the person who posted this game can edit it.');
        }
        original = game;
        $form.find('[name=sport]').val([game.sport]);
        applySport();
        selectOption($date, game.date);
        selectOption($court, game.court);
        var len = game.end_min - game.start_min;
        if (len > 0) {
          selectOption($length, len, (len / 60) + ' hours');
        }
        $slots.append($('<input>', { type: 'radio', name: 'slot', value: game.start_min, checked: true, hidden: true })); // so renderSlots keeps it picked
        renderSlots();
        $('#min-players').val(game.min_players);
        $('#max-players').val(game.max_players);
        $('#joined-count').val(game.joined);
        $('#game-notes').val(game.notes);
        $status.prop('hidden', true);
        $form.prop('hidden', false);
      }).catch(function (err) {
        showError($status, err);
      });
    }

    $form.on('submit', function (event) {
      event.preventDefault();
      $error.text('');
      var start = parseInt($form.find('[name=slot]:checked').val(), 10);
      var data = {
        sport: sport(),
        date: $date.val(),
        court: $court.val(),
        start_min: start,
        end_min: start + length(),
        time: start >= 0 ? C.fmtRange(start, start + length()) : '',
        min_players: parseInt($('#min-players').val(), 10),
        max_players: parseInt($('#max-players').val(), 10),
        joined: parseInt($('#joined-count').val(), 10) || 0,
        notes: String($('#game-notes').val()).trim()
      };
      var problem = '';
      if (!data.sport) {
        problem = 'Choose a sport.';
      } else if (!data.date) {
        problem = 'Choose a date.';
      } else if (!data.court) {
        problem = 'Choose a court.';
      } else if (isNaN(start)) {
        problem = 'Choose a time slot.';
      } else {
        problem = C.playerProblem(data.sport, data.min_players, data.max_players, data.joined);
      }
      if (problem) {
        $error.text(problem);
        RecStudy.error();
        return;
      }

      var $button = $('#submit-btn').prop('disabled', true).text(id ? 'Saving…' : 'Posting…');
      var request;
      if (id) {
        request = RecPB.updateGame(id, data);
      } else {
        data.owner = auth.record.id;
        request = RecPB.createGame(data);
      }
      request.then(function (game) {
        RecStudy.saved(game.sport + ', ' + game.date + ', ' + game.court + ', ' + game.time);
        window.location.href = 'detail.html?' + $.param({ id: game.id, saved: id ? 'changed' : 'posted' });
      }).catch(function (err) {
        $error.text(err.message);
        RecStudy.error();
        $button.prop('disabled', false).text(id ? 'Save changes' : 'Post game');
        delete dayCache[data.date]; // someone may have just taken the slot
        renderSlots();
      });
    });
  }

  $(function () {
    RecStudy.init($);
    initSearchResults();
    initJoinButtons();
    initLeaveButtons();
    initAuthHeader();
    initLogin();
    initGameList();
    initMyGames();
    initGameDetail();
    initGameForm();
  });
}(jQuery));
