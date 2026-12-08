// Printed edition: 人教版《普通高中教科书 物理 必修第二册》.
// The IDs follow chapter and section numbers; chapter keys contain both A and B groups.
export const practiceIds = Object.freeze([
  "B2-5-1", "B2-5-2", "B2-5-3", "B2-5-4", "B2-5",
  "B2-6-1", "B2-6-2", "B2-6-3", "B2-6-4", "B2-6",
  "B2-7-1", "B2-7-2", "B2-7-3", "B2-7-4", "B2-7-5", "B2-7",
  "B2-8-1", "B2-8-2", "B2-8-3", "B2-8-4", "B2-8-5", "B2-8",
]);
export const hasPractice = id => practiceIds.includes(id);
export async function loadPractice(id) {
  if (!hasPractice(id)) throw new RangeError("未收录此节或章的教材练习：" + id);
  return import("./" + id + ".mjs");
}
