/* Home, redesign A: the planner's recording on the first screen.
   Frames the video on its five floors, plays it muted on a loop and adds a Play/Pause button (WCAG 2.2.2).
   It stays still, on its poster, for visitors who asked for reduced motion or to save data; the button plays it.
   It pauses while off screen and picks up again when it comes back, unless the visitor paused it.
   Without this script the video is the whole recording with normal controls. */
(function () {
  'use strict';
  var frame = document.querySelector('.lead-frame');
  var video = frame && frame.querySelector('video');
  if (!video) { return; }

  var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var saveData = navigator.connection && navigator.connection.saveData;
  var userPaused = calm || saveData;

  video.muted = true;
  video.loop = true;
  video.removeAttribute('controls');
  frame.classList.add('is-framed');

  var button = document.createElement('button');
  button.type = 'button';
  button.className = 'lead-toggle';
  frame.appendChild(button);

  function paint() {
    var word = video.paused ? 'Play' : 'Pause';
    button.textContent = word;
    button.setAttribute('aria-label', word + ' the planner replay');
  }
  function start() {
    video.preload = 'auto';
    var p = video.play();
    if (p && p.catch) { p.catch(paint); }
  }

  button.addEventListener('click', function () {
    if (video.paused) { userPaused = false; start(); } else { userPaused = true; video.pause(); }
  });
  video.addEventListener('play', paint);
  video.addEventListener('pause', paint);
  paint();

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting && !userPaused) { start(); } else if (!e.isIntersecting && !video.paused) { video.pause(); }
      });
    }, { threshold: 0.25 }).observe(frame);
  } else if (!userPaused) {
    start();
  }
}());
