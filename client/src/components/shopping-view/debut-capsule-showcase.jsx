import React, { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  ShoppingBag,
  Eye,
  ChevronLeft,
  ChevronRight,
  QrCode,
  ArrowUpRight,
} from "lucide-react";
import { categoryOptionsMap } from "@/config";
import { cn } from "@/lib/utils";

function extractProductImages(product) {
  let imgs = [];
  if (Array.isArray(product?.images) && product.images.length > 0) {
    imgs = product.images
      .map((img) => (typeof img === "string" ? img : img?.url))
      .filter(Boolean);
  } else if (Array.isArray(product?.image) && product.image.length > 0) {
    imgs = product.image
      .map((img) => (typeof img === "string" ? img : img?.url))
      .filter(Boolean);
  } else if (typeof product?.image === "string" && product.image) {
    imgs = [product.image];
  } else if (product?.image?.url) {
    imgs = [product.image.url];
  }
  return imgs;
}

function getCategoryLabel(product) {
  const cats =
    Array.isArray(product?.categories) && product.categories.length > 0
      ? product.categories
      : Array.isArray(product?.category) && product.category.length > 0
      ? product.category
      : typeof product?.category === "string" && product.category
      ? product.category
          .split(",")
          .map((c) => c.trim())
          .filter(Boolean)
      : ["Ready-to-Wear"];

  return cats.map((c) => categoryOptionsMap[c] || c).join(" · ");
}

const slideVariants = {
  enter: (direction) => ({
    x: direction > 0 ? 50 : -50,
    opacity: 0,
  }),
  center: {
    x: 0,
    opacity: 1,
  },
  exit: (direction) => ({
    x: direction > 0 ? -50 : 50,
    opacity: 0,
  }),
};

function CapsuleArticleCard({
  product,
  index,
  totalCount,
  variant = "diptych",
  handleGetProductDetails,
  handleAddtoCart,
}) {
  const navigate = useNavigate();
  const images = extractProductImages(product);
  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [slideDirection, setSlideDirection] = useState(1);
  const [imgFailed, setImgFailed] = useState(false);

  const touchStartX = useRef(0);
  const touchEndX = useRef(0);
  const swipedRef = useRef(false);

  const availableSizes =
    Array.isArray(product?.sizes) && product.sizes.length > 0
      ? product.sizes
      : ["XS", "S", "M", "L", "XL"];
  const [selectedSize, setSelectedSize] = useState(
    availableSizes.includes("M") ? "M" : availableSizes[0] || "M"
  );

  const productId = product?._id || product?.id;
  const fixedId = product?.productCode || product?.fixedProductId || "";
  const activeImage = images[activeImgIdx] || images[0] || "";
  const categoryLabel = getCategoryLabel(product);
  const articleNumber = String(index + 1).padStart(2, "0");
  const totalNumber = String(totalCount).padStart(2, "0");

  const hasSale =
    Number(product?.salePrice) > 0 &&
    Number(product?.salePrice) < Number(product?.price);
  const displayPrice = hasSale ? product.salePrice : product?.price;

  const isSoldOut = product?.totalStock === 0 && !product?.isPreOrder;
  const availabilityLabel = product?.isPreOrder
    ? `Pre-Order${product?.preOrderReleaseDate ? ` · Ships ${product.preOrderReleaseDate}` : ""}`
    : isSoldOut
    ? "Sold Out"
    : product?.totalStock < 10
    ? `Limited Run · ${product.totalStock} remaining`
    : "Available Now";

  const handlePrev = (e) => {
    e?.stopPropagation();
    if (images.length <= 1) return;
    setImgFailed(false);
    setSlideDirection(-1);
    setActiveImgIdx((prev) => (prev === 0 ? images.length - 1 : prev - 1));
  };

  const handleNext = (e) => {
    e?.stopPropagation();
    if (images.length <= 1) return;
    setImgFailed(false);
    setSlideDirection(1);
    setActiveImgIdx((prev) => (prev === images.length - 1 ? 0 : prev + 1));
  };

  const handleOpenDetails = () => {
    if (swipedRef.current) {
      swipedRef.current = false;
      return;
    }
    if (handleGetProductDetails && productId) {
      handleGetProductDetails(productId);
    } else if (productId) {
      navigate(`/product/${productId}`);
    }
  };

  const handleOpenRunway = (e) => {
    e?.stopPropagation();
    const target = fixedId || productId;
    if (target) {
      navigate(`/experience/${target}`);
    }
  };

  const handleTouchStart = (e) => {
    if (e.touches?.length) {
      touchStartX.current = e.touches[0].clientX;
      touchEndX.current = e.touches[0].clientX;
      swipedRef.current = false;
    }
  };

  const handleTouchMove = (e) => {
    if (e.touches?.length) {
      touchEndX.current = e.touches[0].clientX;
    }
  };

  const handleTouchEnd = () => {
    const delta = touchStartX.current - touchEndX.current;
    if (Math.abs(delta) > 36 && images.length > 1) {
      swipedRef.current = true;
      if (delta > 0) handleNext();
      else handlePrev();
      setTimeout(() => {
        swipedRef.current = false;
      }, 300);
    }
  };

  /* --------------------------------------------------------------------------
   * VARIANT B: ALTERNATING FULL-WIDTH EDITORIAL SPLIT (Products / Archive Page)
   * ------------------------------------------------------------------------ */
  if (variant === "editorial-split") {
    const reverseOrder = index % 2 === 1;

    return (
      <article
        className={cn(
          "grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch py-10 lg:py-14",
          index > 0 && "border-t border-[#E5E5E5] dark:border-[#27272A]"
        )}
      >
        {/* MEDIA GALLERY COLUMN (7 COLS) */}
        <div
          className={cn(
            "lg:col-span-7 flex flex-col gap-3",
            reverseOrder && "lg:order-2"
          )}
        >
          <div
            onClick={handleOpenDetails}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            className="group relative w-full aspect-[4/5] sm:aspect-[4/4.5] lg:aspect-[5/5.6] bg-[#F5F4F0] dark:bg-[#161619] border border-[#E5E5E5] dark:border-[#27272A] overflow-hidden cursor-pointer select-none"
          >
            {activeImage && !imgFailed ? (
              <AnimatePresence custom={slideDirection} mode="wait">
                <motion.div
                  key={activeImgIdx}
                  custom={slideDirection}
                  variants={slideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute inset-0 w-full h-full"
                >
                  <img
                    src={activeImage}
                    alt={`${product?.title || "DAYLIGHT Article"} — View ${activeImgIdx + 1}`}
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed(true)}
                    className="w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                  />
                </motion.div>
              </AnimatePresence>
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#F3F2EE] to-[#E8E6DF] dark:from-[#1A1A1E] dark:to-[#111114]">
                <span className="font-literature text-2xl tracking-[0.25em] uppercase text-[#111111] dark:text-[#EDEDED]">
                  DAYLIGHT
                </span>
                <span className="mt-2 text-xs text-[#666666] dark:text-[#A1A1AA]">
                  {product?.title}
                </span>
              </div>
            )}

            {/* Subtle Top Photo Counter & Edition Marker (unboxed scrim) */}
            <div className="absolute top-4 left-4 right-4 flex items-center justify-between pointer-events-none">
              <span className="px-2.5 py-1 bg-white/90 dark:bg-black/80 backdrop-blur-xs text-[11px] font-mono tabular-nums tracking-[0.18em] uppercase text-[#111111] dark:text-[#EDEDED]">
                Article {articleNumber} / {totalNumber}
              </span>
              {images.length > 1 && (
                <span className="px-2.5 py-1 bg-black/70 backdrop-blur-xs text-[11px] font-mono tabular-nums tracking-widest text-white">
                  {String(activeImgIdx + 1).padStart(2, "0")} /{" "}
                  {String(images.length).padStart(2, "0")}
                </span>
              )}
            </div>

            {/* Carousel Controls */}
            {images.length > 1 && (
              <div className="absolute inset-y-0 inset-x-3 flex items-center justify-between pointer-events-none">
                <button
                  type="button"
                  onClick={handlePrev}
                  aria-label="Previous angle"
                  className="w-10 h-10 bg-white/90 dark:bg-black/80 hover:bg-[#111111] hover:text-white dark:hover:bg-white dark:hover:text-black text-[#111111] dark:text-white border border-[#E5E5E5] dark:border-[#27272A] flex items-center justify-center pointer-events-auto transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  aria-label="Next angle"
                  className="w-10 h-10 bg-white/90 dark:bg-black/80 hover:bg-[#111111] hover:text-white dark:hover:bg-white dark:hover:text-black text-[#111111] dark:text-white border border-[#E5E5E5] dark:border-[#27272A] flex items-center justify-center pointer-events-auto transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* Interactive Angle Thumbnail Strip */}
          {images.length > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
              {images.slice(0, 6).map((imgUrl, idx) => (
                <button
                  key={`${productId}-thumb-${idx}`}
                  type="button"
                  onClick={() => {
                    setImgFailed(false);
                    setSlideDirection(idx > activeImgIdx ? 1 : -1);
                    setActiveImgIdx(idx);
                  }}
                  aria-label={`View photo ${idx + 1} of ${product?.title}`}
                  className={cn(
                    "relative w-16 h-20 sm:w-20 sm:h-24 shrink-0 overflow-hidden border transition-all cursor-pointer bg-[#F5F4F0] dark:bg-[#18181B]",
                    activeImgIdx === idx
                      ? "border-[#111111] dark:border-white opacity-100"
                      : "border-[#E5E5E5] dark:border-[#27272A] opacity-60 hover:opacity-100"
                  )}
                >
                  <img
                    src={imgUrl}
                    alt={`${product?.title} angle ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-center"
                    loading="lazy"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* SPECIFICATION & PURCHASE COLUMN (5 COLS) */}
        <div
          className={cn(
            "lg:col-span-5 flex flex-col justify-between space-y-6 lg:py-2",
            reverseOrder && "lg:order-1"
          )}
        >
          <div className="space-y-5">
            {/* Quiet Unboxed Editorial Metadata */}
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#666666] dark:text-[#A1A1AA] font-sans">
              <span className="uppercase tracking-[0.18em] text-[#111111] dark:text-[#EDEDED] font-medium">
                {categoryLabel}
              </span>
              {fixedId && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums tracking-wider">
                    ID {fixedId}
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>{availabilityLabel}</span>
            </div>

            {/* Title & Tabular Price */}
            <div className="space-y-2.5">
              <h2
                onClick={handleOpenDetails}
                className="font-display text-2xl sm:text-3xl lg:text-4xl text-[#111111] dark:text-[#EDEDED] font-normal tracking-[0.06em] uppercase leading-tight cursor-pointer hover:opacity-75 transition-opacity [text-wrap:balance]"
              >
                {product?.title}
              </h2>

              <div className="flex items-baseline gap-3 font-mono tabular-nums">
                <span className="text-xl sm:text-2xl font-medium text-[#111111] dark:text-[#EDEDED]">
                  ₹{displayPrice}
                </span>
                {hasSale && (
                  <span className="text-sm text-[#888888] dark:text-[#71717A] line-through">
                    ₹{product?.price}
                  </span>
                )}
              </div>
            </div>

            {/* Garment Narrative */}
            <p className="text-sm sm:text-[15px] text-[#555555] dark:text-[#A1A1AA] leading-relaxed font-sans max-w-prose">
              {product?.description ||
                "Cut in small numbered batches for our inaugural capsule. Tailored for balanced drape, structural longevity, and effortless everyday poise."}
            </p>

            {/* Hairline Garment Specifications */}
            <div className="grid grid-cols-2 gap-x-6 gap-y-4 py-5 border-y border-[#E5E5E5] dark:border-[#27272A] text-xs">
              <div>
                <span className="block text-[11px] uppercase tracking-[0.16em] text-[#767676] dark:text-[#A1A1AA] mb-1">
                  Textile & Weight
                </span>
                <span className="text-[#111111] dark:text-[#EDEDED] font-medium">
                  {product?.fabricNotes || "100% GOTS Pure Cotton · 380 GSM"}
                </span>
              </div>
              <div>
                <span className="block text-[11px] uppercase tracking-[0.16em] text-[#767676] dark:text-[#A1A1AA] mb-1">
                  Model & Fit
                </span>
                <span className="text-[#111111] dark:text-[#EDEDED] font-medium">
                  {product?.modelHeight || '182 cm (5\'11.5")'} · Size{" "}
                  {product?.modelWearingSize || "M"}
                </span>
              </div>
              <div>
                <span className="block text-[11px] uppercase tracking-[0.16em] text-[#767676] dark:text-[#A1A1AA] mb-1">
                  Edition
                </span>
                <span className="text-[#111111] dark:text-[#EDEDED] font-medium">
                  Drop 01 · Inaugural Capsule
                </span>
              </div>
              <div>
                <span className="block text-[11px] uppercase tracking-[0.16em] text-[#767676] dark:text-[#A1A1AA] mb-1">
                  Packaging QR
                </span>
                <span className="text-[#111111] dark:text-[#EDEDED] font-medium">
                  Runway Video & Beat Included
                </span>
              </div>
            </div>

            {/* Interactive Size Selector */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="uppercase tracking-[0.18em] text-[#666666] dark:text-[#A1A1AA]">
                  Select Size
                </span>
                <span className="font-mono text-[#111111] dark:text-[#EDEDED] font-medium">
                  Selected: {selectedSize}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {availableSizes.map((sizeOpt) => (
                  <button
                    key={sizeOpt}
                    type="button"
                    onClick={() => setSelectedSize(sizeOpt)}
                    className={cn(
                      "min-w-[46px] min-h-[42px] px-3 font-mono text-xs font-medium border transition-colors cursor-pointer",
                      selectedSize === sizeOpt
                        ? "bg-[#111111] dark:bg-white text-white dark:text-black border-[#111111] dark:border-white"
                        : "bg-white dark:bg-[#18181B] text-[#111111] dark:text-[#EDEDED] border-[#DCDCDC] dark:border-[#2E2E32] hover:border-[#111111] dark:hover:border-white"
                    )}
                  >
                    {sizeOpt}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Contiguous Purchase Actions */}
          <div className="space-y-3 pt-2">
            {isSoldOut ? (
              <button
                type="button"
                disabled
                className="w-full min-h-[48px] bg-[#F2F2F2] dark:bg-[#1C1C1F] text-[#888888] font-sans text-xs uppercase tracking-[0.2em] cursor-not-allowed"
              >
                Currently Unavailable
              </button>
            ) : (
              <button
                type="button"
                onClick={() =>
                  handleAddtoCart &&
                  handleAddtoCart(productId, product?.totalStock, selectedSize)
                }
                className="w-full min-h-[48px] px-6 bg-[#111111] dark:bg-white hover:bg-[#262626] dark:hover:bg-neutral-200 text-white dark:text-black font-sans text-xs uppercase tracking-[0.22em] font-medium transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>
                  {product?.isPreOrder
                    ? `Pre-Order Size ${selectedSize}`
                    : `Add Size ${selectedSize} to Bag`}
                </span>
              </button>
            )}

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleOpenDetails}
                className="min-h-[44px] px-4 border border-[#111111] dark:border-[#3F3F46] text-[#111111] dark:text-[#EDEDED] hover:bg-[#111111] hover:text-white dark:hover:bg-white dark:hover:text-black font-sans text-[11px] uppercase tracking-[0.18em] transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Full Details</span>
              </button>

              <button
                type="button"
                onClick={handleOpenRunway}
                className="min-h-[44px] px-4 border border-[#DCDCDC] dark:border-[#2E2E32] bg-[#FAF9F6] dark:bg-[#18181B] text-[#111111] dark:text-[#EDEDED] hover:border-[#111111] dark:hover:border-white font-sans text-[11px] uppercase tracking-[0.18em] transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>Runway Video</span>
              </button>
            </div>
          </div>
        </div>
      </article>
    );
  }

  /* --------------------------------------------------------------------------
   * VARIANT A: FLAGSHIP 2-COLUMN DIPTYCH (Home Page & 2-Up Gallery Mode)
   * ------------------------------------------------------------------------ */
  return (
    <article className="group w-full bg-white dark:bg-[#121214] border border-[#E5E5E5] dark:border-[#27272A] hover:border-[#111111] dark:hover:border-white transition-colors duration-300 flex flex-col justify-between">
      <div>
        {/* Monumental Portrait Media Frame */}
        <div
          onClick={handleOpenDetails}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onMouseEnter={() => {
            if (images.length > 1 && activeImgIdx === 0) {
              setSlideDirection(1);
              setActiveImgIdx(1);
            }
          }}
          onMouseLeave={() => {
            if (activeImgIdx !== 0) {
              setSlideDirection(-1);
              setActiveImgIdx(0);
            }
          }}
          className="relative w-full aspect-[4/5] bg-[#F5F4F0] dark:bg-[#18181B] overflow-hidden cursor-pointer select-none"
        >
          {activeImage && !imgFailed ? (
            <AnimatePresence custom={slideDirection} mode="wait">
              <motion.div
                key={activeImgIdx}
                custom={slideDirection}
                variants={slideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
                className="absolute inset-0 w-full h-full"
              >
                <img
                  src={activeImage}
                  alt={product?.title || "DAYLIGHT Article"}
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                />
              </motion.div>
            </AnimatePresence>
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center">
              <span className="font-literature text-2xl tracking-[0.25em] uppercase text-[#111111] dark:text-[#EDEDED]">
                DAYLIGHT
              </span>
              <span className="mt-2 text-xs text-[#666666] dark:text-[#A1A1AA]">
                {product?.title}
              </span>
            </div>
          )}

          {/* Top Bar inside Media: Editorial Article Index + Photo Counter */}
          <div className="absolute top-4 left-4 right-4 flex items-center justify-between pointer-events-none z-10">
            <span className="px-3 py-1 bg-white/90 dark:bg-black/80 backdrop-blur-xs text-[11px] font-mono tabular-nums uppercase tracking-[0.2em] text-[#111111] dark:text-white">
              Article {articleNumber}
            </span>
            {images.length > 1 && (
              <span className="px-2.5 py-1 bg-black/65 backdrop-blur-xs text-[10px] font-mono tabular-nums tracking-widest text-white">
                {String(activeImgIdx + 1).padStart(2, "0")} /{" "}
                {String(images.length).padStart(2, "0")}
              </span>
            )}
          </div>

          {/* Hover Arrows */}
          {images.length > 1 && (
            <div className="absolute inset-y-0 inset-x-3 flex items-center justify-between pointer-events-none z-10">
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous photo"
                className="w-9 h-9 bg-white/90 dark:bg-black/80 hover:bg-[#111111] hover:text-white dark:hover:bg-white dark:hover:text-black text-[#111111] dark:text-white flex items-center justify-center pointer-events-auto opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Next photo"
                className="w-9 h-9 bg-white/90 dark:bg-black/80 hover:bg-[#111111] hover:text-white dark:hover:bg-white dark:hover:text-black text-[#111111] dark:text-white flex items-center justify-center pointer-events-auto opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Subtle Bottom Image Indicator Bars */}
          {images.length > 1 && (
            <div className="absolute bottom-3 inset-x-4 flex items-center gap-1.5 z-10">
              {images.slice(0, 6).map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  aria-label={`Show image ${idx + 1}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setImgFailed(false);
                    setSlideDirection(idx > activeImgIdx ? 1 : -1);
                    setActiveImgIdx(idx);
                  }}
                  className={cn(
                    "h-0.5 flex-1 transition-all cursor-pointer",
                    activeImgIdx === idx
                      ? "bg-white"
                      : "bg-white/40 hover:bg-white/75"
                  )}
                />
              ))}
            </div>
          )}
        </div>

        {/* Generous Editorial Details */}
        <div className="p-6 sm:p-8 space-y-5">
          {/* Unboxed Metadata Row */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#666666] dark:text-[#A1A1AA]">
            <div className="flex items-center gap-2">
              <span className="uppercase tracking-[0.18em]">{categoryLabel}</span>
              {fixedId && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{fixedId}</span>
                </>
              )}
            </div>
            <span className="text-[11px] uppercase tracking-[0.14em] text-[#767676] dark:text-[#A1A1AA]">
              {availabilityLabel}
            </span>
          </div>

          {/* Title & Price Row */}
          <div className="flex items-baseline justify-between gap-4">
            <h3
              onClick={handleOpenDetails}
              className="font-display text-xl sm:text-2xl uppercase tracking-[0.08em] text-[#111111] dark:text-[#EDEDED] font-normal cursor-pointer hover:opacity-75 transition-opacity [text-wrap:balance]"
            >
              {product?.title}
            </h3>

            <div className="flex items-baseline gap-2 font-mono tabular-nums shrink-0">
              {hasSale && (
                <span className="text-xs text-[#999999] dark:text-[#71717A] line-through">
                  ₹{product?.price}
                </span>
              )}
              <span className="text-lg sm:text-xl font-medium text-[#111111] dark:text-[#EDEDED]">
                ₹{displayPrice}
              </span>
            </div>
          </div>

          {/* Garment Story & Textile Note */}
          <div className="space-y-2">
            <p className="text-sm text-[#555555] dark:text-[#A1A1AA] leading-relaxed line-clamp-2 font-sans">
              {product?.description ||
                "Tailored in limited debut quantities with archival attention to cut, drape, and natural fabric weight."}
            </p>
            <p className="text-xs text-[#767676] dark:text-[#8E8E93] font-sans">
              {product?.fabricNotes || "100% GOTS Pure Cotton · 380 GSM"}
              <span className="mx-2" aria-hidden="true">·</span>
              Model {product?.modelHeight || '182 cm'} wearing {product?.modelWearingSize || "M"}
            </p>
          </div>

          {/* Size Selector */}
          <div className="pt-3 border-t border-[#EFEFEF] dark:border-[#232327] flex flex-wrap items-center justify-between gap-3">
            <span className="text-[11px] uppercase tracking-[0.18em] text-[#767676] dark:text-[#A1A1AA]">
              Size
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {availableSizes.map((sizeOpt) => (
                <button
                  key={sizeOpt}
                  type="button"
                  onClick={() => setSelectedSize(sizeOpt)}
                  className={cn(
                    "min-w-[40px] min-h-[38px] px-2.5 font-mono text-xs font-medium border transition-colors cursor-pointer",
                    selectedSize === sizeOpt
                      ? "bg-[#111111] dark:bg-white text-white dark:text-black border-[#111111] dark:border-white"
                      : "bg-white dark:bg-[#18181B] text-[#111111] dark:text-[#EDEDED] border-[#E0E0E0] dark:border-[#2E2E32] hover:border-[#111111] dark:hover:border-white"
                  )}
                >
                  {sizeOpt}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Contiguous Action Footer */}
      <div className="px-6 sm:px-8 pb-6 sm:pb-8 pt-0 space-y-2.5">
        {isSoldOut ? (
          <button
            type="button"
            disabled
            className="w-full min-h-[46px] bg-[#F2F2F2] dark:bg-[#1C1C1F] text-[#888888] font-sans text-xs uppercase tracking-[0.2em] cursor-not-allowed"
          >
            Currently Unavailable
          </button>
        ) : (
          <button
            type="button"
            onClick={() =>
              handleAddtoCart &&
              handleAddtoCart(productId, product?.totalStock, selectedSize)
            }
            className="w-full min-h-[46px] px-6 bg-[#111111] dark:bg-white hover:bg-[#262626] dark:hover:bg-neutral-200 text-white dark:text-black font-sans text-xs uppercase tracking-[0.22em] font-medium transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>
              {product?.isPreOrder
                ? `Pre-Order Size ${selectedSize}`
                : `Add Size ${selectedSize} to Bag`}
            </span>
          </button>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleOpenDetails}
            className="min-h-[40px] px-3 border border-[#E0E0E0] dark:border-[#2E2E32] hover:border-[#111111] dark:hover:border-white text-[#111111] dark:text-[#EDEDED] font-sans text-[11px] uppercase tracking-[0.16em] transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Inspect Piece</span>
          </button>
          <button
            type="button"
            onClick={handleOpenRunway}
            className="min-h-[40px] px-3 border border-[#E0E0E0] dark:border-[#2E2E32] hover:border-[#111111] dark:hover:border-white text-[#111111] dark:text-[#EDEDED] font-sans text-[11px] uppercase tracking-[0.16em] transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>Runway Video</span>
            <ArrowUpRight className="w-3 h-3" />
          </button>
        </div>
      </div>
    </article>
  );
}

export default function DebutCapsuleShowcase({
  products = [],
  variant = "diptych",
  handleGetProductDetails,
  handleAddtoCart,
}) {
  if (!Array.isArray(products) || products.length === 0) return null;

  if (variant === "editorial-split") {
    return (
      <div className="w-full">
        {products.map((productItem, idx) => (
          <CapsuleArticleCard
            key={`${productItem?._id || productItem?.id || "capsule"}-${idx}`}
            product={productItem}
            index={idx}
            totalCount={products.length}
            variant="editorial-split"
            handleGetProductDetails={handleGetProductDetails}
            handleAddtoCart={handleAddtoCart}
          />
        ))}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "grid gap-8 lg:gap-12 items-stretch",
        products.length === 1
          ? "grid-cols-1 max-w-2xl mx-auto"
          : "grid-cols-1 lg:grid-cols-2"
      )}
    >
      {products.map((productItem, idx) => (
        <CapsuleArticleCard
          key={`${productItem?._id || productItem?.id || "diptych"}-${idx}`}
          product={productItem}
          index={idx}
          totalCount={products.length}
          variant="diptych"
          handleGetProductDetails={handleGetProductDetails}
          handleAddtoCart={handleAddtoCart}
        />
      ))}
    </div>
  );
}
