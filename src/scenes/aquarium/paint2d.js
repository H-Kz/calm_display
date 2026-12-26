// Plain-canvas animals for the no-WebGL mode. Unit frame: nose at +.5, y down.
export function fish(c, wag, col, belly) {
  const y = s => wag * (.5 - s) * (.5 - s); c.beginPath(); c.moveTo(.5, 0); c.bezierCurveTo(.36, -.10, .08, -.13, -.30, y(-.30) - .03); c.lineTo(-.5, y(-.5) - .12); c.quadraticCurveTo(-.40, y(-.42), -.5, y(-.5) + .12); c.lineTo(-.30, y(-.30) + .03); c.bezierCurveTo(.08, .13, .36, .10, .5, 0); const g = c.createLinearGradient(0, -.12, 0, .12); g.addColorStop(0, col); g.addColorStop(.55, belly); g.addColorStop(1, col); c.fillStyle = g; c.fill();
  c.fillStyle = col; c.beginPath(); c.moveTo(.10, -.10); c.quadraticCurveTo(0, -.19, -.14, -.075); c.fill();
}
export function turtle(c, fl) {
  const flip = (x, y, a, L, w, col) => { c.save(); c.translate(x, y); c.rotate(a); const g = c.createLinearGradient(0, 0, L, 0); g.addColorStop(0, col[0]); g.addColorStop(1, col[1]); c.fillStyle = g; c.beginPath(); c.moveTo(-.03, -w * .5); c.bezierCurveTo(L * .35, -w * .95, L * .8, -w * .55, L, w * .5); c.bezierCurveTo(L * .7, w * .75, L * .3, w * .75, -.03, w * .5); c.fill(); c.restore(); };
  const a = Math.sin(fl), dark = ['rgb(48,58,44)', 'rgb(28,44,42)'], lit = ['rgb(66,94,80)', 'rgb(32,64,70)'];
  flip(.22, -.02, -1.75 + 1.0 * (1 - a) * .9, .42, .13, dark); flip(-.40, .05, 2.75 + .15 * a, .20, .09, dark);
  let g = c.createLinearGradient(.4, 0, .75, 0); g.addColorStop(0, 'rgb(54,80,70)'); g.addColorStop(1, 'rgb(40,66,62)'); c.fillStyle = g; c.beginPath(); c.moveTo(.38, -.07); c.bezierCurveTo(.50, -.10, .54, -.13, .63, -.115); c.bezierCurveTo(.70, -.10, .72, -.05, .69, -.03); c.bezierCurveTo(.62, .01, .50, .02, .38, .06); c.fill(); c.fillStyle = 'rgb(10,12,10)'; c.beginPath(); c.arc(.635, -.07, .011, 0, 7); c.fill();
  c.fillStyle = 'rgb(96,124,112)'; c.beginPath(); c.ellipse(0, .06, .45, .10, 0, 0, 7); c.fill();
  g = c.createRadialGradient(.02, -.24, .02, 0, -.02, .5); g.addColorStop(0, 'rgb(108,124,92)'); g.addColorStop(.55, 'rgb(60,84,70)'); g.addColorStop(1, 'rgb(26,52,56)'); const shell = () => { c.beginPath(); c.moveTo(.48, .03); c.bezierCurveTo(.40, -.17, .12, -.235, -.08, -.20); c.bezierCurveTo(-.32, -.16, -.45, -.03, -.52, .07); c.bezierCurveTo(-.30, .115, .30, .12, .48, .03); }; c.fillStyle = g; shell(); c.fill(); c.save(); shell(); c.clip(); c.strokeStyle = 'rgba(22,24,16,.65)'; c.lineWidth = .008; for (const x of [-.36, -.19, -.01, .17, .33]) { c.beginPath(); c.moveTo(x * .75, -.25); c.quadraticCurveTo(x * 1.06, -.08, x * 1.12, .12); c.stroke(); } c.beginPath(); c.moveTo(-.5, .035); c.quadraticCurveTo(0, .085, .47, -.005); c.stroke(); c.restore();
  flip(.26, .04, 1.9 - 1.5 * (.5 + .5 * a), .50, .15, lit); flip(-.38, .08, 2.4 - .15 * a, .22, .10, lit);
}
