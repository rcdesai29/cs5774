/*
 * RecPickup - user-study switches. Both stick across pages until turned off.
 *   ?baseline=1  turns the drag-to-schedule grid off (Post goes to the form); ?baseline=0 turns it back on
 *   ?study=1     shows the task timer bar for the researcher; ?study=0 hides it
 * The timer runs from Start until a game is saved, and counts rejected drops and form errors.
 */
(function (root) {
  'use strict';

  var params = new URLSearchParams(window.location.search);
  ['baseline', 'study'].forEach(function (key) {
    if (params.get(key) === '1') {
      localStorage.setItem('recpickup_' + key, '1');
    } else if (params.get(key) === '0') {
      localStorage.removeItem('recpickup_' + key);
    }
  });

  var baseline = localStorage.getItem('recpickup_baseline') === '1';
  var studyOn = localStorage.getItem('recpickup_study') === '1';
  var RUN_KEY = 'recpickup_study_run';
  var LOG_KEY = 'recpickup_study_log';

  function read(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(key)) || fallback;
    } catch (e) {
      return fallback;
    }
  }

  function write(key, value) {
    if (value === null) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, JSON.stringify(value));
    }
  }

  var $bar;
  var tick;

  function render(message) {
    if (!$bar) {
      return;
    }
    var run = read(RUN_KEY, null);
    var log = read(LOG_KEY, []);
    clearInterval(tick);
    function paint() {
      var text = message || 'Ready';
      if (run) {
        text = 'Task ' + run.task + ': ' + ((Date.now() - run.start) / 1000).toFixed(0) + ' s, ' + run.errors + ' errors';
      }
      $bar.find('.study-clock').text(text);
    }
    paint();
    if (run) {
      tick = setInterval(paint, 1000);
    }
    $bar.find('.study-start').text(run ? 'Restart' : 'Start');
    $bar.find('.study-count').text(log.length + ' logged');
  }

  function initBar($) {
    var condition = baseline ? 'Form (baseline)' : 'Grid';
    $bar = $('<div>', { 'class': 'study-bar', role: 'region', 'aria-label': 'Study controls' }).append(
      $('<strong>', { text: 'Study: ' + condition }),
      $('<label>').append('Task ', $('<select>', { 'class': 'study-task' }).append(
        ['Practice', '1', '2', '3'].map(function (t) { return $('<option>', { text: t }); })
      )),
      $('<button>', { type: 'button', 'class': 'btn study-start', text: 'Start' }),
      $('<span>', { 'class': 'study-clock', 'aria-live': 'off' }),
      $('<span>', { 'class': 'study-count' }),
      $('<button>', { type: 'button', 'class': 'btn study-copy', text: 'Copy log' }),
      $('<button>', { type: 'button', 'class': 'btn study-clear', text: 'Clear log' })
    );
    $('body').append($bar);
    var run = read(RUN_KEY, null);
    if (run) {
      $bar.find('.study-task').val(run.task);
    }

    $bar.on('click', '.study-start', function () {
      write(RUN_KEY, { task: $bar.find('.study-task').val(), condition: condition, start: Date.now(), errors: 0 });
      render();
    });
    $bar.on('click', '.study-copy', function () {
      var rows = [['condition', 'task', 'seconds', 'errors', 'saved', 'finished_at']].concat(read(LOG_KEY, []).map(function (r) {
        return [r.condition, r.task, r.seconds, r.errors, r.saved, r.at];
      }));
      var csv = rows.map(function (r) {
        return r.map(function (v) { return '"' + String(v).replace(/"/g, '""') + '"'; }).join(',');
      }).join('\n');
      navigator.clipboard.writeText(csv).then(function () {
        render('Log copied as CSV');
      }, function () {
        window.prompt('Copy the log:', csv);
      });
    });
    $bar.on('click', '.study-clear', function () {
      if (window.confirm('Clear the study log and any running task?')) {
        write(LOG_KEY, null);
        write(RUN_KEY, null);
        render('Log cleared');
      }
    });
    render();
  }

  root.RecStudy = {
    baseline: baseline,
    // a rejected drop, a form validation error, or a save the server refused
    error: function () {
      var run = read(RUN_KEY, null);
      if (run) {
        run.errors += 1;
        write(RUN_KEY, run);
        render();
      }
    },
    // a game was posted or moved; summary says what was saved, for checking it against the task
    saved: function (summary) {
      var run = read(RUN_KEY, null);
      if (!run) {
        return;
      }
      var log = read(LOG_KEY, []);
      var seconds = ((Date.now() - run.start) / 1000).toFixed(1);
      log.push({ condition: run.condition, task: run.task, seconds: seconds, errors: run.errors, saved: summary, at: new Date().toISOString() });
      write(LOG_KEY, log);
      write(RUN_KEY, null);
      render('Task ' + run.task + ' saved in ' + seconds + ' s');
    },
    init: function ($) {
      if (studyOn) {
        initBar($);
      }
    }
  };
}(this));
