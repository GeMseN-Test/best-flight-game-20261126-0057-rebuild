// input.js — keyboard + mouse state. One job: tell the game what the pilot
// is doing right now. Nothing here moves the plane.
(function () {
  'use strict';
  var K = (window.Kestrel = window.Kestrel || {});

  var keys = {};
  var pressed = {}; // edge-triggered: true only on the frame the key went down
  var mouse = { dx: 0, dy: 0, dragging: false, x: 0, y: 0 };

  var KEYMAP = {
    KeyW: 'throttleUp',
    KeyS: 'throttleDown',
    ArrowUp: 'pitchDown',
    ArrowDown: 'pitchUp',
    ArrowLeft: 'rollLeft',
    ArrowRight: 'rollRight',
    KeyA: 'rollLeft',
    KeyD: 'rollRight',
    KeyQ: 'rudderLeft',
    KeyE: 'rudderRight',
    Space: 'drop',
    KeyG: 'gear',
    KeyC: 'camera',
    KeyP: 'pause',
    KeyR: 'restart',
    Enter: 'confirm',
  };

  function onKeyDown(e) {
    if (e.repeat) return;
    var action = KEYMAP[e.code];
    if (!action) return;
    if (e.code === 'Space' || e.code.indexOf('Arrow') === 0) e.preventDefault();
    keys[action] = true;
    pressed[action] = true;
  }

  function onKeyUp(e) {
    var action = KEYMAP[e.code];
    if (!action) return;
    keys[action] = false;
  }

  function onMouseDown(e) {
    mouse.dragging = true;
    mouse.x = e.clientX;
    mouse.y = e.clientY;
  }

  function onMouseMove(e) {
    if (!mouse.dragging) return;
    mouse.dx += e.clientX - mouse.x;
    mouse.dy += e.clientY - mouse.y;
    mouse.x = e.clientX;
    mouse.y = e.clientY;
  }

  function onMouseUp() {
    mouse.dragging = false;
  }

  var Input = {
    init: function () {
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);
      window.addEventListener('mousedown', onMouseDown);
      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('mouseup', onMouseUp);
      window.addEventListener('blur', function () {
        keys = {};
      });
    },
    // Held down this frame?
    held: function (action) {
      return !!keys[action];
    },
    // Pressed exactly this frame? (consumed by endFrame)
    tapped: function (action) {
      return !!pressed[action];
    },
    // Mouse drag delta since last frame, in pixels.
    dragDelta: function () {
      var d = { x: mouse.dx, y: mouse.dy };
      mouse.dx = 0;
      mouse.dy = 0;
      return d;
    },
    endFrame: function () {
      pressed = {};
    },
  };

  K.Input = Input;
})();
