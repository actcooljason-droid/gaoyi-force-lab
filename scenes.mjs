import { basics } from "./scene-basics.mjs";
import { interactions } from "./scene-interactions.mjs";
import { vectors } from "./scene-vectors.mjs";
import { equilibrium } from "./scene-equilibrium.mjs";

const scenes = { ...basics, ...interactions, ...vectors, ...equilibrium };
export function sceneFor(id) {
  return scenes[id];
}
