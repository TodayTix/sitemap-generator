// Items sharing a key, in their original order, so a match is found without scanning the whole list
module.exports = (items, toKey) => {
  const groups = new Map();
  for (const item of items) {
    const key = toKey(item);
    const group = groups.get(key);
    if (group) {
      group.push(item);
    } else {
      groups.set(key, [item]);
    }
  }
  return groups;
};
