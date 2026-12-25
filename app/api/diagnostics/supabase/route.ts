import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!rawUrl || !anonKey) {
    return NextResponse.json({
      ok: false,
      stage: "environment",
      hasUrl: Boolean(rawUrl),
      hasAnonKey: Boolean(anonKey),
      message: "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY",
    }, { status: 503 });
  }

  let baseUrl: URL;
  try {
    baseUrl = new URL(rawUrl);
  } catch {
    return NextResponse.json({
      ok: false,
      stage: "environment",
      hasUrl: true,
      hasAnonKey: true,
      message: "NEXT_PUBLIC_SUPABASE_URL is not a valid URL",
    }, { status: 500 });
  }

  const endpoint = new URL("/rest/v1/music_rooms?select=id&limit=1", baseUrl);
  try {
    const response = await fetch(endpoint, {
      method: "GET",
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
        Accept: "application/json",
      },
      cache: "no-store",
    });
    const body = await response.text();
    let detail: unknown = body;
    try { detail = JSON.parse(body); } catch { /* Keep plain text response. */ }

    return NextResponse.json({
      ok: response.ok,
      stage: "postgrest",
      projectHost: baseUrl.host,
      table: "public.music_rooms",
      httpStatus: response.status,
      response: detail,
      message: response.ok
        ? "Supabase REST can read public.music_rooms"
        : "Supabase REST request failed; inspect projectHost and response",
    }, { status: response.ok ? 200 : 502 });
  } catch (error) {
    return NextResponse.json({
      ok: false,
      stage: "network",
      projectHost: baseUrl.host,
      message: error instanceof Error ? error.message : "Supabase request failed",
    }, { status: 502 });
  }
}
