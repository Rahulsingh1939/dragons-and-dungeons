// Feet are the contact point for both enemies and pickups.
export function bounce(body, dt, damping) {
  if (body.y === body.homeY && !body.vy) return;
  body.vy += 540 * dt;
  body.y += body.vy * dt;
  if (body.y >= body.homeY) {
    body.y = body.homeY;
    const rebound = body.vy * damping;
    body.vy = rebound > 22 ? -rebound : 0;
  }
}
