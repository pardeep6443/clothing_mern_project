import React, { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX, Play, Pause, Disc3, Sliders, Music } from "lucide-react";

export default function RunwayAudioVisualizer({
  isBeatPlaying,
  setIsBeatPlaying,
  onAutoplayBlocked,
  retryTick = 0,
  isMutedExternal,
  onToggleMuteExternal,
  customAudioUrl = "",
}) {
  const canvasRef = useRef(null);
  const customAudioRef = useRef(null);
  const animationFrameRef = useRef(null);

  const trimmedAudioUrl = String(customAudioUrl || "").trim();
  const hasCustomAudio = Boolean(trimmedAudioUrl);

  const [volume, setVolume] = useState(0.75);
  const [internalMuted, setInternalMuted] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  const isMuted =
    typeof isMutedExternal === "boolean" ? isMutedExternal : internalMuted;

  // Synchronize uploaded audio track playback with isBeatPlaying
  useEffect(() => {
    let cancelled = false;
    const audioEl = customAudioRef.current;

    async function syncPlayback() {
      if (!hasCustomAudio || !audioEl) {
        if (!cancelled && onAutoplayBlocked) onAutoplayBlocked(false);
        return;
      }

      audioEl.volume = isMuted ? 0 : volume;
      if (isBeatPlaying) {
        try {
          await audioEl.play();
          if (!cancelled && onAutoplayBlocked) onAutoplayBlocked(false);
        } catch {
          if (!cancelled && onAutoplayBlocked) onAutoplayBlocked(true);
        }
      } else {
        audioEl.pause();
        if (!cancelled && onAutoplayBlocked) onAutoplayBlocked(false);
      }
    }

    syncPlayback();

    return () => {
      cancelled = true;
    };
  }, [
    isBeatPlaying,
    hasCustomAudio,
    trimmedAudioUrl,
    volume,
    isMuted,
    onAutoplayBlocked,
    retryTick,
  ]);

  // Stop custom audio cleanly on unmount
  useEffect(() => {
    const audioEl = customAudioRef.current;
    return () => {
      if (audioEl) {
        audioEl.pause();
      }
    };
  }, []);

  // Subtle spectrum visualizer for the uploaded beat
  useEffect(() => {
    if (!hasCustomAudio) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const dataArray = new Uint8Array(32);

    const render = () => {
      animationFrameRef.current = requestAnimationFrame(render);
      if (!ctx || !canvas) return;

      const width = canvas.width;
      const height = canvas.height;
      ctx.clearRect(0, 0, width, height);

      if (isBeatPlaying && !isMuted) {
        const time = Date.now() * 0.008;
        for (let i = 0; i < dataArray.length; i++) {
          const wave =
            Math.abs(Math.sin(time + i * 0.45)) * 150 +
            Math.abs(Math.cos(time * 1.7 - i * 0.25)) * 85;
          dataArray[i] = Math.min(245, Math.max(24, wave));
        }
      } else {
        const time = Date.now() * 0.003;
        for (let i = 0; i < dataArray.length; i++) {
          dataArray[i] = Math.sin(time + i * 0.3) * 10 + 14;
        }
      }

      const barWidth = (width / dataArray.length) * 0.68;
      let x = 2;

      for (let i = 0; i < dataArray.length; i++) {
        const val = dataArray[i];
        const percent = val / 255;
        const barHeight = Math.max(3, percent * height * 0.92);

        const grad = ctx.createLinearGradient(0, height, 0, height - barHeight);
        grad.addColorStop(0, "rgba(158, 34, 53, 0.55)");
        grad.addColorStop(0.65, "rgba(224, 82, 99, 0.92)");
        grad.addColorStop(1, "rgba(247, 245, 240, 1)");

        ctx.fillStyle = grad;
        ctx.fillRect(x, height - barHeight, barWidth, barHeight);

        x += barWidth + 3;
      }
    };

    render();

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [hasCustomAudio, isBeatPlaying, isMuted]);

  if (!hasCustomAudio) {
    return null;
  }

  const handleToggleBeat = () => {
    setIsBeatPlaying(!isBeatPlaying);
  };

  const handleToggleMute = () => {
    if (onToggleMuteExternal) {
      onToggleMuteExternal();
    } else {
      setInternalMuted((prev) => !prev);
    }
  };

  const handleVolumeChange = (e) => {
    const val = parseFloat(e.target.value);
    setVolume(val);
    if (isMuted && val > 0) {
      if (onToggleMuteExternal) {
        onToggleMuteExternal();
      } else {
        setInternalMuted(false);
      }
    }
  };

  return (
    <div className="relative bg-[#FAF8F5] dark:bg-[#16171B] border border-[#DDD6CB] dark:border-[#2A2C33] p-5 sm:p-6 text-[#141312] dark:text-[#F4F1EC] transition-colors">
      <audio
        ref={customAudioRef}
        src={trimmedAudioUrl}
        loop
        preload="auto"
        className="hidden"
      />

      {/* Top Bar */}
      <div className="flex items-center justify-between pb-4 border-b border-[#E5DFD5] dark:border-[#26282E]">
        <div className="flex items-center gap-2.5 min-w-0">
          <Disc3
            className={`w-4 h-4 text-[#9E2235] dark:text-[#E05263] shrink-0 ${
              isBeatPlaying && !isMuted ? "animate-spin" : ""
            }`}
          />
          <h3 className="font-literature text-base sm:text-lg tracking-[0.08em] font-normal truncate">
            Runway Soundtrack
          </h3>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowSettings(!showSettings)}
            className={`p-2 transition-colors cursor-pointer ${
              showSettings
                ? "text-[#9E2235] dark:text-[#E05263] bg-[#EFE9DF] dark:bg-[#22242B]"
                : "text-[#6A635A] dark:text-[#A1A1AA] hover:text-[#141312] dark:hover:text-white"
            }`}
            aria-label="Volume Controls"
            title="Volume Controls"
          >
            <Sliders className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleToggleMute}
            className="p-2 text-[#6A635A] dark:text-[#A1A1AA] hover:text-[#141312] dark:hover:text-white transition-colors cursor-pointer"
            aria-label={isMuted ? "Unmute beat" : "Mute beat"}
            title={isMuted ? "Unmute beat" : "Mute beat"}
          >
            {isMuted ? (
              <VolumeX className="w-4 h-4 text-[#9E2235] dark:text-[#E05263]" />
            ) : (
              <Volume2 className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {/* Visualizer & Play Control */}
      <div className="flex items-center gap-4 py-5">
        <button
          type="button"
          onClick={handleToggleBeat}
          className={`h-12 w-12 rounded-full flex items-center justify-center shrink-0 transition-all duration-200 cursor-pointer active:scale-95 ${
            isBeatPlaying
              ? "bg-[#9E2235] hover:bg-[#821B2B] dark:bg-[#C93B4B] dark:hover:bg-[#B2303F] text-white"
              : "bg-[#141312] hover:bg-[#2B2825] dark:bg-[#F4F1EC] dark:hover:bg-white text-white dark:text-[#141312]"
          }`}
          aria-label={isBeatPlaying ? "Pause uploaded beat" : "Play uploaded beat"}
        >
          {isBeatPlaying ? (
            <Pause className="w-4 h-4 fill-current" />
          ) : (
            <Play className="w-4 h-4 fill-current ml-0.5" />
          )}
        </button>

        <div className="flex-1 flex flex-col justify-center min-w-0">
          <div className="flex items-center justify-between text-xs text-[#6A635A] dark:text-[#A1A1AA] mb-1.5">
            <span className="truncate font-sans inline-flex items-center gap-1.5">
              <Music className="w-3.5 h-3.5 text-[#9E2235] dark:text-[#E05263] shrink-0" />
              <span>
                {isBeatPlaying
                  ? isMuted
                    ? "Muted · Tap speaker to unmute"
                    : "Uploaded beat playing"
                  : "Uploaded beat paused"}
              </span>
            </span>
            <span className="font-mono tabular-nums text-[#9E2235] dark:text-[#E05263] font-semibold shrink-0 ml-2">
              Custom Track
            </span>
          </div>

          <canvas
            ref={canvasRef}
            width={340}
            height={42}
            className="w-full h-11 bg-[#121215] border border-[#24252B]"
          />
        </div>
      </div>

      {/* Expandable Volume Slider */}
      {showSettings && (
        <div className="mt-2 pt-4 border-t border-[#E5DFD5] dark:border-[#26282E] text-xs font-mono tabular-nums text-[#57524A] dark:text-[#A1A1AA]">
          <div className="flex justify-between mb-1.5">
            <span>Volume</span>
            <span>{Math.round((isMuted ? 0 : volume) * 100)}%</span>
          </div>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={isMuted ? 0 : volume}
            onChange={handleVolumeChange}
            className="w-full accent-[#9E2235] dark:accent-[#E05263] h-1 cursor-pointer"
          />
        </div>
      )}
    </div>
  );
}
