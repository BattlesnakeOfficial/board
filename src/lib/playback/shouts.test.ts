import { describe, expect, test } from "vitest";

import { latestShouts, SHOUT_LINGER_FRAMES } from "./shouts";
import { engineEventToFrame, type Frame, type Shouts } from "./types";

// Builds one frame per entry, where each entry holds the shouts sent on that turn
function framesFromShouts(shoutsByTurn: Shouts[]): Frame[] {
  return shoutsByTurn.map((shouts, turn) =>
    engineEventToFrame(
      { Game: { Width: 11, Height: 11 } },
      {
        Turn: turn,
        Food: [],
        Hazards: [],
        Snakes: ["one", "two"].map((id) => ({
          ID: id,
          Name: `Snake ${id}`,
          Body: [{ X: 0, Y: 0 }],
          Death: null,
          Shout: shouts[id] ?? ""
        }))
      }
    )
  );
}

// A single frame with the given snakes, each as an ID and what it shouts
function frameWithSnakes(snakes: [string, string][]): Frame {
  return engineEventToFrame(
    { Game: { Width: 11, Height: 11 } },
    {
      Turn: 0,
      Food: [],
      Hazards: [],
      Snakes: snakes.map(([id, shout]) => ({
        ID: id,
        Name: `Snake ${id}`,
        Body: [{ X: 0, Y: 0 }],
        Death: null,
        Shout: shout
      }))
    }
  );
}

// A game of the given length where snake "one" shouts once
function framesWithOneShout(length: number, turn: number, shout: string): Frame[] {
  const shoutsByTurn: Shouts[] = Array.from({ length }, () => ({}));
  shoutsByTurn[turn] = { one: shout };
  return framesFromShouts(shoutsByTurn);
}

describe("engineEventToFrame", () => {
  test("copies the shout of each snake", () => {
    const [frame] = framesFromShouts([{ one: "hello" }]);

    expect(frame.snakes.map((snake) => snake.shout)).toEqual(["hello", ""]);
  });

  test("defaults to an empty shout when the engine sends none", () => {
    const frame = engineEventToFrame(
      { Game: { Width: 11, Height: 11 } },
      { Turn: 0, Food: [], Hazards: [], Snakes: [{ ID: "one", Body: [], Death: null }] }
    );

    expect(frame.snakes[0].shout).toBe("");
  });
});

describe("latestShouts", () => {
  test("leaves out snakes that have not shouted", () => {
    const frames = framesFromShouts([{}, {}, {}]);

    expect(latestShouts(frames, 2)).toEqual({});
  });

  test("shows a shout on the frame it was sent on", () => {
    const frames = framesWithOneShout(3, 1, "hello");

    expect(latestShouts(frames, 1)).toEqual({ one: "hello" });
  });

  test("does not look ahead", () => {
    const frames = framesWithOneShout(3, 1, "hello");

    expect(latestShouts(frames, 0)).toEqual({});
  });

  test("keeps showing a shout for a few frames", () => {
    const frames = framesWithOneShout(20, 1, "hello");

    for (let i = 1; i <= 1 + SHOUT_LINGER_FRAMES; i++) {
      expect(latestShouts(frames, i)).toEqual({ one: "hello" });
    }
  });

  test("drops a shout after that", () => {
    const frames = framesWithOneShout(20, 1, "hello");

    expect(latestShouts(frames, 2 + SHOUT_LINGER_FRAMES)).toEqual({});
    expect(latestShouts(frames, 19)).toEqual({});
  });

  test("shows the most recent shout", () => {
    const frames = framesFromShouts([{}, { one: "first" }, {}, { one: "second" }, {}]);

    expect(latestShouts(frames, 2)).toEqual({ one: "first" });
    expect(latestShouts(frames, 3)).toEqual({ one: "second" });
    expect(latestShouts(frames, 4)).toEqual({ one: "second" });
  });

  test("tracks each snake separately", () => {
    const frames = framesFromShouts([{}, { one: "hello" }, {}, { two: "goodbye" }]);

    expect(latestShouts(frames, 2)).toEqual({ one: "hello" });
    expect(latestShouts(frames, 3)).toEqual({ one: "hello", two: "goodbye" });
  });

  test("gives the same result however a frame is reached", () => {
    const frames = framesFromShouts([
      {},
      { one: "first" },
      {},
      {},
      {},
      {},
      {},
      {},
      { two: "second" }
    ]);

    const forwards = frames.map((_, i) => latestShouts(frames, i));
    const backwards = frames.map((_, i) => latestShouts(frames, frames.length - 1 - i)).reverse();

    expect(backwards).toEqual(forwards);
  });

  test("stops at the last loaded frame", () => {
    const frames = framesWithOneShout(3, 2, "hello");

    expect(latestShouts(frames, 10)).toEqual({ one: "hello" });
    expect(latestShouts([], 0)).toEqual({});
  });

  test("ignores a shout that is only whitespace", () => {
    const frames = framesFromShouts([{ two: "   " }, { one: "hello" }, { one: "   " }]);

    expect(latestShouts(frames, 0)).toEqual({});
    expect(latestShouts(frames, 2)).toEqual({ one: "hello" });
  });

  test("handles snake IDs that are also the name of an object property", () => {
    const frames = [
      frameWithSnakes([
        ["constructor", ""],
        ["__proto__", "hello"]
      ])
    ];
    const shouts = latestShouts(frames, 0);

    expect(shouts["constructor"]).toBeUndefined();
    expect(shouts["__proto__"]).toBe("hello");
  });

  test("returns shouts exactly as they were sent", () => {
    const shouts = ["All aboard! 🚂🐍", "<b>x</b>", "x".repeat(256)];

    for (const shout of shouts) {
      expect(latestShouts(framesWithOneShout(2, 1, shout), 1)).toEqual({ one: shout });
    }
  });
});
