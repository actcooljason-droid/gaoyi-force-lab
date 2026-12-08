// Keep the catalogue synchronous and load only the selected volume's models.
const volumes = {
  B3: {sections: {'9-1':3,'9-2':3,'9-3':3,'9-4':3,'10-1':3,'10-2':3,'10-3':2,'10-4':4,'10-5':4,
    '11-1':3,'11-2':3,'11-3':4,'11-4':4,'11-5':3,
    '12-1':4,'12-2':5,'12-3':5,'12-4':4,
    '13-1':3,'13-2':3,'13-3':3,'13-4':3,'13-5':3}, load: () => import('./b3.mjs')},
  B2: {sections: {
    '5-1':2,'5-2':2,'5-3':2,'5-4':3,
    '6-1':3,'6-2':3,'6-3':2,'6-4':3,
    '7-1':2,'7-2':3,'7-3':3,'7-4':3,'7-5':3,
    '8-1':3,'8-2':3,'8-3':3,'8-4':4,'8-5':4
  }, load: () => import('./b2.mjs')}
};
export const extendedPointIds = Object.keys(volumes).flatMap(book =>
  Object.entries(volumes[book].sections).flatMap(([section, count]) =>
    Array.from({length: count}, (_, k) => book + '-' + section + '-K' + (k + 1))));
const available = new Set(extendedPointIds);
export const hasExtendedExperiment = id => available.has(id);
export async function loadExtendedExperiment(id) {
  if (!hasExtendedExperiment(id)) return null;
  const {experiments} = await volumes[id.split('-')[0]].load();
  return experiments[id];
}
