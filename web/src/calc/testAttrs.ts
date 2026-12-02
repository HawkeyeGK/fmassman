import { ATTR_KEYS, type Attr, type AttrKey, type Attrs } from './attrs';

/** Test helper: every attribute set to one value, with optional overrides. */
export function attrsOf(value: Attr, overrides: Partial<Record<AttrKey, Attr>> = {}): Attrs {
  const attrs = {} as Attrs;
  for (const key of ATTR_KEYS) attrs[key] = overrides[key] ?? value;
  return attrs;
}
