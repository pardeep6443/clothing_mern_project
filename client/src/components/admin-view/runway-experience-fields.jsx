import React, { useRef, useState } from "react";
import axios from "axios";
import { API_URL } from "@/config/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/use-toast";
import {
  Lock,
  QrCode,
  Video,
  Music,
  Upload,
  Copy,
  Check,
  RefreshCw,
  ExternalLink,
  X,
  Loader2,
  ShieldCheck,
} from "lucide-react";

function sanitizeCodeInput(value) {
  return String(value || "")
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, "")
    .slice(0, 32);
}

export default function RunwayExperienceFields({
  formData,
  setFormData,
  isEditMode,
  onOpenQrCard,
  onPreviewRunway,
}) {
  const { toast } = useToast();
  const videoInputRef = useRef(null);
  const audioInputRef = useRef(null);

  const [isGeneratingCode, setIsGeneratingCode] = useState(false);
  const [isUploadingVideo, setIsUploadingVideo] = useState(false);
  const [isUploadingAudio, setIsUploadingAudio] = useState(false);
  const [copiedKey, setCopiedKey] = useState("");

  const fixedCode = formData.productCode || "";
  const qrSerial =
    formData.qrSerial || (fixedCode ? `DAYLIGHT-ATELIER-${fixedCode}` : "");
  const origin =
    typeof window !== "undefined" ? window.location.origin : "";
  const experienceUrl = fixedCode
    ? `${origin}/experience/${fixedCode}`
    : `${origin}/experience/<AUTO-ID>`;

  const handleCopy = (text, key, label) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    toast({
      title: `${label} Copied`,
      description: text,
    });
    setTimeout(() => setCopiedKey(""), 2000);
  };

  const handleAutoGenerateCode = async () => {
    setIsGeneratingCode(true);
    try {
      const res = await axios.get(`${API_URL}/api/admin/products/next-code`);
      const nextCode = res?.data?.productCode || res?.data?.data?.productCode;
      if (nextCode) {
        setFormData((prev) => ({
          ...prev,
          productCode: nextCode,
          qrSerial: `DAYLIGHT-ATELIER-${nextCode}`,
        }));
      }
    } catch {
      toast({
        title: "Could not generate next Fixed ID",
        description: "Leave blank on save and the server will assign one automatically.",
        variant: "destructive",
      });
    } finally {
      setIsGeneratingCode(false);
    }
  };

  const handleUploadMedia = async (file, mediaKind) => {
    if (!file) return;
    const isVideo = mediaKind === "video";
    if (isVideo) setIsUploadingVideo(true);
    else setIsUploadingAudio(true);

    try {
      const data = new FormData();
      data.append("media_file", file);
      const res = await axios.post(
        `${API_URL}/api/admin/products/upload-media`,
        data
      );

      if (res?.data?.success && res?.data?.result?.url) {
        const uploadedUrl = res.data.result.url;
        setFormData((prev) => ({
          ...prev,
          ...(isVideo
            ? { runwayVideoUrl: uploadedUrl }
            : { runwayAudioUrl: uploadedUrl, runwayBeatStyle: "none" }),
        }));
        toast({
          title: isVideo ? "Model Video Uploaded" : "Beat Track Uploaded",
          description: "Saved and linked to this product's QR Runway Experience.",
        });
      } else {
        throw new Error(res?.data?.message || "Upload failed");
      }
    } catch (error) {
      toast({
        title: isVideo ? "Video upload failed" : "Audio upload failed",
        description:
          error?.response?.data?.message ||
          error?.message ||
          "Please verify file size (max 50MB) or paste a direct media URL.",
        variant: "destructive",
      });
    } finally {
      if (isVideo) {
        setIsUploadingVideo(false);
        if (videoInputRef.current) videoInputRef.current.value = "";
      } else {
        setIsUploadingAudio(false);
        if (audioInputRef.current) audioInputRef.current.value = "";
      }
    }
  };

  const inputClasses =
    "bg-white dark:bg-[#121214] text-neutral-950 dark:text-neutral-100 placeholder:text-neutral-500 dark:placeholder:text-neutral-400 border-neutral-300 dark:border-[#3F3F46]";
  const outlineBtnClasses =
    "bg-white dark:bg-[#121214] text-neutral-900 dark:text-neutral-100 border-neutral-300 dark:border-[#3F3F46] hover:bg-neutral-100 dark:hover:bg-[#27272A]";

  return (
    <div className="mt-5 rounded-lg border border-neutral-200 dark:border-[#27272A] bg-neutral-50 dark:bg-[#18181B] p-4 space-y-5 text-neutral-950 dark:text-neutral-100">
      {/* Header */}
      <div className="flex items-start justify-between gap-2 border-b border-neutral-200 dark:border-[#27272A] pb-3">
        <div>
          <div className="flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-neutral-950 dark:text-neutral-100">
            <ShieldCheck className="w-4 h-4 text-neutral-900 dark:text-neutral-100" />
            <span>Fixed Product ID &amp; QR Runway Experience</span>
          </div>
          <p className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-0.5 leading-snug">
            Permanent ID synced across backend, orders, packaging QR card, and customer runway video page.
          </p>
        </div>
      </div>

      {/* 1. FIXED PRODUCT ID */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <Label
            htmlFor="fixed-product-code"
            className="text-xs font-mono font-semibold uppercase tracking-wider text-neutral-900 dark:text-neutral-200 flex items-center gap-1.5"
          >
            {isEditMode && <Lock className="w-3.5 h-3.5 text-neutral-600 dark:text-neutral-400" />}
            <span>Fixed Product ID</span>
          </Label>
          {isEditMode ? (
            <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 rounded font-semibold">
              Permanent • Locked
            </span>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isGeneratingCode}
              onClick={handleAutoGenerateCode}
              className={`h-7 px-2.5 text-[11px] font-mono cursor-pointer ${outlineBtnClasses}`}
            >
              {isGeneratingCode ? (
                <Loader2 className="w-3 h-3 mr-1 animate-spin" />
              ) : (
                <RefreshCw className="w-3 h-3 mr-1" />
              )}
              Auto-Generate
            </Button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Input
            id="fixed-product-code"
            type="text"
            value={fixedCode}
            readOnly={isEditMode}
            disabled={isEditMode}
            onChange={(e) => {
              const cleaned = sanitizeCodeInput(e.target.value);
              setFormData((prev) => ({
                ...prev,
                productCode: cleaned,
                qrSerial: cleaned ? `DAYLIGHT-ATELIER-${cleaned}` : "",
              }));
            }}
            placeholder="e.g. DL-1006 (auto-assigned if empty)"
            className={`font-mono text-xs uppercase tracking-wider ${
              isEditMode
                ? "bg-neutral-200/80 dark:bg-[#27272A] text-neutral-900 dark:text-neutral-100 border-neutral-300 dark:border-[#3F3F46] font-bold cursor-not-allowed"
                : inputClasses
            }`}
          />

          {fixedCode && (
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => handleCopy(fixedCode, "id", "Fixed Product ID")}
              aria-label="Copy Fixed Product ID"
              title="Copy Fixed Product ID"
              className={`shrink-0 h-9 w-9 cursor-pointer ${outlineBtnClasses}`}
            >
              {copiedKey === "id" ? (
                <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
            </Button>
          )}
        </div>

        {/* Live QR URL & Serial preview */}
        <div className="rounded border border-neutral-200 dark:border-[#27272A] bg-white dark:bg-[#121214] p-2.5 space-y-1.5 font-mono text-[11px]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-neutral-500 dark:text-neutral-400">QR Serial:</span>
            <span className="font-semibold text-neutral-950 dark:text-neutral-100 truncate">
              {qrSerial || "Assigned automatically on save"}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-neutral-500 dark:text-neutral-400 shrink-0">QR URL:</span>
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-neutral-800 dark:text-neutral-200 truncate" title={experienceUrl}>
                {experienceUrl}
              </span>
              {fixedCode && (
                <button
                  type="button"
                  onClick={() => handleCopy(experienceUrl, "url", "QR Experience URL")}
                  className="text-neutral-500 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white cursor-pointer shrink-0"
                  aria-label="Copy QR Experience URL"
                  title="Copy QR Experience URL"
                >
                  {copiedKey === "url" ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              )}
            </div>
          </div>

          {isEditMode && fixedCode && (
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-neutral-200 dark:border-[#27272A]">
              {onOpenQrCard && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={onOpenQrCard}
                  className={`h-7 px-2.5 text-[11px] font-mono cursor-pointer flex items-center gap-1.5 ${outlineBtnClasses}`}
                >
                  <QrCode className="w-3.5 h-3.5" />
                  <span>View / Print QR Card</span>
                </Button>
              )}
              {onPreviewRunway && (
                <Button
                  type="button"
                  size="sm"
                  onClick={onPreviewRunway}
                  className="h-7 px-2.5 text-[11px] font-mono bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 hover:bg-black dark:hover:bg-white cursor-pointer flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Preview Runway Page</span>
                </Button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 2. MODEL RUNWAY VIDEO */}
      <div className="space-y-2 pt-2 border-t border-neutral-200 dark:border-[#27272A]">
        <div className="flex items-center justify-between gap-2">
          <Label
            htmlFor="runway-video-url"
            className="text-xs font-mono font-semibold uppercase tracking-wider text-neutral-900 dark:text-neutral-200 flex items-center gap-1.5"
          >
            <Video className="w-3.5 h-3.5" />
            <span>Model Runway Video</span>
          </Label>
          <div className="flex items-center gap-1.5">
            <input
              ref={videoInputRef}
              type="file"
              accept="video/mp4,video/webm,video/quicktime"
              className="hidden"
              onChange={(e) => handleUploadMedia(e.target.files?.[0], "video")}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isUploadingVideo}
              onClick={() => videoInputRef.current?.click()}
              className={`h-7 px-2.5 text-[11px] font-mono cursor-pointer ${outlineBtnClasses}`}
            >
              {isUploadingVideo ? (
                <Loader2 className="w-3 h-3 mr-1 animate-spin" />
              ) : (
                <Upload className="w-3 h-3 mr-1" />
              )}
              {isUploadingVideo ? "Uploading..." : "Upload Video"}
            </Button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Input
            id="runway-video-url"
            type="text"
            value={formData.runwayVideoUrl || ""}
            onChange={(e) =>
              setFormData((prev) => ({
                ...prev,
                runwayVideoUrl: e.target.value,
              }))
            }
            placeholder="Paste MP4/WebM video URL or upload a model video"
            className={`text-xs font-mono ${inputClasses}`}
          />
          {formData.runwayVideoUrl && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() =>
                setFormData((prev) => ({ ...prev, runwayVideoUrl: "" }))
              }
              aria-label="Clear model video"
              className="h-9 w-9 shrink-0 text-neutral-600 dark:text-neutral-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </Button>
          )}
        </div>

        {String(formData.runwayVideoUrl || "").trim() && (
          <div className="rounded border border-neutral-200 dark:border-[#27272A] overflow-hidden bg-black">
            <video
              src={String(formData.runwayVideoUrl).trim()}
              controls
              muted
              playsInline
              className="w-full max-h-40 object-contain"
            />
          </div>
        )}
      </div>

      {/* 3. UPLOADED BACKGROUND BEAT ONLY */}
      <div className="space-y-2.5 pt-2 border-t border-neutral-200 dark:border-[#27272A]">
        <div className="flex items-center justify-between gap-2">
          <Label
            htmlFor="runway-audio-url"
            className="text-xs font-mono font-semibold uppercase tracking-wider text-neutral-900 dark:text-neutral-200 flex items-center gap-1.5"
          >
            <Music className="w-3.5 h-3.5" />
            <span>Background Beat (Uploaded Only)</span>
          </Label>
          <input
            ref={audioInputRef}
            type="file"
            accept="audio/mpeg,audio/mp3,audio/wav,audio/ogg,audio/mp4"
            className="hidden"
            onChange={(e) => handleUploadMedia(e.target.files?.[0], "audio")}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isUploadingAudio}
            onClick={() => audioInputRef.current?.click()}
            className={`h-7 px-2.5 text-[11px] font-mono cursor-pointer ${outlineBtnClasses}`}
          >
            {isUploadingAudio ? (
              <Loader2 className="w-3 h-3 mr-1 animate-spin" />
            ) : (
              <Upload className="w-3 h-3 mr-1" />
            )}
            {isUploadingAudio ? "Uploading..." : "Upload Beat"}
          </Button>
        </div>

        <p className="text-[11px] text-neutral-600 dark:text-neutral-400 leading-snug">
          Only the beat you upload or link here will play on the runway page. Leave empty to play without a background beat.
        </p>

        <div className="flex items-center gap-2">
          <Input
            id="runway-audio-url"
            type="text"
            value={formData.runwayAudioUrl || ""}
            onChange={(e) =>
              setFormData((prev) => ({
                ...prev,
                runwayAudioUrl: e.target.value,
                runwayBeatStyle: "none",
              }))
            }
            placeholder="Upload MP3/WAV beat or paste direct audio URL"
            className={`text-xs font-mono ${inputClasses}`}
          />
          {formData.runwayAudioUrl && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() =>
                setFormData((prev) => ({
                  ...prev,
                  runwayAudioUrl: "",
                  runwayBeatStyle: "none",
                }))
              }
              aria-label="Remove uploaded beat"
              title="Remove uploaded beat"
              className="h-9 w-9 shrink-0 text-neutral-600 dark:text-neutral-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </Button>
          )}
        </div>

        {String(formData.runwayAudioUrl || "").trim() && (
          <audio
            src={String(formData.runwayAudioUrl).trim()}
            controls
            className="w-full h-9 mt-1"
          />
        )}
      </div>

      {/* 4. MODEL & FABRIC SPECS */}
      <div className="space-y-2.5 pt-2 border-t border-neutral-200 dark:border-[#27272A]">
        <span className="block text-xs font-mono font-semibold uppercase tracking-wider text-neutral-900 dark:text-neutral-200">
          Runway Model &amp; Fabric Details
        </span>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <Label htmlFor="model-height" className="text-[11px] font-mono text-neutral-700 dark:text-neutral-300">
              Model Height
            </Label>
            <Input
              id="model-height"
              type="text"
              value={formData.modelHeight || ""}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, modelHeight: e.target.value }))
              }
              placeholder={`182 cm (5'11.5")`}
              className={`text-xs ${inputClasses}`}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="model-size" className="text-[11px] font-mono text-neutral-700 dark:text-neutral-300">
              Model Wearing Size
            </Label>
            <Input
              id="model-size"
              type="text"
              value={formData.modelWearingSize || ""}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  modelWearingSize: e.target.value,
                }))
              }
              placeholder="M"
              className={`text-xs ${inputClasses}`}
            />
          </div>
        </div>

        <div className="space-y-1">
          <Label htmlFor="fabric-notes" className="text-[11px] font-mono text-neutral-700 dark:text-neutral-300">
            Textile &amp; Craftsmanship Note
          </Label>
          <Input
            id="fabric-notes"
            type="text"
            value={formData.fabricNotes || ""}
            onChange={(e) =>
              setFormData((prev) => ({ ...prev, fabricNotes: e.target.value }))
            }
            placeholder="100% GOTS Pure Cotton • 380 GSM"
            className={`text-xs ${inputClasses}`}
          />
        </div>
      </div>
    </div>
  );
}
