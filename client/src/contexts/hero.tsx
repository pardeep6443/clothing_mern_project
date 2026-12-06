import React, { useState, useRef, useEffect } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import { ChevronDown, Sun, Moon } from "lucide-react";
import { Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { useTheme } from "@/contexts/theme-context";
import { getFeatureImages } from "@/store/common-slice";

// Animation variants
const heroContainerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.18,
      delayChildren: 0.15,
    },
  },
};

const heroItemVariants = {
  hidden: { opacity: 0, y: 30 },
  show: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 1.1,
      ease: [0.16, 1, 0.3, 1],
    },
  },
};

// Default Light Mode Banner assets (fallbacks when no custom Light banner is set in Admin Panel)
const LIGHT_BANNER_LOCAL = "/Gemini_Generated_Image_hzqxabhzqxabhzqx (2).png";
const LIGHT_BANNER_EDITORIAL = "/Gemini_Generated_Image_hzqxabhzqxabhzqx.png";
const LIGHT_BANNER_FALLBACK = "/images/daylight-desert-editorial.jpg";

// Default Dark Mode Banner asset (fallback when no custom Dark banner is set in Admin Panel)
const DARK_BANNER_CDN =
  "https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=2400&q=85";

function getObjectPositionClass(focalPoint?: string) {
  if (focalPoint === "center") return "object-center";
  if (focalPoint === "bottom") return "object-bottom";
  return "object-top";
}

export function Hero() {
  const ref = useRef<HTMLDivElement>(null);
  const dispatch = useDispatch<any>();
  const { isDark, toggleTheme } = useTheme();
  const { activeBanners } = useSelector((state: any) => state.commonFeature || {});

  // Always hydrate latest admin-managed hero banners when the homepage mounts
  useEffect(() => {
    dispatch(getFeatureImages());
  }, [dispatch]);

  const customLightDesktop = String(activeBanners?.light?.desktop?.image || "").trim();
  const customLightMobile = String(activeBanners?.light?.mobile?.image || "").trim();
  const customDarkDesktop = String(activeBanners?.dark?.desktop?.image || "").trim();
  const customDarkMobile = String(activeBanners?.dark?.mobile?.image || "").trim();

  const lightFocalClass = getObjectPositionClass(
    activeBanners?.light?.desktop?.focalPoint || activeBanners?.light?.mobile?.focalPoint
  );
  const darkFocalClass = getObjectPositionClass(
    activeBanners?.dark?.desktop?.focalPoint || activeBanners?.dark?.mobile?.focalPoint
  );

  // Track load fallbacks independently for Light and Dark banners
  const [lightFallbackStep, setLightFallbackStep] = useState(0);
  const [darkCustomFailed, setDarkCustomFailed] = useState(false);

  // Reset fallback trackers whenever admin updates the active banner URLs
  useEffect(() => {
    setLightFallbackStep(0);
  }, [customLightDesktop, customLightMobile]);

  useEffect(() => {
    setDarkCustomFailed(false);
  }, [customDarkDesktop, customDarkMobile]);

  const resolvedLightDesktopSrc = (() => {
    if (customLightDesktop && lightFallbackStep === 0) return customLightDesktop;
    if (customLightDesktop && lightFallbackStep === 1) return LIGHT_BANNER_LOCAL;
    if (!customLightDesktop && lightFallbackStep === 0) return LIGHT_BANNER_LOCAL;
    if ((!customLightDesktop && lightFallbackStep === 1) || lightFallbackStep === 2) {
      return LIGHT_BANNER_EDITORIAL;
    }
    return LIGHT_BANNER_FALLBACK;
  })();

  const resolvedLightMobileSrc =
    customLightMobile && lightFallbackStep === 0 ? customLightMobile : "";

  const resolvedDarkDesktopSrc =
    customDarkDesktop && !darkCustomFailed ? customDarkDesktop : DARK_BANNER_CDN;

  const resolvedDarkMobileSrc =
    customDarkMobile && !darkCustomFailed ? customDarkMobile : "";

  const { scrollY } = useScroll();

  // Background parallax
  const bgY = useTransform(scrollY, [0, 800], ["0%", "18%"]);
  const bgOpacity = useTransform(scrollY, [0, 600], [1, 0.35]);

  // Brand Name in Banner: glides up toward the header center on scroll
  const brandY = useTransform(scrollY, [0, 220], [0, -420]);
  const brandScale = useTransform(scrollY, [0, 220], [1, 0.35]);
  const brandOpacity = useTransform(scrollY, [0, 150, 210], [1, 0.85, 0]);

  // Content fade on scroll down
  const contentY = useTransform(scrollY, [0, 300], [0, 45]);
  const contentOpacity = useTransform(scrollY, [0, 240], [1, 0.2]);

  return (
    <div
      ref={ref}
      id="home-front-banner"
      className="relative min-h-[96vh] sm:min-h-screen flex flex-col justify-between overflow-hidden pt-24 sm:pt-28 transition-colors duration-700 select-none bg-[#0D0D10]"
    >
      {/* Dynamic Background Parallax Container with Cinematic Dual-Mode Cross-Fade */}
      <motion.div
        style={{ y: bgY, opacity: bgOpacity }}
        className="absolute inset-0 w-full h-full pointer-events-none"
      >
        {/* 1. LIGHT MODE BANNER */}
        <motion.div
          initial={false}
          animate={{
            opacity: !isDark ? 1 : 0,
            scale: !isDark ? 1 : 1.04,
          }}
          transition={{ duration: 0.95, ease: [0.16, 1, 0.3, 1] }}
          className="absolute inset-0 w-full h-full"
        >
          <picture className="block w-full h-full">
            {resolvedLightMobileSrc && (
              <source media="(max-width: 767px)" srcSet={resolvedLightMobileSrc} />
            )}
            <img
              src={resolvedLightDesktopSrc}
              onError={() => {
                setLightFallbackStep((prev) => (prev < 3 ? prev + 1 : prev));
              }}
              alt="DAYLIGHT Summer 2026 Campaign"
              className={`w-full h-full object-cover ${lightFocalClass} filter brightness-[0.94] contrast-[1.04]`}
              referrerPolicy="no-referrer"
            />
          </picture>

          {/* Warm Desert Sunlit Vignette to keep text ultra-crisp */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/30" />
        </motion.div>

        {/* 2. DARK MODE BANNER */}
        <motion.div
          initial={false}
          animate={{
            opacity: isDark ? 1 : 0,
            scale: isDark ? 1 : 1.04,
          }}
          transition={{ duration: 0.95, ease: [0.16, 1, 0.3, 1] }}
          className="absolute inset-0 w-full h-full"
        >
          <picture className="block w-full h-full">
            {resolvedDarkMobileSrc && (
              <source media="(max-width: 767px)" srcSet={resolvedDarkMobileSrc} />
            )}
            <img
              src={resolvedDarkDesktopSrc}
              onError={() => {
                if (!darkCustomFailed && customDarkDesktop) {
                  setDarkCustomFailed(true);
                }
              }}
              alt="DAYLIGHT Noir Midnight Collection"
              className={`w-full h-full object-cover ${darkFocalClass} filter brightness-[0.78] contrast-105`}
              referrerPolicy="no-referrer"
            />
          </picture>

          {/* Deep Noir Vignette */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/45 to-black/45" />
        </motion.div>
      </motion.div>

      {/* Floating Theme Synchronization Pill (Top Right) */}
      <div className="absolute top-24 right-4 sm:top-28 sm:right-10 z-20">
        <button
          type="button"
          onClick={toggleTheme}
          className={`group flex items-center gap-2 px-3.5 py-1.5 rounded-full border text-[10px] tracking-[0.24em] uppercase font-mono transition-all duration-500 cursor-pointer backdrop-blur-md shadow-xs ${
            isDark
              ? "bg-black/60 border-white/20 text-white/80 hover:border-white/50 hover:text-white"
              : "bg-white/85 border-[#C5A880]/40 text-[#8C6D3B] hover:border-[#C5A880] hover:text-[#5C4520]"
          }`}
          title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
        >
          {isDark ? (
            <>
              <Moon className="w-3 h-3 text-indigo-300 group-hover:-rotate-12 transition-transform" />
              <span>NOIR MODE</span>
            </>
          ) : (
            <>
              <Sun className="w-3 h-3 text-amber-500 group-hover:rotate-45 transition-transform" />
              <span>DAYLIGHT MODE</span>
            </>
          )}
          <span className="w-1 h-1 rounded-full bg-current opacity-60" />
        </button>
      </div>

      {/* Hero Editorial Subtext & Actions (Upper/Middle Section) */}
      <motion.div
        style={{ y: contentY, opacity: contentOpacity }}
        variants={heroContainerVariants}
        initial="hidden"
        animate="show"
        className="relative z-10 w-full max-w-7xl mx-auto px-6 sm:px-12 text-center text-white flex flex-col items-center my-auto pt-6 sm:pt-10"
      >
        {/* Capsule Subtitle */}
        <motion.div variants={heroItemVariants} className="mb-2.5">
          <span className="inline-block font-sans text-[10px] sm:text-[11px] tracking-[0.35em] font-medium uppercase text-white/90 border border-white/25 px-4 py-1.5 backdrop-blur-md bg-black/20">
            {isDark
              ? "SUMMER 2026 READY-TO-WEAR • NOIR ATELIER"
              : "SUMMER 2026 READY-TO-WEAR • EXCLUSIVE COLLECTION"}
          </span>
        </motion.div>

        {/* Headline */}
        <motion.h2
          variants={heroItemVariants}
          className="font-display text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-normal tracking-[0.18em] text-white uppercase max-w-4xl my-1.5 drop-shadow-md"
        >
          THE NEW SILHOUETTES
        </motion.h2>

        {/* Minimalist Subtext */}
        <motion.p
          variants={heroItemVariants}
          className="font-serif italic text-sm sm:text-base md:text-lg text-white/85 max-w-xl mt-1.5 font-light tracking-wide leading-relaxed drop-shadow-sm"
        >
          {isDark
            ? "An ode to midnight tailoring, shadow play, and raw couture expression."
            : "An ode to architectural streetwear, oversized comfort, and radiant individuality."}
        </motion.p>

        {/* Call-to-Action Buttons */}
        <motion.div
          variants={heroItemVariants}
          className="flex flex-col sm:flex-row items-center gap-3 sm:gap-4 mt-6 sm:mt-8 w-full sm:w-auto"
        >
          <Link
            to="/shop/listing"
            onClick={() => {
              sessionStorage.removeItem("filters");
              sessionStorage.setItem("filters", JSON.stringify({}));
              window.scrollTo({ top: 0, left: 0, behavior: "instant" });
            }}
            className="w-full sm:w-auto px-8 py-3.5 bg-white text-[#111111] hover:bg-[#F5F5F5] font-sans text-xs uppercase tracking-[0.25em] font-semibold transition-all duration-300 shadow-lg text-center cursor-pointer hover:shadow-2xl"
          >
            DISCOVER THE COLLECTION
          </Link>

          <button
            onClick={() => {
              const el = document.getElementById("lookbook");
              if (el) el.scrollIntoView({ behavior: "smooth" });
            }}
            className="w-full sm:w-auto px-8 py-3.5 bg-black/35 backdrop-blur-md border border-white/80 text-white hover:bg-white hover:text-[#111111] font-sans text-xs uppercase tracking-[0.25em] font-medium transition-all duration-300 text-center cursor-pointer"
          >
            VIEW LOOKBOOK
          </button>
        </motion.div>
      </motion.div>

      {/* BRAND NAME AT BOTTOM OF BANNER */}
      <div className="relative z-10 w-full flex flex-col items-center justify-center px-4 mt-auto pt-6 sm:pt-10 pb-5 sm:pb-8 pointer-events-none select-none">
        <motion.div
          style={{
            y: brandY,
            scale: brandScale,
            opacity: brandOpacity,
          }}
          className="flex flex-col items-center will-change-transform"
        >
          <h1 className="font-literature text-4xl xs:text-5xl sm:text-6xl md:text-7xl lg:text-8xl text-white font-medium tracking-[0.25em] sm:tracking-[0.32em] md:tracking-[0.38em] uppercase leading-none drop-shadow-[0_8px_32px_rgba(0,0,0,0.7)] text-center">
            DAYLIGHT
          </h1>

          <motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ delay: 0.4, duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
            className="w-16 sm:w-24 h-[1.5px] bg-white/60 mt-3 sm:mt-4 rounded-full shadow-xs"
          />

          <div className="mt-3.5 flex items-center gap-1.5 text-white/70 font-sans text-[9px] sm:text-[10px] tracking-[0.25em] uppercase">
            <span>SCROLL TO EXPLORE</span>
            <ChevronDown className="w-3 h-3 animate-bounce text-white/70" />
          </div>
        </motion.div>
      </div>
    </div>
  );
}
