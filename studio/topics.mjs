// Textbook topics are grouped by the existing knowledge tree. Load only the apparatus for the chosen area.
export async function loadTopic(lesson) {
  if (lesson.g <= 2) return (await import("./topics-basics.mjs")).basicsTopics[lesson.id];
  if (lesson.g <= 4) return (await import("./topics-interactions.mjs")).interactionTopics[lesson.id];
  return (await import("./topics-vectors.mjs")).vectorTopics[lesson.id];
}
