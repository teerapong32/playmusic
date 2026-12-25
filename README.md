# PLAYMUSIC

Shared YouTube music queue with a QR-based phone remote. Built with Next.js, Tailwind CSS, YouTube Data API v3, YouTube IFrame Player API, and Supabase Realtime.

## Features
- YouTube search (minimum 3 characters)
- Shared queue with sequential playback
- Create a room and share its QR/link with phones
- Remote controls: play/pause, next, remove queue items
- Compact floating mini-player and fullscreen player
- Responsive desktop/mobile layout

## Setup
1. Create a Supabase project.
2. Run `database/schema.sql` in Supabase SQL Editor.
3. Copy `.env.example` to `.env.local`.
4. Add a YouTube Data API v3 key as `YOUTUBE_API_KEY`. Keep it server-side; never prefix it with NEXT_PUBLIC_.
5. Add the Supabase project URL and anon key.
6. Run `npm install`, then `npm run dev`.

## YouTube API
Enable **YouTube Data API v3** in Google Cloud Console and create an API key. Restrict the key to YouTube Data API v3 and your deployment IP/referrer policy as appropriate. Search uses the server route `/api/search`; quota limits apply.

## Shared room model
The room UUID is used as a shareable capability link for this MVP. The SQL policies are intentionally open for quick multi-device testing. Before public production use, implement authenticated room membership, rate limits, and tighter row-level security.

## Playback and display notes
Playback is driven by the YouTube embedded player. Autoplay with sound may be blocked until the user interacts with the page. The mini-player keeps the embedded player mounted while the UI is collapsed. Fullscreen uses the browser Fullscreen API. Casting to Chromecast/AirPlay depends on browser/device support and YouTube's own player controls; a universal custom cast receiver is not included in this MVP.

## Deploy
Deploy as a Node.js web service or Next.js hosting provider. Set the three environment variables in the hosting dashboard. Build command: `npm run build`; start command: `npm start`.

## ผู้พัฒนา

**พัฒนาโดย: ครบเครื่องเรื่องไอที**
