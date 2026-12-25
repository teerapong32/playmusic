import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

function extractInitialData(html: string): unknown {
  const marker = "ytInitialData";
  const markerIndex = html.indexOf(marker);
  if (markerIndex < 0) throw new Error("YouTube ไม่ส่งข้อมูลผลการค้นหา");

  const start = html.indexOf("{", markerIndex);
  if (start < 0) throw new Error("รูปแบบผลการค้นหาไม่ถูกต้อง");

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < html.length; i++) {
    const char = html[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') inString = true;
    else if (char === "{") depth++;
    else if (char === "}") {
      depth--;
      if (depth === 0) return JSON.parse(html.slice(start, i + 1));
    }
  }
  throw new Error("ข้อมูลผลการค้นหาจาก YouTube ไม่สมบูรณ์");
}

function textOf(value: any): string {
  if (!value) return "";
  if (typeof value === "string") return value;
  if (typeof value.simpleText === "string") return value.simpleText;
  if (Array.isArray(value.runs)) return value.runs.map((run: any) => run.text || "").join("");
  return "";
}

function findVideoRenderers(root: any): any[] {
  const found: any[] = [];
  const seen = new Set<string>();
  const visit = (node: any) => {
    if (!node || typeof node !== "object") return;
    if (node.videoRenderer?.videoId) {
      const video = node.videoRenderer;
      if (!seen.has(video.videoId)) {
        seen.add(video.videoId);
        found.push(video);
      }
    }
    if (Array.isArray(node)) node.forEach(visit);
    else Object.values(node).forEach(visit);
  };
  visit(root);
  return found;
}

export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") || "").trim();
  if (q.length < 3) return NextResponse.json({ items: [] });

  try {
    const url = new URL("https://www.youtube.com/results");
    url.searchParams.set("search_query", q);

    const response = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        "Accept-Language": "th-TH,th;q=0.9,en;q=0.8",
        Accept: "text/html,application/xhtml+xml"
      },
      next: { revalidate: 30 }
    });

    if (!response.ok) {
      return NextResponse.json(
        { error: "YouTube ตอบกลับไม่สำเร็จ กรุณาลองค้นหาอีกครั้ง" },
        { status: 502 }
      );
    }

    const html = await response.text();
    const initialData = extractInitialData(html);
    const videos = findVideoRenderers(initialData).slice(0, 12);
    const items = videos.map((video: any) => {
      const thumbnails = video.thumbnail?.thumbnails || [];
      return {
        id: video.videoId,
        title: textOf(video.title) || "วิดีโอ YouTube",
        channel: textOf(video.ownerText || video.longBylineText || video.shortBylineText),
        thumbnail: thumbnails[thumbnails.length - 1]?.url || `https://i.ytimg.com/vi/${video.videoId}/hqdefault.jpg`
      };
    });

    return NextResponse.json({ items });
  } catch (error) {
    console.error("YouTube search failed:", error);
    return NextResponse.json(
      { error: "ค้นหา YouTube ไม่สำเร็จในขณะนี้ กรุณาลองใหม่อีกครั้ง" },
      { status: 502 }
    );
  }
}
