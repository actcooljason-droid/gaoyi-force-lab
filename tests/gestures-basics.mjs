// Coordinates are endpoints in the same 500 × 250 drawing space used by touch input.
export const gestures = {
  force: [{ action: "spring" }, { handle: "prediction", x: 330, y: 134 }],
  diagram: [{ handle: "tail", x: 196, y: 150 }, { handle: "tip", x: 196, y: 78 }],
  gravity: [{ handle: "gravity", x: 226, y: 198 }],
  center: [{ handle: "mark", x: 280, y: 132 }],
  contact: [{ handle: "jaw", x: 327, y: 130 }],
  deform: [
    { handle: "press", x: 223, y: 120 },
    { handle: "press", x: 223, y: 46 },
    { handle: "marker", x: 351, y: 120 },
  ],
  elastic: [{ handle: "ball", x: 248, y: 88 }, { handle: "prediction", x: 322, y: 172 }],
  hooke: [{ handle: "point", x: 281, y: 116 }],
};
