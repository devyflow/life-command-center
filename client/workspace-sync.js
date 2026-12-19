function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function own(record, key) {
  return Object.hasOwn(record, key) ? record[key] : undefined;
}

export function sameValue(left, right) {
  if (left === right) return true;
  if (Array.isArray(left) && Array.isArray(right)) {
    return left.length === right.length && left.every((value, index) => sameValue(value, right[index]));
  }
  if (!isObject(left) || !isObject(right)) return false;
  const keys = Object.keys(left);
  return keys.length === Object.keys(right).length
    && keys.every(key => Object.hasOwn(right, key) && sameValue(left[key], right[key]));
}

function stableKey(value) {
  const id = isObject(value) ? value.id : value;
  return typeof id === 'number' || typeof id === 'string' ? JSON.stringify(id) : null;
}

function indexed(list) {
  const entries = new Map();
  for (const item of list) {
    const key = stableKey(item);
    if (key === null || entries.has(key)) return null;
    entries.set(key, item);
  }
  return entries;
}

function moved(base, side) {
  const baseSet = new Set(base), sideSet = new Set(side);
  return !sameValue(base.filter(key => sideSet.has(key)), side.filter(key => baseSet.has(key)));
}

function mergeOrder(primary, secondary) {
  const order = primary.slice();
  const included = new Set(primary);
  let next = null;
  for (let i = secondary.length - 1; i >= 0; i--) {
    const key = secondary[i];
    if (!included.has(key)) {
      order.splice(next === null ? order.length : order.indexOf(next), 0, key);
      included.add(key);
    }
    next = key;
  }
  return order;
}

// Three-way merge from the last state this browser and the server agreed on.
// Independent changes survive. Ambiguous changes wait for an explicit choice.
export function mergeWorkspace(base, local, cloud, preference = 'local') {
  const conflicts = [];
  function choose(localValue, cloudValue, path) {
    conflicts.push(path);
    return preference === 'cloud' ? cloudValue : localValue;
  }

  function visit(previous, here, there, path) {
    if (sameValue(here, there)) return here;
    if (sameValue(previous, here)) return there;
    if (sameValue(previous, there)) return here;
    if (['updatedAt', 'lastOpenedAt'].includes(path.at(-1)) && typeof here === 'string' && typeof there === 'string') {
      return here > there ? here : there;
    }
    if (isObject(here) && isObject(there) && (previous === undefined || isObject(previous))) {
      const original = previous ?? {};
      const entries = [];
      for (const key of new Set([...Object.keys(original), ...Object.keys(here), ...Object.keys(there)])) {
        const value = visit(own(original, key), own(here, key), own(there, key), [...path, key]);
        if (value !== undefined) entries.push([key, value]);
      }
      return Object.fromEntries(entries);
    }
    if (Array.isArray(here) && Array.isArray(there) && (previous === undefined || Array.isArray(previous))) {
      const original = indexed(previous ?? []), left = indexed(here), right = indexed(there);
      if (original && left && right) {
        const values = new Map();
        for (const key of new Set([...original.keys(), ...left.keys(), ...right.keys()])) {
          const value = visit(original.get(key), left.get(key), right.get(key), [...path, JSON.parse(key)]);
          if (value !== undefined) values.set(key, value);
        }
        const orderedKeys = list => [...list.keys()].filter(key => values.has(key));
        const oldOrder = orderedKeys(original), leftOrder = orderedKeys(left), rightOrder = orderedKeys(right);
        const leftMoved = moved(oldOrder, leftOrder), rightMoved = moved(oldOrder, rightOrder);
        const shared = new Set(oldOrder);
        const leftReorder = leftOrder.filter(key => shared.has(key)), rightReorder = rightOrder.filter(key => shared.has(key));
        const prioritizeCloud = rightMoved && (!leftMoved
          || (moved(leftReorder, rightReorder) && choose('local', 'cloud', [...path, 'order']) === 'cloud'));
        return mergeOrder(prioritizeCloud ? rightOrder : leftOrder, prioritizeCloud ? leftOrder : rightOrder)
          .map(key => values.get(key));
      }
    }
    return choose(here, there, path);
  }

  return { state: structuredClone(visit(base, local, cloud, [])), conflicts };
}
