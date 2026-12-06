import React, { useState, useRef, useEffect, useMemo } from "react";
import {
  Play,
  Pause,
  Maximize2,
  RotateCcw,
  Camera,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Info,
  Volume2,
  VolumeX,
  Disc3,
} from "lucide-react";

// Fallback catwalk model video feeds when no custom product video has been uploaded yet
const FALLBACK_RUNWAY_VIDEOS = [
  {
    key: "catwalk1",
    label: "Cam 01",
    title: "Main Stage Catwalk",
    src: "https://commondatastream.googleapis.com/gtv-videos-bucket/sample/WeAreGoingOnBullrun.mp4",
  },
  {
    key: "catwalk2",
    label: "Cam 02",
    title: "Editorial Stride",
    src: "https://commondatastream.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
  },
  {
    key: "macro",
    label: "Cam 03",
    title: "Silhouette Motion",
    src: "https://commondatastream.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4",
  },
];

export default function RunwayModelVideoPlayer({
  product,
  isBeatPulse,
  isBeatPlaying = false,
  isBeatMuted = false,
  autoplayBlocked = false,
  onToggleBeat,
  onToggleMute,
  onUnblockAudio,
  onScrollToDetails,
}) {
  const videoRef = useRef(null);
  const containerRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [activeView, setActiveView] = useState("video"); // 'video' | 'studio360'
  const [activeAngleKey, setActiveAngleKey] = useState(
    product?.runwayVideoUrl ? "custom" : "catwalk1"
  );
  const [playbackSpeed, setPlaybackSpeed] = useState(1.0);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [videoHasError, setVideoHasError] = useState(false);
  const [showSpecsOverlay, setShowSpecsOverlay] = useState(true);
  const [isVideoMuted, setIsVideoMuted] = useState(true);

  const cameraFeeds = useMemo(() => {
    const customUrl = String(product?.runwayVideoUrl || "").trim();
    if (customUrl) {
      return [
        {
          key: "custom",
          label: "Model Film",
          title: `${product?.title || "Garment"} · Official Model Film`,
          src: customUrl,
          poster: product?.image || "",
        },
        ...FALLBACK_RUNWAY_VIDEOS.slice(0, 2).map((item, idx) => ({
          ...item,
          label: `Angle 0${idx + 1}`,
          poster: product?.image || "",
        })),
      ];
    }
    return FALLBACK_RUNWAY_VIDEOS.map((item) => ({
      ...item,
      poster: product?.image || "",
    }));
  }, [product?.runwayVideoUrl, product?.title, product?.image]);

  const activeFeed =
    cameraFeeds.find((c) => c.key === activeAngleKey) || cameraFeeds[0];

  const productImages = useMemo(() => {
    if (Array.isArray(product?.images) && product.images.length > 0) {
      return product.images
        .map((img) => String(typeof img === "string" ? img : img?.url || "").trim())
        .filter(Boolean);
    }
    return [String(product?.image || "").trim()].filter(Boolean);
  }, [product?.images, product?.image]);

  // Reset active camera, error state, and image index when switching products
  useEffect(() => {
    const hasCustom = Boolean(String(product?.runwayVideoUrl || "").trim());
    setActiveAngleKey(hasCustom ? "custom" : "catwalk1");
    setVideoHasError(false);
    setActiveImageIndex(0);
    setActiveView("video");
  }, [product?._id, product?.productCode, product?.runwayVideoUrl]);

  useEffect(() => {
    setVideoHasError(false);
  }, [activeAngleKey]);

  // Ensure immediate full-bleed playback whenever feed or speed changes
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackSpeed;
      videoRef.current.play().catch(() => {});
    }
  }, [playbackSpeed, activeFeed?.src]);

  const handleTogglePlay = () => {
    if (!videoRef.current) return;
    if (isPlaying) {
      videoRef.current.pause();
      setIsPlaying(false);
    } else {
      videoRef.current.play().catch(() => {});
      setIsPlaying(true);
    }
  };

  const handleSpeedChange = (speed) => {
    setPlaybackSpeed(speed);
    if (videoRef.current) {
      videoRef.current.playbackRate = speed;
    }
  };

  const handleToggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  const fixedId = product?.productCode || product?.fixedProductId || "";
  const modelHeight = product?.modelHeight || '182 cm (5\'11.5")';
  const modelWearingSize = product?.modelWearingSize || "M";
  const categoryLabel =
    Array.isArray(product?.categories) && product.categories.length > 0
      ? product.categories.join(" · ")
      : product?.category || "Haute Couture";
  const hasUploadedBeat = Boolean(String(product?.runwayAudioUrl || "").trim());
  const isDefaultBeatRemoved = !hasUploadedBeat;

  const beatLabel = hasUploadedBeat
    ? "Uploaded Soundtrack"
    : "Original Video Audio";

  return (
    <section
      ref={containerRef}
      aria-label="Full Screen Model Runway Film"
      className="relative w-full h-[100svh] min-h-[600px] bg-[#0B0B0D] overflow-hidden select-none"
    >
      {/* 1. FULL-BLEED MODEL VIDEO STAGE */}
      {activeView === "video" && !videoHasError && activeFeed?.src ? (
        <div className="absolute inset-0 w-full h-full">
          <video
            key={activeFeed.src}
            ref={videoRef}
            src={activeFeed.src}
            poster={activeFeed.poster || undefined}
            autoPlay
            loop
            muted={isDefaultBeatRemoved ? isVideoMuted : true}
            playsInline
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onError={() => setVideoHasError(true)}
            className="w-full h-full object-cover object-center brightness-[0.88] contrast-[1.06]"
          />

          {/* Measured Cinema Scrims for Guaranteed Legibility */}
          <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-transparent to-black/88 pointer-events-none" />
          <div className="absolute inset-0 bg-gradient-to-r from-black/55 via-transparent to-transparent pointer-events-none" />
        </div>
      ) : (
        /* 2. STUDIO 360° HIGH-RES GARMENT VIEW */
        <div className="absolute inset-0 w-full h-full flex items-center justify-center bg-[#121215]">
          {productImages && productImages.length > 0 ? (
            <div className="relative w-full h-full flex items-center justify-center overflow-hidden">
              <img
                src={productImages[activeImageIndex] || productImages[0]}
                alt={`${product?.title || "Garment"} - Studio View ${activeImageIndex + 1}`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain pt-16 pb-28 transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-transparent to-black/85 pointer-events-none" />

              {productImages.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveImageIndex((prev) =>
                        prev === 0 ? productImages.length - 1 : prev - 1
                      )
                    }
                    className="absolute left-4 sm:left-8 top-1/2 -translate-y-1/2 p-3 bg-black/60 hover:bg-white hover:text-[#141312] text-white border border-white/20 transition-colors cursor-pointer backdrop-blur-md z-20"
                    aria-label="Previous Studio Angle"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveImageIndex(
                        (prev) => (prev + 1) % productImages.length
                      )
                    }
                    className="absolute right-4 sm:right-8 top-1/2 -translate-y-1/2 p-3 bg-black/60 hover:bg-white hover:text-[#141312] text-white border border-white/20 transition-colors cursor-pointer backdrop-blur-md z-20"
                    aria-label="Next Studio Angle"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>
          ) : (
            <div className="text-center p-8 text-[#F4F1EC]/75">
              <p className="font-literature text-xl tracking-[0.14em]">
                DAYLIGHT Atelier Film
              </p>
            </div>
          )}
        </div>
      )}

      {/* TOP-RIGHT VIEW SWITCHER (Positioned cleanly below floating header) */}
      <div className="absolute top-20 sm:top-24 right-4 sm:right-8 z-20 flex items-center gap-1 bg-black/55 backdrop-blur-md border border-white/15 p-1">
        <button
          type="button"
          onClick={() => {
            setVideoHasError(false);
            setActiveView("video");
          }}
          className={`px-3 py-1.5 text-xs font-sans transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
            activeView === "video"
              ? "bg-[#F4F1EC] text-[#141312] font-medium"
              : "text-white/75 hover:text-white"
          }`}
        >
          <Camera className="w-3.5 h-3.5" />
          <span>Model Film</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveView("studio360")}
          className={`px-3 py-1.5 text-xs font-sans transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
            activeView === "studio360"
              ? "bg-[#F4F1EC] text-[#141312] font-medium"
              : "text-white/75 hover:text-white"
          }`}
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Studio 360°</span>
        </button>
      </div>

      {/* BOTTOM EDITORIAL OVERLAY + FULL CINEMA CONTROLS */}
      <div className="absolute bottom-0 left-0 right-0 z-20 px-4 sm:px-8 lg:px-12 pb-5 sm:pb-7 pt-16 bg-gradient-to-t from-black/92 via-black/55 to-transparent">
        <div className="max-w-7xl mx-auto space-y-5">
          {/* Editorial Garment Title & Specs */}
          {showSpecsOverlay && (
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="max-w-2xl space-y-2 text-[#F7F5F0]">
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums text-white/70">
                  <span>DAYLIGHT Runway Film</span>
                  {fixedId && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#F09BA5] font-medium">
                        ID {fixedId}
                      </span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span className="capitalize">{beatLabel}</span>
                </div>

                <h1
                  className="font-literature text-3xl sm:text-5xl lg:text-[3.5rem] leading-[1.06] tracking-[0.04em] font-normal text-white"
                  style={{ textWrap: "balance" }}
                >
                  {product?.title || "DAYLIGHT Couture Piece"}
                </h1>

                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm font-sans text-white/75">
                  <span>Model {modelHeight}</span>
                  <span aria-hidden="true">·</span>
                  <span>Wearing Size {modelWearingSize}</span>
                  <span aria-hidden="true">·</span>
                  <span className="capitalize">{categoryLabel}</span>
                </div>
              </div>

              {/* Right-side non-blocking audio unlock (only when uploaded beat exists) or scroll to acquire */}
              <div className="flex items-center gap-3 shrink-0">
                {hasUploadedBeat && autoplayBlocked && onUnblockAudio && (
                  <button
                    type="button"
                    onClick={onUnblockAudio}
                    className="px-4 py-2.5 bg-[#C93B4B] hover:bg-[#B02E3D] text-white font-sans text-xs sm:text-sm font-medium tracking-wide transition-colors cursor-pointer inline-flex items-center gap-2 whitespace-nowrap shadow-lg"
                  >
                    <Volume2 className="w-4 h-4" />
                    <span>Play Uploaded Beat</span>
                  </button>
                )}

                {onScrollToDetails && (
                  <button
                    type="button"
                    onClick={onScrollToDetails}
                    className="px-4 py-2.5 bg-[#F4F1EC] hover:bg-white text-[#141312] font-sans text-xs sm:text-sm font-medium tracking-wide transition-colors cursor-pointer inline-flex items-center gap-2 whitespace-nowrap"
                  >
                    <span>Garment Details</span>
                    <ChevronDown className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Hairline Beat-Synchronized Divider */}
          <div className="relative h-[1px] w-full bg-white/15 overflow-hidden">
            <div
              className={`absolute inset-y-0 left-0 bg-[#E05263] transition-all duration-150 ${
                isBeatPlaying && !isBeatMuted
                  ? isBeatPulse
                    ? "w-full opacity-100"
                    : "w-1/3 opacity-75"
                  : "w-0 opacity-0"
              }`}
            />
          </div>

          {/* Cinema Playback & Live Beat Dock */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Left controls: Video Play/Pause, Angles, Speed */}
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              {activeView === "video" && !videoHasError && (
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  className="h-10 w-10 bg-white text-[#141312] hover:bg-[#EAE5DD] rounded-full flex items-center justify-center transition-colors cursor-pointer shrink-0"
                  aria-label={isPlaying ? "Pause model video" : "Play model video"}
                  title={isPlaying ? "Pause model video" : "Play model video"}
                >
                  {isPlaying ? (
                    <Pause className="w-4 h-4 fill-current" />
                  ) : (
                    <Play className="w-4 h-4 fill-current ml-0.5" />
                  )}
                </button>
              )}

              {/* Live Beat Quick Toggle OR Original Video Audio Toggle */}
              {isDefaultBeatRemoved ? (
                activeView === "video" && !videoHasError && (
                  <button
                    type="button"
                    onClick={() => {
                      const nextMuted = !isVideoMuted;
                      setIsVideoMuted(nextMuted);
                      if (videoRef.current) {
                        videoRef.current.muted = nextMuted;
                      }
                    }}
                    className={`h-10 px-3.5 border text-xs font-sans font-medium inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                      !isVideoMuted
                        ? "bg-[#9E2235] border-[#C93B4B] text-white hover:bg-[#821B2B]"
                        : "bg-black/50 border-white/25 text-white hover:border-white"
                    }`}
                  >
                    {isVideoMuted ? (
                      <VolumeX className="w-3.5 h-3.5 text-[#F09BA5]" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5" />
                    )}
                    <span>{isVideoMuted ? "Unmute Video" : "Video Audio On"}</span>
                  </button>
                )
              ) : (
                <>
                  {onToggleBeat && (
                    <button
                      type="button"
                      onClick={autoplayBlocked && onUnblockAudio ? onUnblockAudio : onToggleBeat}
                      className={`h-10 px-3.5 border text-xs font-sans font-medium inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                        isBeatPlaying && !autoplayBlocked && !isBeatMuted
                          ? "bg-[#9E2235] border-[#C93B4B] text-white hover:bg-[#821B2B]"
                          : "bg-black/50 border-white/25 text-white hover:border-white"
                      }`}
                    >
                      <Disc3
                        className={`w-3.5 h-3.5 ${
                          isBeatPlaying && !autoplayBlocked && !isBeatMuted
                            ? "animate-spin"
                            : ""
                        }`}
                      />
                      <span>
                        {autoplayBlocked
                          ? "Start Beat"
                          : isBeatPlaying
                          ? "Beat On"
                          : "Play Beat"}
                      </span>
                    </button>
                  )}

                  {onToggleMute && isBeatPlaying && !autoplayBlocked && (
                    <button
                      type="button"
                      onClick={onToggleMute}
                      className="h-10 w-10 bg-black/50 border border-white/20 hover:border-white text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
                      aria-label={isBeatMuted ? "Unmute beat" : "Mute beat"}
                      title={isBeatMuted ? "Unmute beat" : "Mute beat"}
                    >
                      {isBeatMuted ? (
                        <VolumeX className="w-4 h-4 text-[#F09BA5]" />
                      ) : (
                        <Volume2 className="w-4 h-4" />
                      )}
                    </button>
                  )}
                </>
              )}

              {/* Camera Angle Switcher */}
              {activeView === "video" && (
                <div className="hidden md:flex items-center gap-1 bg-black/45 border border-white/15 p-1">
                  {cameraFeeds.map((cam) => (
                    <button
                      key={cam.key}
                      type="button"
                      onClick={() => setActiveAngleKey(cam.key)}
                      className={`px-2.5 py-1 text-xs font-sans transition-colors cursor-pointer whitespace-nowrap ${
                        activeFeed?.key === cam.key
                          ? "bg-[#F4F1EC] text-[#141312] font-medium"
                          : "text-white/75 hover:text-white"
                      }`}
                    >
                      {cam.label}
                    </button>
                  ))}
                </div>
              )}

              {/* Playback Speed */}
              {activeView === "video" && !videoHasError && (
                <div className="hidden sm:flex items-center gap-1 text-xs font-mono tabular-nums">
                  {[0.75, 1.0, 1.25].map((speed) => (
                    <button
                      key={speed}
                      type="button"
                      onClick={() => handleSpeedChange(speed)}
                      className={`px-2 py-1 transition-colors cursor-pointer ${
                        playbackSpeed === speed
                          ? "text-[#F09BA5] font-semibold underline underline-offset-4"
                          : "text-white/65 hover:text-white"
                      }`}
                      title={`Playback speed ${speed}x`}
                    >
                      {speed}x
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Right controls: Overlay toggle & Fullscreen */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowSpecsOverlay(!showSpecsOverlay)}
                className={`h-10 w-10 flex items-center justify-center border transition-colors cursor-pointer ${
                  showSpecsOverlay
                    ? "bg-white/15 border-white/30 text-white"
                    : "bg-black/40 border-white/15 text-white/70 hover:text-white"
                }`}
                aria-label="Toggle film overlay text"
                title="Toggle film overlay text"
              >
                <Info className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={handleToggleFullscreen}
                className="h-10 w-10 bg-black/40 border border-white/15 hover:border-white text-white/80 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                aria-label="Toggle fullscreen video"
                title="Toggle fullscreen video"
              >
                <Maximize2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
