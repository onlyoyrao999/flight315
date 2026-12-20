// aircraft.js — the Kestrel herself: a coral-and-cream high-wing prop plane drawn
// from the chase camera (banking wings, spinning prop blur, blinking nav lights,
// gear that drops when you ask), plus the cockpit frame for the pilot's view.

function roundedWing(ctx, x, y, len, chord, colour, tipColour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(x, y - chord * 0.5);
  ctx.lineTo(x + len, y - chord * 0.30);
  ctx.quadraticCurveTo(x + len + chord * 0.34, y, x + len, y + chord * 0.34);
  ctx.lineTo(x, y + chord * 0.5);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = tipColour;
  ctx.beginPath();
  ctx.moveTo(x + len * 0.82, y - chord * 0.36);
  ctx.lineTo(x + len, y - chord * 0.30);
  ctx.quadraticCurveTo(x + len + chord * 0.34, y, x + len, y + chord * 0.34);
  ctx.lineTo(x + len * 0.82, y + chord * 0.40);
  ctx.closePath(); ctx.fill();
}

// Chase view: we sit behind and above her, so we see wings, tail and canopy.
export function drawAircraft(ctx, s, width, height, time) {
  if (s.view === 'cockpit') { drawCockpitFrame(ctx, s, width, height, time); return; }
  const cx = width / 2 + (s.view === 'wing' ? -width * 0.16 : 0);
  const cy = height * 0.585 + Math.sin(time * 2.1) * 2.2 - s.pitch * height * 0.045;
  const u = Math.min(width, height) / 940; // unit scale, tuned at 1280x800
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-s.bank * 0.86);
  ctx.scale(u, u);

  // Tailplane and fin first (they sit behind the wing from this angle).
  roundedWing(ctx, -14, 118, -118, 34, '#f3e9d2', '#e2603f');
  roundedWing(ctx, 14, 118, 118, 34, '#f3e9d2', '#e2603f');
  ctx.fillStyle = '#e2603f';
  ctx.beginPath();
  ctx.moveTo(-7, 150); ctx.quadraticCurveTo(-4, 62, 12, 34);
  ctx.quadraticCurveTo(30, 66, 26, 150); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff7e8';
  ctx.font = '700 21px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('K', 10, 108);

  // Main wing with coral tips and aileron hinge lines.
  roundedWing(ctx, -26, -6, -252, 62, '#f6ecd6', '#e2603f');
  roundedWing(ctx, 26, -6, 252, 62, '#f6ecd6', '#e2603f');
  ctx.strokeStyle = 'rgba(120,90,60,0.45)'; ctx.lineWidth = 2;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 150, -22); ctx.lineTo(side * 150, 16);
    ctx.moveTo(side * 62, -30); ctx.lineTo(side * 62, 24);
    ctx.stroke();
    // Wing struts down to the fuselage.
    ctx.strokeStyle = 'rgba(90,70,55,0.8)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(side * 118, 20); ctx.lineTo(side * 26, 66); ctx.stroke();
  }

  // Fuselage: cream body, coral cheatline, teal canopy with a sky reflection.
  const body = ctx.createLinearGradient(-34, 0, 34, 0);
  body.addColorStop(0, '#d9c9a8'); body.addColorStop(0.5, '#fdf6e3'); body.addColorStop(1, '#c9b48c');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -118);
  ctx.bezierCurveTo(30, -104, 36, -40, 30, 44);
  ctx.bezierCurveTo(26, 104, 16, 148, 0, 156);
  ctx.bezierCurveTo(-16, 148, -26, 104, -30, 44);
  ctx.bezierCurveTo(-36, -40, -30, -104, 0, -118);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e2603f';
  ctx.beginPath();
  ctx.moveTo(-31, 30); ctx.quadraticCurveTo(0, 48, 31, 30);
  ctx.lineTo(28, 58); ctx.quadraticCurveTo(0, 74, -28, 58);
  ctx.closePath(); ctx.fill();
  const glass = ctx.createLinearGradient(-20, -96, 20, -20);
  glass.addColorStop(0, '#bfe6f2'); glass.addColorStop(0.55, '#3d7d99'); glass.addColorStop(1, '#1d4a63');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(0, -100);
  ctx.bezierCurveTo(21, -92, 24, -48, 17, -16);
  ctx.quadraticCurveTo(0, -6, -17, -16);
  ctx.bezierCurveTo(-24, -48, -21, -92, 0, -100);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath(); ctx.ellipse(-8, -72, 6, 20, 0.25, 0, Math.PI * 2); ctx.fill();

  // Propeller blur disc at the nose, with two blade ghosts chasing each other.
  const spin = time * (14 + s.throttle * 46);
  ctx.fillStyle = `rgba(40,36,32,${0.10 + s.throttle * 0.10})`;
  ctx.beginPath(); ctx.ellipse(0, -120, 86, 15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(50,44,40,0.65)'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  for (let i = 0; i < 2; i++) {
    const a = spin + i * Math.PI;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * -80, -120 + Math.sin(a) * 13);
    ctx.lineTo(Math.cos(a) * 80, -120 - Math.sin(a) * 13);
    ctx.stroke();
  }
  ctx.fillStyle = '#e2603f';
  ctx.beginPath(); ctx.ellipse(0, -120, 13, 9, 0, 0, Math.PI * 2); ctx.fill();

  // Landing gear: legs and spatted wheels appear when the gear is down.
  if (s.gearDown || s.onGround) {
    ctx.strokeStyle = '#4a4238'; ctx.lineWidth = 6;
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(side * 20, 52); ctx.lineTo(side * 52, 104); ctx.stroke();
      ctx.fillStyle = '#2c2c30';
      ctx.beginPath(); ctx.ellipse(side * 56, 112, 13, 19, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e8e2d2';
      ctx.beginPath(); ctx.ellipse(side * 56, 112, 5.5, 8, 0, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Nav lights: red port, green starboard, white tail strobe.
  const blink = Math.sin(time * 5.2) > 0.55;
  const lights = [[-282, 0, '#ff4b4b'], [282, 0, '#43e07a'], [0, 156, blink ? '#ffffff' : '#cfd8dc']];
  for (const [lx, ly, colour] of lights) {
    ctx.fillStyle = colour; ctx.shadowColor = colour; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.arc(lx, ly, 5.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.shadowBlur = 0;
  ctx.restore();
}

// Cockpit view: glareshield, pillars and a lit six-pack of instruments.
export function drawCockpitFrame(ctx, s, width, height, time) {
  const W = width, H = height;
  ctx.fillStyle = '#22262c';
  ctx.beginPath();
  ctx.moveTo(0, H); ctx.lineTo(0, H * 0.80);
  ctx.quadraticCurveTo(W * 0.5, H * 0.70, W, H * 0.80);
  ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#31363f';
  ctx.beginPath();
  ctx.moveTo(0, H * 0.815);
  ctx.quadraticCurveTo(W * 0.5, H * 0.715, W, H * 0.815);
  ctx.lineTo(W, H * 0.845);
  ctx.quadraticCurveTo(W * 0.5, H * 0.75, 0, H * 0.845);
  ctx.closePath(); ctx.fill();
  // Windscreen pillars and centre post.
  ctx.fillStyle = 'rgba(28,32,38,0.92)';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(W / 2 + side * W * 0.5, H * 0.86);
    ctx.lineTo(W / 2 + side * W * 0.34, 0);
    ctx.lineTo(W / 2 + side * W * 0.40, 0);
    ctx.lineTo(W / 2 + side * W * 0.5, H * 0.72);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillRect(W / 2 - 3, 0, 6, H * 0.16);
  // Nose cowling and prop arc at the bottom centre.
  ctx.fillStyle = '#e2603f';
  ctx.beginPath(); ctx.ellipse(W / 2, H * 0.845, W * 0.075, H * 0.045, 0, Math.PI, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = `rgba(40,36,32,${0.16 + s.throttle * 0.14})`;
  ctx.lineWidth = 10;
  ctx.beginPath(); ctx.arc(W / 2, H * 0.86, W * 0.16, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
  // Yoke.
  ctx.save();
  ctx.translate(W / 2, H * 0.93); ctx.rotate(-s.bank * 0.7);
  ctx.strokeStyle = '#15181d'; ctx.lineWidth = Math.max(7, H * 0.012); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-W * 0.075, 0); ctx.quadraticCurveTo(0, -H * 0.035, W * 0.075, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -H * 0.01); ctx.lineTo(0, H * 0.07); ctx.stroke();
  ctx.restore();
}
