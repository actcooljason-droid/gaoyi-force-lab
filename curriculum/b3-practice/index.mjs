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
  "B3-10",
  "B3-11-1",
  "B3-11-2",
  "B3-11-3",
  "B3-11-4",
  "B3-11-5",
  "B3-11",
  "B3-12-1",
  "B3-12-2",
  "B3-12-3",
  "B3-12-4",
  "B3-12",
  "B3-13-1",
  "B3-13-2",
  "B3-13-3",
  "B3-13-4",
  "B3-13-5",
  "B3-13"
]);
export const hasPractice = id => practiceIds.includes(id);
export async function loadPractice(id) {
  if (!hasPractice(id)) throw new RangeError("未收录此节或章的教材练习：" + id);
  return import("./" + id + ".mjs");
}
