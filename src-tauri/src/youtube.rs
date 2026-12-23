//! The only network code in the app. It talks to https://www.youtube.com and nothing else.

use std::time::Duration;

use reqwest::{redirect, Client, Url};
use serde::Serialize;

const TIMEOUT: Duration = Duration::from_secs(15);
/// Channel pages are about 2.5 MB, feeds about 20 kB.
const MAX_BYTES: usize = 10 * 1024 * 1024;

#[derive(Serialize)]
pub struct Answer {
    status: u16,
    body: String,
}

pub fn is_allowed(url: &Url) -> bool {
    url.scheme() == "https"
        && url.host_str() == Some("www.youtube.com")
        && url.port().is_none()
        && url.username().is_empty()
        && url.password().is_none()
}

fn may_follow(redirects_so_far: usize, target: &Url) -> bool {
    redirects_so_far <= 5 && is_allowed(target)
}

/// True only for `https://www.youtube.com/watch?v=<11-character id>`.
pub fn is_video_url(url: &str) -> bool {
    url.strip_prefix("https://www.youtube.com/watch?v=")
        .is_some_and(|id| {
            id.len() == 11
                && id
                    .bytes()
                    .all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_')
        })
}

pub fn client() -> reqwest::Result<Client> {
    Client::builder()
        .user_agent("Mozilla/5.0 (compatible; YouTubeSorter/1.0)")
        .timeout(TIMEOUT)
        .redirect(redirect::Policy::custom(|attempt| {
            if may_follow(attempt.previous().len(), attempt.url()) {
                attempt.follow()
            } else {
                attempt.error("too many redirects, or one to another site")
            }
        }))
        .build()
}

pub async fn get(client: &Client, url: &str) -> Result<Answer, String> {
    let url = Url::parse(url).map_err(|e| e.to_string())?;
    if !is_allowed(&url) {
        return Err("only www.youtube.com is allowed".into());
    }
    let mut response = client
        .get(url)
        // "Reject all" for the consent page YouTube shows in some countries instead of the channel.
        .header("Cookie", "SOCS=CAI")
        .header("Accept-Language", "en")
        .send()
        .await
        .map_err(|e| e.to_string())?;
    let status = response.status().as_u16();
    let mut body = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|e| e.to_string())? {
        if body.len() + chunk.len() > MAX_BYTES {
            return Err("answer too large".into());
        }
        body.extend_from_slice(&chunk);
    }
    Ok(Answer {
        status,
        body: String::from_utf8_lossy(&body).into_owned(),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn n5_only_youtube_over_https() {
        let allowed = |u: &str| is_allowed(&Url::parse(u).unwrap());
        assert!(allowed(
            "https://www.youtube.com/feeds/videos.xml?channel_id=UC"
        ));
        for bad in [
            "http://www.youtube.com/",
            "https://youtube.com.evil.example/",
            "https://www.youtube.com.evil.example/",
            "https://www.youtube.com@evil.example/",
            "https://user@www.youtube.com/",
            "https://www.youtube.com:8443/",
            "https://consent.youtube.com/",
            "file:///etc/passwd",
        ] {
            assert!(!allowed(bad), "{bad}");
        }
    }

    #[test]
    fn n5_redirects_stay_on_youtube_and_end() {
        let handle = Url::parse("https://www.youtube.com/@study").unwrap();
        let consent = Url::parse("https://consent.youtube.com/m").unwrap();
        assert!(may_follow(1, &handle));
        assert!(!may_follow(1, &consent));
        assert!(!may_follow(6, &handle));
    }

    #[test]
    fn y_y4_01_only_video_pages_open() {
        assert!(is_video_url("https://www.youtube.com/watch?v=a-b_c123456"));
        for bad in [
            "https://www.youtube.com/watch?v=short",
            "https://www.youtube.com/watch?v=a-b_c123456&x=1",
            "https://evil.example/watch?v=a-b_c123456",
            "file:///C:/Windows/System32/calc.exe",
        ] {
            assert!(!is_video_url(bad), "{bad}");
        }
    }
}
