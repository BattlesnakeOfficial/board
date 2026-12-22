import type { Frame, Shouts } from "./types";

// The engine only includes a shout in the frame for the turn it was sent on. To give viewers
// a chance to read it we keep showing it for this many more frames. Together with the frame
// it was sent on that's one second of playback at the default speed.
export const SHOUT_LINGER_FRAMES = 5;

// Returns what each snake has to say as of the frame at the given index: its most recent shout
// from that frame or the few frames before it. Snakes that have been quiet are left out, and
// so is a shout that's only whitespace.
//
// The result depends on the frames alone and not on how playback got there. Stepping, scrubbing
// and replaying all show the same shouts on the same turn.
export function latestShouts(frames: Frame[], index: number): Shouts {
  // Snake IDs come from the engine, so don't let one be mistaken for a built-in property
  const shouts: Shouts = Object.create(null);
  const lastIndex = Math.min(index, frames.length - 1);

  for (let i = Math.max(lastIndex - SHOUT_LINGER_FRAMES, 0); i <= lastIndex; i++) {
    for (const snake of frames[i].snakes) {
      if (snake.shout.trim()) {
        shouts[snake.id] = snake.shout;
      }
    }
  }

  return shouts;
}
