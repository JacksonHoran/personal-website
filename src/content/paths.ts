/** Reads and writes one field of the content by its address, such as "stops.2.card.stats.0.value". */

type Node = Record<string, unknown>;
const isNode = (value: unknown): value is Node => typeof value === 'object' && value !== null;

export function getAt(root: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((node, key) => (isNode(node) ? node[key] : undefined), root);
}

/** Returns a copy with one field changed. Setting undefined removes the field. */
export function setAt<T>(root: T, path: string, value: unknown): T {
  const [key = '', ...rest] = path.split('.');
  if (!isNode(root)) throw new Error(`There is nothing at ${path}`);
  const copy = (Array.isArray(root) ? [...root] : { ...root }) as Node;
  const next = rest.length ? setAt(copy[key], rest.join('.'), value) : value;
  if (next === undefined) delete copy[key];
  else copy[key] = next;
  return copy as T;
}
