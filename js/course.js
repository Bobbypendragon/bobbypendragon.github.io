/* The Claude course: turns the static activities on and keeps progress in this browser only. Nothing is sent anywhere. */
(function () {
  'use strict';
  var KEY = 'claude-course:v1';
  var memory = {};
  function load() {
    try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return memory; }
  }
  function save(done) {
    memory = done;
    try { localStorage.setItem(KEY, JSON.stringify(done)); } catch (e) { /* storage blocked: this page only */ }
  }
  function all(root, sel) { return Array.prototype.slice.call(root.querySelectorAll(sel)); }
  function button(text, cls) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = cls || 'cx-btn';
    b.textContent = text;
    return b;
  }
  function hideWhys(box) { all(box, '.cx-why').forEach(function (w) { w.hidden = true; }); }
  function say(box, text) { var l = box.querySelector('.cx-live'); if (l) { l.textContent = text; } }

  var kinds = {
    quiz: function (box) {
      hideWhys(box);
      all(box, 'li').forEach(function (li) {
        var span = li.querySelector('.cx-opt');
        var b = button(span.textContent, 'cx-btn cx-wide');
        span.replaceWith(b);
        b.addEventListener('click', function () {
          var ok = li.dataset.ok === '1';
          li.querySelector('.cx-why').hidden = false;
          li.classList.add(ok ? 'is-ok' : 'is-no');
          say(box, (ok ? 'Correct. ' : 'Not quite. ') + li.querySelector('.cx-why').textContent);
          if (ok) { all(box, 'button').forEach(function (x) { x.disabled = true; }); }
        });
      });
    },
    sort: function (box) {
      hideWhys(box);
      var list = box.querySelector('.cx-buckets');
      var names = all(list, 'li').map(function (x) { return x.textContent; });
      var items = all(box, 'ul > li');
      var first = 0, seen = 0;
      list.hidden = true;
      items.forEach(function (li) {
        var row = document.createElement('div');
        var missed = false;
        row.className = 'cx-row';
        row.setAttribute('role', 'group');
        row.setAttribute('aria-label', li.querySelector('.cx-item').textContent);
        names.forEach(function (n, i) {
          var b = button(n);
          row.appendChild(b);
          b.addEventListener('click', function () {
            if (String(i) !== li.dataset.ok) {
              missed = true;
              b.disabled = true;
              b.classList.add('is-no');
              say(box, 'Not that one. Try another.');
              return;
            }
            all(row, 'button').forEach(function (x) { x.disabled = true; });
            b.classList.add('is-ok');
            li.classList.add('is-ok');
            li.querySelector('.cx-why').hidden = false;
            seen += 1;
            if (!missed) { first += 1; }
            say(box, seen === items.length ? 'Done. ' + first + ' of ' + items.length + ' right the first time.' : li.querySelector('.cx-why').textContent);
          });
        });
        li.insertBefore(row, li.querySelector('.cx-why'));
      });
    },
    spot: function (box) {
      hideWhys(box);
      var items = all(box, 'ul > li');
      items.forEach(function (li) {
        var span = li.querySelector('.cx-item');
        var b = button(span.textContent, 'cx-btn cx-wide');
        b.setAttribute('aria-pressed', 'false');
        span.replaceWith(b);
        b.addEventListener('click', function () {
          b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
        });
      });
      // The verdict on each row is in words, not only a mark, and the button stays where focus is: it becomes
      // "Try again", which clears the picks.
      var VERDICT = { 'true,true': 'Right: this needs checking.', 'false,true': 'Missed: this needs checking.',
                      'true,false': 'Not this one: it was given.', 'false,false': 'Right: it was given.' };
      var go = button('Check my picks', 'btn-stage');
      var checked = false;
      box.insertBefore(go, box.querySelector('.cx-live'));
      go.addEventListener('click', function () {
        if (checked) {
          items.forEach(function (li) {
            var b = li.querySelector('button');
            var v = li.querySelector('.cx-verdict');
            if (v) { v.remove(); }
            li.classList.remove('is-ok', 'is-no');
            li.querySelector('.cx-why').hidden = true;
            b.disabled = false;
            b.setAttribute('aria-pressed', 'false');
          });
          checked = false;
          go.textContent = 'Check my picks';
          say(box, '');
          return;
        }
        var right = 0;
        items.forEach(function (li) {
          var b = li.querySelector('button');
          var picked = b.getAttribute('aria-pressed') === 'true';
          var needs = li.dataset.ok === '1';
          var ok = picked === needs;
          var v = document.createElement('p');
          v.className = 'cx-verdict';
          v.textContent = VERDICT[picked + ',' + needs];
          right += ok ? 1 : 0;
          li.classList.add(ok ? 'is-ok' : 'is-no');
          li.insertBefore(v, li.querySelector('.cx-why'));
          li.querySelector('.cx-why').hidden = false;
          b.disabled = true;
        });
        checked = true;
        go.textContent = 'Try again';
        say(box, right + ' of ' + items.length + ' judged correctly. Each sentence now says why.');
      });
    },
    compare: function (box) {
      var panes = all(box, '.cx-pane');
      var row = document.createElement('div');
      row.className = 'cx-row';
      box.insertBefore(row, panes[0]);
      var buttons = panes.map(function (p, i) {
        var b = button(p.querySelector('.cx-pane-h').textContent);
        row.appendChild(b);
        b.addEventListener('click', function () { show(i); });
        return b;
      });
      function show(n) {
        panes.forEach(function (p, i) { p.hidden = i !== n; });
        buttons.forEach(function (b, i) { b.setAttribute('aria-pressed', String(i === n)); });
      }
      show(0);
    },
    builder: function (box) {
      hideWhys(box);
      var base = box.querySelector('.cx-base').textContent;
      var items = all(box, 'ul > li');
      var replies = all(box, '.cx-reply');
      var out = document.createElement('pre');
      out.className = 'cx-prompt';
      box.querySelector('.cx-base').replaceWith(out);
      function draw() {
        var on = items.filter(function (li) { return li.querySelector('input').checked; });
        out.textContent = [base].concat(on.map(function (li) { return li.querySelector('.cx-text').textContent; })).join(' ');
        var pick = replies[0];
        replies.forEach(function (r) { if (Number(r.dataset.at) <= on.length) { pick = r; } });
        // A reply may only use facts the prompt supplies: without Context, or with a part missing, stay on the plain one.
        if (!items[0].querySelector('input').checked || (pick === replies[1] && !items[1].querySelector('input').checked)) { pick = replies[0]; }
        replies.forEach(function (r) { r.hidden = r !== pick; });
      }
      items.forEach(function (li) {
        var label = document.createElement('label');
        var box2 = document.createElement('input');
        box2.type = 'checkbox';
        label.appendChild(box2);
        label.appendChild(li.querySelector('.cx-part'));
        li.insertBefore(label, li.firstChild);
        li.querySelector('.cx-text').hidden = true;
        box2.addEventListener('change', function () {
          li.querySelector('.cx-why').hidden = !box2.checked;
          draw();
        });
      });
      draw();
    },
    'try': function (box) {
      var p = box.querySelector('.cx-prompt');
      if (!navigator.clipboard) { return; }
      var b = button('Copy prompt', 'btn-line');
      p.insertAdjacentElement('afterend', b);
      b.addEventListener('click', function () {
        navigator.clipboard.writeText(p.textContent).then(function () { b.textContent = 'Copied'; }, function () { b.textContent = 'Select and copy the text above'; });
      });
    }
  };
  all(document, '[data-cx]').forEach(function (box) { if (kinds[box.dataset.cx]) { kinds[box.dataset.cx](box); } });

  var done = load();
  var lesson = document.querySelector('.cx-lesson');
  var mark = document.querySelector('.cx-done');
  if (lesson && mark) {
    var paint = function () {
      var on = Boolean(done[lesson.dataset.lesson]);
      mark.setAttribute('aria-pressed', String(on));
      mark.textContent = on ? 'Marked as done' : 'Mark as done';
    };
    mark.hidden = false;
    paint();
    mark.addEventListener('click', function () {
      if (done[lesson.dataset.lesson]) { delete done[lesson.dataset.lesson]; } else { done[lesson.dataset.lesson] = 1; }
      save(done);
      paint();
    });
  }
  var rows = all(document, '.cx-lessons li');
  if (rows.length) {
    var count = 0;
    rows.forEach(function (li) {
      if (!done[li.dataset.lesson]) { return; }
      count += 1;
      li.classList.add('is-done');
      li.querySelector('.cx-m').textContent = 'Done';
    });
    var line = document.querySelector('.cx-progress');
    line.hidden = false;
    line.textContent = count + ' of ' + rows.length + ' lessons marked as done.';
  }
}());
