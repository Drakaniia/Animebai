import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  countdownLabel,
  dueReminders,
  filterUpcomingItems,
  formatReleaseDate,
  groupUpcomingByDate,
  nextSeasonInfo,
  normalizeRegion,
  toReminder,
  upcomingWindowRange,
  type UpcomingItem,
} from "./upcoming.ts";
import { loadReminders, loadSettings, removeReminderItem, toggleReminderItem, type StorageLike } from "./storage.ts";

function memoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
  };
}

const makeItem = (overrides: Partial<UpcomingItem>): UpcomingItem => ({
  id: 1,
  mediaType: "tv",
  title: "Test Anime",
  overview: "",
  posterPath: null,
  backdropPath: null,
  releaseDate: "2026-12-28",
  voteAverage: 8.1,
  genreIds: [],
  releaseKind: "digital",
  ...overrides,
});

describe("upcoming helpers", () => {
  it("normalizes region codes with PH as default", () => {
    assert.equal(normalizeRegion(undefined), "PH");
    assert.equal(normalizeRegion("jp"), "JP");
    assert.equal(normalizeRegion("XX"), "PH");
  });

  it("rolls next season over to Winter next year in December", () => {
    const dec = new Date("2026-12-24T04:00:00Z");
    assert.deepEqual(nextSeasonInfo(dec), {
      season: "WINTER",
      year: 2027,
      from: "2027-01-01",
      to: "2027-03-31",
      label: "Winter 2027",
    });
  });

  it("builds accurate date ranges and countdown labels", () => {
    const now = new Date("2026-12-24T04:00:00Z");
    assert.deepEqual(upcomingWindowRange("week", now), { from: "2026-12-24", to: "2026-12-31", label: "This Week" });
    assert.equal(countdownLabel({ releaseDate: "2026-12-24" }, now), "Today");
    assert.equal(countdownLabel({ releaseDate: "2026-12-25" }, now), "Tomorrow");
    assert.equal(
      countdownLabel({ releaseDate: "", airingAt: Math.floor(now.getTime() / 1000) + 2 * 86400 + 4 * 3600, nextEpisode: 12 }, now),
      "Ep 12 · 2d 4h",
    );
    assert.equal(formatReleaseDate("2027-01-08", now), "Jan 8, 2027");
  });

  it("filters cinema vs digital/tv anime and groups by date", () => {
    const now = new Date("2026-12-24T04:00:00Z");
    const items = [
      makeItem({ id: 1, mediaType: "movie", releaseDate: "2026-12-29", releaseKind: "cinema" }),
      makeItem({ id: 2, mediaType: "tv", releaseDate: "2026-12-26", releaseKind: "tv" }),
      makeItem({ id: 3, mediaType: "tv", releaseDate: "2027-01-12", releaseKind: "tv" }),
    ];
    assert.deepEqual(filterUpcomingItems(items, { window: "week", kind: "cinema" }, now).map((i) => i.id), [1]);
    assert.deepEqual(filterUpcomingItems(items, { window: "week", kind: "digital" }, now).map((i) => i.id), [2]);
    const groups = groupUpcomingByDate(items, now);
    assert.deepEqual(groups.map((g) => g.dateKey), ["2026-12-26", "2026-12-29", "2027-01-12"]);
  });

  it("persists region and reminders and detects due reminders", () => {
    const store = memoryStorage();
    assert.equal(loadSettings(store).region, "PH");
    const r = toReminder(makeItem({ id: 42, releaseDate: "2026-12-24" }), 1000);
    toggleReminderItem(r, store);
    assert.equal(loadReminders(store).length, 1);
    assert.equal(dueReminders(loadReminders(store), new Date("2026-12-24T04:00:00Z")).length, 1);
    removeReminderItem(42, "tv", store);
    assert.equal(loadReminders(store).length, 0);
  });
});
