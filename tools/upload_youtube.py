#!/usr/bin/env python3
"""Optional: upload a finished video to YouTube with the official YouTube Data API.

It always uploads as PRIVATE (or scheduled if you pass --publish-at), so nothing
goes public without you seeing it first in YouTube Studio.

One-time setup (manual, about 10 minutes, free):
  1. https://console.cloud.google.com/ -> create a project -> enable "YouTube Data API v3"
  2. OAuth consent screen: External, add your Google account as a Test user
  3. Credentials -> Create OAuth client ID -> Desktop app -> Download JSON
  4. Save that file as  secrets/client_secret.json  in this folder (never paste it in chat)
First run opens your browser once to sign in; the token is saved to secrets/token.json.
On a server with no browser: from your own computer run
  ssh -t -L 8765:localhost:8765 <server> 'cd <repo> && YT_AUTH_PORT=8765 .venv/bin/python tools/upload_youtube.py --auth-only'
and open the address it prints in your own browser.

Usage:
  .venv/bin/python tools/upload_youtube.py projects/<slug>/output/UPLOAD_LONG_<slug>.json
  .venv/bin/python tools/upload_youtube.py <upload json> --publish-at 2026-12-22T14:00:00Z
"""
import argparse, json, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(Path(__file__).resolve().parent))
import api_queue  # noqa: E402   one upload or update at a time on this machine; others wait for their turn
SECRETS = ROOT / "secrets"
SCOPES = ["https://www.googleapis.com/auth/youtube.upload", "https://www.googleapis.com/auth/youtube.force-ssl",
          "https://www.googleapis.com/auth/yt-analytics.readonly"]
CATEGORIES = {"Education": "27", "Entertainment": "24", "People & Blogs": "22", "Science & Technology": "28"}


def service(channel=None):
    from google.auth.transport.requests import Request
    from google.oauth2.credentials import Credentials
    from google_auth_oauthlib.flow import InstalledAppFlow
    from googleapiclient.discovery import build
    base = SECRETS / channel if channel else SECRETS   # one Google sign-in per channel: secrets/<channel>/token.json
    base.mkdir(parents=True, exist_ok=True)
    tok = base / "token.json"; cs = SECRETS / "client_secret.json"
    creds = Credentials.from_authorized_user_file(str(tok), SCOPES) if tok.exists() else None
    if not creds or not creds.valid:
        if creds and creds.expired and creds.refresh_token:
            creds.refresh(Request())
        else:
            if not cs.exists():
                sys.exit("Missing secrets/client_secret.json - see the setup steps at the top of this file.")
            import os
            port = int(os.environ.get("YT_AUTH_PORT", "0"))     # on a server: a fixed port you forward with ssh -L, and no browser there
            creds = InstalledAppFlow.from_client_secrets_file(str(cs), SCOPES).run_local_server(port=port, open_browser=not port)
        tok.write_text(creds.to_json()); import os; os.chmod(tok, 0o600)
    return build("youtube", "v3", credentials=creds)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("upload_json", nargs="?")
    ap.add_argument("--auth-only", action="store_true", help="just sign in once for this channel (uploads + analytics)")
    ap.add_argument("--publish-at", help="ISO time to auto-publish (video stays private until then)")
    ap.add_argument("--channel", help="channel key from config/channels/ (each channel has its own sign-in)")
    a = ap.parse_args()
    if a.auth_only:
        service(a.channel); print("signed in for", a.channel or "default channel"); return
    meta_path = Path(a.upload_json).resolve(); out = meta_path.parent
    m = json.loads(meta_path.read_text())
    with api_queue.turn(f"upload: {m.get('title', meta_path.name)[:80]}"):
        upload(a, m, meta_path, out)


def approved(video):
    """(the owner's approval record for exactly this file or None, the file's SHA-256).

    A record is an APPROVED.json in queue/<date>/ or projects/<slug>/ of this repo with "sha256" equal to the file's
    and the owner's own "words". It is looked up by the file's content, never by the folder the upload was started
    from, so a trial copy or a script in another folder cannot upload a file nobody approved. There is no way round it."""
    import hashlib
    h = hashlib.sha256()
    with open(video, "rb") as f:
        for part in iter(lambda: f.read(1 << 20), b""):
            h.update(part)
    digest = h.hexdigest()
    for base in ("queue", "projects"):
        for rec in sorted((ROOT / base).glob("*/APPROVED.json")):
            try:
                r = json.loads(rec.read_text())
            except (OSError, ValueError):
                continue
            if isinstance(r, dict) and str(r.get("sha256", "")).lower() == digest and str(r.get("words", "")).strip():
                return {**r, "record": str(rec)}, digest
    return None, digest


def upload(a, m, meta_path, out):
    rec, digest = approved(out / m["video_file"])
    if not rec:
        sys.exit(f"REFUSED: nothing was uploaded. No approval record holds this exact file (SHA-256 {digest}). "
                 "An upload needs APPROVED.json in queue/<date>/ or projects/<slug>/ with the owner's own words and this "
                 "hash, written by the person who relays his yes. To let him watch a video first, give him the file "
                 "(a phone-size copy) instead of uploading it.")
    print("approved:", rec["record"])
    from googleapiclient.http import MediaFileUpload
    yt = service(a.channel or m.get("channel"))
    status = {"privacyStatus": "private", "selfDeclaredMadeForKids": False,
              "containsSyntheticMedia": bool(m.get("altered_or_synthetic_content"))}
    if a.publish_at:
        status["publishAt"] = a.publish_at
    clean = lambda x: x.replace("<", "").replace(">", "")
    desc = clean(m["description"]).encode("utf-8")[:4990].decode("utf-8", "ignore")
    tags, total = [], 0
    for t in m.get("tags", []):
        cost = len(t) + (2 if " " in t else 0) + 1
        if total + cost > 480:
            break
        tags.append(clean(t)); total += cost
    body = {"snippet": {"title": clean(m["title"])[:100], "description": desc, "tags": tags,
                        "categoryId": CATEGORIES.get(m.get("category"), "27"), "defaultLanguage": "en",
                        "defaultAudioLanguage": "en"}, "status": status}
    req = yt.videos().insert(part="snippet,status", body=body,
                             media_body=MediaFileUpload(str(out / m["video_file"]), chunksize=8 * 1024 * 1024, resumable=True))
    resp = None
    while resp is None:
        st, resp = api_queue.retry(req.next_chunk, what="(upload)")     # a resumable upload carries on from where it stopped
        if st:
            print(f"upload {int(st.progress()*100)}%")
    vid = resp["id"]; print("Uploaded (private):", "https://youtu.be/" + vid)
    try:
        api_queue.run(yt.thumbnails().set(videoId=vid, media_body=MediaFileUpload(str(out / m["thumbnail"]))))
    except Exception as e:
        print("Thumbnail not set (custom thumbnails need a phone-verified channel):", e)
    try:
        api_queue.run(yt.captions().insert(part="snippet", body={"snippet": {"videoId": vid, "language": "en", "name": "English"}},
                                           media_body=MediaFileUpload(str(out / m["captions"]))))
    except Exception as e:
        print("Captions not uploaded:", e)
    if m.get("playlist"):
        try:
            add_to_playlist(yt, vid, m["playlist"], m.get("playlist_description", ""))
        except Exception as e:
            print("Playlist not updated:", e)
    (out / (meta_path.stem + "_YOUTUBE_ID.txt")).write_text(vid)


def add_to_playlist(yt, vid, name, description=""):
    """Adds the video to the series playlist, creating it (private) if needed. Episodes stay in order."""
    pid = None
    req = yt.playlists().list(part="snippet", mine=True, maxResults=50)
    while req and not pid:
        r = api_queue.run(req)
        pid = next((p["id"] for p in r.get("items", []) if p["snippet"]["title"] == name), None)
        req = yt.playlists().list_next(req, r)
    if not pid:
        pid = api_queue.run(yt.playlists().insert(part="snippet,status", body={"snippet": {"title": name[:150], "description": description[:4900]},
                                                                "status": {"privacyStatus": "private"}}))["id"]
        print("Created playlist (private):", name)
    api_queue.run(yt.playlistItems().insert(part="snippet", body={"snippet": {"playlistId": pid, "resourceId": {"kind": "youtube#video", "videoId": vid}}}))
    print("Added to playlist:", name)


if __name__ == "__main__":
    main()
