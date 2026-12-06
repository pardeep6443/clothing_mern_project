import React, { useEffect, useState, useMemo } from "react";
import axios from "axios";
import { API_URL } from "@/config/api";
import ProductDetailsDialog from "@/components/shopping-view/product-details";
import ShoppingProductTile from "@/components/shopping-view/product-tile";
import DebutCapsuleShowcase from "@/components/shopping-view/debut-capsule-showcase";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/components/ui/use-toast";
import { sortOptions } from "@/config";
import { addToCart } from "@/store/shop/cart-slice";
import {
  fetchAllFilteredProducts,
  fetchProductDetails,
} from "@/store/shop/products-slice";
import {
  ArrowUpDownIcon,
  Layers,
  X,
  PackageSearch,
  RefreshCw,
  LayoutGrid,
  Rows2,
  ArrowRight,
} from "lucide-react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useSearchParams } from "react-router-dom";
import { cn } from "@/lib/utils";

function ShoppingListing() {
  const dispatch = useDispatch();
  const { productList, productDetails, isLoading } = useSelector(
    (state) => state.shopProducts
  );

  const { cartItems } = useSelector((state) => state.shopCart);
  const { user } = useSelector((state) => state.auth);
  const [sort, setSort] = useState("price-lowtohigh");
  const [searchParams, setSearchParams] = useSearchParams();
  const [openDetailsDialog, setOpenDetailsDialog] = useState(false);
  const [availableCategories, setAvailableCategories] = useState([]);
  // null = auto (Editorial Split when <= 2 articles, Gallery Grid when >= 3)
  const [userViewOverride, setUserViewOverride] = useState(null);
  const { toast } = useToast();

  const categoryParam = searchParams.get("category") || "";
  const selectedCategories = useMemo(() => {
    if (!categoryParam) return [];
    return categoryParam
      .split(",")
      .map((c) => c.trim())
      .filter(Boolean);
  }, [categoryParam]);

  const itemCount = Array.isArray(productList) ? productList.length : 0;
  const isSmallCapsule = itemCount > 0 && itemCount <= 2;
  const activeViewMode = userViewOverride || "editorial";

  useEffect(() => {
    async function loadCategories() {
      try {
        const res = await axios.get(`${API_URL}/api/shop/categories/get`);
        if (res?.data?.success && Array.isArray(res?.data?.data)) {
          setAvailableCategories(res.data.data);
        }
      } catch (err) {
        console.error("Failed to fetch categories:", err);
      }
    }
    loadCategories();
  }, []);

  function handleSort(value) {
    setSort(value);
  }

  function handleToggleCategory(catName) {
    if (!catName) {
      const newParams = new URLSearchParams(searchParams);
      newParams.delete("category");
      setSearchParams(newParams);
      sessionStorage.removeItem("filters");
      return;
    }

    const trimmed = catName.trim();
    const exists = selectedCategories.some(
      (c) => c.toLowerCase() === trimmed.toLowerCase()
    );

    let updated;
    if (exists) {
      updated = selectedCategories.filter(
        (c) => c.toLowerCase() !== trimmed.toLowerCase()
      );
    } else {
      updated = [...selectedCategories, trimmed];
    }

    const newParams = new URLSearchParams(searchParams);
    if (updated.length > 0) {
      newParams.set("category", updated.join(","));
      sessionStorage.setItem("filters", JSON.stringify({ category: updated }));
    } else {
      newParams.delete("category");
      sessionStorage.removeItem("filters");
    }
    setSearchParams(newParams);
  }

  function handleClearFilter() {
    const newParams = new URLSearchParams(searchParams);
    newParams.delete("category");
    setSearchParams(newParams);
    sessionStorage.removeItem("filters");
  }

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
            title: `Only ${getQuantity} quantity can be added for this item`,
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
          title: `Added Size ${sizeToUse} to Shopping Bag`,
        });
      }
    });
  }

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [categoryParam]);

  useEffect(() => {
    const filterParams = {};
    if (selectedCategories.length > 0) {
      filterParams.category = selectedCategories;
    }

    dispatch(
      fetchAllFilteredProducts({
        filterParams,
        sortParams: sort || "price-lowtohigh",
      })
    );
  }, [dispatch, sort, categoryParam, selectedCategories]);

  useEffect(() => {
    if (productDetails !== null) setOpenDetailsDialog(true);
  }, [productDetails]);

  // Adaptive grid columns for Gallery mode when 3+ products exist
  const galleryGridClasses =
    itemCount === 3
      ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8"
      : "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8";

  return (
    <div
      id="product-listing"
      className="bg-[#FAF9F6] dark:bg-[#0B0B0B] min-h-screen text-[#111111] dark:text-[#EDEDED] pt-20 md:pt-24 pb-20 transition-colors duration-300"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 space-y-6">
        {/* Archive Header & Controls */}
        <div className="bg-white dark:bg-[#121214] border border-[#E5E5E5] dark:border-[#27272A] p-6 sm:p-8 transition-colors">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-6 border-b border-[#E5E5E5] dark:border-[#27272A]">
            <div className="space-y-2">
              <span className="block font-sans text-xs uppercase tracking-[0.26em] text-[#767676] dark:text-[#A1A1AA]">
                {isSmallCapsule ? "Drop 01 · Debut Edition" : "DAYLIGHT Archive"}
              </span>
              <h1 className="text-2xl sm:text-3xl md:text-4xl text-[#111111] dark:text-[#EDEDED] font-display font-normal uppercase tracking-[0.12em] [text-wrap:balance]">
                {isSmallCapsule
                  ? "The Debut Collection"
                  : "All Atelier Articles"}
              </h1>
              <p className="text-xs sm:text-sm font-sans text-[#666666] dark:text-[#A1A1AA]">
                {isSmallCapsule
                  ? `Curated launch featuring ${itemCount} signature ${
                      itemCount === 1 ? "article" : "articles"
                    } — each with multi-angle studio photography, textile notes, and a dedicated QR runway video.`
                  : `${itemCount} numbered ready-to-wear creations available in our catalog.`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              {/* View Switcher: Editorial Split vs Gallery */}
              <div
                role="group"
                aria-label="Collection view layout"
                className="inline-flex items-center p-1 bg-[#F4F3EF] dark:bg-[#18181B] border border-[#E5E5E5] dark:border-[#27272A]"
              >
                <button
                  type="button"
                  onClick={() => setUserViewOverride("editorial")}
                  className={cn(
                    "min-h-[36px] px-3 text-[11px] font-sans uppercase tracking-[0.14em] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap",
                    activeViewMode === "editorial"
                      ? "bg-[#111111] dark:bg-white text-white dark:text-black font-medium"
                      : "text-[#555555] dark:text-[#A1A1AA] hover:text-[#111111] dark:hover:text-white"
                  )}
                >
                  <Rows2 className="w-3.5 h-3.5" />
                  <span>Editorial</span>
                </button>
                <button
                  type="button"
                  onClick={() => setUserViewOverride("gallery")}
                  className={cn(
                    "min-h-[36px] px-3 text-[11px] font-sans uppercase tracking-[0.14em] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap",
                    activeViewMode === "gallery"
                      ? "bg-[#111111] dark:bg-white text-white dark:text-black font-medium"
                      : "text-[#555555] dark:text-[#A1A1AA] hover:text-[#111111] dark:hover:text-white"
                  )}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span>Gallery</span>
                </button>
              </div>

              {/* Sort Dropdown */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="min-h-[44px] flex items-center gap-2 px-4 py-2 bg-white dark:bg-[#18181B] text-[#111111] dark:text-white border border-[#111111] dark:border-white hover:bg-[#111111] dark:hover:bg-white hover:text-white dark:hover:text-black font-sans text-xs uppercase tracking-[0.15em] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <ArrowUpDownIcon className="h-3.5 w-3.5" />
                    <span>Sort</span>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  className="w-[220px] bg-white dark:bg-[#18181B] border border-[#E5E5E5] dark:border-[#27272A] text-[#111111] dark:text-[#EDEDED] font-sans text-xs uppercase tracking-wider"
                >
                  <DropdownMenuRadioGroup value={sort} onValueChange={handleSort}>
                    {sortOptions.map((sortItem) => (
                      <DropdownMenuRadioItem
                        value={sortItem.id}
                        key={sortItem.id}
                        className="cursor-pointer hover:bg-[#F5F5F5] dark:hover:bg-[#27272A] hover:text-[#111111] dark:hover:text-white focus:bg-[#F5F5F5] dark:focus:bg-[#27272A] focus:text-[#111111] dark:focus:text-white py-2.5"
                      >
                        {sortItem.label}
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          {/* Category Filter Bar */}
          {availableCategories.length > 0 && (
            <div className="pt-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                <span className="text-[11px] font-sans uppercase tracking-[0.2em] text-[#767676] dark:text-[#A1A1AA] shrink-0 mr-1 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-[#111111] dark:text-white" />
                  Categories
                </span>

                <button
                  type="button"
                  onClick={() => handleToggleCategory("")}
                  className={cn(
                    "min-h-[36px] px-3.5 py-1.5 text-[11px] uppercase tracking-[0.14em] transition-colors shrink-0 font-sans border cursor-pointer whitespace-nowrap",
                    selectedCategories.length === 0
                      ? "bg-[#111111] dark:bg-white text-white dark:text-black border-[#111111] dark:border-white font-medium"
                      : "bg-white dark:bg-[#18181B] text-[#555555] dark:text-[#A1A1AA] border-[#E5E5E5] dark:border-[#27272A] hover:border-[#111111] dark:hover:border-white hover:text-[#111111] dark:hover:text-white"
                  )}
                >
                  All Articles
                </button>

                {availableCategories.map((cat) => {
                  const catName = cat.name || cat;
                  const isCatActive = selectedCategories.some(
                    (sc) =>
                      sc.toLowerCase() === catName.toLowerCase() ||
                      sc.toLowerCase() === (cat.slug || "").toLowerCase()
                  );

                  return (
                    <button
                      key={cat._id || cat.id || catName}
                      type="button"
                      onClick={() => handleToggleCategory(catName)}
                      className={cn(
                        "min-h-[36px] px-3.5 py-1.5 text-[11px] uppercase tracking-[0.14em] transition-colors shrink-0 font-sans border cursor-pointer whitespace-nowrap",
                        isCatActive
                          ? "bg-[#111111] dark:bg-white text-white dark:text-black border-[#111111] dark:border-white font-medium"
                          : "bg-white dark:bg-[#18181B] text-[#555555] dark:text-[#A1A1AA] border-[#E5E5E5] dark:border-[#27272A] hover:border-[#111111] dark:hover:border-white hover:text-[#111111] dark:hover:text-white"
                      )}
                    >
                      {catName}
                    </button>
                  );
                })}
              </div>

              {selectedCategories.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 self-start md:self-auto text-xs">
                  <span className="text-[#767676] dark:text-[#A1A1AA]">
                    Filtered: {selectedCategories.join(", ")}
                  </span>
                  <button
                    type="button"
                    onClick={handleClearFilter}
                    className="inline-flex items-center gap-1 text-xs font-mono text-[#111111] dark:text-white underline hover:opacity-75 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                    <span>Reset</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Main Products Canvas */}
        <div className="bg-white dark:bg-[#121214] border border-[#E5E5E5] dark:border-[#27272A] px-5 sm:px-8 lg:px-10 py-6 sm:py-8 min-h-[480px] transition-colors">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center h-80 space-y-3">
              <div className="w-8 h-8 border-2 border-[#111111] dark:border-white border-t-transparent rounded-full animate-spin" />
              <p className="text-[#767676] dark:text-[#A1A1AA] font-sans text-xs uppercase tracking-[0.2em]">
                Curating Atelier Archive...
              </p>
            </div>
          ) : itemCount > 0 ? (
            activeViewMode === "editorial" ? (
              /* Full-Width Alternating Editorial Split — Ideal for 2 Debut Launch Articles */
              <DebutCapsuleShowcase
                products={productList}
                variant="editorial-split"
                handleGetProductDetails={handleGetProductDetails}
                handleAddtoCart={handleAddtoCart}
              />
            ) : isSmallCapsule ? (
              /* Monumental 50/50 Diptych Gallery when 1–2 Articles */
              <div className="py-4">
                <DebutCapsuleShowcase
                  products={productList}
                  variant="diptych"
                  handleGetProductDetails={handleGetProductDetails}
                  handleAddtoCart={handleAddtoCart}
                />
              </div>
            ) : (
              /* Balanced 3-Column Gallery Grid when 3+ Articles */
              <div className={cn("py-2", galleryGridClasses)}>
                {productList.map((productItem, index) => (
                  <ShoppingProductTile
                    key={`${productItem?._id || productItem?.id || "prod"}-${index}`}
                    handleGetProductDetails={handleGetProductDetails}
                    product={productItem}
                    handleAddtoCart={handleAddtoCart}
                    showWishlist={false}
                  />
                ))}
              </div>
            )
          ) : (
            <div className="flex flex-col items-center justify-center py-20 px-4 text-center space-y-5 font-sans">
              <div className="w-14 h-14 rounded-full bg-[#FAF9F6] dark:bg-[#18181B] border border-[#E5E5E5] dark:border-[#27272A] flex items-center justify-center text-[#111111] dark:text-white">
                <PackageSearch className="w-6 h-6 stroke-[1.5]" />
              </div>

              <div className="space-y-2 max-w-md">
                <h3 className="font-display text-base tracking-[0.15em] text-[#111111] dark:text-[#EDEDED] uppercase font-medium">
                  No Atelier Creations Found
                </h3>
                <p className="text-[#767676] dark:text-[#A1A1AA] text-xs leading-relaxed">
                  {selectedCategories.length > 0 ? (
                    <>
                      No pieces currently match{" "}
                      <span className="font-semibold text-[#111111] dark:text-white">
                        {selectedCategories.join(", ")}
                      </span>
                      . View the complete debut collection below.
                    </>
                  ) : (
                    "There are currently no creations cataloged in this collection."
                  )}
                </p>
              </div>

              {selectedCategories.length > 0 && (
                <div className="pt-2">
                  <Button
                    onClick={handleClearFilter}
                    className="px-6 py-2.5 bg-[#111111] dark:bg-white text-white dark:text-black hover:bg-black dark:hover:bg-neutral-200 font-sans text-xs uppercase tracking-[0.2em] font-medium inline-flex items-center gap-2 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>View All Articles</span>
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* Intentional Upcoming Chapter Note for Small Debut Drops */}
          {!isLoading && isSmallCapsule && selectedCategories.length === 0 && (
            <div className="mt-10 pt-10 border-t border-[#E5E5E5] dark:border-[#27272A] flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="space-y-1.5 max-w-xl">
                <span className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#767676] dark:text-[#A1A1AA]">
                  Atelier Schedule · Chapter 02
                </span>
                <h3 className="font-display text-xl uppercase tracking-[0.1em] text-[#111111] dark:text-[#EDEDED] font-normal">
                  Curated Releases, Never Overproduced
                </h3>
                <p className="text-sm text-[#666666] dark:text-[#A1A1AA] leading-relaxed">
                  DAYLIGHT releases in numbered, small-batch chapters. Join the
                  private client directory on the home page to receive priority
                  notice before our next silhouettes arrive.
                </p>
              </div>

              <Link
                to="/shop/home#manifesto"
                className="min-h-[44px] px-6 border border-[#111111] dark:border-white text-[#111111] dark:text-white hover:bg-[#111111] hover:text-white dark:hover:bg-white dark:hover:text-black font-sans text-xs uppercase tracking-[0.2em] inline-flex items-center gap-2 transition-colors shrink-0 whitespace-nowrap self-start md:self-auto"
              >
                <span>Read Brand Manifesto</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}
        </div>
      </div>

      <ProductDetailsDialog
        open={openDetailsDialog}
        setOpen={setOpenDetailsDialog}
        productDetails={productDetails}
      />
    </div>
  );
}

export default ShoppingListing;
