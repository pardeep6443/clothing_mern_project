import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import axios from "axios";
import {
  Sun,
  Moon,
  Monitor,
  Smartphone,
  UploadCloud,
  Link as LinkIcon,
  Trash2,
  CheckCircle2,
  Loader2,
  RotateCcw,
  Info,
  AlertTriangle,
  Sparkles,
  Eye,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/use-toast";
import { API_URL } from "@/config/api";
import {
  addFeatureImage,
  deleteFeatureImage,
  getFeatureImages,
  updateFeatureImage,
} from "@/store/common-slice";

const DEFAULT_LIGHT_BANNER = "/Gemini_Generated_Image_hzqxabhzqxabhzqx (2).png";
const DEFAULT_DARK_BANNER =
  "https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=1600&q=85";

function getObjectPositionClass(focalPoint) {
  if (focalPoint === "center") return "object-center";
  if (focalPoint === "bottom") return "object-bottom";
  return "object-top";
}

function getDimensionEvaluation(dims, device) {
  if (!dims || !dims.width || !dims.height) return null;
  const { width, height } = dims;
  const ratio = width / height;

  if (device === "desktop") {
    if (width < 1280) {
      return {
        tone: "warn",
        message: `Low resolution for desktop (${width} × ${height}px). Aim for at least 1920 × 1080px (16:9 landscape) for crisp quality.`,
      };
    }
    if (ratio < 1.2) {
      return {
        tone: "warn",
        message: `Portrait/square image (${width} × ${height}px) on Desktop slot — top/bottom will be cropped. Use a landscape photo (16:9) or assign this to Mobile.`,
      };
    }
    return {
      tone: "ok",
      message: `Great fit for Desktop (${width} × ${height}px · ${ratio.toFixed(2)}:1 landscape).`,
    };
  }

  // Mobile slot
  if (height < 1000 && width < 720) {
    return {
      tone: "warn",
      message: `Low resolution for mobile (${width} × ${height}px). Aim for 1080 × 1920px (9:16) or 1080 × 1350px (4:5).`,
    };
  }
  if (ratio > 1.15) {
    return {
      tone: "warn",
      message: `Landscape photo (${width} × ${height}px) on Mobile slot — sides will be cropped heavily. A vertical portrait photo (9:16 or 4:5) looks much better on phones.`,
    };
  }
  return {
    tone: "ok",
    message: `Great fit for Mobile (${width} × ${height}px · vertical portrait).`,
  };
}

function AdminDashboard() {
  const dispatch = useDispatch();
  const { toast } = useToast();
  const fileInputRef = useRef(null);

  const { featureImageList, activeBanners } = useSelector(
    (state) => state.commonFeature
  );

  // Upload form state
  const [selectedTheme, setSelectedTheme] = useState("light"); // "light" | "dark"
  const [selectedDevice, setSelectedDevice] = useState("desktop"); // "desktop" | "mobile"
  const [focalPoint, setFocalPoint] = useState("top"); // "top" | "center" | "bottom"
  const [bannerLabel, setBannerLabel] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");
  const [urlInput, setUrlInput] = useState("");
  const [isUploadingFile, setIsUploadingFile] = useState(false);
  const [isSavingBanner, setIsSavingBanner] = useState(false);
  const [imageDims, setImageDims] = useState(null);

  // Library filter & live preview mode toggle
  const [libraryFilter, setLibraryFilter] = useState("all"); // "all" | "light" | "dark" | "unassigned"
  const [previewViewport, setPreviewViewport] = useState("desktop"); // "desktop" | "mobile"
  const [busyId, setBusyId] = useState("");

  useEffect(() => {
    dispatch(getFeatureImages());
  }, [dispatch]);

  const validBanners = (featureImageList || []).filter((item) =>
    Boolean(String(item?.image || "").trim())
  );

  const filteredLibrary = validBanners.filter((item) => {
    if (libraryFilter === "all") return true;
    return item.theme === libraryFilter;
  });

  const readFileAsDataUrl = (file) =>
    new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => resolve("");
      reader.readAsDataURL(file);
    });

  async function handleFileSelected(file) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast({
        title: "Please select an image file (JPG, PNG, or WEBP)",
        variant: "destructive",
      });
      return;
    }

    setIsUploadingFile(true);
    setImageDims(null);

    try {
      const formData = new FormData();
      formData.append("my_file", file);
      const response = await axios.post(
        `${API_URL}/api/admin/products/upload-image`,
        formData,
        {
          headers: { "Content-Type": "multipart/form-data" },
          withCredentials: true,
        }
      );

      const uploadedUrl = String(response?.data?.result?.url || "").trim();
      if (response?.data?.success && uploadedUrl) {
        setPreviewUrl(uploadedUrl);
        setUrlInput(uploadedUrl);
        toast({ title: "Image uploaded and ready to publish" });
      } else {
        const localUrl = await readFileAsDataUrl(file);
        if (localUrl) {
          setPreviewUrl(localUrl);
          toast({ title: "Image loaded and ready to publish" });
        }
      }
    } catch {
      const localUrl = await readFileAsDataUrl(file);
      if (localUrl) {
        setPreviewUrl(localUrl);
        toast({ title: "Image loaded locally and ready to publish" });
      } else {
        toast({
          title: "Could not read image file",
          variant: "destructive",
        });
      }
    } finally {
      setIsUploadingFile(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  function handleApplyUrlInput() {
    const trimmed = String(urlInput || "").trim();
    if (!trimmed) return;
    setImageDims(null);
    setPreviewUrl(trimmed);
  }

  async function handlePublishBanner() {
    const finalUrl = String(previewUrl || urlInput || "").trim();
    if (!finalUrl) {
      toast({
        title: "Please upload a photo or paste an image URL first",
        variant: "destructive",
      });
      return;
    }

    setIsSavingBanner(true);
    try {
      const res = await dispatch(
        addFeatureImage({
          image: finalUrl,
          theme: selectedTheme,
          device: selectedDevice,
          focalPoint,
          label: bannerLabel.trim(),
          setActive: true,
        })
      );
      if (res?.payload?.success) {
        await dispatch(getFeatureImages());
        setPreviewUrl("");
        setUrlInput("");
        setBannerLabel("");
        setImageDims(null);
        toast({
          title: `${selectedTheme === "dark" ? "Dark Mode" : "Light Mode"} (${
            selectedDevice === "mobile" ? "Mobile" : "Desktop"
          }) banner is now live`,
        });
      } else {
        toast({
          title: res?.payload?.message || "Failed to save banner",
          variant: "destructive",
        });
      }
    } finally {
      setIsSavingBanner(false);
    }
  }

  async function handleUpdateBanner(id, updates, successMsg) {
    setBusyId(id);
    try {
      const res = await dispatch(updateFeatureImage({ id, ...updates }));
      if (res?.payload?.success) {
        await dispatch(getFeatureImages());
        if (successMsg) toast({ title: successMsg });
      } else {
        toast({
          title: res?.payload?.message || "Failed to update banner",
          variant: "destructive",
        });
      }
    } finally {
      setBusyId("");
    }
  }

  async function handleDeleteBanner(id) {
    setBusyId(id);
    try {
      const res = await dispatch(deleteFeatureImage(id));
      if (res?.payload?.success) {
        await dispatch(getFeatureImages());
        toast({ title: "Banner removed" });
      } else {
        toast({
          title: res?.payload?.message || "Failed to delete banner",
          variant: "destructive",
        });
      }
    } finally {
      setBusyId("");
    }
  }

  const dimFeedback = getDimensionEvaluation(imageDims, selectedDevice);

  const activeLightDesktop = activeBanners?.light?.desktop || null;
  const activeLightMobile = activeBanners?.light?.mobile || null;
  const activeDarkDesktop = activeBanners?.dark?.desktop || null;
  const activeDarkMobile = activeBanners?.dark?.mobile || null;

  const lightPreviewBanner =
    previewViewport === "mobile"
      ? activeLightMobile || activeLightDesktop
      : activeLightDesktop;
  const darkPreviewBanner =
    previewViewport === "mobile"
      ? activeDarkMobile || activeDarkDesktop
      : activeDarkDesktop;

  return (
    <div className="space-y-6 max-w-6xl mx-auto w-full text-neutral-950 dark:text-neutral-100">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[#121214] border border-neutral-200 dark:border-[#27272A] rounded-lg p-5 shadow-sm">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-neutral-950 dark:text-neutral-50">
            Storefront Hero Banner Studio
          </h1>
          <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-1">
            Upload and manage separate hero banner photos for{" "}
            <strong className="text-neutral-900 dark:text-neutral-200">Light Mode (Daylight)</strong>{" "}
            and{" "}
            <strong className="text-neutral-900 dark:text-neutral-200">Dark Mode (Noir)</strong>,
            with optional dedicated Mobile portrait banners.
          </p>
        </div>

        <div className="flex items-center gap-1.5 bg-neutral-100 dark:bg-[#18181B] p-1 rounded-md border border-neutral-200 dark:border-[#27272A] self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setPreviewViewport("desktop")}
            className={`px-2.5 py-1.5 rounded text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
              previewViewport === "desktop"
                ? "bg-neutral-950 dark:bg-neutral-100 text-white dark:text-neutral-950 shadow-xs"
                : "text-neutral-700 dark:text-neutral-300 hover:text-neutral-950 dark:hover:text-white"
            }`}
          >
            <Monitor className="w-3.5 h-3.5" />
            <span>Desktop View</span>
          </button>
          <button
            type="button"
            onClick={() => setPreviewViewport("mobile")}
            className={`px-2.5 py-1.5 rounded text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
              previewViewport === "mobile"
                ? "bg-neutral-950 dark:bg-neutral-100 text-white dark:text-neutral-950 shadow-xs"
                : "text-neutral-700 dark:text-neutral-300 hover:text-neutral-950 dark:hover:text-white"
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>Mobile View</span>
          </button>
        </div>
      </div>

      {/* 1. LIVE ACTIVE BANNERS (SIDE BY SIDE: LIGHT MODE VS DARK MODE) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* LIGHT MODE ACTIVE CARD */}
        <div className="bg-white dark:bg-[#121214] border border-neutral-200 dark:border-[#27272A] rounded-lg overflow-hidden shadow-sm flex flex-col">
          <div className="px-4 py-3 border-b border-neutral-200 dark:border-[#27272A] flex items-center justify-between gap-2 bg-amber-50/60 dark:bg-amber-950/20">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-md bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300 flex items-center justify-center">
                <Sun className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-neutral-950 dark:text-neutral-50">
                  Light Mode Banner (Daylight)
                </h2>
                <p className="text-[11px] text-neutral-600 dark:text-neutral-400">
                  Desktop:{" "}
                  <span className="font-semibold text-neutral-900 dark:text-neutral-200">
                    {activeLightDesktop ? "Custom" : "Default"}
                  </span>{" "}
                  · Mobile:{" "}
                  <span className="font-semibold text-neutral-900 dark:text-neutral-200">
                    {activeLightMobile ? "Custom Portrait" : "Uses Desktop"}
                  </span>
                </p>
              </div>
            </div>

            <Button
              type="button"
              size="sm"
              onClick={() => {
                setSelectedTheme("light");
                setSelectedDevice(previewViewport);
                document
                  .getElementById("banner-uploader-card")
                  ?.scrollIntoView({ behavior: "smooth" });
              }}
              className="h-8 text-xs bg-neutral-950 dark:bg-neutral-100 text-white dark:text-neutral-950 hover:bg-neutral-800 dark:hover:bg-white cursor-pointer"
            >
              Change Photo
            </Button>
          </div>

          {/* Live Aspect Preview */}
          <div className="p-4 flex-1 flex flex-col items-center justify-center bg-neutral-50 dark:bg-[#0D0D0F]">
            <div
              className={`relative overflow-hidden rounded-md border border-neutral-300 dark:border-[#3F3F46] bg-neutral-900 shadow-inner ${
                previewViewport === "mobile"
                  ? "w-[180px] aspect-[9/16]"
                  : "w-full aspect-[16/9]"
              }`}
            >
              <img
                src={lightPreviewBanner?.image || DEFAULT_LIGHT_BANNER}
                alt="Active Light Mode Hero Banner"
                className={`w-full h-full object-cover ${getObjectPositionClass(
                  lightPreviewBanner?.focalPoint
                )}`}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/20 flex flex-col items-center justify-end p-3 text-center">
                <span className="text-[9px] font-mono tracking-[0.25em] text-white/80 uppercase">
                  DAYLIGHT MODE PREVIEW
                </span>
                <span className="font-literature text-base tracking-[0.25em] text-white uppercase mt-0.5">
                  DAYLIGHT
                </span>
              </div>
            </div>

            {/* Active Slot Controls */}
            <div className="w-full mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center gap-1.5 flex-wrap">
                {activeLightDesktop ? (
                  <button
                    type="button"
                    disabled={busyId === activeLightDesktop._id}
                    onClick={() =>
                      handleUpdateBanner(
                        activeLightDesktop._id,
                        { isActive: false },
                        "Light Desktop reverted to default banner"
                      )
                    }
                    className="inline-flex items-center gap-1 px-2 py-1 rounded border border-neutral-300 dark:border-[#3F3F46] bg-white dark:bg-[#18181B] text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-[#27272A] cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset Desktop to Default
                  </button>
                ) : (
                  <span className="text-neutral-500 dark:text-neutral-400 font-mono">
                    Using built-in Daylight desktop photo
                  </span>
                )}
                {activeLightMobile && (
                  <button
                    type="button"
                    disabled={busyId === activeLightMobile._id}
                    onClick={() =>
                      handleUpdateBanner(
                        activeLightMobile._id,
                        { isActive: false },
                        "Light Mobile banner cleared (will use Desktop banner)"
                      )
                    }
                    className="inline-flex items-center gap-1 px-2 py-1 rounded border border-neutral-300 dark:border-[#3F3F46] bg-white dark:bg-[#18181B] text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-[#27272A] cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Clear Mobile Override
                  </button>
                )}
              </div>

              {lightPreviewBanner && (
                <div className="flex items-center gap-1">
                  <span className="text-neutral-500 dark:text-neutral-400">Focus:</span>
                  {["top", "center", "bottom"].map((pos) => (
                    <button
                      key={pos}
                      type="button"
                      disabled={busyId === lightPreviewBanner._id}
                      onClick={() =>
                        handleUpdateBanner(
                          lightPreviewBanner._id,
                          { focalPoint: pos },
                          `Light banner crop focus set to ${pos}`
                        )
                      }
                      className={`px-2 py-0.5 rounded capitalize cursor-pointer border ${
                        (lightPreviewBanner.focalPoint || "top") === pos
                          ? "bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 border-neutral-900 dark:border-neutral-100 font-semibold"
                          : "bg-white dark:bg-[#18181B] text-neutral-700 dark:text-neutral-300 border-neutral-300 dark:border-[#3F3F46]"
                      }`}
                    >
                      {pos}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* DARK MODE ACTIVE CARD */}
        <div className="bg-white dark:bg-[#121214] border border-neutral-200 dark:border-[#27272A] rounded-lg overflow-hidden shadow-sm flex flex-col">
          <div className="px-4 py-3 border-b border-neutral-200 dark:border-[#27272A] flex items-center justify-between gap-2 bg-indigo-50/60 dark:bg-indigo-950/25">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-md bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 flex items-center justify-center">
                <Moon className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-neutral-950 dark:text-neutral-50">
                  Dark Mode Banner (Noir)
                </h2>
                <p className="text-[11px] text-neutral-600 dark:text-neutral-400">
                  Desktop:{" "}
                  <span className="font-semibold text-neutral-900 dark:text-neutral-200">
                    {activeDarkDesktop ? "Custom" : "Default"}
                  </span>{" "}
                  · Mobile:{" "}
                  <span className="font-semibold text-neutral-900 dark:text-neutral-200">
                    {activeDarkMobile ? "Custom Portrait" : "Uses Desktop"}
                  </span>
                </p>
              </div>
            </div>

            <Button
              type="button"
              size="sm"
              onClick={() => {
                setSelectedTheme("dark");
                setSelectedDevice(previewViewport);
                document
                  .getElementById("banner-uploader-card")
                  ?.scrollIntoView({ behavior: "smooth" });
              }}
              className="h-8 text-xs bg-neutral-950 dark:bg-neutral-100 text-white dark:text-neutral-950 hover:bg-neutral-800 dark:hover:bg-white cursor-pointer"
            >
              Change Photo
            </Button>
          </div>

          {/* Live Aspect Preview */}
          <div className="p-4 flex-1 flex flex-col items-center justify-center bg-neutral-50 dark:bg-[#0D0D0F]">
            <div
              className={`relative overflow-hidden rounded-md border border-neutral-300 dark:border-[#3F3F46] bg-neutral-950 shadow-inner ${
                previewViewport === "mobile"
                  ? "w-[180px] aspect-[9/16]"
                  : "w-full aspect-[16/9]"
              }`}
            >
              <img
                src={darkPreviewBanner?.image || DEFAULT_DARK_BANNER}
                alt="Active Dark Mode Hero Banner"
                className={`w-full h-full object-cover ${getObjectPositionClass(
                  darkPreviewBanner?.focalPoint
                )}`}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-black/35 flex flex-col items-center justify-end p-3 text-center">
                <span className="text-[9px] font-mono tracking-[0.25em] text-indigo-200/90 uppercase">
                  NOIR MODE PREVIEW
                </span>
                <span className="font-literature text-base tracking-[0.25em] text-white uppercase mt-0.5">
                  DAYLIGHT
                </span>
              </div>
            </div>

            {/* Active Slot Controls */}
            <div className="w-full mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center gap-1.5 flex-wrap">
                {activeDarkDesktop ? (
                  <button
                    type="button"
                    disabled={busyId === activeDarkDesktop._id}
                    onClick={() =>
                      handleUpdateBanner(
                        activeDarkDesktop._id,
                        { isActive: false },
                        "Dark Desktop reverted to default banner"
                      )
                    }
                    className="inline-flex items-center gap-1 px-2 py-1 rounded border border-neutral-300 dark:border-[#3F3F46] bg-white dark:bg-[#18181B] text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-[#27272A] cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset Desktop to Default
                  </button>
                ) : (
                  <span className="text-neutral-500 dark:text-neutral-400 font-mono">
                    Using built-in Noir desktop photo
                  </span>
                )}
                {activeDarkMobile && (
                  <button
                    type="button"
                    disabled={busyId === activeDarkMobile._id}
                    onClick={() =>
                      handleUpdateBanner(
                        activeDarkMobile._id,
                        { isActive: false },
                        "Dark Mobile banner cleared (will use Desktop banner)"
                      )
                    }
                    className="inline-flex items-center gap-1 px-2 py-1 rounded border border-neutral-300 dark:border-[#3F3F46] bg-white dark:bg-[#18181B] text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-[#27272A] cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Clear Mobile Override
                  </button>
                )}
              </div>

              {darkPreviewBanner && (
                <div className="flex items-center gap-1">
                  <span className="text-neutral-500 dark:text-neutral-400">Focus:</span>
                  {["top", "center", "bottom"].map((pos) => (
                    <button
                      key={pos}
                      type="button"
                      disabled={busyId === darkPreviewBanner._id}
                      onClick={() =>
                        handleUpdateBanner(
                          darkPreviewBanner._id,
                          { focalPoint: pos },
                          `Dark banner crop focus set to ${pos}`
                        )
                      }
                      className={`px-2 py-0.5 rounded capitalize cursor-pointer border ${
                        (darkPreviewBanner.focalPoint || "top") === pos
                          ? "bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 border-neutral-900 dark:border-neutral-100 font-semibold"
                          : "bg-white dark:bg-[#18181B] text-neutral-700 dark:text-neutral-300 border-neutral-300 dark:border-[#3F3F46]"
                      }`}
                    >
                      {pos}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 2. UPLOAD NEW BANNER + RESPONSIVE DIMENSION GUIDE */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* UPLOADER CARD */}
        <div
          id="banner-uploader-card"
          className="lg:col-span-7 bg-white dark:bg-[#121214] border border-neutral-200 dark:border-[#27272A] rounded-lg p-5 shadow-sm space-y-4"
        >
          <div className="pb-3 border-b border-neutral-200 dark:border-[#27272A]">
            <h2 className="text-base font-bold text-neutral-950 dark:text-neutral-50">
              Upload New Hero Banner
            </h2>
            <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5">
              Pick the theme mode and screen size below, upload your photo, and publish instantly.
            </p>
          </div>

          {/* Step 1: Select Mode & Screen Variant */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                1. Target Theme Mode
              </Label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedTheme("light")}
                  className={`flex items-center justify-center gap-1.5 h-9 px-3 rounded-md border text-xs font-semibold transition-all cursor-pointer ${
                    selectedTheme === "light"
                      ? "bg-amber-500 text-white border-amber-600 shadow-xs"
                      : "bg-white dark:bg-[#18181B] text-neutral-800 dark:text-neutral-200 border-neutral-300 dark:border-[#3F3F46] hover:bg-neutral-50 dark:hover:bg-[#27272A]"
                  }`}
                >
                  <Sun className="w-3.5 h-3.5" />
                  <span>Light Mode</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedTheme("dark")}
                  className={`flex items-center justify-center gap-1.5 h-9 px-3 rounded-md border text-xs font-semibold transition-all cursor-pointer ${
                    selectedTheme === "dark"
                      ? "bg-indigo-600 text-white border-indigo-700 shadow-xs"
                      : "bg-white dark:bg-[#18181B] text-neutral-800 dark:text-neutral-200 border-neutral-300 dark:border-[#3F3F46] hover:bg-neutral-50 dark:hover:bg-[#27272A]"
                  }`}
                >
                  <Moon className="w-3.5 h-3.5" />
                  <span>Dark Mode</span>
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                2. Screen Orientation
              </Label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedDevice("desktop")}
                  className={`flex items-center justify-center gap-1.5 h-9 px-3 rounded-md border text-xs font-semibold transition-all cursor-pointer ${
                    selectedDevice === "desktop"
                      ? "bg-neutral-950 dark:bg-neutral-100 text-white dark:text-neutral-950 border-neutral-950 dark:border-neutral-100"
                      : "bg-white dark:bg-[#18181B] text-neutral-800 dark:text-neutral-200 border-neutral-300 dark:border-[#3F3F46] hover:bg-neutral-50 dark:hover:bg-[#27272A]"
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                  <span>Desktop</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedDevice("mobile")}
                  className={`flex items-center justify-center gap-1.5 h-9 px-3 rounded-md border text-xs font-semibold transition-all cursor-pointer ${
                    selectedDevice === "mobile"
                      ? "bg-neutral-950 dark:bg-neutral-100 text-white dark:text-neutral-950 border-neutral-950 dark:border-neutral-100"
                      : "bg-white dark:bg-[#18181B] text-neutral-800 dark:text-neutral-200 border-neutral-300 dark:border-[#3F3F46] hover:bg-neutral-50 dark:hover:bg-[#27272A]"
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>Mobile</span>
                </button>
              </div>
            </div>
          </div>

          {/* Step 2: Focal point & Optional Campaign Label */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                3. Image Crop Focus
              </Label>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: "top", label: "Top (Faces)" },
                  { id: "center", label: "Center" },
                  { id: "bottom", label: "Bottom" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setFocalPoint(opt.id)}
                    className={`h-9 px-2 rounded-md border text-[11px] font-medium transition-colors cursor-pointer ${
                      focalPoint === opt.id
                        ? "bg-neutral-950 dark:bg-neutral-100 text-white dark:text-neutral-950 border-neutral-950 dark:border-neutral-100 font-semibold"
                        : "bg-white dark:bg-[#18181B] text-neutral-700 dark:text-neutral-300 border-neutral-300 dark:border-[#3F3F46]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="banner-label-input"
                className="text-xs font-semibold text-neutral-800 dark:text-neutral-200"
              >
                Campaign Name (Optional)
              </Label>
              <Input
                id="banner-label-input"
                type="text"
                value={bannerLabel}
                onChange={(e) => setBannerLabel(e.target.value)}
                placeholder="e.g., Summer Desert 2026"
                className="h-9 text-xs bg-white dark:bg-[#18181B] text-neutral-950 dark:text-neutral-100 border-neutral-300 dark:border-[#3F3F46]"
              />
            </div>
          </div>

          {/* Step 3: File Dropzone */}
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const dropped = e.dataTransfer.files?.[0];
              if (dropped) handleFileSelected(dropped);
            }}
            className="border-2 border-dashed border-neutral-300 dark:border-[#3F3F46] hover:border-neutral-900 dark:hover:border-neutral-200 rounded-lg p-5 bg-neutral-50 dark:bg-[#18181B] text-center transition-colors"
          >
            <input
              ref={fileInputRef}
              id="hero-banner-file-input"
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleFileSelected(e.target.files?.[0])}
            />
            {isUploadingFile ? (
              <div className="py-5 flex flex-col items-center justify-center gap-2">
                <Loader2 className="w-7 h-7 animate-spin text-neutral-900 dark:text-neutral-100" />
                <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                  Uploading banner photo...
                </span>
              </div>
            ) : (
              <label
                htmlFor="hero-banner-file-input"
                className="flex flex-col items-center justify-center py-3 cursor-pointer"
              >
                <UploadCloud className="w-8 h-8 text-neutral-500 dark:text-neutral-400 mb-2" />
                <span className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                  Click to browse or drag &amp; drop a{" "}
                  {selectedTheme === "dark" ? "Dark Mode" : "Light Mode"}{" "}
                  {selectedDevice === "mobile" ? "Mobile" : "Desktop"} banner
                </span>
                <span className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-1">
                  Recommended:{" "}
                  {selectedDevice === "mobile"
                    ? "1080 × 1920px (9:16) or 1080 × 1350px (4:5)"
                    : "1920 × 1080px or 2560 × 1440px (16:9 landscape)"}{" "}
                  · JPG / WEBP / PNG
                </span>
              </label>
            )}
          </div>

          {/* Direct URL paste */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <LinkIcon className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500 dark:text-neutral-400" />
              <Input
                type="text"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleApplyUrlInput();
                  }
                }}
                placeholder="Or paste an image URL (https://...)"
                className="h-9 pl-8 text-xs bg-white dark:bg-[#18181B] text-neutral-950 dark:text-neutral-100 border-neutral-300 dark:border-[#3F3F46]"
              />
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleApplyUrlInput}
              className="h-9 px-3 text-xs bg-white dark:bg-[#18181B] text-neutral-900 dark:text-neutral-100 border-neutral-300 dark:border-[#3F3F46] cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 mr-1" />
              Preview URL
            </Button>
          </div>

          {/* Live Upload Preview + Automatic Dimension Checker */}
          {String(previewUrl || "").trim() && (
            <div className="space-y-2.5 p-3 rounded-lg border border-neutral-200 dark:border-[#27272A] bg-neutral-50 dark:bg-[#18181B]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                  Preview ({selectedTheme === "dark" ? "Dark" : "Light"} ·{" "}
                  {selectedDevice === "mobile" ? "Mobile 9:16" : "Desktop 16:9"})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setPreviewUrl("");
                    setUrlInput("");
                    setImageDims(null);
                  }}
                  className="text-xs text-neutral-600 dark:text-neutral-400 hover:text-red-600 flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  Clear
                </button>
              </div>

              <div className="flex justify-center">
                <div
                  className={`relative overflow-hidden rounded-md border border-neutral-300 dark:border-[#3F3F46] bg-black ${
                    selectedDevice === "mobile"
                      ? "w-[170px] aspect-[9/16]"
                      : "w-full aspect-[16/9]"
                  }`}
                >
                  <img
                    src={String(previewUrl).trim()}
                    alt="New banner preview"
                    onLoad={(e) => {
                      setImageDims({
                        width: e.currentTarget.naturalWidth,
                        height: e.currentTarget.naturalHeight,
                      });
                    }}
                    className={`w-full h-full object-cover ${getObjectPositionClass(
                      focalPoint
                    )}`}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/25 pointer-events-none" />
                </div>
              </div>

              {dimFeedback && (
                <div
                  className={`flex items-start gap-2 p-2.5 rounded-md text-xs border ${
                    dimFeedback.tone === "ok"
                      ? "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200"
                      : "bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200"
                  }`}
                >
                  {dimFeedback.tone === "ok" ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                  )}
                  <span>{dimFeedback.message}</span>
                </div>
              )}
            </div>
          )}

          <Button
            type="button"
            onClick={handlePublishBanner}
            disabled={
              (!String(previewUrl || urlInput || "").trim()) ||
              isUploadingFile ||
              isSavingBanner
            }
            className="w-full h-10 bg-neutral-950 dark:bg-neutral-100 text-white dark:text-neutral-950 hover:bg-neutral-800 dark:hover:bg-white font-semibold cursor-pointer"
          >
            {isSavingBanner ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Publishing...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 mr-2" />
                Save &amp; Set Live for{" "}
                {selectedTheme === "dark" ? "Dark Mode" : "Light Mode"} (
                {selectedDevice === "mobile" ? "Mobile" : "Desktop"})
              </>
            )}
          </Button>
        </div>

        {/* RESPONSIVE BANNER DIMENSION GUIDE */}
        <div className="lg:col-span-5 bg-white dark:bg-[#121214] border border-neutral-200 dark:border-[#27272A] rounded-lg p-5 shadow-sm space-y-4">
          <div className="pb-3 border-b border-neutral-200 dark:border-[#27272A] flex items-center gap-2">
            <Info className="w-4 h-4 text-neutral-900 dark:text-neutral-100 shrink-0" />
            <div>
              <h2 className="text-base font-bold text-neutral-950 dark:text-neutral-50">
                Responsive Banner Size Guide
              </h2>
              <p className="text-[11px] text-neutral-600 dark:text-neutral-400">
                Best dimensions so banners never look stretched or awkwardly cropped
              </p>
            </div>
          </div>

          <div className="space-y-3 text-xs">
            <div className="p-3 rounded-md bg-neutral-50 dark:bg-[#18181B] border border-neutral-200 dark:border-[#27272A] space-y-1">
              <div className="flex items-center justify-between font-semibold text-neutral-950 dark:text-neutral-100">
                <span className="flex items-center gap-1.5">
                  <Monitor className="w-3.5 h-3.5" />
                  Desktop &amp; Laptop (Required)
                </span>
                <span className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
                  16:9 Landscape
                </span>
              </div>
              <p className="text-neutral-700 dark:text-neutral-300">
                <strong>Ideal:</strong> 1920 × 1080 px (Full HD) or 2560 × 1440 px (2K Retina)
              </p>
              <p className="text-neutral-600 dark:text-neutral-400 text-[11px]">
                Used automatically on Desktop, Laptop, and Tablet screens (≥ 768px), and also as the fallback on mobile if no separate Mobile photo is uploaded.
              </p>
            </div>

            <div className="p-3 rounded-md bg-neutral-50 dark:bg-[#18181B] border border-neutral-200 dark:border-[#27272A] space-y-1">
              <div className="flex items-center justify-between font-semibold text-neutral-950 dark:text-neutral-100">
                <span className="flex items-center gap-1.5">
                  <Smartphone className="w-3.5 h-3.5" />
                  Mobile Portrait (Optional, Recommended)
                </span>
                <span className="font-mono text-[11px] text-indigo-700 dark:text-indigo-400">
                  9:16 or 4:5 Vertical
                </span>
              </div>
              <p className="text-neutral-700 dark:text-neutral-300">
                <strong>Ideal:</strong> 1080 × 1920 px (9:16) or 1080 × 1350 px (4:5)
              </p>
              <p className="text-neutral-600 dark:text-neutral-400 text-[11px]">
                Shown automatically on phones (&lt; 768px). Upload a vertical version if your desktop photo has subjects on the far left/right edges.
              </p>
            </div>

            <div className="p-3 rounded-md bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/50 space-y-1.5">
              <p className="font-semibold text-amber-950 dark:text-amber-200">
                Pro Tips for Crisp Responsive Results
              </p>
              <ul className="space-y-1 text-[11px] text-amber-900 dark:text-amber-300 list-disc pl-4">
                <li>
                  <strong>Safe Center Zone:</strong> Keep your main model/product in the center 60% so cropping never cuts them off on ultra-wide or tablet screens.
                </li>
                <li>
                  <strong>Model Portraits:</strong> Set Crop Focus to <strong>Top (Faces)</strong> so heads are never clipped.
                </li>
                <li>
                  <strong>Text Readability:</strong> Both themes add a dark gradient overlay, but medium-to-dark backgrounds look sharpest under the white hero typography.
                </li>
                <li>
                  <strong>Fast Loading:</strong> Export as <strong>WEBP</strong> or compressed <strong>JPG (80–85% quality)</strong> under 500 KB–1.5 MB.
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* 3. UPLOADED BANNERS LIBRARY */}
      <div className="bg-white dark:bg-[#121214] border border-neutral-200 dark:border-[#27272A] rounded-lg p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-neutral-200 dark:border-[#27272A]">
          <div>
            <h2 className="text-base font-bold text-neutral-950 dark:text-neutral-50">
              Saved Banners Library ({validBanners.length})
            </h2>
            <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5">
              Switch active banners, reassign any image between Light/Dark or Desktop/Mobile, or delete old ones.
            </p>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {[
              { id: "all", label: "All" },
              { id: "light", label: "Light Mode" },
              { id: "dark", label: "Dark Mode" },
              { id: "unassigned", label: "Unassigned" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setLibraryFilter(tab.id)}
                className={`px-2.5 py-1 rounded text-xs font-medium border transition-colors cursor-pointer ${
                  libraryFilter === tab.id
                    ? "bg-neutral-950 dark:bg-neutral-100 text-white dark:text-neutral-950 border-neutral-950 dark:border-neutral-100"
                    : "bg-white dark:bg-[#18181B] text-neutral-700 dark:text-neutral-300 border-neutral-300 dark:border-[#3F3F46] hover:bg-neutral-100 dark:hover:bg-[#27272A]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filteredLibrary.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredLibrary.map((banner, index) => {
              const isBusy = busyId === banner._id;
              return (
                <div
                  key={banner._id || index}
                  className={`rounded-lg overflow-hidden border bg-neutral-50 dark:bg-[#18181B] flex flex-col justify-between transition-all ${
                    banner.isActive
                      ? "border-emerald-500 ring-1 ring-emerald-500/40"
                      : "border-neutral-200 dark:border-[#27272A]"
                  }`}
                >
                  <div className="relative h-44 bg-neutral-900 overflow-hidden">
                    <img
                      src={banner.image}
                      alt={banner.label || `Banner ${index + 1}`}
                      className={`w-full h-full object-cover ${getObjectPositionClass(
                        banner.focalPoint
                      )}`}
                    />

                    {/* Badges */}
                    <div className="absolute top-2 left-2 flex flex-wrap gap-1">
                      {banner.isActive && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-mono font-bold uppercase shadow-xs">
                          <CheckCircle2 className="w-3 h-3" />
                          LIVE
                        </span>
                      )}
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase shadow-xs ${
                          banner.theme === "dark"
                            ? "bg-indigo-600 text-white"
                            : banner.theme === "light"
                            ? "bg-amber-500 text-white"
                            : "bg-neutral-800 text-neutral-200"
                        }`}
                      >
                        {banner.theme === "dark" ? (
                          <Moon className="w-2.5 h-2.5" />
                        ) : banner.theme === "light" ? (
                          <Sun className="w-2.5 h-2.5" />
                        ) : null}
                        {banner.theme === "unassigned"
                          ? "Legacy"
                          : `${banner.theme} mode`}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-black/75 text-white text-[10px] font-mono uppercase">
                        {banner.device === "mobile" ? (
                          <Smartphone className="w-2.5 h-2.5" />
                        ) : (
                          <Monitor className="w-2.5 h-2.5" />
                        )}
                        {banner.device || "desktop"}
                      </span>
                    </div>
                  </div>

                  <div className="p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-neutral-950 dark:text-neutral-100 truncate">
                        {banner.label || `Banner #${index + 1}`}
                      </span>
                      <span className="text-[10px] font-mono text-neutral-500 dark:text-neutral-400 capitalize shrink-0">
                        Focus: {banner.focalPoint || "top"}
                      </span>
                    </div>

                    {/* Quick Assign / Activate Actions */}
                    <div className="grid grid-cols-2 gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        disabled={isBusy}
                        onClick={() =>
                          handleUpdateBanner(
                            banner._id,
                            {
                              theme: "light",
                              device: banner.device || "desktop",
                              isActive: true,
                            },
                            `Set as active Light Mode (${banner.device || "desktop"}) banner`
                          )
                        }
                        variant="outline"
                        className="h-8 text-[11px] bg-white dark:bg-[#121214] text-neutral-900 dark:text-neutral-100 border-neutral-300 dark:border-[#3F3F46] hover:bg-amber-50 dark:hover:bg-amber-950/40 cursor-pointer"
                      >
                        <Sun className="w-3 h-3 mr-1 text-amber-500" />
                        Use for Light
                      </Button>

                      <Button
                        type="button"
                        size="sm"
                        disabled={isBusy}
                        onClick={() =>
                          handleUpdateBanner(
                            banner._id,
                            {
                              theme: "dark",
                              device: banner.device || "desktop",
                              isActive: true,
                            },
                            `Set as active Dark Mode (${banner.device || "desktop"}) banner`
                          )
                        }
                        variant="outline"
                        className="h-8 text-[11px] bg-white dark:bg-[#121214] text-neutral-900 dark:text-neutral-100 border-neutral-300 dark:border-[#3F3F46] hover:bg-indigo-50 dark:hover:bg-indigo-950/40 cursor-pointer"
                      >
                        <Moon className="w-3 h-3 mr-1 text-indigo-500" />
                        Use for Dark
                      </Button>
                    </div>

                    <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-neutral-200 dark:border-[#27272A]">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={isBusy}
                        onClick={() => {
                          const nextDevice =
                            banner.device === "mobile" ? "desktop" : "mobile";
                          handleUpdateBanner(
                            banner._id,
                            { device: nextDevice },
                            `Switched banner slot to ${nextDevice}`
                          );
                        }}
                        className="h-7 px-2 text-[11px] text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-[#27272A] cursor-pointer"
                      >
                        {banner.device === "mobile" ? (
                          <>
                            <Monitor className="w-3 h-3 mr-1" />
                            Move to Desktop
                          </>
                        ) : (
                          <>
                            <Smartphone className="w-3 h-3 mr-1" />
                            Move to Mobile
                          </>
                        )}
                      </Button>

                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={isBusy}
                        onClick={() => handleDeleteBanner(banner._id)}
                        className="h-7 px-2 text-[11px] text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3 mr-1" />
                        Delete
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-10 text-center rounded-lg border border-dashed border-neutral-300 dark:border-[#3F3F46] bg-neutral-50 dark:bg-[#18181B] text-xs font-mono text-neutral-600 dark:text-neutral-400">
            No banners found in this filter yet. Upload a Light Mode or Dark Mode banner above.
          </div>
        )}
      </div>
    </div>
  );
}

export default AdminDashboard;
