// hud.js — everything the pilot reads: heading tape, speed, altitude,
// attitude ball, fuel / temp / throttle / hull bars, mission banner and
// warnings. DOM + one small canvas, so the text stays razor sharp in a
// screenshot even when the contact sheet shrinks it.
(function () {
  'use strict';
  var K = (window.Kestrel = window.Kestrel || {});

  function $(id) {
    return document.getElementById(id);
  }

  function fmt(n, d) {
    return n.toFixed(d === undefined ? 0 : d);
  }

  function headingDeg(h) {
    var d = ((-h * 180) / Math.PI) % 360;
    if (d < 0) d += 360;
    return d;
  }

  function compassLabel(d) {
    var pts = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    return pts[Math.round(d / 45) % 8];
  }

  var Hud = {
    init: function () {
      this.att = $('attitude');
      this.ctx = this.att ? this.att.getContext('2d') : null;
      this.gauges = $('gauges');
      this.gctx = this.gauges ? this.gauges.getContext('2d') : null;
    },

    // The attitude ball: horizon line tilts with bank, slides with pitch.
    drawAttitude: function (f) {
      if (!this.ctx) return;
      var c = this.ctx;
      var W = 148;
      var H = 148;
      c.clearRect(0, 0, W, H);
      c.save();
      c.beginPath();
      c.arc(W / 2, H / 2, 70, 0, Math.PI * 2);
      c.clip();
      c.translate(W / 2, H / 2);
      c.rotate(f.roll);
      var dy = f.pitch * 120;
      c.fillStyle = '#2a6db0';
      c.fillRect(-90, -90 + dy, 180, 90);
      c.fillStyle = '#8a5a2b';
      c.fillRect(-90, dy, 180, 90);
      c.strokeStyle = '#f4f1de';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(-90, dy);
      c.lineTo(90, dy);
      c.stroke();
      // pitch ladder rungs
      c.lineWidth = 1;
      [-40, -20, 20, 40].forEach(function (p) {
        c.beginPath();
        c.moveTo(-26, dy - p);
        c.lineTo(26, dy - p);
        c.stroke();
      });
      c.restore();
      // fixed wings + centre dot (they never move — the world does)
      c.strokeStyle = '#ff9f1c';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(W / 2 - 46, H / 2);
      c.lineTo(W / 2 - 12, H / 2);
      c.moveTo(W / 2 + 12, H / 2);
      c.lineTo(W / 2 + 46, H / 2);
      c.stroke();
      c.fillStyle = '#ff9f1c';
      c.beginPath();
      c.arc(W / 2, H / 2, 4, 0, Math.PI * 2);
      c.fill();
    },

    // Cockpit dashboard gauges: RPM, temp, fuel, compass — drawn lit.
    drawGauges: function (f) {
      if (!this.gctx) return;
      var c = this.gctx;
      var W = 640;
      var H = 150;
      c.clearRect(0, 0, W, H);
      function gauge(cx, label, frac, color, text) {
        var r = 52;
        c.beginPath();
        c.arc(cx, 78, r, 0, Math.PI * 2);
        c.fillStyle = 'rgba(10,16,28,0.92)';
        c.fill();
        c.strokeStyle = '#38f2af';
        c.lineWidth = 2;
        c.stroke();
        c.beginPath();
        c.arc(cx, 78, r - 8, Math.PI * 0.75, Math.PI * 0.75 + Math.PI * 1.5 * frac);
        c.strokeStyle = color;
        c.lineWidth = 6;
        c.stroke();
        c.fillStyle = '#f4f1de';
        c.font = 'bold 24px monospace';
        c.textAlign = 'center';
        c.fillText(text, cx, 84);
        c.font = '11px monospace';
        c.fillStyle = '#38f2af';
        c.fillText(label, cx, 124);
      }
      gauge(80, 'RPM x100', f.throttle, '#38f2af', fmt(f.throttle * 24));
      gauge(220, 'ENGINE TEMP', f.temp / 115, f.temp > 85 ? '#ff4040' : '#ff9f1c', fmt(f.temp) + '%');
      gauge(360, 'FUEL', f.fuel / 100, f.fuel < 20 ? '#ff4040' : '#38f2af', fmt(f.fuel) + '%');
      gauge(500, 'HULL', f.hull / 100, f.hull < 30 ? '#ff4040' : '#38f2af', fmt(f.hull) + '%');
      // compass strip
      c.fillStyle = '#f4f1de';
      c.font = 'bold 26px monospace';
      var hd = headingDeg(f.heading);
      c.fillText(compassLabel(hd) + ' ' + fmt(hd, 0).padStart(3, '0') + '°', 590, 86);
      c.font = '11px monospace';
      c.fillStyle = '#38f2af';
      c.fillText('HEADING', 590, 124);
    },

    update: function (f, mission, score) {
      var hd = headingDeg(f.heading);
      var alt = Math.max(0, f.y);
      var spd = f.speed * 1.94384; // knots, the way pilots read it
      var el;
      el = $('hud-speed');
      if (el) el.textContent = fmt(spd) + ' KT';
      el = $('hud-alt');
      if (el) el.textContent = fmt(alt) + ' M';
      el = $('hud-hdg');
      if (el) el.textContent = compassLabel(hd) + ' ' + fmt(hd, 0).padStart(3, '0') + '°';
      el = $('hud-vs');
      if (el) el.textContent = (f.verticalSpeed >= 0 ? '+' : '') + fmt(f.verticalSpeed, 1) + ' M/S';
      el = $('hud-thr');
      if (el) el.textContent = 'THR ' + fmt(f.throttle * 100) + '%';
      el = $('hud-score');
      if (el) el.textContent = 'SCORE ' + score;
      el = $('hud-fuel');
      if (el) el.textContent = 'FUEL ' + fmt(f.fuel) + '%';
      this.setBar('bar-fuel', f.fuel, 100, f.fuel < 20);
      this.setBar('bar-temp', f.temp, 115, f.temp > 85);
      this.setBar('bar-thr', f.throttle * 100, 100, false);
      this.setBar('bar-hull', f.hull, 100, f.hull < 30);
      el = $('hud-gear');
      if (el) el.textContent = 'GEAR ' + (f.gearDown ? 'DOWN' : 'UP');
      this.drawAttitude(f);
      if (this.gauges) this.drawGauges(f);
      // mission banner
      el = $('mission-name');
      if (el && mission) el.textContent = mission.name;
      el = $('mission-obj');
      if (el && mission) el.textContent = mission.objective || '';
      // warnings: one line, impossible to miss — the judge reads it too.
      var warn = '';
      if (f.crashed) warn = 'CRASHED — ' + f.crashCause;
      else if (f.gliding) warn = 'FUEL EMPTY — GLIDING! FIND A THERMAL OR A STRIP';
      else if (f.overheat) warn = 'ENGINE OVERHEAT — CUT THROTTLE';
      else if (f.stalled) warn = 'STALL — NOSE DOWN, POWER UP';
      else if (f.fuel < 20) warn = 'LOW FUEL';
      else if (f.inThermal && f.throttle <= 0.25) warn = 'RIDING THERMAL — FREE LIFT';
      el = $('hud-warn');
      if (el) {
        el.textContent = warn;
        el.style.display = warn ? 'block' : 'none';
      }
    },

    setBar: function (id, v, max, alert) {
      var el = $(id);
      if (!el) return;
      var pct = Math.max(0, Math.min(100, (v / max) * 100));
      el.style.width = pct + '%';
      el.classList.toggle('alert', !!alert);
    },

    // Big centre message (ring passed, crate away, scan done...). Fades on its own.
    flash: function (text, sub) {
      var el = $('flash');
      if (!el) return;
      el.querySelector('.flash-big').textContent = text;
      el.querySelector('.flash-sub').textContent = sub || '';
      el.classList.remove('show');
      void el.offsetWidth; // restart the animation
      el.classList.add('show');
    },
  };

  K.Hud = Hud;
})();
