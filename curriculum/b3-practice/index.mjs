export const practiceIds = Object.freeze([
  "B3-9-1",
  "B3-9-2",
  "B3-9-3",
  "B3-9-4",
  "B3-9",
  "B3-10-1",
  "B3-10-2",
  "B3-10-3",
  "B3-10-4",
  "B3-10-5",
  "B3-10"
]);
export const hasPractice = id => practiceIds.includes(id);
export async function loadPractice(id) {
  if (!hasPractice(id)) throw new RangeError("未收录此节或章的教材练习：" + id);
  return import("./" + id + ".mjs");
}
