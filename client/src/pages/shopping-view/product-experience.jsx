import React, { useEffect, useState, useCallback, useRef } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import axios from "axios";
import {
  ShoppingBag,
  ArrowLeft,
  Bookmark,
  ChevronRight,
  Disc3,
  AlertCircle,
  Check,
} from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { addToCart, fetchCartItems } from "@/store/shop/cart-slice";
import { useWishlist } from "@/contexts/wishlist-context";
import { ThemeToggle } from "@/components/theme-toggle";
import RunwayModelVideoPlayer from "@/components/shopping-view/runway-model-video-player";
import RunwayAudioVisualizer from "@/components/shopping-view/runway-audio-visualizer";

const API_URL = import.meta.env.VITE_API_URL || "";

export default function ProductExperiencePage() {
  const { productId } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { toast } = useToast();
  const { user } = useSelector((state) => state.auth);
  const { cartItems } = useSelector((state) => state.shopCart);
  const { addItem, isInWishlist, removeItem } = useWishlist();

  const detailsRef = useRef(null);

  const [product, setProduct] = useState(null);
  const [relatedProducts, setRelatedProducts] = useState([]);
  const [notFound, setNotFound] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedSize, setSelectedSize] = useState("M");
  const [isAddingToCart, setIsAddingToCart] = useState(false);
  const [isBeatPlaying, setIsBeatPlaying] = useState(false);
  const [isBeatMuted, setIsBeatMuted] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [audioRetryTick, setAudioRetryTick] = useState(0);
  const [isBeatPulse, setIsBeatPulse] = useState(false);
  const [isScrolledPastHero, setIsScrolledPastHero] = useState(false);

  // Track scroll position to transition header from cinema overlay to Alabaster/Graphite bar
  useEffect(() => {
    const handleScroll = () => {
      setIsScrolledPastHero(window.scrollY > window.innerHeight * 0.72);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Fetch canonical product data by Fixed Product ID (or Mongo _id) and auto-start beat immediately
  useEffect(() => {
    let isMounted = true;

    async function loadData() {
      setIsLoading(true);
      setNotFound(false);
      setAutoplayBlocked(false);

      try {
        if (productId) {
          try {
            const expRes = await axios.get(
              `${API_URL}/api/shop/experience/${encodeURIComponent(productId)}`
            );
            if (expRes.data?.success && expRes.data?.data && isMounted) {
              const found = expRes.data.data;
              setProduct(found);
              setRelatedProducts(
                Array.isArray(expRes.data.related) ? expRes.data.related : []
              );
              if (Array.isArray(found.sizes) && found.sizes.length > 0) {
                setSelectedSize(found.sizes[0]);
              }
              const hasUploadedAudio = Boolean(
                String(found.runwayAudioUrl || "").trim()
              );
              setIsBeatPlaying(hasUploadedAudio);
              return;
            }
          } catch {
            // Fall through to catalog recovery
          }

          const listRes = await axios.get(`${API_URL}/api/shop/products/get`);
          const list = Array.isArray(listRes.data?.data) ? listRes.data.data : [];
          if (!isMounted) return;
          setRelatedProducts(list.slice(0, 6));
          setProduct(null);
          setNotFound(true);
        } else {
          const listRes = await axios.get(`${API_URL}/api/shop/products/get`);
          const list = Array.isArray(listRes.data?.data) ? listRes.data.data : [];
          if (!isMounted) return;
          if (list.length > 0) {
            setProduct(list[0]);
            setRelatedProducts(list.slice(1, 6));
            if (Array.isArray(list[0].sizes) && list[0].sizes.length > 0) {
              setSelectedSize(list[0].sizes[0]);
            }
            const hasUploadedFirst = Boolean(
              String(list[0].runwayAudioUrl || "").trim()
            );
            setIsBeatPlaying(hasUploadedFirst);
          } else {
            setProduct(null);
            setNotFound(true);
          }
        }
      } catch (err) {
        console.error("Experience loading error:", err);
        if (isMounted) {
          setNotFound(true);
        }
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    loadData();

    return () => {
      isMounted = false;
    };
  }, [productId]);

  // If browser autoplay policy suspended uploaded audio on a cold direct page load,
  // seamlessly resume the uploaded beat on the very first tap, click, or keypress anywhere.
  const handleUnblockAudio = useCallback(() => {
    const hasCustom = Boolean(String(product?.runwayAudioUrl || "").trim());
    if (!hasCustom) {
      setAutoplayBlocked(false);
      return;
    }
    setIsBeatMuted(false);
    setIsBeatPlaying(true);
    setAudioRetryTick((prev) => prev + 1);
  }, [product?.runwayAudioUrl]);

  useEffect(() => {
    if (!autoplayBlocked || !isBeatPlaying) return;

    const unlockOnGesture = () => {
      handleUnblockAudio();
    };

    window.addEventListener("pointerdown", unlockOnGesture, { once: true });
    window.addEventListener("keydown", unlockOnGesture, { once: true });

    return () => {
      window.removeEventListener("pointerdown", unlockOnGesture);
      window.removeEventListener("keydown", unlockOnGesture);
    };
  }, [autoplayBlocked, isBeatPlaying, handleUnblockAudio]);

  const handleBeatPulse = useCallback(() => {
    setIsBeatPulse(true);
    setTimeout(() => setIsBeatPulse(false), 120);
  }, []);

  const handleScrollToDetails = () => {
    detailsRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  // Add to Bag
  const handleAddToCart = () => {
    if (!product) return;
    setIsAddingToCart(true);

    const targetSize = selectedSize || product?.sizes?.[0] || "M";

    dispatch(
      addToCart({
        userId: user?.id,
        productId: product._id || product.id,
        quantity: 1,
        size: targetSize,
      })
    ).then((data) => {
      setIsAddingToCart(false);
      if (data?.payload?.success) {
        dispatch(fetchCartItems(user?.id));
        toast({
          title: "Added to Bag",
          description: `${product.title} (Size ${targetSize}) has been reserved.`,
        });
      } else {
        toast({
          title: "Added to Bag",
          description: `${product.title} (Size ${targetSize}) saved to bag.`,
        });
      }
    });
  };

  const isFavorited = product ? isInWishlist(product._id || product.id) : false;
  const handleToggleWishlist = () => {
    if (!product) return;
    const pId = product._id || product.id;
    if (isFavorited) {
      removeItem(pId, product.title);
    } else {
      addItem({
        id: pId,
        name: product.title,
        price: product.price || 0,
        image: product.image,
        category: product.category,
      });
    }
  };

  const fixedProductId =
    product?.productCode || product?.fixedProductId || product?._id || product?.id || "";
  const uniqueSerial =
    product?.qrSerial ||
    (fixedProductId
      ? `DAYLIGHT-ATELIER-${String(fixedProductId).toUpperCase()}`
      : "");
  const categoryDisplay =
    Array.isArray(product?.categories) && product.categories.length > 0
      ? product.categories.join(" · ")
      : product?.category || "Haute Couture";
  const fabricNotes =
    product?.fabricNotes || "100% GOTS Pure Cotton · 380 GSM";
  const totalCartCount =
    cartItems?.items?.reduce((sum, item) => sum + (item?.quantity || 1), 0) || 0;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F5F3EF] dark:bg-[#111214] text-[#141312] dark:text-[#F4F1EC] flex flex-col items-center justify-center p-6 select-none">
        <Disc3 className="w-9 h-9 text-[#9E2235] dark:text-[#E05263] animate-spin mb-4" />
        <h2 className="font-literature text-2xl tracking-[0.2em] font-normal">
          DAYLIGHT
        </h2>
        <p className="font-sans text-xs text-[#6A635A] dark:text-[#A1A1AA] mt-2">
          Preparing runway film and soundtrack...
        </p>
      </div>
    );
  }

  if (notFound || !product) {
    return (
      <div className="min-h-screen bg-[#F5F3EF] dark:bg-[#111214] text-[#141312] dark:text-[#F4F1EC] flex flex-col items-center justify-center p-6">
        <div className="max-w-lg w-full bg-[#FAF8F5] dark:bg-[#16171B] border border-[#DDD6CB] dark:border-[#2A2C33] p-8 text-center space-y-5">
          <AlertCircle className="w-9 h-9 text-[#9E2235] dark:text-[#E05263] mx-auto" />
          <div className="space-y-2">
            <p className="text-xs font-sans text-[#9E2235] dark:text-[#E05263] font-medium">
              Atelier Archive Notice
            </p>
            <h1 className="font-literature text-2xl tracking-wide font-normal">
              Garment Not Found
            </h1>
            <p className="text-sm text-[#57524A] dark:text-[#A1A1AA] font-sans leading-relaxed">
              We could not locate a listed DAYLIGHT garment matching Product ID{" "}
              <span className="font-mono font-semibold text-[#141312] dark:text-white">
                {productId || "UNKNOWN"}
              </span>
              . Select a collection piece below or return to the boutique.
            </p>
          </div>

          {relatedProducts.length > 0 && (
            <div className="pt-4 border-t border-[#E5DFD5] dark:border-[#26282E] space-y-2.5 text-left">
              <p className="text-xs font-sans text-[#6A635A] dark:text-[#A1A1AA]">
                Available runway pieces
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {relatedProducts.slice(0, 4).map((item) => {
                  const code = item.productCode || item.fixedProductId || item._id;
                  return (
                    <button
                      key={item._id || code}
                      type="button"
                      onClick={() => navigate(`/experience/${code}`)}
                      className="flex items-center justify-between gap-2 px-3 py-2.5 bg-[#F5F3EF] dark:bg-[#1D1F24] hover:border-[#9E2235] dark:hover:border-[#E05263] border border-[#DDD6CB] dark:border-[#2A2C33] text-left transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <span className="block font-mono text-[11px] text-[#9E2235] dark:text-[#E05263] font-semibold">
                          ID {code}
                        </span>
                        <span className="block text-xs text-[#141312] dark:text-[#F4F1EC] truncate">
                          {item.title}
                        </span>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#6A635A] dark:text-[#A1A1AA] shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => navigate("/shop/home")}
            className="w-full py-3 bg-[#9E2235] hover:bg-[#821B2B] dark:bg-[#C93B4B] dark:hover:bg-[#B2303F] text-white font-sans text-xs tracking-[0.14em] uppercase font-medium cursor-pointer transition-colors"
          >
            Return to Boutique
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F3EF] dark:bg-[#111214] text-[#141312] dark:text-[#F4F1EC] selection:bg-[#9E2235] selection:text-white transition-colors">
      {/* 1. FLOATING CINEMA / EDITORIAL NAVIGATION BAR (No QR Controls) */}
      <header
        className={`fixed top-0 left-0 right-0 z-40 px-4 sm:px-8 py-3.5 transition-all duration-300 ${
          isScrolledPastHero
            ? "bg-[#F5F3EF]/95 dark:bg-[#111214]/95 backdrop-blur-md border-b border-[#DDD6CB] dark:border-[#26282E] text-[#141312] dark:text-[#F4F1EC]"
            : "bg-gradient-to-b from-black/65 to-transparent text-white border-b border-white/10"
        }`}
      >
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => navigate("/shop/home")}
            className={`inline-flex items-center gap-2 text-xs sm:text-sm font-sans transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              isScrolledPastHero
                ? "text-[#4C4740] dark:text-[#C7C7CE] hover:text-[#141312] dark:hover:text-white"
                : "text-white/85 hover:text-white"
            }`}
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Back to Boutique</span>
          </button>

          <Link
            to="/shop/home"
            className="font-literature text-xl sm:text-2xl tracking-[0.24em] font-normal whitespace-nowrap shrink-0 hover:opacity-85 transition-opacity"
          >
            DAYLIGHT
          </Link>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <ThemeToggle
              className={
                isScrolledPastHero
                  ? "text-[#141312] dark:text-[#F4F1EC]"
                  : "text-white hover:text-white/80"
              }
            />

            <button
              type="button"
              onClick={() => navigate("/shop/checkout")}
              className={`relative p-2 transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                isScrolledPastHero
                  ? "text-[#141312] dark:text-[#F4F1EC] hover:text-[#9E2235] dark:hover:text-[#E05263]"
                  : "text-white hover:text-[#F09BA5]"
              }`}
              aria-label="Shopping Bag"
              title="Shopping Bag"
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="font-mono tabular-nums text-xs">
                ({totalCartCount})
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* 2. FULL-SCREEN MODEL RUNWAY FILM & SYNCHRONIZED BEAT HERO */}
      <RunwayModelVideoPlayer
        product={product}
        isBeatPulse={isBeatPulse}
        isBeatPlaying={isBeatPlaying}
        isBeatMuted={isBeatMuted}
        autoplayBlocked={autoplayBlocked}
        onToggleBeat={() => setIsBeatPlaying((prev) => !prev)}
        onToggleMute={() => setIsBeatMuted((prev) => !prev)}
        onUnblockAudio={handleUnblockAudio}
        onScrollToDetails={handleScrollToDetails}
      />

      {/* 3. EDITORIAL GARMENT DETAILS, SOUND STUDIO & PROVENANCE */}
      <main
        ref={detailsRef}
        className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12 py-14 sm:py-20 space-y-16 sm:space-y-24"
      >
        {/* Split: Garment Acquisition (Left) + Uploaded Runway Soundtrack (Right, if uploaded) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* LEFT: Contiguous Garment Acquisition Module */}
          <div
            className={`${
              String(product?.runwayAudioUrl || "").trim()
                ? "lg:col-span-7"
                : "lg:col-span-12"
            } space-y-6`}
          >
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums text-[#6A635A] dark:text-[#A1A1AA]">
                <span className="text-[#9E2235] dark:text-[#E05263] font-semibold">
                  ID {fixedProductId}
                </span>
                <span aria-hidden="true">·</span>
                <span>{product?.brand || "DAYLIGHT"}</span>
                <span aria-hidden="true">·</span>
                <span className="capitalize">{categoryDisplay}</span>
              </div>

              <h2
                className="font-literature text-3xl sm:text-4xl tracking-[0.03em] font-normal text-[#141312] dark:text-[#F4F1EC]"
                style={{ textWrap: "balance" }}
              >
                {product?.title}
              </h2>

              <div className="flex items-baseline gap-3 pt-1 font-mono tabular-nums">
                <span className="text-2xl sm:text-3xl font-medium text-[#141312] dark:text-[#F4F1EC]">
                  ₹{product?.salePrice > 0 ? product.salePrice : product?.price || 0}
                </span>
                {product?.salePrice > 0 && product.salePrice < product.price && (
                  <span className="text-base text-[#8A8277] dark:text-[#71717A] line-through">
                    ₹{product.price}
                  </span>
                )}
              </div>

              {product?.description && (
                <p className="text-sm sm:text-base font-sans text-[#4C4740] dark:text-[#B8B8C0] leading-relaxed max-w-2xl pt-2">
                  {product.description}
                </p>
              )}
            </div>

            {/* Size Selection */}
            {product?.sizes && product.sizes.length > 0 && (
              <div className="space-y-3 pt-6 border-t border-[#DDD6CB] dark:border-[#26282E]">
                <div className="flex items-center justify-between text-xs font-sans text-[#6A635A] dark:text-[#A1A1AA]">
                  <span>Select size</span>
                  <span className="font-mono font-semibold text-[#141312] dark:text-[#F4F1EC]">
                    {selectedSize}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {product.sizes.map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setSelectedSize(size)}
                      className={`h-11 min-w-[3.25rem] px-4 font-mono text-xs transition-colors cursor-pointer border ${
                        selectedSize === size
                          ? "bg-[#141312] dark:bg-[#F4F1EC] text-white dark:text-[#141312] border-[#141312] dark:border-[#F4F1EC] font-semibold"
                          : "bg-[#FAF8F5] dark:bg-[#16171B] border-[#DDD6CB] dark:border-[#2A2C33] text-[#141312] dark:text-[#F4F1EC] hover:border-[#9E2235] dark:hover:border-[#E05263]"
                      }`}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Primary Acquisition & Save Actions */}
            <div className="flex items-center gap-3 pt-2 max-w-lg">
              <button
                type="button"
                disabled={isAddingToCart}
                onClick={handleAddToCart}
                className="flex-1 h-12 px-6 bg-[#9E2235] hover:bg-[#821B2B] dark:bg-[#C93B4B] dark:hover:bg-[#B2303F] text-white font-sans text-sm tracking-[0.08em] font-medium transition-colors active:scale-[0.99] disabled:opacity-50 cursor-pointer inline-flex items-center justify-center gap-2.5"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>{isAddingToCart ? "Adding to Bag..." : "Add to Bag"}</span>
              </button>

              <button
                type="button"
                onClick={handleToggleWishlist}
                className={`h-12 w-12 border flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                  isFavorited
                    ? "bg-[#141312] dark:bg-[#F4F1EC] text-white dark:text-[#141312] border-[#141312] dark:border-[#F4F1EC]"
                    : "bg-[#FAF8F5] dark:bg-[#16171B] border-[#DDD6CB] dark:border-[#2A2C33] text-[#141312] dark:text-[#F4F1EC] hover:border-[#141312] dark:hover:border-white"
                }`}
                aria-label={isFavorited ? "Saved in Collection" : "Save Item"}
                title={isFavorited ? "Saved in Collection" : "Save Item"}
              >
                <Bookmark
                  className={`w-4 h-4 ${isFavorited ? "fill-current" : ""}`}
                />
              </button>
            </div>
          </div>

          {/* RIGHT: Uploaded Runway Soundtrack (Rendered only when an audio track is uploaded) */}
          {String(product?.runwayAudioUrl || "").trim() && (
            <div className="lg:col-span-5">
              <RunwayAudioVisualizer
                isBeatPlaying={isBeatPlaying}
                setIsBeatPlaying={setIsBeatPlaying}
                onAutoplayBlocked={setAutoplayBlocked}
                retryTick={audioRetryTick}
                isMutedExternal={isBeatMuted}
                onToggleMuteExternal={() => setIsBeatMuted((prev) => !prev)}
                customAudioUrl={product?.runwayAudioUrl || ""}
              />
            </div>
          )}
        </section>

        {/* 4. ATELIER PROVENANCE & FABRIC SPECIFICATIONS (Clean Architectural Layout, Zero QR) */}
        <section className="pt-12 border-t border-[#DDD6CB] dark:border-[#26282E]">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            <div className="lg:col-span-5 space-y-3">
              <p className="text-xs font-sans text-[#9E2235] dark:text-[#E05263] font-medium">
                Atelier Provenance
              </p>
              <h3 className="font-literature text-2xl sm:text-3xl tracking-[0.03em] font-normal text-[#141312] dark:text-[#F4F1EC]">
                Craftsmanship &amp; Archive Record
              </h3>
              <p className="text-sm text-[#57524A] dark:text-[#A1A1AA] font-sans leading-relaxed">
                Every DAYLIGHT garment carries a permanent Fixed Product ID linked
                directly to its atelier archive, textile composition, and
                dedicated model runway film.
              </p>
            </div>

            <div className="lg:col-span-7 divide-y divide-[#DDD6CB] dark:divide-[#26282E] border-y border-[#DDD6CB] dark:border-[#26282E] text-sm">
              <div className="flex items-center justify-between gap-4 py-3.5">
                <span className="text-[#6A635A] dark:text-[#A1A1AA] font-sans">
                  Fixed Product ID
                </span>
                <span className="font-mono tabular-nums font-semibold text-[#141312] dark:text-[#F4F1EC]">
                  {fixedProductId}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4 py-3.5">
                <span className="text-[#6A635A] dark:text-[#A1A1AA] font-sans">
                  Archive Serial
                </span>
                <span className="font-mono tabular-nums text-[#9E2235] dark:text-[#E05263] font-medium truncate">
                  {uniqueSerial}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4 py-3.5">
                <span className="text-[#6A635A] dark:text-[#A1A1AA] font-sans">
                  Collection Category
                </span>
                <span className="font-sans capitalize text-[#141312] dark:text-[#F4F1EC] truncate">
                  {categoryDisplay}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4 py-3.5">
                <span className="text-[#6A635A] dark:text-[#A1A1AA] font-sans">
                  Textile Composition
                </span>
                <span className="font-sans text-right text-[#141312] dark:text-[#F4F1EC] truncate">
                  {fabricNotes}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4 py-3.5">
                <span className="text-[#6A635A] dark:text-[#A1A1AA] font-sans">
                  Authenticity Status
                </span>
                <span className="inline-flex items-center gap-1.5 font-sans font-medium text-[#141312] dark:text-[#F4F1EC]">
                  <Check className="w-4 h-4 text-[#9E2235] dark:text-[#E05263]" />
                  <span>Verified Atelier Piece</span>
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* 5. EXPLORE OTHER RUNWAY FILMS */}
        {relatedProducts && relatedProducts.length > 0 && (
          <section className="space-y-8 pt-12 border-t border-[#DDD6CB] dark:border-[#26282E]">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div className="space-y-1">
                <p className="text-xs font-sans text-[#9E2235] dark:text-[#E05263] font-medium">
                  Continue Watching
                </p>
                <h3 className="font-literature text-2xl sm:text-3xl tracking-[0.03em] font-normal text-[#141312] dark:text-[#F4F1EC]">
                  More Runway Films
                </h3>
              </div>
              <p className="text-xs font-sans text-[#6A635A] dark:text-[#A1A1AA]">
                Select any piece to enter its full model video and synchronized beat.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
              {relatedProducts.slice(0, 6).map((item) => {
                const itemFixedId =
                  item.productCode || item.fixedProductId || item._id || item.id;
                return (
                  <button
                    key={item._id || itemFixedId}
                    type="button"
                    onClick={() => {
                      navigate(`/experience/${itemFixedId}`);
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    className="group text-left bg-[#FAF8F5] dark:bg-[#16171B] border border-[#DDD6CB] dark:border-[#2A2C33] hover:border-[#9E2235] dark:hover:border-[#E05263] transition-all duration-200 hover:-translate-y-0.5 cursor-pointer overflow-hidden flex flex-col"
                  >
                    <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#EAE5DD] dark:bg-[#1D1F24]">
                      {String(item?.image || "").trim() ? (
                        <img
                          src={String(item.image).trim()}
                          alt={item.title || "Product"}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-top group-hover:scale-[1.03] transition-transform duration-500"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs font-sans text-[#6A635A]">
                          DAYLIGHT Atelier
                        </div>
                      )}
                    </div>

                    <div className="p-4 sm:p-5 space-y-2 flex-1 flex flex-col justify-between">
                      <div className="space-y-1">
                        <p className="font-mono text-[11px] text-[#9E2235] dark:text-[#E05263] font-medium">
                          ID {itemFixedId}
                        </p>
                        <h4 className="font-literature text-lg tracking-wide text-[#141312] dark:text-[#F4F1EC] truncate group-hover:text-[#9E2235] dark:group-hover:text-[#E05263] transition-colors">
                          {item.title}
                        </h4>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-[#E8E2D9] dark:border-[#24262D] text-sm font-mono tabular-nums text-[#4C4740] dark:text-[#C7C7CE]">
                        <span>
                          ₹{item.salePrice > 0 ? item.salePrice : item.price}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs font-sans">
                          <span>Watch Film</span>
                          <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
