// Target coordinates in the shared 500 × 250 board. Browser and unit tests use the same inputs.
export const gestures = {
  slide: [{ handle: "guess", x: 353, y: 132 }],
  static: [{ handle: "guess", x: 165, y: 136 }],
  drag: [{ handle: "guess", x: 305, y: 172 }],
  pair: [{ handle: "receiver", x: 154, y: 194 }, { handle: "guess", x: 106, y: 115 }],
  third: [{ handle: "t1", x: 139, y: 154 }, { handle: "t2", x: 252, y: 196 }, { handle: "t3", x: 365, y: 168 }],
  balancepair: [{ handle: "gravity", x: 274, y: 97 }, { handle: "pressure", x: 414, y: 172 }],
  freebody: [{ handle: "pressure", x: 289, y: 134 }, { handle: "normal", x: 253, y: 76 }],
};
