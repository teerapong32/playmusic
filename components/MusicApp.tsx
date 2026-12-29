 "use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import YouTube, { YouTubeProps } from "react-youtube";
import { QRCodeSVG } from "qrcode.react";
import { supabase, isCloudEnabled } from "@/lib/supabase";
import { Search, Check, Plus, Play, Pause, PlayCircle, Heart, SkipForward, Trash2, Radio, Music2, QrCode, Copy, Monitor, Minimize2, Maximize2, Volume2, VolumeX, Volume1, ExternalLink, Headphones, Sparkles, Loader2, ArrowLeft, Smartphone, ListMusic, Power, AlertTriangle, X } from "lucide-react";

type Song = { id: string; video_id: string; title: string; channel: string; thumbnail: string; requested_by?: string; added_at?: string };
type Room = { id: string; name: string; genre?: string; play_mode?: "normal" | "karaoke"; last_activity_at?: string; expires_at?: string; current_video_id: string | null; current_title: string | null; current_channel: string | null; current_thumbnail: string | null; current_requested_by?: string | null; is_playing: boolean; position_seconds: number };
type SearchSong = { id: string; title: string; channel: string; thumbnail: string };
type RoomDevice = { id: string; device_id: string; nickname: string; created_at: string; last_seen_at: string };
const card = "glass rounded-2xl";
const btn = "inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:opacity-40 disabled:cursor-not-allowed";
const primary = btn + " bg-violet-500 text-white hover:bg-violet-400 shadow-glow";
const secondary = btn + " border border-white/10 bg-white/[0.05] text-slate-200 hover:bg-white/10";
const iconBtn = "rounded-xl border border-white/10 bg-white/[0.05] p-2.5 text-slate-300 hover:bg-white/10 hover:text-white disabled:opacity-40";
function getShareUrl(path: string) { return typeof window === "undefined" ? path : window.location.origin + path; }
export function MusicApp({ roomId, remote = false }: { roomId?: string; remote?: boolean }) {
  const router = useRouter();
  const [room, setRoom] = useState<Room | null>(null);
  const [queue, setQueue] = useState<Song[]>([]);
  const [deletingSongIds, setDeletingSongIds] = useState<string[]>([]);
  const [addingSongIds, setAddingSongIds] = useState<string[]>([]);
  const [addedSongIds, setAddedSongIds] = useState<string[]>([]);
  const [loadingRoom, setLoadingRoom] = useState(Boolean(roomId));
  const [query, setQuery] = useState("");
  const [requesterName, setRequesterName] = useState("");
  const [deviceAuthorized, setDeviceAuthorized] = useState(!remote);
  const [deviceBusy, setDeviceBusy] = useState(false);
  const [deviceError, setDeviceError] = useState("");
  const [roomDevices, setRoomDevices] = useState<RoomDevice[]>([]);
  const [devicesLoading, setDevicesLoading] = useState(false);
  const [searchMode, setSearchMode] = useState<"normal" | "karaoke">("normal");
  const [results, setResults] = useState<SearchSong[]>([]);
  const [favorites, setFavorites] = useState<SearchSong[]>([]);
  const [favoritesLoaded, setFavoritesLoaded] = useState(false);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [creating, setCreating] = useState(false);
  const [newRoomName, setNewRoomName] = useState("ห้องเพลงของฉัน");
  const [newRoomGenre, setNewRoomGenre] = useState("ลูกทุ่ง");
  const [mini, setMini] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [closingRoom, setClosingRoom] = useState(false);
  const [showCloseConfirm, setShowCloseConfirm] = useState(false);
  const [copied, setCopied] = useState(false);
  const [volume, setVolume] = useState(75);
  const [muted, setMuted] = useState(false);
  const volumeChannelRef = useRef<any>(null);
  const [volumeChannelReady, setVolumeChannelReady] = useState(false);
  const [playerReady, setPlayerReady] = useState(false);
  const playerRef = useRef<any>(null);
  const current = useMemo(() => room?.current_video_id || null, [room?.current_video_id]);
  const activeSong = useMemo(() => current ? ({ video_id: current, title: room?.current_title || "กำลังเล่นเพลง", channel: room?.current_channel || "", thumbnail: room?.current_thumbnail || "" }) : null, [current, room?.current_title, room?.current_channel, room?.current_thumbnail]);
  const remoteUrl = roomId ? getShareUrl("/remote/" + roomId) : "";
  const masterUrl = roomId ? getShareUrl("/room/" + roomId) : "";
  const getRemoteCredentials = () => {
    if (!roomId) return null;
    try {
      const deviceId = window.localStorage.getItem("playmusic-device-id-" + roomId);
      const token = window.localStorage.getItem("playmusic-device-token-" + roomId);
      return deviceId && token ? { deviceId, token } : null;
    } catch { return null; }
  };
  const authorizeRemote = async () => {
    if (!remote || !roomId) return true;
    const credentials = getRemoteCredentials();
    if (!credentials || !supabase) { setDeviceAuthorized(false); return false; }
    const { data, error } = await supabase.rpc("validate_music_room_device", {
      p_room_id: roomId, p_device_id: credentials.deviceId, p_token: credentials.token
    });
    const ok = !error && data === true;
    setDeviceAuthorized(ok);
    if (!ok) setDeviceError("รีโมตเครื่องนี้ไม่มีสิทธิ์ควบคุมแล้ว กรุณาติดต่อเจ้าของห้อง");
    return ok;
  };
  const registerRemoteDevice = async () => {
    if (!roomId || !supabase) return;
    const nickname = requesterName.trim();
    if (!nickname) { setDeviceError("กรุณาตั้งชื่อรีโมตก่อนเชื่อมต่อ"); return; }
    setDeviceBusy(true); setDeviceError("");
    try {
      let credentials = getRemoteCredentials();
      if (!credentials) {
        const bytes = new Uint8Array(32); window.crypto.getRandomValues(bytes);
        const token = Array.from(bytes, value => value.toString(16).padStart(2, "0")).join("");
        const deviceId = window.crypto.randomUUID();
        credentials = { deviceId, token };
      }
      const { error } = await supabase.rpc("register_music_room_device", {
        p_room_id: roomId, p_device_id: credentials.deviceId, p_nickname: nickname, p_token: credentials.token
      });
      if (error) throw error;
      window.localStorage.setItem("playmusic-device-id-" + roomId, credentials.deviceId);
      window.localStorage.setItem("playmusic-device-token-" + roomId, credentials.token);
      window.localStorage.setItem("playmusic-requester-" + roomId, nickname);
      setDeviceAuthorized(true); setDeviceError("");
    } catch (error) {
      setDeviceAuthorized(false);
      setDeviceError(error instanceof Error ? error.message : "ลงทะเบียนรีโมตไม่สำเร็จ");
    } finally { setDeviceBusy(false); }
  };

  const loadRoom = useCallback(async () => {
    if (!supabase || !roomId) { setLoadingRoom(false); return; }
    const [r, q] = await Promise.all([
      supabase.from("music_rooms").select("*").eq("id", roomId).maybeSingle(),
      supabase.from("music_queue").select("*").eq("room_id", roomId).order("added_at", { ascending: true })
    ]);
    if (r.data) { setRoom(r.data as Room); setSearchMode(r.data.play_mode === "karaoke" ? "karaoke" : "normal"); }
    if (q.data) setQueue(q.data as Song[]);
    setLoadingRoom(false);
  }, [roomId]);

  useEffect(() => { loadRoom(); }, [loadRoom]);

  useEffect(() => {
    if (remote || !roomId || !supabase) return;
    const client = supabase;
    let active = true;
    let inFlight = false;
    let expired = false;
    let timer: number | undefined;
    let ownerSecret = "";
    try {
      ownerSecret = window.localStorage.getItem("playmusic-owner-key-" + roomId) || "";
    } catch {
      return;
    }
    if (!ownerSecret) return;

    const heartbeat = async () => {
      if (!active || inFlight || expired) return;
      inFlight = true;
      try {
        const { data, error } = await client.rpc("heartbeat_music_room", {
          p_room_id: roomId,
          p_owner_secret: ownerSecret
        });
        if (!active) return;
        if (error) {
          console.warn("PLAYMUSIC: ต่ออายุห้องไม่สำเร็จ", error);
          return;
        }
        if (data !== true) {
          expired = true;
          setRoom(null);
          setQueue([]);
          setRoomDevices([]);
          router.replace("/");
        }
      } finally {
        inFlight = false;
      }
    };

    void heartbeat();
    timer = window.setInterval(() => { void heartbeat(); }, 60_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") void heartbeat();
    };
    window.addEventListener("focus", heartbeat);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      if (timer !== undefined) window.clearInterval(timer);
      window.removeEventListener("focus", heartbeat);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [remote, roomId, router]);


  useEffect(() => {
    if (!remote || !roomId || !room) return;
    void authorizeRemote();
  }, [remote, roomId, room?.id]);

  useEffect(() => {
    if (remote || !roomId || !supabase) return;
    const client = supabase;
    let active = true;
    const refresh = async () => {
      const ownerSecret = window.localStorage.getItem("playmusic-owner-key-" + roomId);
      if (!ownerSecret) return;
      setDevicesLoading(true);
      const { data, error } = await client.rpc("list_music_room_devices", { p_room_id: roomId, p_owner_secret: ownerSecret });
      if (active && !error && Array.isArray(data)) setRoomDevices(data as RoomDevice[]);
      if (active) setDevicesLoading(false);
    };
    void refresh();
    const timer = window.setInterval(refresh, 10000);
    return () => { active = false; window.clearInterval(timer); };
  }, [remote, roomId, room?.id]);

  const revokeDevice = async (device: RoomDevice) => {
    if (!supabase || !roomId) return;
    if (!window.confirm("ยกเลิกสิทธิ์รีโมต \"" + device.nickname + "\" ใช่หรือไม่?")) return;
    const ownerSecret = window.localStorage.getItem("playmusic-owner-key-" + roomId);
    if (!ownerSecret) { alert("ไม่พบกุญแจเจ้าของห้องบนอุปกรณ์นี้"); return; }
    const { data, error } = await supabase.rpc("revoke_music_room_device", {
      p_room_id: roomId, p_device_row_id: device.id, p_owner_secret: ownerSecret
    });
    if (error || data !== true) { alert("ยกเลิกสิทธิ์ไม่สำเร็จ: " + (error?.message || "ไม่มีสิทธิ์")); return; }
    setRoomDevices(previous => previous.filter(item => item.id !== device.id));
  };

  // Refreshing or navigating away must never close the room.
  // A room is ended only through the explicit owner confirmation action.
  useEffect(() => {
    if (!remote || !roomId || !supabase) return;
    const client = supabase;
    // Use the same channel name that PlayerApp listens to.
    const channel = client.channel("music-player-" + roomId);
    volumeChannelRef.current = channel;
    setVolumeChannelReady(false);
    channel.subscribe((status: string) => {
      setVolumeChannelReady(status === "SUBSCRIBED");
    });
    return () => {
      setVolumeChannelReady(false);
      volumeChannelRef.current = null;
      void client.removeChannel(channel);
    };
  }, [roomId, remote]);

  const sendScreenMode = async (mode: "normal" | "expanded" | "projector") => {
    const channel = volumeChannelRef.current;
    if (!room || !channel || !volumeChannelReady || !(await authorizeRemote())) return;
    const result = await channel.send({ type: "broadcast", event: "screen", payload: { mode } });
    if (result !== "ok") console.error("PLAYMUSIC: ส่งคำสั่งปรับหน้าจอไม่สำเร็จ", result);
  };

  const sendVolume = async (nextVolume: number, nextMuted = muted) => {
    if (!(await authorizeRemote())) return;
    const safeVolume = Math.max(0, Math.min(100, nextVolume));
    const channel = volumeChannelRef.current;
    if (!channel || !volumeChannelReady) return;
    const result = await channel.send({
      type: "broadcast",
      event: "volume",
      payload: { volume: safeVolume, muted: nextMuted }
    });
    if (result !== "ok") {
      console.error("PLAYMUSIC: ส่งคำสั่งควบคุมเสียงไม่สำเร็จ", result);
      return;
    }
    setVolume(safeVolume);
    setMuted(nextMuted);
  };

  useEffect(() => {
    if (!roomId || !remote) return;
    try {
      setRequesterName(window.localStorage.getItem("playmusic-requester-" + roomId) || "");
    } catch { /* Name can still be entered for this page session. */ }
  }, [roomId, remote]);
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("playmusic-favorites-v1");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setFavorites(parsed.filter((item: any) => item && typeof item.id === "string" && typeof item.title === "string"));
      }
    } catch { /* Ignore invalid local favorites and start with an empty list. */ }
    setFavoritesLoaded(true);
  }, []);
  useEffect(() => {
    if (!favoritesLoaded) return;
    // Storage can be disabled by privacy settings or embedded browser contexts.
    // Never let a storage SecurityError crash the whole music app.
    try {
      window.localStorage.setItem("playmusic-favorites-v1", JSON.stringify(favorites));
    } catch (error) {
      console.warn("PLAYMUSIC: บันทึกรายการโปรดลงเครื่องนี้ไม่ได้", error);
    }
  }, [favorites, favoritesLoaded]);
  useEffect(() => {
    if (!supabase || !roomId) return;
    // Capture the narrowed client so TypeScript can safely use it in callbacks.
    const client = supabase;
    const channel = client.channel("music-room-" + roomId)
      .on("postgres_changes", { event: "*", schema: "public", table: "music_rooms", filter: "id=eq." + roomId }, payload => {
        if (payload.eventType === "DELETE") { setRoom(null); setQueue([]); setVolumeChannelReady(false); if (volumeChannelRef.current) { void client.removeChannel(volumeChannelRef.current); volumeChannelRef.current = null; } return; }
        if (payload.new && Object.keys(payload.new).length) { setRoom(payload.new as Room); const mode = (payload.new as Room).play_mode; if (mode === "normal" || mode === "karaoke") setSearchMode(mode); }
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "music_queue", filter: "room_id=eq." + roomId }, () => {
        client.from("music_queue").select("*").eq("room_id", roomId).order("added_at", { ascending: true })
          .then(({ data }) => { if (data) setQueue(data as Song[]); });
      }).subscribe();
    return () => { void client.removeChannel(channel); };
  }, [roomId]);

  useEffect(() => {
    const trimmedQuery = query.trim();
    if (trimmedQuery.length < 3) {
      setResults([]);
      setSearchError("");
      setSearching(false);
      return;
    }

    const searchText = searchMode === "karaoke" ? trimmedQuery + " คาราโอเกะ" : trimmedQuery;
    const controller = new AbortController();
    let active = true;

    const timer = setTimeout(async () => {
      setSearching(true);
      setSearchError("");
      try {
        const response = await fetch("/api/search?q=" + encodeURIComponent(searchText), {
          signal: controller.signal,
          cache: "no-store"
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "ค้นหาไม่สำเร็จ");
        if (active) setResults(Array.isArray(data.items) ? data.items : []);
      } catch (e) {
        if (!active || (e instanceof Error && e.name === "AbortError")) return;
        setSearchError(e instanceof Error ? e.message : "เกิดข้อผิดพลาด");
        setResults([]);
      } finally {
        if (active) setSearching(false);
      }
    }, 420);

    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, searchMode]);

  const createRoom = async () => {
    if (!supabase) { alert("กรุณาตั้งค่า Supabase ใน Environment Variables ก่อนสร้างห้องใช้งานหลายเครื่อง"); return; }
    setCreating(true);
    const roomName = newRoomName.trim() || "ห้องเพลงของฉัน";
    const bytes = new Uint8Array(32);
    window.crypto.getRandomValues(bytes);
    const ownerSecret = Array.from(bytes, value => value.toString(16).padStart(2, "0")).join("");
    try {
      const digest = await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(ownerSecret));
      const ownerSecretHash = Array.from(new Uint8Array(digest), value => value.toString(16).padStart(2, "0")).join("");
      const { data, error } = await supabase.from("music_rooms")
        .insert({ name: roomName, genre: newRoomGenre, play_mode: searchMode, owner_secret_hash: ownerSecretHash })
        .select("id").single();
      if (error || !data) throw new Error(error?.message || "สร้างห้องไม่สำเร็จ");
      window.localStorage.setItem("playmusic-owner-key-" + data.id, ownerSecret);
      router.push("/room/" + data.id);
    } catch (error) {
      alert(error instanceof Error ? error.message : "สร้างห้องไม่สำเร็จ");
    } finally {
      setCreating(false);
    }
  };
  const closeEventRound = async () => {
    if (!supabase || !roomId || closingRoom) return;
    setShowCloseConfirm(false);
    const ownerSecret = window.localStorage.getItem("playmusic-owner-key-" + roomId);
    setClosingRoom(true);
    try {
      if (ownerSecret) {
        const { data, error } = await supabase.rpc("close_music_room", {
          p_room_id: roomId,
          p_owner_secret: ownerSecret
        });
        if (error) throw error;
        if (data !== true) throw new Error("ระบบไม่ยืนยันสิทธิ์เจ้าของห้อง หรือรอบงานนี้ถูกปิดไปแล้ว");
        window.localStorage.removeItem("playmusic-owner-key-" + roomId);
      } else {
        // One-time compatibility path for rooms created before owner keys existed.
        const { data, error } = await supabase.from("music_rooms").delete().eq("id", roomId).select("id");
        if (error) throw error;
        if (!data?.length) throw new Error("ห้องเดิมนี้ไม่มีสิทธิ์ปิดจากอุปกรณ์นี้ กรุณาปิดหน้าต่างหลักที่สร้างห้อง");
      }
      setRoom(null);
      setQueue([]);
      router.replace("/");
    } catch (error) {
      alert("ปิดรอบงานไม่สำเร็จ: " + (error instanceof Error ? error.message : "กรุณาลองอีกครั้ง"));
    } finally {
      setClosingRoom(false);
    }
  };
  const addSong = async (song: SearchSong) => {
    if (!roomId || !room) { alert("รอบงานนี้ปิดแล้ว กรุณาสแกน QR Code รอบใหม่"); return; }
    if (remote && !(await authorizeRemote())) return;
    const requestedBy = requesterName.trim() || (remote ? "" : "เจ้าของห้อง");
    if (!requestedBy) { alert("กรุณากรอกชื่อเล่นก่อนเพิ่มเพลง เพื่อให้รู้ว่าเป็นคิวของใคร"); return; }
    if (!supabase) { alert("ยังเชื่อมต่อ Supabase ไม่ได้ กรุณาตรวจสอบ Environment Variables และการ Deploy"); return; }
    if (addingSongIds.includes(song.id)) return;

    setAddingSongIds(previous => [...previous, song.id]);
    try {
      const item = { room_id: roomId, video_id: song.id, title: song.title, channel: song.channel, thumbnail: song.thumbnail, requested_by: requestedBy };

      // Every requested song, including the first one, must wait in the queue.
      // Never write the current track from this add action.
      const { data, error } = await supabase
        .from("music_queue")
        .insert(item)
        .select("*")
        .single();
      if (error) throw new Error("เพิ่มเพลงเข้าคิวไม่สำเร็จ: " + error.message);
      if (!data) throw new Error("Supabase ไม่ส่งข้อมูลยืนยันการเพิ่มเพลง");
      setQueue(previous => previous.some(existing => existing.id === data.id) ? previous : [...previous, data as Song]);

      // Keep search results visible after adding; all songs are appended to the queue.
      setAddedSongIds(previous => previous.includes(song.id) ? previous : [...previous, song.id]);
    } catch (error) {
      alert(error instanceof Error ? error.message : "เพิ่มเพลงไม่สำเร็จ กรุณาลองอีกครั้ง");
    } finally {
      setAddingSongIds(previous => previous.filter(id => id !== song.id));
    }
  };
  const playSongNow = async (song: SearchSong) => {
    if (!supabase || !roomId || !room) {
      alert("รอบงานนี้ปิดแล้ว กรุณาสแกน QR Code รอบใหม่");
      return;
    }

    if (remote && !(await authorizeRemote())) return;
    // Reserve the popup synchronously during the click gesture. Navigate it
    // only after Supabase confirms the selected track, avoiding a stale
    // player page that loads before the room has been updated.
    const playerWindow = window.open("about:blank", "playmusic-player-" + roomId, "popup,width=1000,height=650");
    if (!playerWindow) {
      alert("เบราว์เซอร์บล็อกหน้าต่าง Player กรุณาอนุญาต Pop-ups สำหรับเว็บไซต์นี้ แล้วกดเล่นอีกครั้ง");
      return;
    }
    playerWindow.document.title = "กำลังเปิด PLAYMUSIC...";
    playerWindow.document.body.innerHTML = "<p style='font-family:sans-serif;padding:24px;color:#334155'>กำลังเตรียมเพลง...</p>";

    try {
      // Do not request returned rows here: Supabase can allow UPDATE while
      // denying SELECT under RLS. Chaining select().maybeSingle() would then
      // report no row and incorrectly close the player popup.
      const requestedBy = requesterName.trim() || (remote ? "" : "เจ้าของห้อง");
      if (remote && !requestedBy) throw new Error("กรุณากรอกชื่อเล่นก่อนเล่นเพลง");
      const { error } = await supabase.from("music_rooms").update({
        current_video_id: song.id, current_title: song.title, current_channel: song.channel,
        current_thumbnail: song.thumbnail, current_requested_by: requestedBy, play_mode: searchMode, is_playing: true, position_seconds: 0,
        updated_at: new Date().toISOString()
      }).eq("id", roomId);

      if (error) throw new Error(error.message);

      setRoom(previous => previous ? { ...previous, current_video_id: song.id, current_title: song.title, current_channel: song.channel, current_thumbnail: song.thumbnail, current_requested_by: requesterName.trim() || (remote ? "" : "เจ้าของห้อง"), play_mode: searchMode, is_playing: true, position_seconds: 0 } : previous);
      setQuery("");
      setResults([]);
      playerWindow.location.replace(getShareUrl("/player/" + roomId));
      playerWindow.focus();
    } catch (error) {
      // Keep the synchronously-opened popup visible so the user can see
      // what failed instead of experiencing a silent-looking no-window click.
      const message = error instanceof Error ? error.message : "เกิดข้อผิดพลาด กรุณาลองอีกครั้ง";
      try {
        playerWindow.document.title = "PLAYMUSIC - เปิดเพลงไม่สำเร็จ";
        playerWindow.document.body.innerHTML = "";
        const notice = playerWindow.document.createElement("p");
        notice.textContent = "บันทึกเพลงไม่สำเร็จ: " + message;
        notice.style.cssText = "font-family:sans-serif;padding:24px;color:#b91c1c;line-height:1.6";
        playerWindow.document.body.appendChild(notice);
      } catch { /* The popup may have navigated or been closed by the browser. */ }
      alert("สั่งเล่นเพลงไม่สำเร็จ: " + message);
    }
  };
  const toggleFavorite = (song: SearchSong) => {
    const next = favorites.some(item => item.id === song.id)
      ? favorites.filter(item => item.id !== song.id)
      : [song, ...favorites];
    setFavorites(next);
    setFavoritesLoaded(true);
    try {
      window.localStorage.setItem("playmusic-favorites-v1", JSON.stringify(next));
    } catch {
      alert("บันทึกรายการโปรดไว้ในเครื่องนี้ไม่ได้ เนื่องจากเบราว์เซอร์จำกัดพื้นที่จัดเก็บ แต่รายการยังแสดงอยู่จนกว่าจะปิดหน้านี้");
    }
  };
  const setPlayback = async (playing: boolean) => {
    if (!supabase || !roomId || !room) return;
    if (remote && !(await authorizeRemote())) return;
    await supabase.from("music_rooms").update({ is_playing: playing, updated_at: new Date().toISOString() }).eq("id", roomId);
    if (playing) playerRef.current?.playVideo?.(); else playerRef.current?.pauseVideo?.();
  };
  const advanceLockRef = useRef(false);
  const nextSong = async () => {
    if (!supabase || !roomId || !room || advanceLockRef.current) return;
    if (remote && !(await authorizeRemote())) return;
    advanceLockRef.current = true;
    try {
      // Always read the latest queue from Supabase; React state can be stale
      // when a song ends or several devices control the same room.
      const { data: next, error: queueError } = await supabase
        .from("music_queue")
        .select("*")
        .eq("room_id", roomId)
        .order("added_at", { ascending: true })
        .limit(1)
        .maybeSingle();
      if (queueError) throw queueError;

      if (!next) {
        const { error } = await supabase.from("music_rooms").update({
          current_video_id: null,
          current_title: null,
          current_channel: null,
          current_thumbnail: null,
          current_requested_by: null,
          is_playing: false,
          position_seconds: 0,
          updated_at: new Date().toISOString()
        }).eq("id", roomId);
        if (error) throw error;
        setRoom(previous => previous ? { ...previous, current_video_id: null, current_title: null,
          current_channel: null, current_thumbnail: null, current_requested_by: null,
          is_playing: false, position_seconds: 0 } : previous);
        return;
      }

      // Delete only the one row being promoted to NOW PLAYING.
      const { data: claimed, error: deleteError } = await supabase.from("music_queue")
        .delete()
        .eq("id", next.id)
        .eq("room_id", roomId)
        .select("id");
      if (deleteError) throw deleteError;
      if (!claimed?.length) {
        await loadRoom();
        return;
      }

      const { error: roomError } = await supabase.from("music_rooms").update({
        current_video_id: next.video_id,
        current_title: next.title,
        current_channel: next.channel,
        current_thumbnail: next.thumbnail,
        current_requested_by: next.requested_by || null,
        is_playing: true,
        position_seconds: 0,
        updated_at: new Date().toISOString()
      }).eq("id", roomId);

      if (roomError) {
        // Restore the row if promoting it to the current song failed.
        await supabase.from("music_queue").insert({
          id: next.id,
          room_id: roomId,
          video_id: next.video_id,
          title: next.title,
          channel: next.channel,
          thumbnail: next.thumbnail,
          requested_by: next.requested_by || "",
          added_at: next.added_at
        });
        throw roomError;
      }

      setQueue(previous => previous.filter(song => song.id !== next.id));
      setRoom(previous => previous ? { ...previous, current_video_id: next.video_id,
        current_title: next.title, current_channel: next.channel,
        current_thumbnail: next.thumbnail, current_requested_by: next.requested_by || null,
        is_playing: true, position_seconds: 0 } : previous);
    } catch (error) {
      console.error("PLAYMUSIC: เลื่อนคิวเพลงไม่สำเร็จ", error);
      await loadRoom();
    } finally {
      advanceLockRef.current = false;
    }
  };
  const removeSong = async (id: string) => {
    if (!supabase || !roomId || !room || deletingSongIds.includes(id)) return;
    if (remote && !(await authorizeRemote())) return;
    setDeletingSongIds(previous => [...previous, id]);
    const { data, error } = await supabase
      .from("music_queue")
      .delete()
      .eq("id", id)
      .eq("room_id", roomId)
      .select("id");
    setDeletingSongIds(previous => previous.filter(songId => songId !== id));
    if (error) {
      alert("ลบเพลงออกจากคิวไม่สำเร็จ: " + error.message);
      return;
    }
    if (!data || data.length === 0) {
      alert("ไม่สามารถลบเพลงได้ อาจไม่มีสิทธิ์ DELETE ใน Supabase หรือเพลงนี้ถูกลบไปแล้ว กรุณาตรวจสอบนโยบาย RLS ของตาราง music_queue");
      await loadRoom();
      return;
    }
    setQueue(previous => previous.filter(song => song.id !== id));
  };
  const onReady: YouTubeProps["onReady"] = (event) => {
    playerRef.current = event.target; setPlayerReady(true); event.target.setVolume(volume);
    if (room?.is_playing) event.target.playVideo();
  };
  const onEnd: YouTubeProps["onEnd"] = () => { nextSong(); };
  const onPlay: YouTubeProps["onPlay"] = () => { if (supabase && roomId) supabase.from("music_rooms").update({ is_playing: true }).eq("id", roomId); };
  const onPause: YouTubeProps["onPause"] = () => { if (supabase && roomId && room?.is_playing) supabase.from("music_rooms").update({ is_playing: false }).eq("id", roomId); };
  useEffect(() => { if (!remote && playerReady && playerRef.current) { if (room?.is_playing) playerRef.current.playVideo?.(); else playerRef.current.pauseVideo?.(); } }, [room?.is_playing, playerReady, remote]);
  const opts: YouTubeProps["opts"] = { width: "100%", height: "100%", playerVars: { autoplay: room?.is_playing ? 1 : 0, controls: 1, rel: 0, modestbranding: 1, playsinline: 1 } };
  const copyLink = async (url: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const field = document.createElement("textarea");
        field.value = url;
        field.style.position = "fixed";
        field.style.opacity = "0";
        document.body.appendChild(field);
        field.select();
        const copiedSuccessfully = document.execCommand("copy");
        field.remove();
        if (!copiedSuccessfully) throw new Error("เบราว์เซอร์ไม่อนุญาตให้คัดลอกลิงก์");
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch (error) {
      console.error("PLAYMUSIC: คัดลอกลิงก์ไม่สำเร็จ", error);
      alert("คัดลอกลิงก์ไม่สำเร็จ กรุณาคัดลอก URL จากแถบที่อยู่");
    }
  };

  if (loadingRoom) return <div className="min-h-screen grid place-items-center text-slate-400"><Loader2 className="animate-spin mr-2 inline"/> กำลังเชื่อมต่อห้องเพลง...</div>;
  if (roomId && !room && !loadingRoom) return <main className="soft-grid relative grid min-h-screen place-items-center overflow-hidden p-6 text-slate-100"><div className="pointer-events-none absolute -top-40 left-1/3 h-96 w-96 rounded-full bg-amber-500/10 blur-[120px]"/><div className={card + " relative w-full max-w-md border border-amber-300/15 p-8 text-center shadow-2xl"}><div className="mx-auto mb-5 grid h-16 w-16 place-items-center rounded-2xl border border-amber-300/20 bg-amber-400/10 text-amber-200"><Radio size={32}/></div><div className="text-xs font-bold tracking-[.25em] text-amber-200">ROOM UNAVAILABLE</div><h1 className="mt-3 text-2xl font-black">ห้องเพลงนี้หมดอายุแล้ว</h1><p className="mt-3 text-sm leading-7 text-slate-400">ห้องนี้อาจถูกปิดหรือลบไปแล้ว จึงไม่สามารถใช้ QR Code หรือลิงก์เดิมเพื่อเข้าร่วมได้</p><p className="mt-2 text-xs text-slate-500">กรุณาขอ QR Code ใหม่จากผู้สร้างห้อง</p><button className={primary + " mt-6 w-full"} onClick={() => router.push("/")}>กลับหน้าหลัก</button></div></main>;

  if (!roomId) return <main className="soft-grid relative min-h-screen overflow-hidden">
    <div className="pointer-events-none absolute -top-40 left-1/3 h-96 w-96 rounded-full bg-violet-600/20 blur-[120px]"/>
    <header className="mx-auto flex max-w-7xl items-center justify-between px-6 py-6"><div className="flex items-center gap-3"><div className="grid h-11 w-11 place-items-center rounded-2xl bg-violet-500 shadow-glow"><Music2/></div><div><div className="text-xl font-black tracking-widest">PLAY<span className="text-violet-300">MUSIC</span></div><div className="text-[10px] tracking-[.3em] text-slate-500">YOUR MUSIC. EVERY SCREEN.</div></div></div><span className="rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1.5 text-xs text-emerald-300">● MULTI-DEVICE READY</span></header>
    <section className="mx-auto grid max-w-7xl items-center gap-12 px-6 pb-20 pt-10 lg:grid-cols-[1.1fr_.9fr] lg:pt-20">
      <div><div className="mb-5 inline-flex items-center gap-2 rounded-full border border-violet-400/20 bg-violet-400/10 px-3 py-1.5 text-xs text-violet-200"><Sparkles size={14}/> SHARED MUSIC EXPERIENCE</div><h1 className="max-w-2xl text-5xl font-black leading-[1.08] tracking-tight sm:text-6xl">เพลงที่ใช่<br/><span className="spotlight-text bg-gradient-to-r from-violet-300 via-fuchsia-300 to-cyan-300 bg-clip-text text-transparent">เล่นได้ทุกหน้าจอ</span></h1><p className="mt-6 max-w-xl text-lg leading-8 text-slate-400">ค้นหาเพลงจาก YouTube สร้างคิวเพลงร่วมกัน แล้วใช้มือถือสแกน QR เพื่อเป็นรีโมตควบคุมเครื่องเล่นหลักได้ทันที</p><div className="mt-8 max-w-xl rounded-2xl border border-white/10 bg-white/[.04] p-4"><div className="mb-3 text-sm font-bold text-slate-200">ตั้งค่าห้องเพลงก่อนเริ่ม</div><label className="mb-1.5 block text-xs text-slate-400">ชื่อห้องเพลง</label><input value={newRoomName} onChange={e=>setNewRoomName(e.target.value)} maxLength={60} placeholder="เช่น ห้องเพลงลูกทุ่งหน้าร้าน" className="w-full rounded-xl border border-white/10 bg-black/25 px-4 py-3 text-sm outline-none focus:border-violet-400/60"/><label className="mb-1.5 mt-3 block text-xs text-slate-400">ประเภทเพลง</label><select value={newRoomGenre} onChange={e=>setNewRoomGenre(e.target.value)} className="w-full rounded-xl border border-white/10 bg-[#111525] px-4 py-3 text-sm text-slate-100 outline-none focus:border-violet-400/60">{["ลูกทุ่ง","เพื่อชีวิต","สตริง","แดนซ์","ลูกกรุง","หมอลำ","เพลงสากล","เพลงทั่วไป"].map(g=><option key={g} value={g}>{g}</option>)}</select><div className="mt-4 flex flex-wrap gap-3"><button className={primary + " px-6 py-3.5"} onClick={createRoom} disabled={creating}>{creating ? <Loader2 className="animate-spin" size={18}/> : <Radio size={18}/>} สร้างห้องเพลง</button><button className={secondary + " px-6 py-3.5"} onClick={() => document.getElementById("how")?.scrollIntoView({ behavior: "smooth" })}>วิธีใช้งาน <ExternalLink size={16}/></button></div></div><div className="mt-8 flex flex-wrap gap-5 text-xs text-slate-500"><span className="flex items-center gap-2"><Smartphone size={15}/> ควบคุมผ่านมือถือ</span><span className="flex items-center gap-2"><ListMusic size={15}/> คิวเพลงร่วมกัน</span><span className="flex items-center gap-2"><QrCode size={15}/> QR Remote</span></div></div>
      <div className={card + " relative p-4 shadow-glow sm:p-6"}><div className="absolute -right-4 -top-4 rounded-2xl border border-violet-300/20 bg-violet-500/20 p-3 text-violet-200"><Headphones size={24}/></div><div className="overflow-hidden rounded-xl bg-gradient-to-br from-violet-950 via-slate-900 to-cyan-950 p-8 text-center"><div className="mx-auto grid aspect-square max-w-[230px] place-items-center rounded-full border border-white/10 bg-black/20 shadow-[0_0_80px_rgba(139,92,246,.2)]"><div className="music-disc grid h-36 w-36 place-items-center rounded-full border border-violet-300/30 bg-gradient-to-br from-violet-500 to-fuchsia-600 shadow-2xl"><Music2 size={58}/></div></div><div className="mt-7 text-xl font-bold">One room. Every device.</div><div className="mt-2 text-sm text-slate-400">SYNC • PLAY • ENJOY</div><div className="mt-7 flex h-12 items-center justify-center gap-2" aria-label="แถบคลื่นเสียงกำลังเคลื่อนไหว">{[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14].map((n)=><span key={n} className="equalizer-bar w-1 origin-center rounded-full bg-violet-300/90" style={{height: 12 + Math.abs(Math.sin(n*2))*34, animationDelay: `${n * 75}ms`}}/>)}</div></div><div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs"><div className="rounded-xl bg-white/[.04] p-3"><div className="font-bold text-violet-200">SEARCH</div><div className="mt-1 text-slate-500">YouTube</div></div><div className="rounded-xl bg-white/[.04] p-3"><div className="font-bold text-violet-200">QUEUE</div><div className="mt-1 text-slate-500">Auto play</div></div><div className="rounded-xl bg-white/[.04] p-3"><div className="font-bold text-violet-200">REMOTE</div><div className="mt-1 text-slate-500">QR code</div></div></div></div>
    </section>
    <section id="how" className="mx-auto max-w-7xl px-6 pb-20"><h2 className="text-center text-2xl font-bold">เริ่มต้นใช้งานใน 3 ขั้นตอน</h2><div className="mt-7 grid gap-4 md:grid-cols-3">{[{n:"01",t:"สร้างห้องเพลง",d:"เปิดห้องบนคอมพิวเตอร์ที่ต้องการใช้เป็นเครื่องเล่นหลัก"},{n:"02",t:"สแกน QR Code",d:"ใช้กล้องมือถือสแกนเพื่อเชื่อมต่อรีโมตเข้าห้องเดียวกัน"},{n:"03",t:"ค้นหาและเพิ่มเพลง",d:"ทุกคนเพิ่มเพลงเข้าคิวได้ เพลงจะเล่นตามลำดับอัตโนมัติ"}].map(x=><div key={x.n} className={card+" p-5"}><div className="text-sm font-black text-violet-300">{x.n}</div><h3 className="mt-3 font-bold">{x.t}</h3><p className="mt-2 text-sm leading-6 text-slate-400">{x.d}</p></div>)}</div><p className="mt-6 text-center text-xs font-medium tracking-wide text-slate-500">พัฒนาโดย: <span className="font-semibold text-violet-300">ครบเครื่องเรื่องไอที</span></p></section>
  </main>;

  return <main className="soft-grid min-h-screen pb-28">
    <header className="sticky top-0 z-30 border-b border-white/[.07] bg-[#080b14]/85 backdrop-blur-xl"><div className="mx-auto flex max-w-[1500px] items-center justify-between gap-3 px-4 py-3 sm:px-6"><div className="flex min-w-0 items-center gap-3"><button className={iconBtn} onClick={() => router.push("/")} aria-label="กลับหน้าหลัก"><ArrowLeft size={17}/></button><div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-violet-500"><Music2 size={19}/></div><div className="min-w-0"><div className="font-black tracking-wider">PLAY<span className="text-violet-300">MUSIC</span></div><div className="truncate text-xs font-semibold text-violet-200">{room?.name || "ห้องเพลง"}</div><div className="truncate text-[10px] text-slate-500">{remote ? "REMOTE CONTROL" : `${room?.genre || "เพลงทั่วไป"} · MUSIC ROOM`}</div></div></div><div className="flex items-center gap-2"><span className="hidden rounded-full bg-emerald-400/10 px-3 py-1.5 text-[11px] text-emerald-300 sm:inline">● ROOM CONNECTED</span>{!remote && <><button className={secondary} onClick={() => setShowQr(!showQr)}><QrCode size={16}/> <span className="hidden sm:inline">QR Remote</span></button><button className="inline-flex items-center gap-2 rounded-xl border border-rose-400/25 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/20 disabled:opacity-50" onClick={() => setShowCloseConfirm(true)} disabled={closingRoom}><Power size={15}/><span>{closingRoom ? "กำลังปิดรอบ..." : "ปิดรอบงาน"}</span></button></>}<button className={iconBtn} onClick={() => copyLink(remote ? masterUrl : remoteUrl)} title="คัดลอกลิงก์"><Copy size={16}/></button></div></div></header>
    <div className="mx-auto grid max-w-[1500px] gap-5 px-4 py-5 sm:px-6 lg:grid-cols-[minmax(0,1fr)_390px]">
      <section className="min-w-0 space-y-5">
        {showQr && !remote && <div className={card+" flex flex-col items-center gap-4 p-5 sm:flex-row"}><div className="rounded-xl bg-white p-3"><QRCodeSVG value={remoteUrl} size={132} level="H"/></div><div className="text-center sm:text-left"><h2 className="text-lg font-bold">สแกนเพื่อใช้มือถือเป็นรีโมต</h2><p className="mt-1 text-sm text-slate-400">QR นี้ใช้ได้เฉพาะรอบงานปัจจุบัน เมื่อปิดรอบแล้วลิงก์เก่าจะหมดสิทธิ์ทันที</p><button className={secondary+" mt-3"} onClick={() => copyLink(remoteUrl)}><Copy size={15}/>{copied ? "คัดลอกแล้ว" : "คัดลอกลิงก์รีโมต"}</button></div></div>}
        {!remote && <div className={card+" p-5"}>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3"><div className="grid h-12 w-12 place-items-center rounded-xl bg-violet-500/15 text-violet-200"><Monitor size={23}/></div><div><div className="font-bold">เครื่องเล่นเพลงแยกหน้าต่าง</div><p className="mt-1 text-xs text-slate-400">เปิดหน้าต่าง Player ค้างไว้ เพลงจะเล่นต่อแม้ปิดหน้าต่างค้นหาและควบคุม</p></div></div>
            <button className={primary} onClick={() => { const w = window.open(getShareUrl("/player/"+roomId), "playmusic-player-"+roomId, "popup,width=1000,height=650"); if (!w) alert("เบราว์เซอร์บล็อกหน้าต่าง Player กรุณาอนุญาต Pop-ups สำหรับเว็บไซต์นี้"); else w.focus(); }}><Play size={17}/> เปิดหน้าต่างเล่นเพลง</button>
          </div>
          <div className="mt-4 flex flex-wrap gap-2"><button className={secondary+" flex-1"} disabled={!current} onClick={()=>setPlayback(!room?.is_playing)}>{room?.is_playing ? <Pause size={16}/> : <Play size={16}/>} {room?.is_playing ? "Pause" : "Play"}</button><button className={secondary+" flex-1"} disabled={!current && queue.length===0} onClick={nextSong}><SkipForward size={16}/> {current ? "เพลงถัดไป" : "เริ่มเพลงจากคิว"}</button></div>
          <p className="mt-3 text-[11px] leading-5 text-amber-200/80">หมายเหตุ: ต้องเปิดหน้าต่าง Player ค้างไว้ หากปิด Player เองหรือปิดเบราว์เซอร์ เพลงจะหยุดตามปกติ</p>
        </div>}
        {remote && <div className={card+" p-5"}><div className="flex items-center gap-2 text-xs font-semibold tracking-widest text-violet-300"><Smartphone size={16}/> REMOTE CONTROL</div><h1 className="mt-3 text-2xl font-black">ควบคุมเพลงจากมือถือ</h1><p className="mt-1 text-sm text-slate-400">เพิ่มเพลงและจัดการคิวบนเครื่องเล่นหลักแบบเรียลไทม์</p><div className="mt-5 flex items-center gap-3 rounded-xl bg-white/[.04] p-3"><div className="h-14 w-14 overflow-hidden rounded-lg bg-slate-800">{activeSong?.thumbnail && <img src={activeSong.thumbnail} alt="" className="h-full w-full object-cover"/>}</div><div className="min-w-0 flex-1"><div className="text-[10px] text-violet-300">NOW PLAYING</div><div className="mt-1 truncate text-sm font-bold">{activeSong?.title || "ยังไม่มีเพลง"}</div><div className="truncate text-xs text-slate-500">{activeSong?.channel || "—"}</div></div></div><div className="mt-4 grid grid-cols-2 gap-2"><button className={primary} disabled={!current} onClick={()=>setPlayback(!room?.is_playing)}>{room?.is_playing ? <Pause size={17}/> : <Play size={17}/>} {room?.is_playing ? "หยุดชั่วคราว" : "เล่นเพลง"}</button><button className={secondary} disabled={!current && queue.length===0} onClick={nextSong}><SkipForward size={17}/> {current ? "เพลงถัดไป" : "เริ่มเพลงจากคิว"}</button></div><div className="mt-4 rounded-xl border border-white/10 bg-black/20 p-3"><div className="mb-3 flex items-center justify-between"><span className="flex items-center gap-2 text-sm font-semibold"><Volume2 size={17} className="text-violet-300"/> ระดับเสียงเครื่องเล่นหลัก</span><span className="text-sm font-bold tabular-nums text-violet-200">{muted ? "ปิดเสียง" : volume + "%"}</span></div><div className="flex items-center gap-2"><button className={iconBtn} aria-label={muted ? "เปิดเสียง" : "ปิดเสียง"} title={muted ? "เปิดเสียง" : "ปิดเสียง"} disabled={!volumeChannelReady} onClick={()=>sendVolume(volume, !muted)}>{muted ? <VolumeX size={18}/> : <Volume2 size={18}/>}</button><button className={iconBtn} aria-label="ลดเสียง" title="ลดเสียง" disabled={!volumeChannelReady} onClick={()=>sendVolume(Math.max(0, volume-10), false)}><Volume1 size={18}/></button><input aria-label="ระดับเสียง" className="range min-w-0 flex-1" type="range" min="0" max="100" step="5" value={volume} disabled={!volumeChannelReady} onChange={e=>sendVolume(Number(e.target.value), false)}/><button className={iconBtn} aria-label="เพิ่มเสียง" title="เพิ่มเสียง" disabled={!volumeChannelReady} onClick={()=>sendVolume(Math.min(100, volume+10), false)}><Volume2 size={18}/></button></div><p className="mt-2 text-[10px] text-slate-500">{volumeChannelReady ? "เชื่อมต่อเครื่องเล่นแล้ว · ปรับเสียงที่คอมพิวเตอร์ได้ทันที" : "กำลังเชื่อมต่อเครื่องเล่นหลัก… ปุ่มควบคุมจะพร้อมเมื่อเชื่อมต่อสำเร็จ"}</p><div className="mt-4 rounded-xl border border-white/10 bg-black/20 p-3"><div className="mb-3 flex items-center gap-2 text-sm font-semibold"><Monitor size={17} className="text-violet-300"/> ขนาดหน้าจอเครื่องเล่น</div><div className="grid grid-cols-3 gap-2"><button className={secondary+" !px-2 !py-3 text-xs"} disabled={!volumeChannelReady} onClick={()=>sendScreenMode("normal")}><Minimize2 size={16}/> ย่อจอ</button><button className={secondary+" !px-2 !py-3 text-xs"} disabled={!volumeChannelReady} onClick={()=>sendScreenMode("expanded")}><Maximize2 size={16}/> ขยายจอ</button><button className={primary+" !px-2 !py-3 text-xs"} disabled={!volumeChannelReady} onClick={()=>sendScreenMode("projector")}><Monitor size={16}/> โปรเจกเตอร์</button></div><p className="mt-2 text-[10px] text-slate-500">ส่งคำสั่งไปยังหน้าต่าง Player โดยไม่หยุดเพลงหรือรีเฟรชหน้า</p></div></div></div>}
        <div className={card+" p-4 sm:p-5"}><div className="mb-4 flex items-center justify-between"><div><h2 className="flex items-center gap-2 font-bold"><Search size={18} className="text-violet-300"/> ค้นหาเพลงจาก YouTube</h2><p className="mt-1 text-xs text-slate-500">พิมพ์อย่างน้อย 3 ตัวอักษรเพื่อเริ่มค้นหา</p></div><span className="rounded-lg bg-red-500/10 px-2 py-1 text-[10px] font-bold text-red-300">YOUTUBE</span></div><div className="relative"><Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" size={18}/><input value={query} onChange={e=>{setQuery(e.target.value);setAddedSongIds([]);}} placeholder="ค้นหาชื่อเพลง ศิลปิน หรือคำค้น..." className="w-full rounded-xl border border-white/10 bg-black/25 py-3.5 pl-11 pr-12 text-sm outline-none transition focus:border-violet-400/60 focus:ring-2 focus:ring-violet-500/10"/>{searching && <Loader2 className="absolute right-4 top-1/2 animate-spin text-violet-300" size={18}/>}</div><div className="mt-3 flex flex-wrap items-center gap-3"><span className="text-xs font-semibold text-slate-400">โหมดค้นหา:</span><label className={"inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition " + (searchMode === "normal" ? "border-violet-400/40 bg-violet-500/15 text-violet-200" : "border-white/10 bg-white/[.03] text-slate-400")}><input type="checkbox" checked={searchMode === "normal"} onChange={async () => { if (remote && !(await authorizeRemote())) return; setSearchMode("normal"); if (supabase && roomId) await supabase.from("music_rooms").update({ play_mode: "normal" }).eq("id", roomId); }} className="accent-violet-400"/> เพลงทั่วไป</label><label className={"inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition " + (searchMode === "karaoke" ? "border-fuchsia-400/40 bg-fuchsia-500/15 text-fuchsia-200" : "border-white/10 bg-white/[.03] text-slate-400")}><input type="checkbox" checked={searchMode === "karaoke"} onChange={async () => { if (remote && !(await authorizeRemote())) return; setSearchMode("karaoke"); if (supabase && roomId) await supabase.from("music_rooms").update({ play_mode: "karaoke" }).eq("id", roomId); }} className="accent-fuchsia-400"/> คาราโอเกะ</label><span className="text-[10px] text-slate-500">{searchMode === "karaoke" ? "ค้นหาโดยเพิ่มคำว่า คาราโอเกะ" : "ค้นหาชื่อเพลงและศิลปินตามปกติ"}</span></div>{searchError && <p className="mt-3 text-sm text-rose-300">{searchError}</p>}{query.trim().length > 0 && query.trim().length < 3 && <p className="mt-3 text-xs text-amber-300">กรุณาพิมพ์เพิ่มอีก {3-query.trim().length} ตัวอักษร</p>}<div className="mt-4 space-y-2">{remote && <div className="rounded-xl border border-violet-400/20 bg-violet-500/[.08] p-3"><label htmlFor="requester-name" className="mb-2 block text-sm font-semibold text-violet-100">ชื่อเล่นของคุณ <span className="text-rose-300">*</span></label><input id="requester-name" value={requesterName} onChange={event => { const value = event.target.value.slice(0, 24); setRequesterName(value); try { window.localStorage.setItem("playmusic-requester-" + roomId, value); } catch { /* Keep the name in component state. */ } }} maxLength={24} placeholder="เช่น น้องฟ้า, พี่เอก" className="w-full rounded-xl border border-white/10 bg-black/25 px-3 py-2.5 text-sm text-white outline-none placeholder:text-slate-500 focus:border-violet-400/60"/><p className="mt-1.5 text-[11px] text-slate-400">ตั้งชื่อให้รีโมตเครื่องนี้ เพื่อให้เจ้าของห้องแยกอุปกรณ์ได้</p><button type="button" onClick={registerRemoteDevice} disabled={deviceBusy || !requesterName.trim()} className={primary+" mt-3 w-full"}>{deviceBusy ? <Loader2 size={16} className="animate-spin"/> : <Smartphone size={16}/>} {deviceBusy ? "กำลังเชื่อมต่อ..." : deviceAuthorized ? "บันทึกชื่อรีโมต" : "ลงทะเบียนรีโมต"}</button>{deviceError && <p role="alert" className="mt-2 text-xs text-rose-300">{deviceError}</p>}{deviceAuthorized && <p className="mt-2 text-xs text-emerald-300">รีโมตนี้ลงทะเบียนแล้วและพร้อมใช้งาน</p>}</div>}{results.map(song=><div key={song.id} className="flex items-center gap-3 rounded-xl p-2 transition hover:bg-white/[.04]"><img src={song.thumbnail} alt="" className="h-14 w-24 rounded-lg object-cover"/><div className="min-w-0 flex-1"><div className="line-clamp-2 text-sm font-semibold">{song.title}</div><div className="mt-1 truncate text-xs text-slate-500">{song.channel}</div></div><button className={iconBtn+" text-amber-300"} onClick={()=>toggleFavorite(song)} title={favorites.some(item=>item.id===song.id)?"นำออกจากรายการโปรด":"บันทึกรายการโปรด"}><Heart size={17} fill={favorites.some(item=>item.id===song.id)?"currentColor":"none"}/></button><button className={secondary+" !px-3"} onClick={()=>addSong(song)} disabled={addingSongIds.includes(song.id)||addedSongIds.includes(song.id)} title="เพิ่มเข้าคิว">{addingSongIds.includes(song.id) ? <Loader2 size={17} className="animate-spin"/> : addedSongIds.includes(song.id) ? <Check size={17}/> : <Plus size={17}/>}<span className="hidden sm:inline">{addingSongIds.includes(song.id) ? "กำลังเพิ่ม" : addedSongIds.includes(song.id) ? "เพิ่มแล้ว" : "เพิ่ม"}</span></button><button className={primary+" !px-3"} onClick={()=>playSongNow(song)} title="เล่นเพลงนี้ทันที"><PlayCircle size={17}/><span>เล่นเลย</span></button></div>)}{!searching && query.trim().length>=3 && results.length===0 && !searchError && <p className="py-6 text-center text-sm text-slate-500">ไม่พบเพลง ลองค้นหาด้วยคำอื่น</p>}</div>{!remote && <div className="mt-5 border-t border-white/10 pt-4"><div className="mb-3 flex items-center justify-between"><h3 className="flex items-center gap-2 text-sm font-bold"><Heart size={16} className="text-rose-300"/> รายการโปรด</h3><span className="text-xs text-slate-500">{favorites.length} เพลง</span></div>{favorites.length ? <div className="space-y-2">{favorites.map(song=><div key={song.id} className="flex items-center gap-3 rounded-xl bg-white/[.035] p-2"><img src={song.thumbnail} alt="" className="h-12 w-16 rounded-lg object-cover"/><div className="min-w-0 flex-1"><div className="line-clamp-2 text-xs font-semibold">{song.title}</div><div className="mt-1 truncate text-[10px] text-slate-500">{song.channel}</div></div><button className={primary+" !px-3"} onClick={()=>playSongNow(song)} title="เล่นทันที"><Play size={15}/></button><button className={iconBtn+" text-rose-300"} onClick={()=>toggleFavorite(song)} title="นำออกจากรายการโปรด"><Heart size={16} fill="currentColor"/></button></div>)}</div> : <p className="rounded-xl border border-dashed border-white/10 py-5 text-center text-xs text-slate-500">กดรูปหัวใจที่เพลง เพื่อบันทึกไว้ที่นี่</p>}</div>}</div>
      </section>
      <aside className="space-y-5">
        <div className={card+" p-4"}><div className="flex items-center justify-between"><div><h2 className="flex items-center gap-2 font-bold"><ListMusic size={18} className="text-violet-300"/> คิวเพลง</h2><p className="mt-1 text-xs text-slate-500">{queue.length} เพลงรอเล่น</p></div><span className="rounded-full bg-violet-400/10 px-3 py-1 text-xs text-violet-200">AUTO QUEUE</span></div><div className="mt-4 space-y-2">{queue.map((song,index)=><div key={song.id} className="group flex items-center gap-3 rounded-xl bg-white/[.035] p-2.5"><span className="w-4 text-center text-xs tabular-nums text-slate-600">{index+1}</span><img src={song.thumbnail} alt="" className="h-12 w-16 rounded-lg object-cover"/><div className="min-w-0 flex-1"><div className="line-clamp-2 text-xs font-semibold leading-5">{song.title}</div><div className="mt-1 truncate text-[10px] text-slate-500">{song.channel}</div><div className="mt-1 text-[10px] font-semibold text-violet-300">ขอโดย: {song.requested_by || "ไม่ระบุชื่อ"}</div></div><button className="rounded-lg p-2 text-rose-300 hover:bg-rose-400/10 hover:text-rose-200 disabled:cursor-wait disabled:opacity-40" onClick={()=>removeSong(song.id)} disabled={deletingSongIds.includes(song.id)} title="นำออกจากคิว" aria-label={"ลบเพลง "+song.title}>{deletingSongIds.includes(song.id) ? <Loader2 size={15} className="animate-spin"/> : <Trash2 size={15}/>}</button></div>)}{queue.length===0 && <div className="rounded-xl border border-dashed border-white/10 py-9 text-center"><ListMusic className="mx-auto text-slate-700" size={28}/><p className="mt-2 text-sm text-slate-500">ยังไม่มีเพลงในคิว</p><p className="mt-1 text-xs text-slate-600">ค้นหาเพลงแล้วกด + เพื่อเพิ่ม</p></div>}</div></div>
        {!remote && <div className={card+" p-4"}><div className="flex items-center justify-between gap-2 font-bold"><span className="flex items-center gap-2"><Smartphone size={18} className="text-violet-300"/> รีโมตที่เชื่อมต่อ</span><span className="text-xs font-normal text-slate-500">{devicesLoading ? "กำลังโหลด..." : roomDevices.length+" เครื่อง"}</span></div><div className="mt-3 space-y-2">{roomDevices.map(device=><div key={device.id} className="flex items-center gap-2 rounded-xl bg-white/[.04] p-3"><div className="grid h-9 w-9 place-items-center rounded-lg bg-violet-500/15 text-violet-200"><Smartphone size={17}/></div><div className="min-w-0 flex-1"><div className="truncate text-sm font-semibold">{device.nickname}</div><div className="text-[10px] text-slate-500">เชื่อมต่อเมื่อ {new Date(device.created_at).toLocaleString("th-TH")}</div></div><button className="rounded-lg border border-rose-400/20 px-2.5 py-2 text-xs text-rose-300 hover:bg-rose-500/10" onClick={()=>revokeDevice(device)}>เตะออก</button></div>)}{!roomDevices.length && <p className="rounded-xl border border-dashed border-white/10 p-3 text-center text-xs text-slate-500">ยังไม่มีรีโมตลงทะเบียน</p>}</div><div className="mt-5 border-t border-white/10 pt-4"><div className="flex items-center gap-2 font-bold"><QrCode size={18} className="text-violet-300"/> เชื่อมต่ออุปกรณ์</div><div className="mt-3 flex items-center gap-3"><div className="rounded-lg bg-white p-2"><QRCodeSVG value={remoteUrl} size={86}/></div><div className="min-w-0"><p className="text-sm font-semibold">สแกน QR เพื่อรีโมต</p><p className="mt-1 text-xs leading-5 text-slate-500">มือถือทุกเครื่องสามารถเข้าร่วมห้องและเพิ่มเพลงได้</p><button className="mt-2 text-xs font-semibold text-violet-300 hover:text-violet-200" onClick={()=>copyLink(remoteUrl)}>{copied ? "คัดลอกแล้ว ✓" : "คัดลอกลิงก์รีโมต"}</button></div></div></div></div>}
        <div className="rounded-2xl border border-violet-400/10 bg-gradient-to-br from-violet-500/10 to-cyan-500/5 p-4"><div className="flex items-center gap-2 text-sm font-bold"><Sparkles size={16} className="text-violet-300"/> PLAYMUSIC TIP</div><p className="mt-2 text-xs leading-6 text-slate-400">เปิดหน้าเครื่องเล่นหลักค้างไว้ แล้วใช้มือถือสแกน QR เพื่อเพิ่มเพลงได้โดยไม่ต้องเดินไปหน้าเครื่องเล่น</p></div>
      </aside>
    </div>
    {mini && !remote && current && <div className="fixed bottom-4 right-4 z-50 w-[min(360px,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-violet-300/20 bg-[#101322]/95 p-3 shadow-2xl backdrop-blur-xl"><div className="flex items-center justify-between"><span className="flex items-center gap-2 text-[10px] font-bold tracking-widest text-violet-300"><Radio size={13}/> MINI PLAYER</span><button className="text-slate-400 hover:text-white" onClick={()=>setMini(false)}><Maximize2 size={16}/></button></div><div className="mt-2 flex items-center gap-3"><div className="h-12 w-16 overflow-hidden rounded-lg bg-black">{activeSong?.thumbnail && <img src={activeSong.thumbnail} alt="" className="h-full w-full object-cover"/>}</div><div className="min-w-0 flex-1"><div className="truncate text-xs font-semibold">{activeSong?.title}</div><div className="truncate text-[10px] text-slate-500">{activeSong?.channel}</div></div><button className={iconBtn} onClick={()=>setPlayback(!room?.is_playing)}>{room?.is_playing ? <Pause size={15}/> : <Play size={15}/>}</button><button className={iconBtn} onClick={nextSong}><SkipForward size={15}/></button></div></div>}
    {showCloseConfirm && !remote && <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-slate-950/80 p-4 backdrop-blur-md" onClick={() => !closingRoom && setShowCloseConfirm(false)}>
      <section role="dialog" aria-modal="true" aria-labelledby="close-round-title" aria-describedby="close-round-description" className="relative w-full max-w-md overflow-hidden rounded-[28px] border border-rose-300/20 bg-[#111426] shadow-[0_24px_100px_rgba(0,0,0,.65)]" onClick={event => event.stopPropagation()}>
        <div className="pointer-events-none absolute -right-16 -top-20 h-52 w-52 rounded-full bg-rose-500/15 blur-3xl"/>
        <div className="relative p-6 sm:p-7">
          <button type="button" aria-label="ปิดหน้าต่างยืนยัน" disabled={closingRoom} onClick={() => setShowCloseConfirm(false)} className="absolute right-5 top-5 rounded-xl p-2 text-slate-500 transition hover:bg-white/10 hover:text-white disabled:opacity-40"><X size={18}/></button>
          <div className="mx-auto grid h-20 w-20 place-items-center rounded-[26px] border border-rose-300/25 bg-gradient-to-br from-rose-500/20 to-orange-400/10 text-rose-300 shadow-[0_0_45px_rgba(244,63,94,.12)]">
            <AlertTriangle size={36} strokeWidth={1.8}/>
          </div>
          <div className="mt-5 text-center">
            <div className="text-[10px] font-extrabold tracking-[.28em] text-rose-300/80">END CURRENT SESSION</div>
            <h2 id="close-round-title" className="mt-2 text-2xl font-black tracking-tight text-white">ยืนยันปิดรอบงาน?</h2>
            <p id="close-round-description" className="mx-auto mt-3 max-w-sm text-sm leading-7 text-slate-300">เมื่อปิดรอบนี้แล้ว ผู้เข้าร่วมจะไม่สามารถใช้ QR Code หรือลิงก์รีโมตเดิมได้อีก และรายการเพลงที่รออยู่จะถูกลบทั้งหมด</p>
          </div>
          <div className="mt-5 space-y-2 rounded-2xl border border-rose-300/10 bg-rose-500/[.06] p-4">
            <div className="flex items-center gap-3 text-left"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-rose-400/10 text-rose-300"><QrCode size={17}/></span><span className="text-xs leading-5 text-slate-200">QR Code และลิงก์รีโมตจะหมดอายุทันที</span></div>
            <div className="flex items-center gap-3 text-left"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-rose-400/10 text-rose-300"><Trash2 size={17}/></span><span className="text-xs leading-5 text-slate-200">คิวเพลงทั้งหมดของรอบนี้จะถูกลบ</span></div>
            <div className="flex items-center gap-3 text-left"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-rose-400/10 text-rose-300"><Power size={17}/></span><span className="text-xs leading-5 text-slate-200">ต้องสร้างห้องใหม่เพื่อเริ่มรอบถัดไป</span></div>
          </div>
          <div className="mt-6 grid grid-cols-2 gap-3">
            <button type="button" disabled={closingRoom} onClick={() => setShowCloseConfirm(false)} className="rounded-xl border border-white/10 bg-white/[.06] px-4 py-3 text-sm font-bold text-slate-200 transition hover:bg-white/10 disabled:opacity-40">ยกเลิก</button>
            <button type="button" disabled={closingRoom} onClick={closeEventRound} className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-600 to-red-500 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-rose-950/40 transition hover:from-rose-500 hover:to-red-400 disabled:cursor-wait disabled:opacity-60">{closingRoom ? <><Loader2 size={16} className="animate-spin"/> กำลังปิดรอบ...</> : <><Power size={16}/> ยืนยันปิดรอบ</>}</button>
          </div>
          <p className="mt-4 text-center text-[10px] text-slate-500">การปิดรอบงานไม่สามารถย้อนกลับได้</p>
        </div>
      </section>
    </div>}
    <footer className="mx-auto max-w-[1500px] px-6 pb-6 text-center text-[10px] leading-6 text-slate-500">พัฒนาโดย: <span className="font-semibold text-violet-300">ครบเครื่องเรื่องไอที</span><span className="mx-2 text-slate-700">·</span><span className="font-semibold text-slate-300">ว่าที่ร.ต.ธีรพงศ์ พรหมวัง</span></footer>
  </main>;
}
