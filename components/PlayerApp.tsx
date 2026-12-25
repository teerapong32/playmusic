"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import YouTube, { YouTubeProps } from "react-youtube";
import { useParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { ArrowLeft, Loader2, Music2, Radio, Volume2, Repeat } from "lucide-react";

type Room = {
  id: string;
  name: string;
  genre?: string;
  current_video_id: string | null;
  current_title: string | null;
  current_channel: string | null;
  current_thumbnail: string | null;
  current_requested_by?: string | null;
  is_playing: boolean;
  position_seconds: number;
};
type Song = { id: string; video_id: string; title: string; channel: string; thumbnail: string; requested_by?: string };

export default function PlayerApp() {
  const params = useParams<{ roomId: string }>();
  const roomId = params.roomId;
  const [room, setRoom] = useState<Room | null>(null);
  const [queue, setQueue] = useState<Song[]>([]);
  const [loading, setLoading] = useState(true);
  const [volume, setVolume] = useState(75);
  const [ready, setReady] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);
  const [playerPausedInBackground, setPlayerPausedInBackground] = useState(false);
  const [continuous, setContinuous] = useState(true);
  const [playbackPrefsLoaded, setPlaybackPrefsLoaded] = useState(false);
  const [announcementsEnabled, setAnnouncementsEnabled] = useState(true);
  const [announcementPrefsLoaded, setAnnouncementPrefsLoaded] = useState(false);
  const [thaiVoiceAvailable, setThaiVoiceAvailable] = useState(false);
  const lastAnnouncedVideoRef = useRef<string | null>(null);
  const announcedQueueIdsRef = useRef<Set<string>>(new Set());
  const endedLockRef = useRef(false);
  const queuePlaybackRef = useRef<{ id: string; videoId: string } | null>(null);
  const playerRef = useRef<any>(null);
  const advanceLockRef = useRef(false);

  const refresh = useCallback(async () => {
    if (!supabase || !roomId) { setLoading(false); return; }
    const [r, q] = await Promise.all([
      supabase.from("music_rooms").select("*").eq("id", roomId).maybeSingle(),
      supabase.from("music_queue").select("*").eq("room_id", roomId).order("added_at", { ascending: true })
    ]);
    if (r.data) setRoom(r.data as Room);
    if (q.data) setQueue(q.data as Song[]);
    setLoading(false);
  }, [roomId]);

  useEffect(() => { void refresh(); }, [refresh]);

  // Spoken song announcements use the browser's built-in Thai text-to-speech.
  // The preference is stored per room and is enabled by default.
  useEffect(() => {
    if (!roomId) return;
    try {
      setAnnouncementsEnabled(window.localStorage.getItem("playmusic-announcements-" + roomId) !== "off");
    } catch { /* Keep announcements enabled for this page session. */ }
    setAnnouncementPrefsLoaded(true);
  }, [roomId]);

  useEffect(() => {
    if (!announcementPrefsLoaded || !roomId) return;
    try {
      window.localStorage.setItem("playmusic-announcements-" + roomId, announcementsEnabled ? "on" : "off");
    } catch { /* Preference remains active for this page session. */ }
  }, [announcementPrefsLoaded, announcementsEnabled, roomId]);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const updateVoices = () => {
      setThaiVoiceAvailable(window.speechSynthesis.getVoices().some(voice => voice.lang.toLowerCase().startsWith("th")));
    };
    updateVoices();
    window.speechSynthesis.addEventListener?.("voiceschanged", updateVoices);
    return () => window.speechSynthesis.removeEventListener?.("voiceschanged", updateVoices);
  }, []);

  useEffect(() => {
    const videoId = room?.current_video_id;
    if (!announcementPrefsLoaded || !videoId || !room?.is_playing) {
      if (!videoId) lastAnnouncedVideoRef.current = null;
      return;
    }
    if (lastAnnouncedVideoRef.current === videoId) return;
    lastAnnouncedVideoRef.current = videoId;
    if (!announcementsEnabled || !("speechSynthesis" in window)) return;

    const title = (room.current_title || "เพลงที่กำลังเล่น").trim();
    const requester = (room.current_requested_by || "").trim();
    const message = requester
      ? "กำลังเล่นเพลง " + title + " คิวของ " + requester
      : "กำลังเล่นเพลง " + title;
    const utterance = new SpeechSynthesisUtterance(message);
    utterance.lang = "th-TH";
    utterance.rate = 0.95;
    utterance.pitch = 1;
    utterance.volume = 1;
    const thaiVoice = window.speechSynthesis.getVoices().find(voice => voice.lang.toLowerCase().startsWith("th"));
    if (thaiVoice) utterance.voice = thaiVoice;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  }, [room?.current_video_id, room?.current_title, room?.current_requested_by, room?.is_playing, announcementPrefsLoaded, announcementsEnabled]);

  // Announce newly added queue items immediately, not only when playback starts.
  // Existing queue rows on initial page load are intentionally not announced.
  useEffect(() => {
    const client = supabase;
    if (!client || !roomId) return;
    const channel = client
      .channel("music-queue-announcements-" + roomId)
      .on("postgres_changes", {
        event: "INSERT",
        schema: "public",
        table: "music_queue",
        filter: "room_id=eq." + roomId
      }, payload => {
        const song = payload.new as Song;
        if (!song?.id || announcedQueueIdsRef.current.has(song.id)) return;
        announcedQueueIdsRef.current.add(song.id);
        if (!announcementPrefsLoaded || !announcementsEnabled || !("speechSynthesis" in window)) return;

        const title = (song.title || "เพลงใหม่").trim();
        const requester = (song.requested_by || "").trim();
        const message = requester
          ? "มีเพลงใหม่เข้าคิว " + title + " คิวของ " + requester
          : "มีเพลงใหม่เข้าคิว " + title;
        const utterance = new SpeechSynthesisUtterance(message);
        utterance.lang = "th-TH";
        utterance.rate = 0.95;
        utterance.pitch = 1;
        utterance.volume = 1;
        const thaiVoice = window.speechSynthesis.getVoices().find(voice => voice.lang.toLowerCase().startsWith("th"));
        if (thaiVoice) utterance.voice = thaiVoice;
        window.speechSynthesis.speak(utterance);
      })
      .subscribe();
    return () => { void client.removeChannel(channel); };
  }, [roomId, announcementPrefsLoaded, announcementsEnabled]);

  const testAnnouncement = () => {
    if (!("speechSynthesis" in window)) {
      alert("เบราว์เซอร์นี้ไม่รองรับระบบอ่านออกเสียง กรุณาใช้ Chrome หรือ Edge เวอร์ชันล่าสุด");
      return;
    }
    const utterance = new SpeechSynthesisUtterance("ทดสอบระบบเสียงประกาศ PLAYMUSIC เพลงที่กำลังเล่น และชื่อผู้ขอเพลง");
    utterance.lang = "th-TH";
    utterance.rate = 0.95;
    const thaiVoice = window.speechSynthesis.getVoices().find(voice => voice.lang.toLowerCase().startsWith("th"));
    if (thaiVoice) utterance.voice = thaiVoice;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  };

  useEffect(() => {
    if (!roomId) return;
    const key = "playmusic-playback-" + roomId;
    try {
      const saved = window.localStorage.getItem(key);
      if (saved) {
        const parsed = JSON.parse(saved);
        setContinuous(parsed.continuous !== false);
      }
    } catch { /* Keep safe defaults when storage is unavailable. */ }
    setPlaybackPrefsLoaded(true);
    const sync = (event: StorageEvent) => {
      if (event.key !== key || !event.newValue) return;
      try {
        const parsed = JSON.parse(event.newValue);
        setContinuous(parsed.continuous !== false);
      } catch { /* Ignore invalid preference data. */ }
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [roomId]);

  useEffect(() => {
    if (!roomId || !playbackPrefsLoaded) return;
    try {
      window.localStorage.setItem("playmusic-playback-" + roomId, JSON.stringify({ continuous }));
    } catch { /* Playback still works for this session if storage is blocked. */ }
  }, [roomId, continuous, playbackPrefsLoaded]);

  // iOS Safari may suspend embedded YouTube playback when the tab is backgrounded.
  // Detect iPhone/iPad/iPod (including iPadOS desktop-mode user agents).
  useEffect(() => {
    const ua = navigator.userAgent;
    setIsIOS(/iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));
    setIsAndroid(/Android/i.test(ua));
    const onVisibility = () => {
      if (document.visibilityState === "visible" && room?.is_playing && playerRef.current?.getPlayerState?.() !== 1) {
        setPlayerPausedInBackground(true);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [room?.is_playing]);

  useEffect(() => {
    if (!supabase || !roomId) return;
    const client = supabase;
    const channel = client.channel("music-player-" + roomId)
      .on("postgres_changes", { event: "*", schema: "public", table: "music_rooms", filter: "id=eq." + roomId }, payload => {
        if (payload.new && Object.keys(payload.new).length) setRoom(payload.new as Room);
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "music_queue", filter: "room_id=eq." + roomId }, () => {
        client.from("music_queue").select("*").eq("room_id", roomId).order("added_at", { ascending: true })
          .then(({ data }) => { if (data) setQueue(data as Song[]); });
      }).subscribe();
    return () => { void client.removeChannel(channel); };
  }, [roomId]);

  const advance = useCallback(async () => {
    if (!supabase || !roomId || !room?.current_video_id || advanceLockRef.current) return;

    // Lock immediately: YouTube onEnd and the 2-second timer can fire together.
    advanceLockRef.current = true;
    try {
      const { data: nextSong, error: queueError } = await supabase
        .from("music_queue")
        .select("*")
        .eq("room_id", roomId)
        .order("added_at", { ascending: true })
        .limit(1)
        .maybeSingle();

      if (queueError) throw queueError;

      if (nextSong) {
        // Keep this queue row only while its song is playing once.
        const { error: roomError } = await supabase.from("music_rooms").update({
          current_video_id: nextSong.video_id,
          current_title: nextSong.title,
          current_channel: nextSong.channel,
          current_thumbnail: nextSong.thumbnail,
          current_requested_by: nextSong.requested_by || null,
          is_playing: true,
          position_seconds: 0,
          updated_at: new Date().toISOString()
        }).eq("id", roomId);
        if (roomError) throw roomError;

        setRoom(prev => prev ? {
          ...prev,
          current_video_id: nextSong.video_id,
          current_title: nextSong.title,
          current_channel: nextSong.channel,
          current_thumbnail: nextSong.thumbnail,
          current_requested_by: nextSong.requested_by || null,
          is_playing: true,
          position_seconds: 0
        } : prev);

        queuePlaybackRef.current = { id: nextSong.id, videoId: nextSong.video_id };
      } else {
        const { error: roomError } = await supabase.from("music_rooms").update({
          current_video_id: null,
          current_title: null,
          current_channel: null,
          current_thumbnail: null,
          current_requested_by: null,
          is_playing: false,
          position_seconds: 0,
          updated_at: new Date().toISOString()
        }).eq("id", roomId);
        if (roomError) throw roomError;
        setRoom(prev => prev ? {
          ...prev,
          current_video_id: null,
          current_title: null,
          current_channel: null,
          current_thumbnail: null,
          current_requested_by: null,
          is_playing: false,
          position_seconds: 0
        } : prev);
      }
    } catch (error) {
      console.error("PLAYMUSIC: เล่นเพลงถัดไปไม่สำเร็จ", error);
    } finally {
      // Prevent overlapping queue advances while the room is being updated.
      advanceLockRef.current = false;
    }
  }, [roomId, room?.current_video_id]);

  // A video change gets a fresh YouTube player instance. Do not call
  // loadVideoById manually: the iframe may already be detached during a
  // React update, causing YouTube's widget API to read iframe.src from null.
  useEffect(() => {
    setReady(false);
    playerRef.current = null;
  }, [room?.current_video_id]);

  useEffect(() => {
    endedLockRef.current = false;
  }, [room?.current_video_id]);

  useEffect(() => {
    if (!room?.current_video_id || queuePlaybackRef.current) return;
    const currentQueuedSong = queue[0];
    if (currentQueuedSong?.video_id === room.current_video_id) {
      queuePlaybackRef.current = { id: currentQueuedSong.id, videoId: currentQueuedSong.video_id };
    }
  }, [room?.current_video_id, queue]);

  const onReady: YouTubeProps["onReady"] = event => {
    playerRef.current = event.target;
    // Explicitly grant the embedded YouTube iframe permission to enter
    // browser Picture-in-Picture and fullscreen where the platform supports it.
    const iframe = event.target.getIframe?.() as HTMLIFrameElement | undefined;
    if (iframe) {
      iframe.setAttribute("allow", "autoplay; encrypted-media; picture-in-picture; fullscreen; web-share");
      iframe.setAttribute("allowfullscreen", "true");
      iframe.setAttribute("webkitallowfullscreen", "true");
      iframe.setAttribute("mozallowfullscreen", "true");
    }
    setReady(true);
    event.target.setVolume(volume);
    if (room?.is_playing && !isIOS) {
      event.target.playVideo();
      window.setTimeout(() => {
        if (event.target.getPlayerState?.() !== 1) setBlocked(true);
      }, 1200);
    } else if (room?.is_playing && isIOS) {
      // iOS requires tapping the native Play control inside the YouTube iframe.
      setBlocked(true);
    }
  };
  const handleEnded = useCallback(() => {
    if (endedLockRef.current) return;
    endedLockRef.current = true;
    const queuedTrack = queuePlaybackRef.current;
    if (queuedTrack && room?.current_video_id === queuedTrack.videoId) {
      // A queued song is played once only. Delete its row as soon as playback ends,
      // then continue with the next queued song (if continuous playback is enabled).
      void (async () => {
        try {
          const { error } = await supabase!
            .from("music_queue").delete().eq("id", queuedTrack.id).eq("room_id", roomId);
          if (error) throw error;
          setQueue(previous => previous.filter(song => song.id !== queuedTrack.id));
          queuePlaybackRef.current = null;
          if (continuous) {
            await advance();
          } else {
            const { error: roomError } = await supabase!.from("music_rooms").update({
              current_video_id: null,
              current_title: null,
              current_channel: null,
              current_thumbnail: null,
              current_requested_by: null,
              is_playing: false,
              position_seconds: 0,
              updated_at: new Date().toISOString()
            }).eq("id", roomId);
            if (roomError) throw roomError;
            setRoom(previous => previous ? {
              ...previous,
              current_video_id: null,
              current_title: null,
              current_channel: null,
              current_thumbnail: null,
              current_requested_by: null,
              is_playing: false,
              position_seconds: 0
            } : previous);
          }
        } catch (error) {
          console.error("PLAYMUSIC: ล้างเพลงที่เล่นจบจากคิวไม่สำเร็จ", error);
          endedLockRef.current = false;
        }
      })();
      return;
    }
    if (continuous) void advance();
    else {
      if (supabase && roomId) void supabase.from("music_rooms").update({ is_playing: false, updated_at: new Date().toISOString() }).eq("id", roomId);
      setRoom(prev => prev ? { ...prev, is_playing: false } : prev);
    }
  }, [room?.current_video_id, continuous, advance, roomId]);

  const onEnd: YouTubeProps["onEnd"] = () => { handleEnded(); };
  const onStateChange: YouTubeProps["onStateChange"] = event => {
    if (event.data === 0) handleEnded();
  };

  const goBack = () => {
    // The player is normally opened as a popup from the control window.
    // Close that popup to return to the still-open control window.
    if (window.opener && !window.opener.closed) {
      window.close();
      return;
    }
    // If opened directly as a tab, return to the previous page when possible.
    if (window.history.length > 1) {
      window.history.back();
    } else {
      window.location.assign("/");
    }
  };

  useEffect(() => {
    if (!ready || !playerRef.current || !room) return;
    if (room.is_playing) {
      if (isIOS) {
        // Do not call playVideo from an external HTML button: iOS Safari may
        // reject it because the gesture did not originate inside the iframe.
        setBlocked(true);
      } else {
        playerRef.current.playVideo?.();
        window.setTimeout(() => {
          if (playerRef.current?.getPlayerState?.() !== 1) setBlocked(true);
        }, 1200);
      }
    } else {
      playerRef.current.pauseVideo?.();
    }
  }, [room?.is_playing, ready, isIOS]);

  const opts: YouTubeProps["opts"] = {
    width: "100%", height: "100%",
    playerVars: { autoplay: 0, controls: 1, fs: 1, rel: 0, modestbranding: 1, playsinline: 1 }
  };

  if (loading) return <main className="grid min-h-screen place-items-center bg-[#080b14] text-slate-300"><Loader2 className="animate-spin"/> กำลังเชื่อมต่อเครื่องเล่น...</main>;
  if (!supabase || !room) return <main className="grid min-h-screen place-items-center bg-[#080b14] p-6 text-center text-slate-300"><div><Radio className="mx-auto mb-3 text-violet-300" size={36}/><h1 className="text-xl font-bold">ไม่พบห้องเพลง</h1><p className="mt-2 text-sm text-slate-500">ตรวจสอบลิงก์หรือการตั้งค่า Supabase</p></div></main>;

  return <main className="min-h-screen bg-[#080b14] p-4 text-slate-100 sm:p-6">
    <header className="mx-auto flex max-w-6xl items-center justify-between gap-3 pb-4">
      <div className="flex min-w-0 items-center gap-3"><div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-500"><Music2/></div><div className="min-w-0"><div className="font-black tracking-wider">PLAY<span className="text-violet-300">MUSIC</span> PLAYER</div><div className="truncate text-xs text-slate-400">{room.name} · {room.genre || "เพลงทั่วไป"}</div></div></div>
      <div className="flex shrink-0 items-center gap-2"><span className="hidden rounded-full bg-emerald-400/10 px-3 py-1.5 text-xs text-emerald-300 sm:inline-flex">● PLAYER ACTIVE</span><button type="button" onClick={goBack} className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-sm font-semibold text-white transition hover:bg-white/15 active:scale-95"><ArrowLeft size={17}/> กลับ</button></div>
    </header>
    <section className="mx-auto max-w-6xl">
      <div className="overflow-hidden rounded-2xl border border-white/10 bg-black shadow-2xl">
        {room.current_video_id ? <YouTube key={room.current_video_id} videoId={room.current_video_id} opts={opts} onReady={onReady} onEnd={onEnd} onStateChange={onStateChange} className="aspect-video w-full"/> : <div className="grid aspect-video place-items-center bg-gradient-to-br from-violet-950/50 via-slate-950 to-cyan-950"><div className="text-center"><Music2 className="mx-auto mb-3 text-violet-200" size={48}/><p className="font-semibold">พร้อมเปิดเพลงแล้ว</p><p className="mt-1 text-sm text-slate-500">เพิ่มเพลงจากหน้าต่างควบคุม</p></div></div>}
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/[.04] p-4">
        <div className="min-w-0"><div className="truncate font-bold">{room.current_title || "ยังไม่มีเพลงที่กำลังเล่น"}</div><div className="mt-1 truncate text-sm text-slate-500">{room.current_channel || "PLAYMUSIC"}</div><div className="mt-1 text-xs font-semibold text-violet-300">คิวของ: {room.current_requested_by || "ไม่ระบุชื่อ"}</div></div>
        <label className="flex items-center gap-2 text-sm text-slate-400"><Volume2 size={17}/><input className="range w-28" type="range" min="0" max="100" value={volume} onChange={e => { const v=Number(e.target.value); setVolume(v); playerRef.current?.setVolume?.(v); }}/></label>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-white/[.04] p-3">
        <button type="button" aria-pressed={announcementsEnabled} onClick={() => setAnnouncementsEnabled(value => !value)} className={"inline-flex flex-1 items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition " + (announcementsEnabled ? "border-violet-300/40 bg-violet-500/15 text-violet-100" : "border-white/10 bg-black/20 text-slate-300 hover:bg-white/10")}><Volume2 size={17}/> เสียงประกาศ {announcementsEnabled ? "เปิด" : "ปิด"}</button>
        <button type="button" onClick={testAnnouncement} className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm font-semibold text-slate-200 hover:bg-white/10">ทดสอบเสียง</button>
        <button type="button" aria-pressed={continuous} onClick={() => setContinuous(value => !value)} className={"inline-flex flex-1 items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition " + (continuous ? "border-emerald-300/40 bg-emerald-500/15 text-emerald-100" : "border-white/10 bg-black/20 text-slate-300 hover:bg-white/10")}><Repeat size={17}/> เล่นต่อเนื่อง {continuous ? "เปิด" : "ปิด"}</button>
      </div>
      <p className="mt-2 text-xs text-slate-500">{announcementsEnabled ? "เมื่อมีเพลงใหม่เข้าคิว ระบบจะอ่านชื่อเพลงและชื่อเล่นผู้ขอเพลงทันที และจะประกาศอีกครั้งเมื่อเริ่มเล่น" : "ปิดเสียงประกาศอยู่ สามารถเปิดได้จากปุ่มด้านบน"}{!thaiVoiceAvailable && " · ใช้เสียงภาษาไทยตามที่อุปกรณ์มีให้บริการ"}</p>
      <p className="mt-2 text-xs text-slate-500">เพลงจากคิวเล่นเพียง 1 รอบ เมื่อจบแล้วจะลบเพลงนั้นออกจากคิวทันที และเล่นเพลงถัดไป</p>
      <div className="mt-4 rounded-2xl border border-white/10 bg-white/[.04] p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div><h2 className="flex items-center gap-2 font-bold"><Radio size={17} className="text-violet-300"/> เพลงที่จะเล่นต่อ</h2><p className="mt-1 text-xs text-slate-500">{queue.length} เพลงในคิว · เพลงที่กำลังเล่นจะถูกนำออกเมื่อเล่นจบ</p></div>
          <span className="rounded-full bg-violet-400/10 px-3 py-1 text-xs text-violet-200">UP NEXT</span>
        </div>
        {queue.length ? <ol className="space-y-2">{queue.map((song,index)=><li key={song.id} className="flex min-w-0 items-center gap-3 rounded-xl bg-black/20 p-2.5">
          <span className="w-5 shrink-0 text-center text-xs tabular-nums text-slate-500">{index+1}</span>
          {song.thumbnail ? <img src={song.thumbnail} alt="" className="h-12 w-20 shrink-0 rounded-lg object-cover"/> : <div className="grid h-12 w-20 shrink-0 place-items-center rounded-lg bg-white/5"><Music2 size={18} className="text-slate-500"/></div>}
          <div className="min-w-0 flex-1"><div className="line-clamp-2 text-sm font-semibold">{song.title}</div><div className="mt-1 truncate text-xs text-slate-500">{song.channel || "YouTube"}</div><div className="mt-1 text-[11px] font-semibold text-violet-300">ขอโดย: {song.requested_by || "ไม่ระบุชื่อ"}</div></div>
        </li>)}</ol> : <div className="rounded-xl border border-dashed border-white/10 py-6 text-center"><Music2 className="mx-auto text-slate-600" size={24}/><p className="mt-2 text-sm text-slate-400">ยังไม่มีเพลงถัดไป</p><p className="mt-1 text-xs text-slate-600">เพิ่มเพลงจากหน้าควบคุม เพลงจะแสดงที่นี่อัตโนมัติ</p></div>}
      </div>
      {blocked && room.is_playing && <div className="mt-4 rounded-xl border border-amber-400/20 bg-amber-400/10 p-3 text-sm text-amber-200">
        {isIOS
          ? "iPhone/iPad: Safari อาจหยุดเสียงเมื่อสลับแอปหรือล็อกหน้าจอ ซึ่งเว็บไม่สามารถบังคับให้เล่นเบื้องหลังได้ กรุณาเริ่มเพลงด้วยปุ่มด้านล่าง และหากเครื่องเล่นมีตัวเลือก Picture in Picture ให้เปิดก่อนสลับแอป"
          : "เบราว์เซอร์อาจบล็อกการเล่นอัตโนมัติ กรุณากดปุ่ม Play บนวิดีโอหนึ่งครั้งเพื่ออนุญาตเสียง"}
      </div>}
      {isAndroid && <div className="mt-4 rounded-xl border border-emerald-400/20 bg-emerald-400/10 p-4 text-sm text-emerald-100">
        <div className="font-semibold">การใช้งานบน Android</div>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-emerald-100/85">
          <li>แตะ ▶ บน YouTube เพื่อเริ่มเล่นครั้งแรก หากเบราว์เซอร์ยังไม่อนุญาต Autoplay</li>
          <li>ใช้ปุ่มเต็มจอของ YouTube แล้วเลือก Picture in Picture หากมีให้ใช้งาน</li>
          <li>อนุญาต Picture-in-picture ให้ Chrome ในการตั้งค่า Android หากระบบถาม</li>
          <li>หากต้องการให้เล่นต่อเมื่อออกจาก Chrome ให้ใช้ PiP และอย่าปิดแท็บหรือปัดปิด Chrome</li>
        </ol>
        <p className="mt-2 text-xs text-emerald-100/70">การเล่นเบื้องหลังขึ้นอยู่กับ Android, Chrome, YouTube และสิทธิ์ของวิดีโอ ไม่สามารถรับประกันได้ทุกเครื่อง</p>
      </div>}
      {isIOS && <div className="mt-4 rounded-xl border border-sky-400/20 bg-sky-400/10 p-4 text-sm text-sky-100">
        <div className="font-semibold">โหมดหน้าต่างลอย (Picture in Picture)</div>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-sky-100/85">
          <li>แตะวิดีโอ YouTube แล้วกดขยายเต็มจอ</li>
          <li>มองหาปุ่ม Picture in Picture ในตัวเล่น หรือปัดกลับหน้าจอโฮมขณะเล่น หาก iOS แสดงตัวเลือกนี้</li>
          <li>เมื่อเห็นวิดีโอเป็นหน้าต่างเล็กแล้ว จึงสลับไปใช้แอปอื่นได้</li>
        </ol>
        <p className="mt-2 text-xs text-sky-100/70">ปุ่ม PiP เป็นของ iOS/YouTube และอาจไม่แสดงในบางวิดีโอ บัญชี หรือเวอร์ชัน Safari; หน้าเว็บไม่สามารถบังคับเปิดหน้าต่างลอยจาก iframe ของ YouTube ได้</p>
      </div>}
      {isIOS && room.current_video_id && <div className="mt-3 rounded-xl border border-violet-400/25 bg-violet-500/10 p-4 text-sm text-violet-100">
        <div className="font-semibold">เริ่มเล่นบน iPhone</div>
        <p className="mt-1">แตะปุ่ม ▶ ที่อยู่ภายในวิดีโอ YouTube โดยตรงเพื่อเริ่มเพลง การกดปุ่มควบคุมจากภายนอกวิดีโออาจถูก Safari ปฏิเสธ</p>
      </div>}
      {isIOS && playerPausedInBackground && <p className="mt-2 text-center text-sm text-amber-300">ตรวจพบว่าเพลงอาจหยุดหลังกลับจากแอปอื่น แตะปุ่มเล่นต่อด้านบน</p>}
      <p className="mt-4 text-center text-xs text-slate-600">{isIOS
        ? "ข้อจำกัด iOS: การเล่นต่อเมื่อสลับแอปขึ้นอยู่กับ Safari และ YouTube Player; Picture in Picture อาจช่วยได้ในอุปกรณ์/เวอร์ชันที่รองรับ"
        : isAndroid
          ? "Android: แนะนำให้ใช้ Picture in Picture เพื่อคงวิดีโอไว้ขณะสลับแอป"
          : "เปิดหน้าต่างนี้ค้างไว้เพื่อให้เพลงเล่นต่อ แม้ปิดหน้าต่างควบคุม"}</p>
    </section>
  </main>;
}
