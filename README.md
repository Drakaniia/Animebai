# Animebai

Cross-platform anime app built with **Tauri v2**, **Svelte 5**, **TypeScript**, and **hls.js** targeting Windows/macOS/Linux desktop and Android (with iOS ready on macOS).

## Features

- **Dark anime UI**: Hero banner, Continue Watching, horizontal poster carousels, studio channels, Explore/Search with Type/Genre/Year filters, Watchlist, and Watch/Detail view with Episodes, voice cast, trailers, recommendations, and search links to AnimeKai, HiAnime, AnimeWave, Over9000, and Miruro.
- **Multi-source video player**: Adaptive HLS (`.m3u8`) via `hls.js`, direct `.mp4` playback, HLS quality switching, remote & local `.srt`/`.vtt` subtitles (auto-converted to WebVTT), server switcher, and sandboxed iframe embed fallback.
- **Offline movies**: Choose **Download** on a movie with a direct MP4 or WebM source, then open **Downloads** from the app menu to watch or remove the local copy. Downloads run while the app is open. HLS and iframe sources require a separate direct video source for downloads.
- **Rust CORS Proxy**: Built-in Tauri `proxy_fetch_bytes` / `proxy_fetch_text` commands (using `reqwest` with `rustls-tls`) forward custom headers and bypass WebView CORS limits on desktop and mobile.
- **Pluggable Media Providers** (configured in Settings):
  - **Stremio Addons** (`.../manifest.json`)
  - **Jellyfin** (server URL + API key)
  - **Embed URL Templates** (`{anilistId}`, `{malId}`, `{type}`, `{season}`, `{episode}`; `{tmdbId}` is an alias of `{anilistId}`)
  - **Custom JSON Endpoints**
  - Direct URL paste inside the player
- **AniList metadata**: Titles, episodes, studios, and trailers come from the public [AniList GraphQL API](https://docs.anilist.co). No API key needed. AniList rate-limits to about 30 requests per minute.
- **Local-first storage**: Providers, watchlist, and playback progress stored in `localStorage`.

## Development

### Automatic playback servers

Animebai includes up to 17 server options. MegaPlay, VidLink, VidNest, Anihoshi,
[Kuroko](https://kuroko.cc/developers) and [VidHawk](https://vidhawk.buzz/)
accept anime IDs. Anime movies use episode 1 on these servers.

Three more options use [AniZip](https://api.ani.zip/mappings?anilist_id=104578)
to look up a TMDB ID and TV episode numbering for VidNest, VidZee and VidRock.
For example, Attack on Titan Season 3 Part 2 episode 2 maps to season 3 episode 14.
Animebai skips these options if the mapping is missing or takes longer than 1.5 seconds.
Templates can use `{mappedTmdbId}`, `{mappedSeason}` and `{mappedEpisode}`.
The original `{tmdbId}` placeholder remains an alias for the AniList ID.
Templates requiring a MAL ID are omitted if AniList has none.
Provider availability and playback are not guaranteed; mirrors can share outages.

Disable unwanted servers in Settings and save. Saved providers take precedence
over bundled defaults with the same ID. Removing a default makes it return on the
next reload; disable it to keep it off. Set `VITE_DEFAULT_PROVIDERS` to a JSON array
to replace the bundled defaults, or `[]` to omit defaults (saved providers remain).
Restart Vite or rebuild the app after changing this environment variable.

The player tries each available server once when a frame times out or reports a
playback failure. In the native app, it also checks for persistent error messages
inside the player. Some providers show a blank page or hide errors in nested frames.
Use **Next server** or the server dropdown to switch manually at any time.
Embedded players control their own subtitles and may not report progress.

See the embed documentation for [VidNest](https://vidnest.fun/),
[VidZee](https://vidzee.wtf/) and [VidRock](https://vidrock.net/).

```bash
pnpm install
cp .env.example .env   # optional: set VITE_DEFAULT_PROVIDERS
```

### Desktop

```bash
pnpm tauri dev
pnpm tauri build
```

### Android (Windows/macOS/Linux)

Requires Android SDK (`ANDROID_HOME`), NDK (`NDK_HOME`), JDK (`JAVA_HOME`), and Rust Android targets.

```bash
pnpm tauri android dev
pnpm tauri android build
```

### iOS (macOS + Xcode)

```bash
pnpm tauri ios init
pnpm tauri ios dev
```

## Verification

```bash
pnpm check
pnpm test
pnpm build
cargo test --manifest-path src-tauri/Cargo.toml
```
