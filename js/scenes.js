/* The Projects page's scenes (Dec 22, 2026). Each SVG's markup is its finished picture; this plays it once, from the
   data-a attributes, when it scrolls into view (the kinds are listed in _tools/scenes.py). Every scene ends within
   5 seconds and has a Replay button. With reduced motion or data saver nothing moves until the visitor presses Play.
   Without this script, and in print, the finished pictures show. */
(function () {
  'use strict';
  if (!Element.prototype.animate || !('IntersectionObserver' in window)) { return; }
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches || !!(navigator.connection && navigator.connection.saveData);
  var OUT = 'cubic-bezier(.2,.8,.2,1)';

  function frames(el, kind, arg) {
    switch (kind) {
      case 'rise': return [{ opacity: 0, transform: 'translate(0,46px)' }, { opacity: 1, transform: 'none' }];
      case 'drop': return [{ opacity: 0, transform: 'translate(0,-150px) rotate(-7deg)' }, { opacity: 1, transform: 'none' }];
      case 'pop': return [{ opacity: 0, transform: 'scale(.3)' }, { opacity: 1, transform: 'scale(1.1)', offset: .7 }, { opacity: 1, transform: 'none' }];
      case 'fade': return [{ opacity: 0 }, { opacity: 1 }];
      case 'dim': return [{ opacity: 1 }, { opacity: el.getAttribute('opacity') }];
      case 'fold': return [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1.05)', offset: .75 }, { transform: 'none' }];
      case 'spin': return [{ opacity: 0, transform: 'rotate(-90deg) scale(1.8)' }, { opacity: 1, transform: 'none' }];
      case 'draw': return [{ strokeDasharray: '1 1', strokeDashoffset: 1 }, { strokeDasharray: '1 1', strokeDashoffset: 0 }];
      case 'growx': return [{ transform: 'scaleX(' + arg + ')' }, { transform: 'none' }];
      case 'growy': return [{ transform: 'scaleY(' + arg + ')' }, { transform: 'none' }];
      case 'slide': return [{ transform: 'translate(' + arg + 'px,0)' }, { transform: 'none' }];
      case 'ride':
        var path = document.querySelector(arg), n = 40, all = path.getTotalLength(), list = [], i, p;
        for (i = 0; i <= n; i += 1) {
          p = path.getPointAtLength(all * i / n);
          list.push({ transform: 'translate(' + p.x + 'px,' + p.y + 'px)' });
        }
        return list;
    }
    return null;
  }

  function setUp(box) {
    var name = box.getAttribute('data-name');
    var anims = [];
    box.querySelectorAll('[data-a]').forEach(function (el) {
      var a = el.getAttribute('data-a').split(' ');
      var f = frames(el, a[0], a[3]);
      if (!f) { return; }
      el.classList.add('a-' + a[0]);
      var steady = a[0] === 'ride' || a[0] === 'draw';
      var anim = el.animate(f, { delay: a[1] * 1000, duration: a[2] * 1000, fill: 'backwards', easing: steady ? 'ease-in-out' : OUT });
      if (calm) { anim.finish(); } else { anim.pause(); }
      anims.push(anim);
    });
    function play() { anims.forEach(function (a) { a.currentTime = 0; a.play(); }); }
    var b = document.createElement('button');
    if (!name) { b = null; } else {
    b.type = 'button';
    b.className = 'scene-again';
    b.textContent = calm ? 'Play' : 'Replay';
    b.setAttribute('aria-label', b.textContent + ' the animation: ' + name);
    b.addEventListener('click', play);
    (box.parentNode.querySelector('.scene-meta') || box).appendChild(b);
    }
    if (!calm) {
      var seen = new IntersectionObserver(function (es) {
        if (es.some(function (e) { return e.isIntersecting; })) { seen.disconnect(); play(); }
      }, { threshold: .45 });
      seen.observe(box);
    }
    window.addEventListener('beforeprint', function () { anims.forEach(function (a) { a.finish(); }); });
  }

  document.querySelectorAll('[data-scene]').forEach(setUp);
}());
