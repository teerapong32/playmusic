"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import YouTube, { YouTubeProps } from "react-youtube";
import { useParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { ArrowLeft, Loader2, Music2, Radio, Volume2, VolumeX, Repeat, Play, Maximize2, Minimize2 } from "lucide-react";

type Room = {
  id: string;
  name: string;
  genre?: string;
  play_mode?: "normal" | "karaoke";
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
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isExpandedFallback, setIsExpandedFallback] = useState(false);
  const [remoteScreenMode, setRemoteScreenMode] = useState<"normal" | "expanded" | "projector">("normal");
  const [volume, setVolume] = useState(75);
  const [muted, setMuted] = useState(false);
  const [ready, setReady] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);
  const [playerPausedInBackground, setPlayerPausedInBackground] = useState(false);
  const [continuous, setContinuous] = useState(true);
  const [advanceError, setAdvanceError] = useState("");
  const [playbackPrefsLoaded, setPlaybackPrefsLoaded] = useState(false);
  const [announcementsEnabled, setAnnouncementsEnabled] = useState(true);
  const [announcementPrefsLoaded, setAnnouncementPrefsLoaded] = useState(false);
  const [thaiVoiceAvailable, setThaiVoiceAvailable] = useState(false);
  const lastAnnouncedVideoRef = useRef<string | null>(null);
  const announcedQueueIdsRef = useRef<Set<string>>(new Set());
  const endedLockRef = useRef(false);
  const playerRef = useRef<any>(null);
  const advanceLockRef = useRef(false);
  const [micEnabled, setMicEnabled] = useState(false);
  const [micError, setMicError] = useState("");
  const [finalScore, setFinalScore] = useState<number | null>(null);
  const [scoreMode, setScoreMode] = useState<"mic" | "lucky">("lucky");
  const [rewardTitle, setRewardTitle] = useState("");
  const [showScore, setShowScore] = useState(false);
  const micStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const scoreTimerRef = useRef<number | null>(null);
  const scorePopupTimerRef = useRef<number | null>(null);
  const appFullscreenRef = useRef<HTMLElement | null>(null);
  const pitchSamplesRef = useRef<number[]>([]);

  const closeScorePopup = useCallback(() => {
    setShowScore(false);
    // Keep the player view at the top after the score overlay closes.
    // Fullscreen remains active because the score overlay is an in-page layer.
    if (document.fullscreenElement) {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }, []);

  useEffect(() => {
    // Start one fresh countdown whenever the result dialog opens.
    if (scorePopupTimerRef.current !== null) {
      window.clearTimeout(scorePopupTimerRef.current);
      scorePopupTimerRef.current = null;
    }
    if (!showScore) return;

    scorePopupTimerRef.current = window.setTimeout(() => {
      closeScorePopup();
      scorePopupTimerRef.current = null;
    }, 7000);

    return () => {
      if (scorePopupTimerRef.current !== null) {
        window.clearTimeout(scorePopupTimerRef.current);
        scorePopupTimerRef.current = null;
      }
    };
  }, [showScore, closeScorePopup]);
  const voicedSamplesRef = useRef(0);
  const totalSamplesRef = useRef(0);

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
    if (showScore) return;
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
  }, [room?.current_video_id, room?.current_title, room?.current_requested_by, room?.is_playing, announcementPrefsLoaded, announcementsEnabled, showScore]);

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
        if (showScore || !announcementPrefsLoaded || !announcementsEnabled || !("speechSynthesis" in window)) return;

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
  }, [roomId, announcementPrefsLoaded, announcementsEnabled, showScore]);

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
        if (payload.eventType === "DELETE") { playerRef.current?.pauseVideo?.(); setRoom(null); setQueue([]); void client.removeChannel(channel); return; }
        if (payload.new && Object.keys(payload.new).length) setRoom(payload.new as Room);
      })
      .on("broadcast", { event: "screen" }, ({ payload }) => {
        const mode = payload?.mode;
        if (mode === "normal" || mode === "expanded" || mode === "projector") setRemoteScreenMode(mode);
      })
      .on("broadcast", { event: "volume" }, ({ payload }) => {
        const nextVolume = Math.max(0, Math.min(100, Number(payload?.volume ?? 75)));
        const nextMuted = Boolean(payload?.muted);
        setVolume(nextVolume);
        setMuted(nextMuted);
        playerRef.current?.setVolume?.(nextMuted ? 0 : nextVolume);
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "music_queue", filter: "room_id=eq." + roomId }, () => {
        client.from("music_queue").select("*").eq("room_id", roomId).order("added_at", { ascending: true })
          .then(({ data }) => { if (data) setQueue(data as Song[]); });
      }).subscribe();
    return () => { void client.removeChannel(channel); };
  }, [roomId]);

  const advance = useCallback(async () => {
    if (!supabase || !roomId || advanceLockRef.current) return;
    advanceLockRef.current = true;
    setAdvanceError("");
    try {
      const { data: nextSong, error: queueError } = await supabase
        .from("music_queue").select("*").eq("room_id", roomId)
        .order("added_at", { ascending: true }).limit(1).maybeSingle();
      if (queueError) throw queueError;

      if (!nextSong) {
        const { error } = await supabase.from("music_rooms").update({
          current_video_id: null, current_title: null, current_channel: null,
          current_thumbnail: null, current_requested_by: null, is_playing: false,
          position_seconds: 0, updated_at: new Date().toISOString()
        }).eq("id", roomId);
        if (error) throw error;
        setRoom(prev => prev ? { ...prev, current_video_id: null, current_title: null,
          current_channel: null, current_thumbnail: null, current_requested_by: null,
          is_playing: false, position_seconds: 0 } : prev);
        return;
      }

      // Promote exactly one row into CURRENT and remove only that row from UP NEXT.
      const { data: claimed, error: deleteError } = await supabase.from("music_queue")
        .delete().eq("id", nextSong.id).eq("room_id", roomId).select("id");
      if (deleteError) throw deleteError;
      if (!claimed?.length) throw new Error("เพลงถัดไปถูกนำออกจากคิวโดยอุปกรณ์อื่นแล้ว");

      const { error: roomError } = await supabase.from("music_rooms").update({
        current_video_id: nextSong.video_id, current_title: nextSong.title,
        current_channel: nextSong.channel, current_thumbnail: nextSong.thumbnail,
        current_requested_by: nextSong.requested_by || null, is_playing: true,
        position_seconds: 0, updated_at: new Date().toISOString()
      }).eq("id", roomId);
      if (roomError) {
        await supabase.from("music_queue").insert({
          id: nextSong.id, room_id: roomId, video_id: nextSong.video_id,
          title: nextSong.title, channel: nextSong.channel, thumbnail: nextSong.thumbnail,
          requested_by: nextSong.requested_by || "", added_at: nextSong.added_at
        });
        throw roomError;
      }
      setQueue(previous => previous.filter(song => song.id !== nextSong.id));
      setRoom(prev => prev ? { ...prev, current_video_id: nextSong.video_id,
        current_title: nextSong.title, current_channel: nextSong.channel,
        current_thumbnail: nextSong.thumbnail, current_requested_by: nextSong.requested_by || null,
        is_playing: true, position_seconds: 0 } : prev);
    } catch (error) {
      const message = error instanceof Error ? error.message : "ไม่ทราบสาเหตุ";
      setAdvanceError("เล่นเพลงถัดไปไม่สำเร็จ: " + message);
      console.error("PLAYMUSIC: เล่นเพลงถัดไปไม่สำเร็จ", error);
    } finally {
      advanceLockRef.current = false;
    }
  }, [roomId]);

  // If playback has ended and the room is idle, start a newly requested song automatically.
  // The player page must remain open; browser autoplay restrictions may still require one manual Play.
  useEffect(() => {
    if (!supabase || !roomId) return;
    const client = supabase;
    const channel = client
      .channel("music-auto-start-" + roomId)
      .on("postgres_changes", {
        event: "INSERT",
        schema: "public",
        table: "music_queue",
        filter: "room_id=eq." + roomId
      }, async () => {
        const { data: latestRoom, error } = await client
          .from("music_rooms")
          .select("current_video_id")
          .eq("id", roomId)
          .maybeSingle();
        if (error) {
          console.error("PLAYMUSIC: ตรวจสอบสถานะห้องก่อนเริ่มเพลงไม่สำเร็จ", error);
          return;
        }
        if (!latestRoom?.current_video_id) {
          await advance();
        }
      })
      .subscribe();
    return () => { void client.removeChannel(channel); };
  }, [roomId, advance]);

  // Poll as a fallback in case Supabase Realtime is delayed or unavailable.
  // Only poll while the room is idle, so this does not interfere with active playback.
  useEffect(() => {
    if (!roomId || !room) return;
    if (room.current_video_id) return;
    let checking = false;
    const checkForWaitingSong = async () => {
      if (checking || advanceLockRef.current) return;
      checking = true;
      try {
        const { data, error } = await supabase!
          .from("music_queue")
          .select("id")
          .eq("room_id", roomId)
          .order("added_at", { ascending: true })
          .limit(1)
          .maybeSingle();
        if (error) throw error;
        if (data) await advance();
      } catch (error) {
        console.error("PLAYMUSIC: ตรวจสอบเพลงที่รอเล่นไม่สำเร็จ", error);
      } finally {
        checking = false;
      }
    };
    void checkForWaitingSong();
    const timer = window.setInterval(() => { void checkForWaitingSong(); }, 3000);
    return () => window.clearInterval(timer);
  }, [roomId, room?.current_video_id, Boolean(room), advance]);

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

  const onReady: YouTubeProps["onReady"] = event => {
    playerRef.current = event.target;
    // Detect iOS synchronously here: React state set in an effect may not have
    // committed before the YouTube iframe fires onReady.
    const appleMobile = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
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
    event.target.setVolume(muted ? 0 : volume);
    if (room?.is_playing && !appleMobile) {
      // Android/desktop: best-effort resume. Browser autoplay policy can reject it.
      event.target.playVideo();
      window.setTimeout(() => {
        if (event.target.getPlayerState?.() !== 1) setBlocked(true);
      }, 1500);
    } else if (room?.is_playing && appleMobile) {
      // iOS Safari requires a user gesture inside the YouTube iframe.
      setBlocked(true);
    }
  };
  const stopMicAnalysis = useCallback(() => {
    if (scoreTimerRef.current !== null) window.clearInterval(scoreTimerRef.current);
    scoreTimerRef.current = null;
    micStreamRef.current?.getTracks().forEach(track => track.stop());
    micStreamRef.current = null;
    void audioContextRef.current?.close();
    audioContextRef.current = null;
    analyserRef.current = null;
    setMicEnabled(false);
  }, []);

  const startMicAnalysis = async () => {
    setMicError("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setMicError("เบราว์เซอร์นี้ไม่รองรับไมโครโฟน กรุณาใช้ Chrome หรือ Edge ผ่าน HTTPS");
      return;
    }
    try {
      stopMicAnalysis();
      pitchSamplesRef.current = [];
      voicedSamplesRef.current = 0;
      totalSamplesRef.current = 0;
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      const context = new AudioContextClass();
      const analyser = context.createAnalyser();
      analyser.fftSize = 4096;
      context.createMediaStreamSource(stream).connect(analyser);
      micStreamRef.current = stream;
      audioContextRef.current = context;
      analyserRef.current = analyser;
      await context.resume();
      setMicEnabled(true);
      scoreTimerRef.current = window.setInterval(() => {
        const node = analyserRef.current;
        if (!node) return;
        const data = new Float32Array(node.fftSize);
        node.getFloatTimeDomainData(data);
        let energy = 0;
        for (let i = 0; i < data.length; i++) energy += data[i] * data[i];
        const rms = Math.sqrt(energy / data.length);
        totalSamplesRef.current += 1;
        if (rms < 0.012) return;
        let bestLag = 0, bestCorrelation = 0;
        const minLag = Math.floor(context.sampleRate / 1000);
        const maxLag = Math.min(Math.floor(context.sampleRate / 70), data.length / 2);
        for (let lag = minLag; lag <= maxLag; lag += 1) {
          let corr = 0;
          for (let i = 0; i < data.length - lag; i += 4) corr += data[i] * data[i + lag];
          if (corr > bestCorrelation) { bestCorrelation = corr; bestLag = lag; }
        }
        if (bestLag && bestCorrelation > 0.5) {
          const hz = context.sampleRate / bestLag;
          if (hz >= 70 && hz <= 1000) {
            pitchSamplesRef.current.push(hz);
            voicedSamplesRef.current += 1;
          }
        }
      }, 100);
    } catch (error) {
      setMicError(error instanceof Error ? error.message : "เปิดไมโครโฟนไม่สำเร็จ");
      stopMicAnalysis();
    }
  };

  const finishScore = () => {
    const pitches = pitchSamplesRef.current;
    const voicedRatio = totalSamplesRef.current ? voicedSamplesRef.current / totalSamplesRef.current : 0;
    let stability = 0;
    if (pitches.length > 4) {
      const logs = pitches.map(value => Math.log2(value));
      const mean = logs.reduce((sum, value) => sum + value, 0) / logs.length;
      const variance = logs.reduce((sum, value) => sum + (value - mean) ** 2, 0) / logs.length;
      stability = Math.max(0, 1 - Math.sqrt(variance) * 2.2);
    }
    const score = Math.round(Math.max(0, Math.min(100, (voicedRatio * 45) + (stability * 55))));
    stopMicAnalysis();
    setFinalScore(score);
    setShowScore(true);
    if (announcementsEnabled && "speechSynthesis" in window) {
      const utterance = new SpeechSynthesisUtterance("จบเพลงแล้ว คะแนนความนิ่งของเสียงร้อง " + score + " คะแนน จากหนึ่งร้อยคะแนน");
      utterance.lang = "th-TH";
      utterance.rate = 0.92;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utterance);
    }
  };

  const finishLuckyReward = () => {
    const rewards = [
      { title: "รางวัลเสียงทอง", min: 90, max: 100 },
      { title: "รางวัลนักร้องดาวรุ่ง", min: 82, max: 96 },
      { title: "รางวัลขวัญใจผู้ฟัง", min: 75, max: 95 },
      { title: "รางวัลร้องเพลิน", min: 70, max: 90 },
      { title: "รางวัลกำลังใจ", min: 65, max: 88 }
    ];
    const reward = rewards[Math.floor(Math.random() * rewards.length)];
    const score = Math.floor(Math.random() * (reward.max - reward.min + 1)) + reward.min;
    setScoreMode("lucky");
    setRewardTitle(reward.title);
    setFinalScore(score);
    setShowScore(true);
    if (announcementsEnabled && "speechSynthesis" in window) {
      const utterance = new SpeechSynthesisUtterance("จบเพลงแล้ว ขอแสดงความยินดี คุณได้รับ" + reward.title + " คะแนนรางวัล " + score + " คะแนน");
      utterance.lang = "th-TH";
      utterance.rate = 0.92;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utterance);
    }
  };

  const handleEnded = useCallback(() => {
    if (endedLockRef.current) return;
    endedLockRef.current = true;
    // โหมดเพลงทั่วไปเป็นโหมดเปิดฟัง ไม่แสดงคะแนนหรือสุ่มรางวัลเมื่อเพลงจบ
    if (room?.play_mode !== "karaoke") {
      if (micEnabled) stopMicAnalysis();
      setShowScore(false);
    } else if (micEnabled) {
      setScoreMode("mic");
      finishScore();
    } else {
      finishLuckyReward();
    }
    if (continuous) {
      void advance();
    } else {
      // Stop the finished song but keep all upcoming songs in the queue.
      if (supabase && roomId) void supabase.from("music_rooms").update({
        is_playing: false, position_seconds: 0, updated_at: new Date().toISOString()
      }).eq("id", roomId);
      setRoom(prev => prev ? { ...prev, is_playing: false, position_seconds: 0 } : prev);
    }
  }, [continuous, advance, roomId, micEnabled, room?.play_mode, stopMicAnalysis]);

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

  useEffect(() => {
    const updateFullscreen = () => {
      const active = Boolean(document.fullscreenElement);
      setIsFullscreen(active);
      if (active) setIsExpandedFallback(false);
    };
    document.addEventListener("fullscreenchange", updateFullscreen);
    return () => document.removeEventListener("fullscreenchange", updateFullscreen);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        return;
      }
      if (isExpandedFallback) {
        setIsExpandedFallback(false);
        return;
      }
      const fullscreenTarget = appFullscreenRef.current;
      if (fullscreenTarget?.requestFullscreen) {
        await fullscreenTarget.requestFullscreen();
        return;
      }
      // Safari on iPhone/iPad often has no page Fullscreen API. Expand the
      // player edge-to-edge inside the viewport as a graceful fallback.
      setIsExpandedFallback(true);
      window.scrollTo({ top: 0, behavior: "instant" });
    } catch (error) {
      console.warn("PLAYMUSIC native fullscreen unavailable; using expanded layout", error);
      setIsExpandedFallback(true);
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  };

  const exitFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
    } catch (error) {
      console.warn("PLAYMUSIC could not exit native fullscreen", error);
    }
    setIsExpandedFallback(false);
    if (remoteScreenMode === "projector") setRemoteScreenMode("normal");
  };

  const opts: YouTubeProps["opts"] = {
    width: "100%", height: "100%",
    playerVars: {
      autoplay: 0,
      controls: 1,
      fs: 1,
      rel: 0,
      modestbranding: 1,
      playsinline: 1,
      enablejsapi: 1,
      origin: typeof window !== "undefined" ? window.location.origin : undefined
    }
  };

  if (loading) return <main className="grid min-h-screen place-items-center bg-[#080b14] text-slate-300"><Loader2 className="animate-spin"/> กำลังเชื่อมต่อเครื่องเล่น...</main>;
  if (!supabase) return <main className="grid min-h-screen place-items-center bg-[#080b14] p-6 text-center text-slate-300"><div><Radio className="mx-auto mb-3 text-rose-300" size={36}/><h1 className="text-xl font-bold">ระบบยังไม่ได้เชื่อมต่อฐานข้อมูล</h1><p className="mt-2 text-sm text-slate-500">กรุณาตรวจสอบการตั้งค่า Supabase</p></div></main>;
  if (!room) return <main className="soft-grid relative grid min-h-screen place-items-center overflow-hidden bg-[#080b14] p-6 text-center text-slate-100"><div className="w-full max-w-md rounded-3xl border border-amber-300/15 bg-white/[.04] p-8 shadow-2xl"><div className="mx-auto mb-5 grid h-16 w-16 place-items-center rounded-2xl border border-amber-300/20 bg-amber-400/10 text-amber-200"><Radio size={32}/></div><div className="text-xs font-bold tracking-[.25em] text-amber-200">ROOM UNAVAILABLE</div><h1 className="mt-3 text-2xl font-black">ห้องเพลงนี้หมดอายุแล้ว</h1><p className="mt-3 text-sm leading-7 text-slate-400">ห้องนี้อาจถูกปิดหรือลบไปแล้ว จึงไม่สามารถเปิดเครื่องเล่นจากลิงก์เดิมได้</p><p className="mt-2 text-xs text-slate-500">กรุณาสร้างห้องใหม่และใช้ QR Code ชุดใหม่</p><a href="/" className="mt-6 inline-flex w-full items-center justify-center rounded-xl bg-violet-500 px-5 py-3 text-sm font-bold text-white transition hover:bg-violet-400">กลับหน้าหลัก</a></div></main>;

  const projectorView = isFullscreen || isExpandedFallback || remoteScreenMode === "projector";
  const expandedView = remoteScreenMode === "expanded";

  return <main ref={appFullscreenRef} className={projectorView ? "fixed inset-0 z-[200] h-[100dvh] min-h-[100svh] w-screen overflow-hidden bg-black p-0 text-slate-100" : expandedView ? "fixed inset-0 z-[200] h-[100dvh] min-h-[100svh] w-screen overflow-y-auto bg-[#080b14] p-2 text-slate-100" : "min-h-screen bg-[#080b14] p-4 text-slate-100 sm:p-6"}>
    {projectorView && <button type="button" onClick={() => void exitFullscreen()} aria-label="ออกจากเต็มจอ" title="ออกจากเต็มจอ" className="fixed right-3 top-3 z-[220] inline-flex items-center gap-2 rounded-xl border border-white/20 bg-black/70 px-3 py-2 text-sm font-semibold text-white shadow-lg backdrop-blur"><Minimize2 size={17}/> <span>ออกจากเต็มจอ</span></button>}
    <header className={projectorView ? "hidden" : "mx-auto flex max-w-6xl items-center justify-between gap-3 pb-4"}>
      <div className="flex min-w-0 items-center gap-3"><div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-500"><Music2/></div><div className="min-w-0"><div className="font-black tracking-wider">PLAY<span className="text-violet-300">MUSIC</span> PLAYER</div><div className="truncate text-xs text-slate-400">{room.name} · {room.genre || "เพลงทั่วไป"}</div></div></div>
      <div className="flex shrink-0 items-center gap-2"><span className="hidden rounded-full bg-emerald-400/10 px-3 py-1.5 text-xs text-emerald-300 sm:inline-flex">● PLAYER ACTIVE</span><button type="button" onClick={projectorView ? () => void exitFullscreen() : toggleFullscreen} aria-label={projectorView ? "ออกจากเต็มจอ" : "ขยายเต็มจอ"} title={projectorView ? "ออกจากเต็มจอ" : "ขยายเต็มจอ"} className="inline-flex items-center gap-2 rounded-xl border border-violet-300/30 bg-violet-500/15 px-3 py-2 text-sm font-semibold text-violet-100 transition hover:bg-violet-500/25 active:scale-95">{projectorView ? <Minimize2 size={17}/> : <Maximize2 size={17}/>}<span className="hidden sm:inline">{projectorView ? "ออกจากเต็มจอ" : "เต็มจอ"}</span></button><button type="button" onClick={goBack} className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-sm font-semibold text-white transition hover:bg-white/15 active:scale-95"><ArrowLeft size={17}/> กลับ</button></div>
    </header>
    <section className={projectorView ? "fixed inset-0 z-[201] m-0 h-screen w-screen max-w-none overflow-hidden bg-black [&>div:not(:first-child):not([role=dialog])]:hidden [&>p]:hidden" : expandedView ? "mx-auto h-[calc(100vh-4rem)] w-full max-w-none" : "mx-auto max-w-6xl"}>
      <div className={projectorView || expandedView ? "h-full w-full overflow-hidden rounded-none border-0 bg-black shadow-none" : "overflow-hidden rounded-2xl border border-white/10 bg-black shadow-2xl"}>
        {room.current_video_id ? <YouTube key={room.current_video_id} videoId={room.current_video_id} opts={opts} onReady={onReady} onEnd={onEnd} onStateChange={onStateChange} className={projectorView || expandedView ? "h-full w-full" : "aspect-video w-full"}/> : <div className="grid aspect-video place-items-center bg-gradient-to-br from-violet-950/50 via-slate-950 to-cyan-950"><div className="text-center"><Music2 className="mx-auto mb-3 text-violet-200" size={48}/><p className="font-semibold">{queue.length ? "มีเพลงรออยู่ในคิวแล้ว" : "พร้อมเปิดเพลงแล้ว"}</p><p className="mt-1 text-sm text-slate-500">{queue.length ? "กดปุ่มด้านล่างเพื่อเริ่มเพลงแรกในคิว" : "เพิ่มเพลงจากหน้าต่างควบคุม"}</p>{queue.length > 0 && <button type="button" onClick={() => void advance()} className="mt-5 inline-flex items-center gap-2 rounded-xl bg-violet-500 px-6 py-3 text-sm font-bold text-white shadow-lg transition hover:bg-violet-400 active:scale-95"><Play size={18} fill="currentColor"/> เริ่มเพลงจากคิว</button>}</div></div>}
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/[.04] p-4">
        <div className="min-w-0"><div className="truncate font-bold">{room.current_title || "ยังไม่มีเพลงที่กำลังเล่น"}</div><div className="mt-1 truncate text-sm text-slate-500">{room.current_channel || "PLAYMUSIC"}</div><div className="mt-1 text-xs font-semibold text-violet-300">คิวของ: {room.current_requested_by || "ไม่ระบุชื่อ"}</div></div>
        <div className="flex items-center gap-2 text-sm text-slate-400"><button type="button" className="rounded-lg p-1.5 hover:bg-white/10" onClick={()=>{const next=!muted;setMuted(next);playerRef.current?.setVolume?.(next?0:volume);}} aria-label={muted?"เปิดเสียง":"ปิดเสียง"}>{muted?<VolumeX size={18}/>:<Volume2 size={18}/>}</button><input aria-label="ระดับเสียง" className="range w-28" type="range" min="0" max="100" value={volume} onChange={e => { const v=Number(e.target.value); setVolume(v); if(!muted) playerRef.current?.setVolume?.(v); }}/></div>
      </div>
      <div className="mt-3 rounded-2xl border border-white/10 bg-white/[.04] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="font-bold">คะแนนเสียงร้องจริง</h2><p className="mt-1 text-xs text-slate-400">เปิดไมโครโฟนก่อนร้อง ระบบวิเคราะห์ระดับเสียงและความสม่ำเสมอของเสียง</p></div>
          <button type="button" onClick={micEnabled ? stopMicAnalysis : startMicAnalysis} className={"rounded-xl px-4 py-2.5 text-sm font-semibold " + (micEnabled ? "bg-rose-500/20 text-rose-200" : "bg-violet-500 text-white")}>{micEnabled ? "ปิดไมโครโฟน" : "เริ่มจับเสียงร้อง"}</button>
        </div>
        {micEnabled && <p className="mt-2 text-xs text-emerald-300">● กำลังวิเคราะห์เสียงจากไมโครโฟน</p>}
        {micError && <p className="mt-2 text-xs text-rose-300">{micError}</p>}
        <p className="mt-2 text-[11px] text-amber-200/80">หมายเหตุ: คะแนนระยะนี้วัดความต่อเนื่องและความนิ่งของเสียง ไม่ใช่ความตรงกับทำนองต้นฉบับ เพราะยังไม่มีชุดโน้ตอ้างอิงของแต่ละเพลง</p>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-white/[.04] p-3">
        <button type="button" aria-pressed={announcementsEnabled} onClick={() => setAnnouncementsEnabled(value => !value)} className={"inline-flex flex-1 items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition " + (announcementsEnabled ? "border-violet-300/40 bg-violet-500/15 text-violet-100" : "border-white/10 bg-black/20 text-slate-300 hover:bg-white/10")}><Volume2 size={17}/> เสียงประกาศ {announcementsEnabled ? "เปิด" : "ปิด"}</button>
        <button type="button" onClick={testAnnouncement} className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm font-semibold text-slate-200 hover:bg-white/10">ทดสอบเสียง</button>
        <button type="button" aria-pressed={continuous} onClick={() => setContinuous(value => !value)} className={"inline-flex flex-1 items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition " + (continuous ? "border-emerald-300/40 bg-emerald-500/15 text-emerald-100" : "border-white/10 bg-black/20 text-slate-300 hover:bg-white/10")}><Repeat size={17}/> เล่นต่อเนื่อง {continuous ? "เปิด" : "ปิด"}</button>
      </div>
      <p className="mt-2 text-xs text-slate-500">{announcementsEnabled ? "เมื่อมีเพลงใหม่เข้าคิว ระบบจะอ่านชื่อเพลงและชื่อเล่นผู้ขอเพลงทันที และจะประกาศอีกครั้งเมื่อเริ่มเล่น" : "ปิดเสียงประกาศอยู่ สามารถเปิดได้จากปุ่มด้านบน"}{!thaiVoiceAvailable && " · ใช้เสียงภาษาไทยตามที่อุปกรณ์มีให้บริการ"}</p>
      {advanceError && <div role="alert" className="mt-3 rounded-xl border border-rose-400/30 bg-rose-500/10 p-3 text-sm text-rose-200">{advanceError} · ตรวจสอบการเชื่อมต่อและสิทธิ์ฐานข้อมูล Supabase</div>}
      <p className="mt-2 text-xs text-slate-500">เมื่อเริ่มเล่น เพลงจะย้ายออกจากคิวรอ เหลือเฉพาะเพลงที่จะเล่นต่อ เพลงที่เหลือจะไม่ถูกล้าง</p>
      <div className="mt-4 rounded-2xl border border-white/10 bg-white/[.04] p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div><h2 className="flex items-center gap-2 font-bold"><Radio size={17} className="text-violet-300"/> เพลงที่จะเล่นต่อ</h2><p className="mt-1 text-xs text-slate-500">{queue.length} เพลงในคิว · แสดงเฉพาะเพลงที่รอเล่น เพลงปัจจุบันแยกอยู่ด้านบน</p></div>
          <span className="rounded-full bg-violet-400/10 px-3 py-1 text-xs text-violet-200">UP NEXT</span>
        </div>
        {queue.length ? <ol className="space-y-2">{queue.map((song,index)=><li key={song.id} className="flex min-w-0 items-center gap-3 rounded-xl bg-black/20 p-2.5">
          <span className="w-5 shrink-0 text-center text-xs tabular-nums text-slate-500">{index+1}</span>
          {song.thumbnail ? <img src={song.thumbnail} alt="" className="h-12 w-20 shrink-0 rounded-lg object-cover"/> : <div className="grid h-12 w-20 shrink-0 place-items-center rounded-lg bg-white/5"><Music2 size={18} className="text-slate-500"/></div>}
          <div className="min-w-0 flex-1"><div className="line-clamp-2 text-sm font-semibold">{song.title}</div><div className="mt-1 truncate text-xs text-slate-500">{song.channel || "YouTube"}</div><div className="mt-1 text-[11px] font-semibold text-violet-300">ขอโดย: {song.requested_by || "ไม่ระบุชื่อ"}</div></div>
        </li>)}</ol> : <div className="rounded-xl border border-dashed border-white/10 py-6 text-center"><Music2 className="mx-auto text-slate-600" size={24}/><p className="mt-2 text-sm text-slate-400">ยังไม่มีเพลงถัดไป</p><p className="mt-1 text-xs text-slate-600">เพิ่มเพลงจากหน้าควบคุม เพลงจะแสดงที่นี่อัตโนมัติ</p></div>}
      </div>
      {showScore && <div className="fixed inset-0 z-[100] grid place-items-center bg-black/75 p-4" role="dialog" aria-modal="true" aria-label="ผลคะแนนเสียงร้อง">
        <div className="w-full max-w-md rounded-3xl border border-violet-300/30 bg-[#111629] p-7 text-center shadow-2xl">
          <div className="text-sm font-semibold tracking-widest text-violet-300">{scoreMode === "mic" ? "ผลคะแนนเสียงร้อง" : "รางวัลพิเศษประจำเพลง"}</div>
          <div className="mt-3 text-7xl font-black text-white">{finalScore}<span className="text-2xl text-slate-400">/100</span></div>
          <p className="mt-3 text-sm text-slate-300">{scoreMode === "mic" ? "คะแนนวิเคราะห์เสียงจากไมโครโฟน" : rewardTitle + " · สุ่มมอบรางวัลเมื่อไม่มีไมโครโฟน"}</p>
          <button type="button" onClick={closeScorePopup} className="mt-6 rounded-xl bg-violet-500 px-6 py-3 text-sm font-bold text-white">ปิดผลคะแนน</button>
        </div>
      </div>}
      {blocked && room.is_playing && <div className="mt-4 rounded-xl border border-amber-400/20 bg-amber-400/10 p-3 text-sm text-amber-200">
        {isIOS
          ? "iPhone/iPad: Safari อาจหยุดเสียงเมื่อสลับแอปหรือล็อกหน้าจอ ซึ่งเว็บไม่สามารถบังคับให้เล่นเบื้องหลังได้ กรุณาเริ่มเพลงด้วยปุ่มด้านล่าง และหากเครื่องเล่นมีตัวเลือก Picture in Picture ให้เปิดก่อนสลับแอป"
          : "เบราว์เซอร์อาจบล็อกการเล่นอัตโนมัติ กรุณากดปุ่ม Play บนวิดีโอหนึ่งครั้งเพื่ออนุญาตเสียง"}
      </div>}
      {(isAndroid || isIOS) && room.current_video_id && <div className="mt-4 rounded-xl border border-cyan-400/25 bg-cyan-500/10 p-4 text-sm text-cyan-100">
        <div className="font-semibold">วิธีใช้งานเมื่อสลับไปแอปอื่น</div>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-cyan-100/90">
          <li>เริ่มเพลงโดยแตะปุ่มเล่นภายในวิดีโอ YouTube โดยตรง</li>
          <li>เปิดเต็มจอจากปุ่มของ YouTube แล้วเลือก Picture in Picture หากมีปุ่มนี้</li>
          <li>รอให้เห็นหน้าต่างวิดีโอลอยก่อน จึงค่อยสลับไปแอปอื่น</li>
          <li>อย่าปิดแท็บ ปัดปิดเบราว์เซอร์ หรือปิดหน้าต่าง Player</li>
        </ol>
        <p className="mt-2 text-xs text-cyan-100/75">หมายเหตุ: เว็บไม่สามารถสั่งให้ YouTube เล่นเบื้องหลังได้โดยตรง การทำงานของ PiP ขึ้นอยู่กับ iOS/Android, เบราว์เซอร์, YouTube และสิทธิ์ของวิดีโอ จึงไม่รับประกันทุกเครื่อง</p>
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
