import { proxyFetchText } from "./proxy.ts";

export interface SkipQuery {
  malId: number;
  episode: number;
}

export interface SkipInterval {
  start: number;
  end: number;
}

export interface SkipTimes {
  op: SkipInterval | null;
  ed: SkipInterval | null;
}

export type ActiveSkipKind = "op" | "ed";

const EMPTY_SKIP: SkipTimes = { op: null, ed: null };
const cache = new Map<string, SkipTimes>();

export function parseAniSkipResponse(raw: unknown): SkipTimes {
  if (!raw || typeof raw !== "object") return EMPTY_SKIP;
  const results = (raw as { results?: unknown }).results;
  if (!Array.isArray(results)) return EMPTY_SKIP;

  let op: SkipInterval | null = null;
  let ed: SkipInterval | null = null;

  for (const item of results) {
    if (!item || typeof item !== "object") continue;
    const rec = item as {
      skipType?: unknown;
      interval?: { startTime?: unknown; endTime?: unknown };
    };
    const start = Number(rec.interval?.startTime);
    const end = Number(rec.interval?.endTime);
    if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end <= start) {
      continue;
    }
    if (rec.skipType === "op" && !op) op = { start, end };
    else if (rec.skipType === "ed" && !ed) ed = { start, end };
  }

  return { op, ed };
}

export function activeSkipSegment(
  times: SkipTimes | null,
  currentTime: number,
): { kind: ActiveSkipKind; interval: SkipInterval } | null {
  if (!times || !Number.isFinite(currentTime) || currentTime < 0) return null;
  if (times.op && currentTime >= times.op.start && currentTime < times.op.end - 0.5) {
    return { kind: "op", interval: times.op };
  }
  if (times.ed && currentTime >= times.ed.start && currentTime < times.ed.end - 0.5) {
    return { kind: "ed", interval: times.ed };
  }
  return null;
}

export async function fetchSkipTimes(
  query: SkipQuery,
  useRustProxy = true,
  fetcher: (url: string) => Promise<string> = (url) => proxyFetchText(url, undefined, useRustProxy),
): Promise<SkipTimes> {
  if (!query.malId || !query.episode) return EMPTY_SKIP;
  const key = `${query.malId}:${query.episode}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const url = `https://api.aniskip.com/v2/skip-times/${encodeURIComponent(String(query.malId))}/${encodeURIComponent(String(query.episode))}?types[]=op&types[]=ed&episodeLength=0`;
  try {
    const text = await fetcher(url);
    const parsed = parseAniSkipResponse(JSON.parse(text));
    cache.set(key, parsed);
    return parsed;
  } catch {
    // AniSkip returns 404 when no timestamps exist; cache miss-safe empty? No, only keep transient errors uncached.
    return EMPTY_SKIP;
  }
}

export function clearSkipCache(): void {
  cache.clear();
}
