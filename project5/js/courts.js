/*
 * RecPickup - courts, opening hours, the study week, and the "does this game fit?" check.
 * No PocketBase calls here. Used by the schedule grid and the Post form, and by tests/courts_test.js.
 */
(function (root) {
  'use strict';

  var SLOT = 30; // minutes per grid row

  var COURTS = {
    Basketball: ['Court 1, North Gym', 'Court 2, North Gym', 'Court 3, North Gym', 'Court 4, South Gym'],
    Soccer: ['Turf Field, Field House'],
    Tennis: ['Tennis Court 1, Tennis Center', 'Tennis Court 2, Tennis Center', 'Tennis Court 3, Tennis Center']
  };

  // shortcut: fixed to the user-study week (Nov 30 - Dec 6, 2026); swap for a rolling week after the study
  var DAYS = ['Mon, Nov 30', 'Tue, Dec 1', 'Wed, Dec 2', 'Thu, Dec 3', 'Fri, Dec 4', 'Sat, Dec 5', 'Sun, Dec 6'];

  var LENGTHS = [60, 90, 120];

  // Matches the site footer: 6 am to 11 pm on weekdays, 8 am to 10 pm on weekends
  function hoursFor(date) {
    return /^(Sat|Sun)/.test(date) ? { open: 8 * 60, close: 22 * 60 } : { open: 6 * 60, close: 23 * 60 };
  }

  function fmtTime(min, withMeridiem) {
    var h = Math.floor(min / 60);
    var m = min % 60;
    var mer = h >= 12 && h < 24 ? 'pm' : 'am';
    var h12 = h % 12 === 0 ? 12 : h % 12;
    return h12 + ':' + (m < 10 ? '0' : '') + m + (withMeridiem === false ? '' : ' ' + mer);
  }

  // "6:00–7:30 pm", or "11:30 am–1:00 pm" when it crosses noon. Same format the seed games use.
  function fmtRange(start, end) {
    var sameHalf = (start >= 720) === (end >= 720);
    return fmtTime(start, !sameHalf) + '–' + fmtTime(end);
  }

  function shortCourt(court) {
    return court.split(',')[0];
  }

  // Why a game can't go here, or '' if it fits.
  // items: [{court, start, end, kind: 'game'|'closure', id}] for the chosen date. ignoreId skips the game being moved.
  function problemAt(items, date, court, start, length, ignoreId) {
    var hours = hoursFor(date);
    var end = start + length;
    if (start < hours.open) {
      return 'Courts open at ' + fmtTime(hours.open) + '.';
    }
    if (end > hours.close) {
      return 'Courts close at ' + fmtTime(hours.close) + ', so a ' + (length / 60) + '-hour game can\'t start at ' + fmtTime(start) + '.';
    }
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      if (it.court !== court || (ignoreId && it.id === ignoreId) || !(it.start < end && it.end > start)) {
        continue;
      }
      return it.kind === 'closure'
        ? shortCourt(court) + ' is closed by staff ' + fmtRange(it.start, it.end) + '.'
        : shortCourt(court) + ' is booked ' + fmtRange(it.start, it.end) + '.';
    }
    return '';
  }

  // Every start time on the day, 30 minutes apart, from opening until the last one that ends by closing
  function startTimes(date, length) {
    var hours = hoursFor(date);
    var out = [];
    for (var t = hours.open; t + length <= hours.close; t += SLOT) {
      out.push(t);
    }
    return out;
  }

  var PLAYER_LIMITS = { Basketball: 10, Soccer: 22, Tennis: 4 };
  var PLAYER_DEFAULTS = { Basketball: [6, 10], Soccer: [10, 14], Tennis: [2, 4] };

  // Same player rules on the grid's details box and the Post form. '' when fine.
  function playerProblem(sport, min, max, joined) {
    var limit = PLAYER_LIMITS[sport] || 22;
    if (!(min >= 2 && max <= limit)) {
      return sport + ' allows 2 to ' + limit + ' players.'; // also catches empty boxes (NaN)
    }
    if (min > max) {
      return 'Minimum can\'t be more than maximum.';
    }
    if (!(joined >= 0 && joined <= max)) {
      return 'Already joined must be between 0 and the maximum.';
    }
    return '';
  }

  var api = {
    SLOT: SLOT,
    COURTS: COURTS,
    DAYS: DAYS,
    LENGTHS: LENGTHS,
    hoursFor: hoursFor,
    fmtTime: fmtTime,
    fmtRange: fmtRange,
    shortCourt: shortCourt,
    problemAt: problemAt,
    startTimes: startTimes,
    PLAYER_LIMITS: PLAYER_LIMITS,
    PLAYER_DEFAULTS: PLAYER_DEFAULTS,
    playerProblem: playerProblem
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.RecCourts = api;
  }
}(this));
