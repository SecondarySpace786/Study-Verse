type Row = Record<string, unknown>;

const union = (a: unknown, b: unknown) => [...new Set([...((a as number[]) ?? []), ...((b as number[]) ?? [])])].sort((x, y) => x - y);
const max = (a: unknown, b: unknown) => Math.max(Number(a) || 0, Number(b) || 0);
const either = (a: unknown, b: unknown) => !!a || !!b;

/** Fields where keeping both sides is safer than letting the newer write win. */
const MERGE: Record<string, Record<string, (local: unknown, remote: unknown) => unknown>> = {
  books: { readPages: union, lastOpenedAt: max, hasFile: either },
  questions: { important: either, learned: either, revise: either, difficult: either, wrongCount: max },
};

/** Used when a device joins an account and both sides already hold the same record. */
export function mergeFirstLink(table: string, local: Row, remote: Row): Row {
  const merged = { ...local, ...remote };
  for (const [field, combine] of Object.entries(MERGE[table] ?? {})) {
    if (field in local || field in remote) merged[field] = combine(local[field], remote[field]);
  }
  return merged;
}

/** Pages read on two devices are both kept, whichever write is newer. */
export function mergeIncoming(table: string, local: Row, remote: Row): Row {
  return table === "books" ? { ...remote, readPages: union(local.readPages, remote.readPages) } : remote;
}
