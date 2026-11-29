/*
 * RecPickup - drag-to-schedule (Project 5). schedule.html shows one sport and one day as a grid of
 * courts (columns) and half hours (rows). Drag the New game card, or one of your own games, onto it.
 * While dragging, start slots where the game fits get a dashed outline and the card snaps to the
 * slot under the pointer. Data comes from js/pb.js; the fit rules are in js/courts.js.
 */
(function ($) {
  'use strict';

  var $grid = $('#schedule-grid');
  if (!$grid.length) {
    return;
  }
  if (RecStudy.baseline) {
    window.location.replace('add.html'); // baseline condition: the form only
    return;
  }

  var C = RecCourts;
  var params = new URLSearchParams(window.location.search);
  var auth = RecPB.getAuth();
  var state = {
    sport: C.COURTS[params.get('sport')] ? params.get('sport') : 'Basketball',
    date: C.DAYS.indexOf(params.get('date')) >= 0 ? params.get('date') : C.DAYS[0],
    length: C.LENGTHS.indexOf(+params.get('length')) >= 0 ? +params.get('length') : 60,
    items: [],
    moveId: params.get('move') // set when arriving from a game's "Move on schedule" link
  };
  var drag = null; // the placement in progress, by pointer or keyboard
  var loadSeq = 0;

  var $status = $('#schedule-status');
  var $msg = $('#schedule-msg');
  var $live = $('#schedule-live');
  var $newCard = $('#new-card');
  var $date = $('#sched-date');
  var $length = $('#sched-length');

  // ----- feedback -----

  function say(text, kind, link) {
    $msg.removeClass('is-error is-success').addClass(kind ? 'is-' + kind : '').text(text);
    if (link) {
      $msg.append(' ', $('<a>', { href: link.href, text: link.text }));
    }
  }

  function courts() {
    return C.COURTS[state.sport];
  }

  function rows() {
    return C.startTimes(state.date, C.SLOT); // one row per half hour
  }

  function rowOf(start) {
    return (start - C.hoursFor(state.date).open) / C.SLOT;
  }

  function lengthText(min) {
    return (min / 60) + (min === 60 ? ' hour' : ' hours');
  }

  function place(court, start, length) {
    return C.shortCourt(court) + ', ' + C.fmtRange(start, start + length);
  }

  // keep sport, day and length in the URL so a reload shows the same grid
  function saveView() {
    var q = $.param({ sport: state.sport, date: state.date, length: state.length });
    window.history.replaceState(null, '', 'schedule.html?' + q);
  }

  // ----- loading and drawing -----

  function load() {
    var seq = ++loadSeq;
    $status.removeClass('is-error').text('Loading ' + state.sport.toLowerCase() + ' courts for ' + state.date + '…').prop('hidden', false);
    $grid.attr('aria-busy', 'true');
    return RecPB.dayItems(state.date).then(function (items) {
      if (seq !== loadSeq) {
        return; // a newer load started
      }
      state.items = items;
      $status.prop('hidden', true);
      $grid.attr('aria-busy', 'false').prop('hidden', false);
      render();
    }).catch(function (err) {
      if (seq !== loadSeq) {
        return;
      }
      $grid.prop('hidden', true);
      $status.addClass('is-error').text(err.message + ' ').append(
        $('<button>', { type: 'button', 'class': 'btn', text: 'Try again' }).on('click', load)
      );
    });
  }

  function gridPos($el, courtIdx, start, length) {
    return $el.css({
      gridColumn: String(courtIdx + 2),
      gridRow: (rowOf(start) + 2) + ' / span ' + (length / C.SLOT)
    });
  }

  function render() {
    var list = courts();
    var times = rows();
    $grid.empty().css('grid-template-columns', '4.25rem repeat(' + list.length + ', minmax(7.5rem, 1fr))');

    $grid.append($('<div>', { 'class': 'grid-corner' }));
    list.forEach(function (court, i) {
      $grid.append($('<div>', { 'class': 'grid-court', text: C.shortCourt(court), title: court }).css('grid-column', String(i + 2)));
    });
    times.forEach(function (t, r) {
      if (t % 60 === 0) {
        $grid.append($('<div>', { 'class': 'grid-time', text: C.fmtTime(t) }).css('grid-row', (r + 2) + ' / span 2'));
      }
      list.forEach(function (court, i) {
        $grid.append($('<div>', { 'class': 'cell' + (t % 60 === 0 ? ' cell-hour' : ''), 'data-court': i, 'data-start': t })
          .css({ gridColumn: String(i + 2), gridRow: String(r + 2) }));
      });
    });

    var closures = state.items.filter(function (it) { return it.kind === 'closure'; });
    state.items.forEach(function (it) {
      var i = list.indexOf(it.court);
      if (i < 0) {
        return;
      }
      var range = C.fmtRange(it.start, it.end);
      var $block;
      if (it.kind === 'closure') {
        $block = $('<div>', { 'class': 'block block-closed' }).append(
          $('<strong>', { text: 'Closed by staff' }), $('<span>', { text: range }), $('<span>', { text: it.reason || '' })
        );
      } else if (auth && it.game.owner === auth.record.id) {
        var closed = closures.some(function (c) { return c.court === it.court && c.start < it.end && c.end > it.start; });
        $block = $('<div>', {
          'class': 'block block-own' + (closed ? ' block-conflict' : ''),
          tabindex: 0,
          role: 'button',
          'data-id': it.id,
          'aria-label': 'Your game, ' + place(it.court, it.start, it.end - it.start) + (closed ? ', court now closed' : '') + '. Drag or press Enter to move it. Press O to open it.'
        }).append(
          $('<strong>', { text: closed ? 'Your game: court closed' : 'Your game' }),
          $('<span>', { text: range }),
          $('<span>', { text: it.game.joined + ' of ' + it.game.max_players + ' joined' })
        );
      } else {
        $block = $('<a>', { 'class': 'block block-booked', href: 'detail.html?id=' + encodeURIComponent(it.id) }).append(
          $('<strong>', { text: 'Booked' }), $('<span>', { text: range }),
          $('<span>', { text: it.game.joined + ' of ' + it.game.max_players + ' joined' })
        );
      }
      $grid.append(gridPos($block, i, it.start, it.end - it.start));
    });

    if (state.moveId) {
      var $target = $grid.find('.block-own[data-id="' + state.moveId + '"]');
      state.moveId = null;
      if ($target.length) {
        $target.addClass('is-highlight').trigger('focus');
        $target[0].scrollIntoView({ block: 'center' });
        say('Here is your game. Drag it to a slot with a dashed outline, or press Enter and use the arrow keys.');
      }
    }
  }

  function renderCard() {
    $newCard.find('.drag-card-sport').text('New ' + state.sport.toLowerCase() + ' game');
    $newCard.find('.drag-card-length').text(lengthText(state.length));
    $newCard.css('height', 'calc(' + (state.length / C.SLOT) + ' * var(--row-h))');
    $newCard.attr('aria-label', 'New ' + state.sport.toLowerCase() + ' game, ' + lengthText(state.length) + '. Drag onto the grid, or press Enter to place it with the arrow keys.');
    $newCard.toggleClass('is-disabled', !auth);
  }

  // ----- where a game fits -----

  function problem(courtIdx, start) {
    return C.problemAt(state.items, state.date, courts()[courtIdx], start, drag.length, drag.id);
  }

  function markFits() {
    $grid.find('.cell').each(function () {
      var fits = !problem(+this.getAttribute('data-court'), +this.getAttribute('data-start'));
      this.classList.toggle('can-start', fits);
    });
    $grid.addClass('is-dragging');
  }

  // keep the whole game inside opening hours, so the ghost never hangs off the grid
  function clampStart(start) {
    var hours = C.hoursFor(state.date);
    return Math.max(hours.open, Math.min(start, hours.close - drag.length));
  }

  // Draws the snapped card at a slot and says whether it fits there
  function showGhost(target) {
    drag.target = target;
    var $ghost = $grid.find('.ghost');
    if (!target) {
      $ghost.remove();
      return;
    }
    if (!$ghost.length) {
      $ghost = $('<div>', { 'class': 'ghost', 'aria-hidden': 'true' }).appendTo($grid);
    }
    var why = problem(target.court, target.start);
    var where = place(courts()[target.court], target.start, drag.length);
    gridPos($ghost, target.court, target.start, drag.length)
      .toggleClass('fits', !why).toggleClass('blocked', !!why)
      .empty().append($('<strong>', { text: why ? 'Can\'t place here' : where }), $('<span>', { text: why || 'Let go to place it' }));
    var spoken = where + '. ' + (why ? 'Can\'t place here. ' + why : 'Fits.');
    if (spoken !== drag.spoken) {
      drag.spoken = spoken;
      $live.text(spoken);
      if (drag.pointer) {
        say(why ? 'Can\'t place here: ' + why : 'Fits: ' + where + '. Let go to place it.', why ? 'error' : '');
      }
    }
  }

  function endDrag() {
    if (!drag) {
      return;
    }
    $grid.removeClass('is-dragging').find('.can-start').removeClass('can-start');
    $grid.find('.ghost').remove();
    $('.drag-avatar').remove();
    $(drag.source).removeClass('is-lifted');
    $(document).off('.drag');
    cancelAnimationFrame(drag.scrollFrame);
    drag = null;
  }

  // Called on drop (pointer up or Enter). Opens the details or move box, or explains why not.
  function drop() {
    var d = drag;
    if (!d.target) {
      say('Drop the card on the grid to place it.', 'error');
      endDrag();
      return;
    }
    var why = problem(d.target.court, d.target.start);
    if (why) {
      say('Can\'t place there: ' + why + ' Try a slot with a dashed outline.', 'error');
      $live.text('Not placed. ' + why);
      RecStudy.error();
      var source = d.source;
      endDrag();
      $(source).addClass('is-returning');
      setTimeout(function () { $(source).removeClass('is-returning'); }, 450);
      return;
    }
    // keep the ghost showing where it will go while the box is open
    $grid.removeClass('is-dragging').find('.can-start').removeClass('can-start');
    $('.drag-avatar').remove();
    $(document).off('.drag');
    cancelAnimationFrame(d.scrollFrame);
    $grid.find('.ghost').addClass('pending');
    say(''); // the box that opens now says what happens next
    var court = courts()[d.target.court];
    if (d.kind === 'new') {
      openGameDialog(court, d.target.start, d);
    } else {
      openMoveDialog(court, d.target.start, d);
    }
  }

  function canEdit() {
    if (!auth) {
      say('Sign in to post or move games.', 'error', { href: 'login.html', text: 'Sign in' });
      return false;
    }
    return true;
  }

  function newDrag(source, kind) {
    var id = kind === 'move' ? source.getAttribute('data-id') : null;
    var item = id && state.items.filter(function (it) { return it.id === id; })[0];
    return {
      source: source,
      kind: kind,
      id: id,
      item: item,
      length: item ? item.end - item.start : state.length,
      target: null
    };
  }

  // ----- pointer dragging (mouse, pen, touch) -----

  function cellAt(x, y) {
    var els = document.elementsFromPoint(x, y);
    for (var i = 0; i < els.length; i++) {
      if (els[i].classList.contains('cell')) {
        return els[i];
      }
    }
    return null;
  }

  function onPointerDown(event) {
    if (drag || event.button !== 0) {
      return;
    }
    var source = event.currentTarget;
    var kind = source === $newCard[0] ? 'new' : 'move';
    var rowH = $grid.find('.cell')[0] ? $grid.find('.cell')[0].getBoundingClientRect().height : 24;
    var rect = source.getBoundingClientRect();
    var start = { x: event.clientX, y: event.clientY };
    var pending = newDrag(source, kind);
    pending.pointer = true;
    pending.grabRow = Math.max(0, Math.min(pending.length / C.SLOT - 1, Math.floor((event.clientY - rect.top) / rowH)));
    pending.grabX = event.clientX - rect.left;
    pending.grabY = event.clientY - rect.top;
    pending.width = rect.width;
    pending.rowH = rowH;
    var started = false;

    function locate(x, y) {
      var cell = cellAt(x, y);
      var target = cell ? { court: +cell.getAttribute('data-court'), start: clampStart(+cell.getAttribute('data-start') - drag.grabRow * C.SLOT) } : null;
      $('.drag-avatar').prop('hidden', !!target).css({ left: x - drag.grabX, top: y - drag.grabY });
      showGhost(target);
    }

    // scroll the page while the pointer sits near the top or bottom edge
    function autoScroll() {
      if (!drag) {
        return;
      }
      var edge = 48;
      var dy = drag.lastY < edge ? -10 : drag.lastY > window.innerHeight - edge ? 10 : 0;
      if (dy) {
        window.scrollBy(0, dy);
        locate(drag.lastX, drag.lastY);
      }
      drag.scrollFrame = requestAnimationFrame(autoScroll);
    }

    $(document).on('pointermove.drag', function (e) {
      var ev = e.originalEvent;
      if (!started) {
        if (Math.abs(ev.clientX - start.x) + Math.abs(ev.clientY - start.y) < 6) {
          return; // still a click
        }
        if (!canEdit()) {
          $(document).off('.drag');
          return;
        }
        started = true;
        drag = pending;
        $(source).addClass('is-lifted');
        $('<div>', { 'class': 'drag-avatar' + (kind === 'move' ? ' block-own' : ''), 'aria-hidden': 'true' })
          .css({ width: drag.width, height: drag.length / C.SLOT * drag.rowH })
          .append($('<strong>', { text: kind === 'new' ? 'New ' + state.sport.toLowerCase() + ' game' : 'Your game' }), $('<span>', { text: lengthText(drag.length) }))
          .appendTo('body');
        markFits();
        say('Slots with a dashed outline fit a ' + lengthText(drag.length) + ' game.');
        drag.scrollFrame = requestAnimationFrame(autoScroll);
      }
      drag.lastX = ev.clientX;
      drag.lastY = ev.clientY;
      locate(ev.clientX, ev.clientY);
      ev.preventDefault();
    }).on('pointerup.drag', function (e) {
      if (!started) {
        $(document).off('.drag');
        if (kind === 'move') {
          window.location.href = 'detail.html?id=' + encodeURIComponent(pending.id); // a plain click opens the game
        } else if (canEdit()) {
          say('Drag the card onto the grid, or press Enter to place it with the arrow keys.');
        }
        return;
      }
      locate(e.originalEvent.clientX, e.originalEvent.clientY);
      drop();
    }).on('pointercancel.drag', function () {
      if (started) {
        say('Drag cancelled. Nothing changed.');
      }
      endDrag();
      $(document).off('.drag');
    });
  }

  // ----- keyboard placement -----

  function onKeyDown(event) {
    var key = event.key;
    var isNew = event.currentTarget === $newCard[0];
    if (!drag) {
      if (!isNew && (key === 'o' || key === 'O')) {
        window.location.href = 'detail.html?id=' + encodeURIComponent(event.currentTarget.getAttribute('data-id'));
        return;
      }
      if ((key === 'Enter' || key === ' ') && canEdit()) {
        event.preventDefault();
        drag = newDrag(event.currentTarget, isNew ? 'new' : 'move');
        $(drag.source).addClass('is-lifted');
        markFits();
        // start at the game's own slot, or the first slot that fits, or the top left
        var first = drag.item ? { court: courts().indexOf(drag.item.court), start: drag.item.start } : null;
        if (!first) {
          var fit = $grid.find('.can-start')[0];
          first = fit ? { court: +fit.getAttribute('data-court'), start: +fit.getAttribute('data-start') } : { court: 0, start: C.hoursFor(state.date).open };
        }
        showGhost(first);
        say('Placing with the keyboard: arrow keys move, Enter places, Esc cancels.');
      }
      return;
    }
    if (drag.pointer) {
      return;
    }
    var t = drag.target;
    var moves = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -C.SLOT], ArrowDown: [0, C.SLOT] };
    if (moves[key]) {
      event.preventDefault();
      showGhost({
        court: Math.max(0, Math.min(courts().length - 1, t.court + moves[key][0])),
        start: clampStart(t.start + moves[key][1])
      });
      $grid.find('.ghost')[0].scrollIntoView({ block: 'nearest' });
    } else if (key === 'Enter' || key === ' ') {
      event.preventDefault();
      drop();
    } else if (key === 'Escape' || key === 'Tab') {
      endDrag();
      say('Cancelled. Nothing changed.');
    }
  }

  // ----- details and move boxes -----

  function closeBox($dialog, message) {
    if ($dialog[0].open) {
      $dialog[0].close();
    }
    var source = drag && drag.source;
    endDrag();
    if (message) {
      say(message);
    }
    if (source && document.contains(source)) {
      source.focus();
    }
  }

  function afterSave(game, verb) {
    RecStudy.saved(game.sport + ', ' + game.date + ', ' + game.court + ', ' + game.time);
    say(verb + ': ' + game.date + ', ' + place(game.court, game.start_min, game.end_min - game.start_min) + '.', 'success',
      { href: 'detail.html?id=' + encodeURIComponent(game.id), text: 'View game' });
    load().then(function () {
      var $block = $grid.find('.block-own[data-id="' + game.id + '"]').addClass('is-new');
      setTimeout(function () { $block.removeClass('is-new'); }, 2500);
    });
  }

  function saveFailed($error, $button, label, err) {
    $error.text(err.status === 400 ? err.message + ' Someone may have just taken it. Cancel to see the updated grid.' : err.message);
    $button.prop('disabled', false).text(label);
    RecStudy.error();
    if (err.status === 400) {
      RecPB.dayItems(state.date).then(function (items) { state.items = items; }); // redrawn when the box closes
    }
  }

  var $gameDialog = $('#game-dialog');
  var $moveDialog = $('#move-dialog');

  function openGameDialog(court, start, d) {
    var defaults = C.PLAYER_DEFAULTS[state.sport];
    var limit = C.PLAYER_LIMITS[state.sport];
    d.dialogData = { sport: state.sport, date: state.date, court: court, start_min: start, end_min: start + d.length };
    $('#game-dialog-summary').text(state.sport + ', ' + state.date + ', ' + court + ', ' + C.fmtRange(start, start + d.length));
    $('#dlg-min').val(defaults[0]).attr('max', limit);
    $('#dlg-max').val(defaults[1]).attr('max', limit);
    $('#dlg-joined').val(1).attr('max', limit);
    $('#dlg-notes').val('');
    $('#game-dialog-error').text('');
    $('#game-dialog-submit').prop('disabled', false).text('Post game');
    $gameDialog[0].showModal();
    $('#dlg-min').trigger('focus');
  }

  function openMoveDialog(court, start, d) {
    var it = d.item;
    d.dialogData = { date: state.date, court: court, start_min: start, end_min: start + d.length };
    $('#move-dialog-summary').text('From ' + place(it.court, it.start, d.length) + ' to ' + place(court, start, d.length) + ' on ' + state.date + '.');
    $('#move-dialog-error').text('');
    $('#move-dialog-submit').prop('disabled', false).text('Move game');
    $moveDialog[0].showModal();
    $('#move-dialog-submit').trigger('focus');
  }

  $('#game-dialog-form').on('submit', function (event) {
    event.preventDefault();
    var $error = $('#game-dialog-error');
    var data = $.extend({}, drag.dialogData, {
      time: C.fmtRange(drag.dialogData.start_min, drag.dialogData.end_min),
      min_players: parseInt($('#dlg-min').val(), 10),
      max_players: parseInt($('#dlg-max').val(), 10),
      joined: parseInt($('#dlg-joined').val(), 10),
      notes: String($('#dlg-notes').val()).trim(),
      owner: auth.record.id
    });
    var why = C.playerProblem(data.sport, data.min_players, data.max_players, data.joined);
    if (why) {
      $error.text(why);
      RecStudy.error();
      return;
    }
    var $button = $('#game-dialog-submit').prop('disabled', true).text('Posting…');
    $error.text('');
    RecPB.createGame(data).then(function (game) {
      closeBox($gameDialog);
      afterSave(game, 'Game posted');
    }).catch(function (err) {
      saveFailed($error, $button, 'Post game', err);
    });
  });

  $('#move-dialog-form').on('submit', function (event) {
    event.preventDefault();
    var d = drag.dialogData;
    var $button = $('#move-dialog-submit').prop('disabled', true).text('Moving…');
    RecPB.updateGame(drag.id, $.extend({ time: C.fmtRange(d.start_min, d.end_min) }, d)).then(function (game) {
      closeBox($moveDialog);
      afterSave(game, 'Game moved');
    }).catch(function (err) {
      saveFailed($('#move-dialog-error'), $button, 'Move game', err);
    });
  });

  // Cancel button, Esc, or the browser closing the box: nothing was saved
  $gameDialog.add($moveDialog).on('click', '.dialog-cancel', function () {
    closeBox($(this).closest('dialog'), 'Not saved. Nothing changed.');
  }).on('close', function () {
    if (drag) {
      closeBox($(this), 'Not saved. Nothing changed.');
    }
    render(); // picks up any slots that changed while the box was open
  });

  // ----- controls -----

  $date.append(C.DAYS.map(function (d) { return $('<option>', { text: d }); })).val(state.date);
  $length.append(C.LENGTHS.map(function (m) { return $('<option>', { value: m, text: lengthText(m) }); })).val(String(state.length));
  $('[name=sched-sport]').val([state.sport]);

  $('[name=sched-sport]').on('change', function () {
    state.sport = this.value;
    saveView();
    renderCard();
    render();
    say('Showing ' + state.sport.toLowerCase() + ' courts.');
  });
  $date.on('change', function () {
    state.date = this.value;
    saveView();
    load();
  });
  $length.on('change', function () {
    state.length = +this.value;
    saveView();
    renderCard();
  });

  $newCard.on('pointerdown', onPointerDown).on('keydown', onKeyDown);
  $grid.on('pointerdown', '.block-own', onPointerDown).on('keydown', '.block-own', onKeyDown);
  // drag events from the own-game blocks would otherwise select text or start a native drag
  $grid.on('dragstart', function (e) { e.preventDefault(); });

  if (!auth) {
    say('You can look at the grid, but you need to sign in to post or move games.', '', { href: 'login.html', text: 'Sign in' });
  }
  saveView();
  renderCard();
  load();
}(jQuery));
