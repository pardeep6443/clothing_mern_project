import { Hero } from "@/contexts/hero";
import { ArrowRight, QrCode, Eye } from "lucide-react";
import { useEffect, useState, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  fetchAllFilteredProducts,
  fetchProductDetails,
} from "@/store/shop/products-slice";
import DebutCapsuleShowcase from "@/components/shopping-view/debut-capsule-showcase";
import { useNavigate, Link } from "react-router-dom";
import { addToCart } from "@/store/shop/cart-slice";
import { useToast } from "@/components/ui/use-toast";
import ProductDetailsDialog from "@/components/shopping-view/product-details";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

const staggerContainer = (staggerTime = 0.12, delayChildren = 0.08) => ({
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: staggerTime,
      delayChildren,
    },
  },
});

const fadeUpItem = {
  hidden: { opacity: 0, y: 28 },
  show: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.85,
      ease: [0.16, 1, 0.3, 1],
    },
  },
};

const debutStandards = [
  {
    index: "01",
    title: "Numbered Debut Release",
    desc: "Two signature silhouettes developed over months of pattern refinement—produced in intentional, limited quantities.",
  },
  {
    index: "02",
    title: "Heavyweight Natural Craft",
    desc: "Sourced for drape, breathability, and structure, with every seam finished to hold its form season after season.",
  },
  {
    index: "03",
    title: "Authenticated Packaging QR",
    desc: "Every garment ships with its permanent Fixed Product ID and a scannable card unlocking its dedicated model runway video and beat.",
  },
];

const manifestoPoints = [
  {
    num: "I",
    title: "Deliberate Restraint",
    desc: "Rather than chasing weekly drops, DAYLIGHT launches with two foundational pieces perfected down to weight, proportion, and finish.",
  },
  {
    num: "II",
    title: "Architectural Tailoring",
    desc: "Clean lines paired with effortless movement—designed to transition naturally from daylight hours to evening gatherings.",
  },
  {
    num: "III",
    title: "Enduring Provenance",
    desc: "Every piece carries a permanent atelier identifier linking the physical garment to its digital runway archive and craftsmanship record.",
  },
];

function extractSecondaryImage(product, preferredIdx = 1) {
  let imgs = [];
  if (Array.isArray(product?.images) && product.images.length > 0) {
    imgs = product.images
      .map((img) => (typeof img === "string" ? img : img?.url))
      .filter(Boolean);
  } else if (typeof product?.image === "string" && product.image) {
    imgs = [product.image];
  } else if (product?.image?.url) {
    imgs = [product.image.url];
  }
  return imgs[preferredIdx] || imgs[0] || "";
}

function EditorialStudyCard({
  product,
  index,
  onInspect,
  onOpenRunway,
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const studyImage = extractSecondaryImage(product, 1);
  const articleNum = String(index + 1).padStart(2, "0");
  const fixedId = product?.productCode || product?.fixedProductId || "";

  return (
    <motion.article
      variants={fadeUpItem}
      className="group bg-white dark:bg-[#121214] border border-[#E5E5E5] dark:border-[#27272A] hover:border-[#111111] dark:hover:border-white transition-colors duration-300 flex flex-col justify-between overflow-hidden"
    >
      <div
        onClick={() => onInspect(product?._id || product?.id)}
        className="relative aspect-[4/3] sm:aspect-[16/11] overflow-hidden bg-[#F4F3EF] dark:bg-[#18181B] cursor-pointer"
      >
        {studyImage && !imgFailed ? (
          <img
            src={studyImage}
            alt={`${product?.title || "DAYLIGHT Piece"} — Editorial Study ${articleNum}`}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover object-center filter grayscale contrast-105 group-hover:grayscale-0 group-hover:contrast-100 group-hover:scale-[1.03] transition-all duration-700 ease-out"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center font-literature text-xl tracking-[0.25em] uppercase text-[#767676]">
            DAYLIGHT · STUDY {articleNum}
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent opacity-80 group-hover:opacity-60 transition-opacity pointer-events-none" />

        <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between text-white pointer-events-none">
          <div>
            <span className="block font-mono text-[11px] uppercase tracking-[0.2em] text-white/80">
              Silhouette Study {articleNum}
              {fixedId ? ` · ${fixedId}` : ""}
            </span>
            <h3 className="font-display text-lg sm:text-xl uppercase tracking-[0.08em] font-normal mt-0.5">
              {product?.title}
            </h3>
          </div>
        </div>
      </div>

      <div className="p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-[#E5E5E5] dark:border-[#27272A]">
        <div className="space-y-1">
          <p className="text-xs font-sans text-[#666666] dark:text-[#A1A1AA]">
            {product?.fabricNotes || "100% GOTS Pure Cotton · 380 GSM"}
          </p>
          <p className="text-xs font-mono tabular-nums text-[#111111] dark:text-[#EDEDED]">
            Model {product?.modelHeight || '182 cm'} · Wearing Size{" "}
            {product?.modelWearingSize || "M"}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onInspect(product?._id || product?.id)}
            className="min-h-[40px] px-4 border border-[#111111] dark:border-white text-[#111111] dark:text-white hover:bg-[#111111] hover:text-white dark:hover:bg-white dark:hover:text-black font-sans text-[11px] uppercase tracking-[0.16em] transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>View Piece</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenRunway(fixedId || product?._id || product?.id)}
            className="min-h-[40px] px-4 bg-[#111111] dark:bg-white text-white dark:text-black hover:bg-[#262626] dark:hover:bg-neutral-200 font-sans text-[11px] uppercase tracking-[0.16em] transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>Runway</span>
          </button>
        </div>
      </div>
    </motion.article>
  );
}

function ShoppingHome() {
  const { productList, productDetails } = useSelector(
    (state) => state.shopProducts
  );
  const [openDetailsDialog, setOpenDetailsDialog] = useState(false);
  const [emailInput, setEmailInput] = useState("");
  const [emailSubmitted, setEmailSubmitted] = useState(false);

  const { user } = useSelector((state) => state.auth);
  const { cartItems } = useSelector((state) => state.shopCart);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { toast } = useToast();

  // Showcase the two inaugural launch articles prominently on the home page
  const debutArticles = useMemo(() => {
    if (!Array.isArray(productList)) return [];
    return productList.slice(0, 2);
  }, [productList]);

  const totalCatalogCount = Array.isArray(productList) ? productList.length : 0;

  function handleGetProductDetails(getCurrentProductId) {
    if (!getCurrentProductId) return;
    dispatch(fetchProductDetails(getCurrentProductId));
  }

  function handleAddtoCart(getCurrentProductId, getTotalStock, chosenSize) {
    const sizeToUse = chosenSize || "M";
    let getCartItems = cartItems?.items || [];

    if (getCartItems.length) {
      const indexOfCurrentItem = getCartItems.findIndex(
        (item) =>
          (item.productId === getCurrentProductId ||
            item.productId?._id === getCurrentProductId) &&
          (item.size || "") === sizeToUse
      );
      if (indexOfCurrentItem > -1) {
        const getQuantity = getCartItems[indexOfCurrentItem].quantity;
        if (getQuantity + 1 > getTotalStock) {
          toast({
            title: `Only ${getQuantity} items remaining in boutique stock`,
            variant: "destructive",
          });
          return;
        }
      }
    }

    const targetProduct = productList?.find(
      (p) => String(p._id || p.id) === String(getCurrentProductId)
    );

    dispatch(
      addToCart({
        userId: user?.id || null,
        productId: getCurrentProductId,
        productCode:
          targetProduct?.productCode || targetProduct?.fixedProductId || "",
        quantity: 1,
        size: sizeToUse,
        price: targetProduct?.price,
        salePrice: targetProduct?.salePrice,
        title: targetProduct?.title,
        image:
          typeof targetProduct?.image === "string"
            ? targetProduct.image
            : targetProduct?.image?.url || targetProduct?.images?.[0],
      })
    ).then((data) => {
      if (data?.payload?.success) {
        toast({
          title: `Added Size ${sizeToUse} to Bag`,
          description: "Piece reserved in your personal bag.",
        });
      }
    });
  }

  function handleNewsletterSubmit(e) {
    e.preventDefault();
    if (!emailInput || !emailInput.includes("@")) {
      toast({
        title: "Please enter a valid email address",
        variant: "destructive",
      });
      return;
    }
    setEmailSubmitted(true);
    toast({
      title: "Welcome to DAYLIGHT",
      description: "You are registered for Chapter 02 release announcements.",
    });
  }

  useEffect(() => {
    if (productDetails !== null) setOpenDetailsDialog(true);
  }, [productDetails]);

  useEffect(() => {
    dispatch(
      fetchAllFilteredProducts({
        filterParams: {},
        sortParams: "price-lowtohigh",
      })
    );
  }, [dispatch]);

  return (
    <div className="flex flex-col min-h-screen bg-white dark:bg-[#0B0B0B] text-[#111111] dark:text-[#EDEDED] transition-colors duration-300">
      {/* 1. HERO SECTION (With DAYLIGHT Scroll-to-Header Animation) */}
      <Hero />

      {/* 2. MINIMAL LUXURY TICKER */}
      <div className="w-full bg-[#FBFBFB] dark:bg-[#121214] text-[#111111] dark:text-[#EDEDED] py-3.5 border-y border-[#E5E5E5] dark:border-[#27272A] overflow-hidden select-none transition-colors">
        <div className="flex whitespace-nowrap animate-marquee">
          {[...Array(6)].map((_, i) => (
            <div
              key={i}
              className="flex items-center space-x-8 font-sans text-xs font-light uppercase tracking-[0.25em] px-6 text-[#444444] dark:text-[#A1A1AA]"
            >
              <span className="font-literature text-sm text-[#111111] dark:text-[#EDEDED] font-semibold tracking-[0.25em]">
                DAYLIGHT
              </span>
              <span className="text-[#CCCCCC] dark:text-[#52525B]">·</span>
              <span>INAUGURAL TWO-ARTICLE CAPSULE</span>
              <span className="text-[#CCCCCC] dark:text-[#52525B]">·</span>
              <span>DROP 01 EDITION</span>
              <span className="text-[#CCCCCC] dark:text-[#52525B]">·</span>
              <span>AUTHENTICATED PACKAGING QR EXPERIENCE</span>
              <span className="text-[#CCCCCC] dark:text-[#52525B]">·</span>
            </div>
          ))}
        </div>
      </div>

      {/* 3. DEBUT TWO-ARTICLE FLAGSHIP SHOWCASE (MONUMENTAL 2-COLUMN DIPTYCH) */}
      <motion.section
        id="shop-drop"
        variants={staggerContainer(0.12, 0.08)}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, margin: "-60px" }}
        className="py-20 sm:py-24 px-4 sm:px-6 lg:px-12 max-w-7xl mx-auto w-full"
      >
        <motion.div
          variants={fadeUpItem}
          className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12 sm:mb-16 pb-8 border-b border-[#E5E5E5] dark:border-[#27272A]"
        >
          <div className="space-y-3 max-w-2xl">
            <span className="font-sans text-xs uppercase tracking-[0.28em] text-[#767676] dark:text-[#A1A1AA] block">
              Debut Release · Drop 01
            </span>
            <h2 className="font-display text-3xl sm:text-4xl md:text-5xl text-[#111111] dark:text-[#EDEDED] font-normal tracking-[0.1em] uppercase leading-tight [text-wrap:balance]">
              The Inaugural Two Articles
            </h2>
            <p className="text-sm sm:text-base font-serif italic text-[#555555] dark:text-[#A1A1AA] leading-relaxed">
              Our first chapter begins with two essential silhouettes—tailored in
              small numbered batches with zero compromise on fabric weight or cut.
            </p>
          </div>

          <div className="flex flex-col items-start md:items-end gap-2 shrink-0">
            <span className="font-mono text-xs tabular-nums uppercase tracking-[0.2em] text-[#767676] dark:text-[#A1A1AA]">
              Edition 01 · {String(debutArticles.length || 2).padStart(2, "0")}{" "}
              Signature Pieces
            </span>
            <Link
              to="/shop/listing"
              onClick={() => {
                sessionStorage.removeItem("filters");
                sessionStorage.setItem("filters", JSON.stringify({}));
                window.scrollTo({ top: 0, left: 0, behavior: "instant" });
              }}
              className="inline-flex items-center gap-2 text-xs font-sans uppercase tracking-[0.2em] text-[#111111] dark:text-[#EDEDED] hover:opacity-70 transition-opacity border-b border-[#111111] dark:border-[#EDEDED] pb-1 whitespace-nowrap"
            >
              <span>
                {totalCatalogCount > 2
                  ? `View Full Collection (${totalCatalogCount})`
                  : "Explore Editorial Catalog"}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </motion.div>

        {/* Full-Width Side-by-Side Diptych for 2 Launch Articles */}
        {debutArticles.length > 0 ? (
          <DebutCapsuleShowcase
            products={debutArticles}
            variant="diptych"
            handleGetProductDetails={handleGetProductDetails}
            handleAddtoCart={handleAddtoCart}
          />
        ) : (
          <div className="py-20 text-center text-[#767676] dark:text-[#A1A1AA] font-sans text-xs uppercase tracking-widest border border-dashed border-[#E5E5E5] dark:border-[#27272A]">
            Loading Debut Articles...
          </div>
        )}

        {/* Debut Capsule Standards Strip (Clean Hairline Row — Zero Card Nesting) */}
        <motion.div
          variants={fadeUpItem}
          className="mt-16 pt-12 border-t border-[#E5E5E5] dark:border-[#27272A] grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-12"
        >
          {debutStandards.map((item) => (
            <div key={item.index} className="space-y-2.5">
              <div className="flex items-baseline gap-3">
                <span className="font-mono text-xs tabular-nums text-[#888888] dark:text-[#71717A]">
                  {item.index}.
                </span>
                <h3 className="font-display text-base uppercase tracking-[0.12em] text-[#111111] dark:text-[#EDEDED] font-normal">
                  {item.title}
                </h3>
              </div>
              <p className="text-sm text-[#666666] dark:text-[#A1A1AA] leading-relaxed font-sans pl-7">
                {item.desc}
              </p>
            </div>
          ))}
        </motion.div>

        <motion.div variants={fadeUpItem} className="mt-14 text-center">
          <Link
            to="/shop/listing"
            onClick={() => {
              sessionStorage.removeItem("filters");
              sessionStorage.setItem("filters", JSON.stringify({}));
              window.scrollTo({ top: 0, left: 0, behavior: "instant" });
            }}
            className="inline-flex items-center gap-3 px-10 py-4 border border-[#111111] dark:border-white text-[#111111] dark:text-white hover:bg-[#111111] dark:hover:bg-white hover:text-white dark:hover:text-black font-sans text-xs uppercase tracking-[0.24em] font-medium transition-colors duration-300"
          >
            <span>Open Detailed Products Page</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </motion.div>
      </motion.section>

      {/* 4. EDITORIAL SILHOUETTE STUDY (DRAWN FROM THE TWO DEBUT ARTICLES) */}
      {debutArticles.length > 0 && (
        <motion.section
          id="lookbook"
          variants={staggerContainer(0.12, 0.08)}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-60px" }}
          className="py-20 sm:py-24 bg-[#FBFBFB] dark:bg-[#121214] border-y border-[#E5E5E5] dark:border-[#27272A] transition-colors"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12">
            <motion.div
              variants={fadeUpItem}
              className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-6 pb-6 border-b border-[#E5E5E5] dark:border-[#27272A]"
            >
              <div className="space-y-2">
                <span className="font-sans text-xs uppercase tracking-[0.28em] text-[#767676] dark:text-[#A1A1AA] block">
                  The Campaign
                </span>
                <h2 className="font-display text-3xl sm:text-4xl text-[#111111] dark:text-[#EDEDED] font-normal tracking-[0.12em] uppercase [text-wrap:balance]">
                  Editorial Silhouette Study
                </h2>
                <p className="text-[#666666] dark:text-[#A1A1AA] font-serif italic text-base max-w-xl">
                  Alternate studio angles of our debut release. Hover to bring
                  full tonal color into focus or launch each garment&apos;s
                  private runway session.
                </p>
              </div>

              <span className="font-mono text-xs uppercase tracking-[0.2em] text-[#111111] dark:text-[#EDEDED]">
                Drop 01 Lookbook
              </span>
            </motion.div>

            <div
              className={cn(
                "grid gap-8 lg:gap-12",
                debutArticles.length === 1
                  ? "grid-cols-1 max-w-3xl mx-auto"
                  : "grid-cols-1 md:grid-cols-2"
              )}
            >
              {debutArticles.map((article, idx) => (
                <EditorialStudyCard
                  key={`study-${article?._id || article?.id || idx}`}
                  product={article}
                  index={idx}
                  onInspect={handleGetProductDetails}
                  onOpenRunway={(targetId) => {
                    if (targetId) navigate(`/experience/${targetId}`);
                  }}
                />
              ))}
            </div>
          </div>
        </motion.section>
      )}

      {/* 5. BRAND MANIFESTO & SAVOIR-FAIRE */}
      <motion.section
        id="manifesto"
        variants={staggerContainer(0.12, 0.08)}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, margin: "-60px" }}
        className="py-24 bg-[#FAF9F6] dark:bg-[#0E0E11] border-b border-[#E5E5E5] dark:border-[#27272A] transition-colors"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12">
          <motion.div
            variants={fadeUpItem}
            className="max-w-3xl mb-16 space-y-4"
          >
            <span className="font-sans text-xs uppercase tracking-[0.28em] text-[#767676] dark:text-[#A1A1AA] block">
              Savoir-Faire & Origin
            </span>
            <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl text-[#111111] dark:text-[#EDEDED] font-normal tracking-[0.1em] uppercase leading-tight [text-wrap:balance]">
              Fewer Pieces, Made Properly
            </h2>
            <div className="w-14 h-[1px] bg-[#111111] dark:bg-[#EDEDED] my-4" />
            <p className="text-base text-[#555555] dark:text-[#A1A1AA] font-serif italic leading-relaxed">
              &ldquo;True luxury lies in the purity of cut, the nobility of
              material, and the conviction to release only what deserves to be
              worn for years.&rdquo;
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {manifestoPoints.map((item) => (
              <motion.div
                key={item.num}
                variants={fadeUpItem}
                className="p-8 bg-white dark:bg-[#121214] border border-[#E5E5E5] dark:border-[#27272A] space-y-5 transition-colors"
              >
                <div className="font-serif text-3xl text-[#8A7553] dark:text-[#C5A880] font-light">
                  {item.num}
                </div>
                <h3 className="font-display text-lg tracking-[0.1em] text-[#111111] dark:text-[#EDEDED] font-normal uppercase">
                  {item.title}
                </h3>
                <p className="text-sm font-sans text-[#666666] dark:text-[#A1A1AA] leading-relaxed">
                  {item.desc}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </motion.section>

      {/* 6. PRIVATE CLIENT LIST / CHAPTER 02 ACCESS */}
      <motion.section
        variants={staggerContainer(0.1, 0.05)}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, margin: "-40px" }}
        className="py-24 px-4 sm:px-6 lg:px-12 max-w-3xl mx-auto w-full text-center"
      >
        <div className="space-y-6">
          <motion.span
            variants={fadeUpItem}
            className="font-sans text-xs uppercase tracking-[0.28em] text-[#767676] dark:text-[#A1A1AA] block"
          >
            Private Client List
          </motion.span>

          <motion.h2
            variants={fadeUpItem}
            className="font-display text-3xl sm:text-4xl text-[#111111] dark:text-[#EDEDED] font-normal tracking-[0.12em] uppercase [text-wrap:balance]"
          >
            Join the DAYLIGHT Directory
          </motion.h2>

          <motion.p
            variants={fadeUpItem}
            className="text-sm text-[#666666] dark:text-[#A1A1AA] font-serif italic max-w-xl mx-auto leading-relaxed"
          >
            Receive first access when Chapter 02 leaves the atelier, alongside
            private runway previews and restock notifications for Drop 01.
          </motion.p>

          {emailSubmitted ? (
            <motion.div
              variants={fadeUpItem}
              className="p-6 bg-[#F5F5F5] dark:bg-[#18181B] border border-[#E5E5E5] dark:border-[#27272A] text-[#111111] dark:text-[#EDEDED] font-sans text-xs tracking-wider max-w-md mx-auto"
            >
              <p className="font-medium uppercase tracking-[0.2em] mb-1">
                Directory Access Confirmed
              </p>
              <p className="text-[#666666] dark:text-[#A1A1AA]">
                Welcome to the DAYLIGHT client list.
              </p>
            </motion.div>
          ) : (
            <motion.form
              variants={fadeUpItem}
              onSubmit={handleNewsletterSubmit}
              className="max-w-md mx-auto pt-4"
            >
              <div className="flex border-b border-[#111111] dark:border-[#EDEDED] pb-2">
                <input
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="Enter your email address"
                  aria-label="Email address"
                  className="flex-1 bg-transparent text-xs font-sans tracking-[0.14em] text-[#111111] dark:text-[#EDEDED] placeholder:text-[#888888] dark:placeholder:text-[#71717A] focus:outline-none min-h-[40px]"
                />
                <button
                  type="submit"
                  className="text-xs font-sans uppercase tracking-[0.22em] font-medium text-[#111111] dark:text-[#EDEDED] hover:opacity-70 transition-opacity pl-4 cursor-pointer min-h-[40px] whitespace-nowrap"
                >
                  Subscribe
                </button>
              </div>
            </motion.form>
          )}
        </div>
      </motion.section>

      {/* Product Details Dialog */}
      <ProductDetailsDialog
        open={openDetailsDialog}
        setOpen={setOpenDetailsDialog}
        productDetails={productDetails}
      />
    </div>
  );
}

export default ShoppingHome;