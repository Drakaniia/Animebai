//! Brave's adblock-rust engine over EasyList and uBlock lists. Bundled copies load first;
//! copies in the app cache dir are refreshed once a day and swapped in.
use adblock::lists::{FilterSet, ParseOptions};
use adblock::request::Request;
use adblock::Engine;
use std::path::{Path, PathBuf};
use std::sync::{Arc, RwLock};
use std::time::{Duration, SystemTime};
use url::Url;

/// Embed frames load cosmetic CSS from this host. Request interceptors answer it; DNS never does.
pub const COSMETIC_HOST: &str = "animebai-adblock.invalid";
const REFRESH_AFTER: Duration = Duration::from_secs(24 * 60 * 60);
const MAX_LIST_BYTES: usize = 20 * 1024 * 1024;
const MAX_TOKENS: usize = 1000;

const BUNDLED: &[(&str, &str)] = &[
    ("easylist", include_str!("../../filters/easylist.txt")),
    ("ubo-filters", include_str!("../../filters/ubo-filters.txt")),
    ("ubo-badware", include_str!("../../filters/ubo-badware.txt")),
    ("ubo-quick-fixes", include_str!("../../filters/ubo-quick-fixes.txt")),
    ("peter-lowe", include_str!("../../filters/peter-lowe.txt")),
];

#[derive(serde::Deserialize)]
struct FilterList {
    name: String,
    url: String,
}

static ENGINE: RwLock<Option<Arc<Engine>>> = RwLock::new(None);

fn current() -> Option<Arc<Engine>> {
    ENGINE.read().ok()?.clone()
}

fn lists() -> Vec<FilterList> {
    serde_json::from_str(include_str!("../../filters/lists.json")).expect("filters/lists.json is valid")
}

fn bundled(name: &str) -> &'static str {
    BUNDLED.iter().find(|(n, _)| *n == name).map_or("", |(_, text)| text)
}

fn is_filter_list(text: &str) -> bool {
    text.len() <= MAX_LIST_BYTES && text.trim_start().starts_with(['[', '!'])
}

fn build(texts: impl IntoIterator<Item = String>) -> Engine {
    let mut set = FilterSet::new(false);
    for text in texts {
        set.add_filter_list(text, ParseOptions::default());
    }
    Engine::new_with_filter_set(set)
}

fn load_and_swap(cache_dir: &Path) {
    let texts = lists().into_iter().map(|list| {
        std::fs::read_to_string(cache_dir.join(format!("{}.txt", list.name)))
            .ok()
            .filter(|text| is_filter_list(text))
            .unwrap_or_else(|| bundled(&list.name).to_string())
    });
    let engine = Arc::new(build(texts));
    if let Ok(mut slot) = ENGINE.write() {
        *slot = Some(engine);
    }
}

fn is_stale(path: &Path) -> bool {
    std::fs::metadata(path)
        .and_then(|meta| meta.modified())
        .ok()
        .and_then(|modified| SystemTime::now().duration_since(modified).ok())
        .is_none_or(|age| age >= REFRESH_AFTER)
}

async fn refresh(cache_dir: &Path) -> bool {
    let mut updated = false;
    for list in lists() {
        let path = cache_dir.join(format!("{}.txt", list.name));
        if !is_stale(&path) {
            continue;
        }
        let Ok(res) = crate::proxy::http_client().get(&list.url).send().await else {
            continue;
        };
        if !res.status().is_success() {
            continue;
        }
        let Ok(text) = res.text().await else {
            continue;
        };
        // A captive portal or error page must not replace a working list.
        if !is_filter_list(&text) {
            continue;
        }
        let tmp = path.with_extension("tmp");
        if tokio::fs::write(&tmp, &text).await.is_ok() && tokio::fs::rename(&tmp, &path).await.is_ok() {
            updated = true;
        }
    }
    updated
}

/// Builds the engine off the main thread. Until it is ready, only the built-in rules apply.
pub fn init(cache_dir: PathBuf) {
    tauri::async_runtime::spawn(async move {
        let _ = tokio::fs::create_dir_all(&cache_dir).await;
        let dir = cache_dir.clone();
        let _ = tauri::async_runtime::spawn_blocking(move || load_and_swap(&dir)).await;
        if refresh(&cache_dir).await {
            let _ = tauri::async_runtime::spawn_blocking(move || load_and_swap(&cache_dir)).await;
        }
    });
}

fn engine_blocks(engine: &Engine, url: &str, source: &str, request_type: &str) -> bool {
    Request::new(url, source, request_type, "GET")
        .is_ok_and(|request| engine.check_network_request(&request).should_block())
}

/// `request_type` uses the WebExtensions names: "script", "image", "sub_frame", "xmlhttprequest", "other"...
pub fn matches(url: &str, source: &str, request_type: &str) -> bool {
    current().is_some_and(|engine| engine_blocks(&engine, url, source, request_type))
}

fn css_for(engine: &Engine, parsed: &Url) -> String {
    let mut page = None;
    let (mut classes, mut ids) = (Vec::new(), Vec::new());
    for (key, value) in parsed.query_pairs() {
        match &*key {
            "url" => page = Some(value.into_owned()),
            "c" if classes.len() < MAX_TOKENS => classes.push(value.into_owned()),
            "i" if ids.len() < MAX_TOKENS => ids.push(value.into_owned()),
            _ => {}
        }
    }
    let Some(page) = page else {
        return String::new();
    };
    let resources = engine.url_cosmetic_resources(&page);
    let selectors: Vec<String> = match parsed.path() {
        "/page" => resources.hide_selectors.into_iter().collect(),
        "/generic" if !resources.generichide => {
            engine.hidden_class_id_selectors(&classes, &ids, &resources.exceptions)
        }
        _ => Vec::new(),
    };
    // One rule per selector: a single invalid selector would void a combined selector list.
    selectors
        .iter()
        .map(|selector| format!("{selector}{{display:none!important}}\n"))
        .collect()
}

/// Answers `https://animebai-adblock.invalid/{page,generic}?url=…` with CSS hiding ad elements.
/// Returns `None` for any other URL.
pub fn cosmetic_css(request_url: &str) -> Option<String> {
    let parsed = Url::parse(request_url).ok()?;
    if parsed.host_str() != Some(COSMETIC_HOST) {
        return None;
    }
    Some(current().map(|engine| css_for(&engine, &parsed)).unwrap_or_default())
}

#[cfg(target_os = "android")]
mod jni_bridge {
    use jni::objects::{JClass, JString};
    use jni::sys::{jboolean, jstring, JNI_FALSE};
    use jni::JNIEnv;

    #[unsafe(no_mangle)]
    pub extern "system" fn Java_com_animebai_app_AdblockNative_shouldBlock(
        mut env: JNIEnv,
        _class: JClass,
        url: JString,
        source: JString,
        request_type: JString,
    ) -> jboolean {
        let mut read = |value: &JString| -> Option<String> { env.get_string(value).ok().map(Into::into) };
        let (Some(url), Some(source), Some(request_type)) = (read(&url), read(&source), read(&request_type)) else {
            return JNI_FALSE;
        };
        // Same rules as desktop: built-in rotating hosts and proxy unwrapping, then the engine.
        crate::adblock::is_ad_request(&url, &source, &request_type).into()
    }

    #[unsafe(no_mangle)]
    pub extern "system" fn Java_com_animebai_app_AdblockNative_cosmeticCss(
        mut env: JNIEnv,
        _class: JClass,
        url: JString,
    ) -> jstring {
        let css = env
            .get_string(&url)
            .ok()
            .and_then(|url| super::cosmetic_css(&String::from(url)));
        match css.map(|css| env.new_string(css)) {
            Some(Ok(value)) => value.into_raw(),
            _ => std::ptr::null_mut(),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_listed_filter_is_bundled_and_parses() {
        for list in lists() {
            assert!(is_filter_list(bundled(&list.name)), "{} missing or invalid", list.name);
        }
        let engine = build(BUNDLED.iter().map(|(_, text)| text.to_string()));
        let page = "https://embed.example/e/1";
        assert!(engine_blocks(&engine, "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js", page, "script"));
        assert!(!engine_blocks(&engine, "https://d1234.cloudfront.net/hls/seg-1.ts", page, "xmlhttprequest"));
        assert!(!engine_blocks(&engine, "https://graphql.anilist.co/", "http://localhost:1420/", "xmlhttprequest"));

        // Filter-list false positives on these would break playback or metadata.
        let app = "http://tauri.localhost/";
        for embed in [
            "https://megaplay.buzz/stream/ani/21/1/sub",
            "https://play.anihoshi.tv/embed/anilist/21/1/sub",
            "https://vidlink.pro/anime/21/1/sub",
            "https://vidnest.fun/anime/21/1/sub",
            "https://vidnest.fun/animepahe/21/1/sub",
            "https://kuroko.cc/embed/ani/104578/2/sub",
            "https://vidhawk.buzz/embed/ani/104578/2/dub",
            "https://vidnest.fun/tv/1429/3/14",
            "https://player.vidzee.wtf/embed/tv/1429/3/14",
            "https://vidrock.net/tv/1429/3/14",
            "https://animekai.be/browse",
            "https://animewave.to/filter",
            "https://hianime.win/search",
            "https://miruro.ro/",
            "https://over9000.stream/search.php",
        ] {
            assert!(!engine_blocks(&engine, embed, app, "sub_frame"), "blocks embed {embed}");
        }
        for api in [
            "https://api.ani.zip/mappings?anilist_id=104578",
            "https://api.jikan.moe/v4/anime/21",
            "https://api.themoviedb.org/3/movie/550",
            "https://opensubtitles-v3.strem.io/subtitles/series/tt0903747:1:2.json",
        ] {
            assert!(!engine_blocks(&engine, api, app, "xmlhttprequest"), "blocks api {api}");
        }
    }

    #[test]
    fn serves_page_and_generic_css() {
        let engine = build(["example.com##.promo-box\n##.ad-banner\n".to_string()]);
        let page = Url::parse("https://animebai-adblock.invalid/page?url=https%3A%2F%2Fexample.com%2F").unwrap();
        assert!(css_for(&engine, &page).contains(".promo-box{display:none!important}"));
        let generic =
            Url::parse("https://animebai-adblock.invalid/generic?url=https%3A%2F%2Fother.com%2F&c=ad-banner&c=player")
                .unwrap();
        assert_eq!(css_for(&engine, &generic), ".ad-banner{display:none!important}\n");
        assert_eq!(cosmetic_css("https://example.com/page?url=x"), None);
    }
}
