import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { useSelector } from "react-redux";
import { trackEvent } from "@/lib/analytics-tracker";

function extractElementLabel(el) {
  if (!el) return "";
  const explicit =
    el.getAttribute("data-analytics-label") ||
    el.getAttribute("aria-label") ||
    el.getAttribute("title");
  if (explicit && explicit.trim()) return explicit.trim().slice(0, 100);

  const text = (el.innerText || el.textContent || "").replace(/\s+/g, " ").trim();
  if (text) return text.slice(0, 80);

  const imgAlt = el.querySelector?.("img")?.getAttribute("alt");
  if (imgAlt && imgAlt.trim()) return imgAlt.trim().slice(0, 80);

  return el.tagName ? el.tagName.toLowerCase() : "interactive";
}

function SiteAnalyticsTracker() {
  const location = useLocation();
  const { user } = useSelector((state) => state.auth || {});
  const { productDetails } = useSelector((state) => state.shopProducts || {});
  const lastViewedPathRef = useRef("");
  const lastProductViewedIdRef = useRef("");
  const lastClickAtRef = useRef(0);

  // Track route page views + dedicated product / runway / checkout route events
  useEffect(() => {
    const pathname = location.pathname || "/";
    if (pathname.startsWith("/admin")) return;

    const fullPath = `${pathname}${location.search || ""}`;
    if (lastViewedPathRef.current === fullPath) return;
    lastViewedPathRef.current = fullPath;

    const userId = user?.id || user?._id || "";
    const userEmail = user?.email || "";

    trackEvent({
      eventType: "page_view",
      path: pathname,
      label: document.title || pathname,
      userId,
      userEmail,
    });

    const productMatch = pathname.match(/^\/product\/([^/]+)/);
    if (productMatch?.[1]) {
      const pid = decodeURIComponent(productMatch[1]);
      lastProductViewedIdRef.current = pid;
      trackEvent({
        eventType: "product_view",
        path: pathname,
        productId: pid,
        label: `Viewed product ${pid}`,
        userId,
        userEmail,
      });
    }

    const runwayMatch = pathname.match(/^\/(?:shop\/)?(?:experience|runway)\/([^/]+)/);
    if (runwayMatch?.[1]) {
      const pid = decodeURIComponent(runwayMatch[1]);
      trackEvent({
        eventType: "runway_view",
        path: pathname,
        productId: pid,
        label: `Runway / QR Experience (${pid})`,
        userId,
        userEmail,
      });
    }
  }, [location.pathname, location.search, user?.id, user?._id, user?.email]);

  // Track product quick-view modal opens from catalog/search/home
  useEffect(() => {
    if (!productDetails) return;
    const pathname = window.location.pathname || "/";
    if (pathname.startsWith("/admin")) return;

    const pid = String(productDetails._id || productDetails.id || "");
    if (!pid || lastProductViewedIdRef.current === pid) return;
    lastProductViewedIdRef.current = pid;

    const price = Number(
      productDetails.salePrice > 0 ? productDetails.salePrice : productDetails.price || 0
    );
    const category =
      typeof productDetails.category === "string"
        ? productDetails.category
        : productDetails.category?.name || "";

    trackEvent({
      eventType: "product_view",
      path: pathname,
      productId: pid,
      productTitle: productDetails.title || "",
      category,
      value: price,
      label: productDetails.title || "Product Details",
      userId: user?.id || user?._id || "",
      userEmail: user?.email || "",
    });
  }, [productDetails, user?.id, user?._id, user?.email]);

  // Delegated interactive click listener on storefront pages
  useEffect(() => {
    const handleDocumentClick = (e) => {
      const pathname = window.location.pathname || "/";
      if (pathname.startsWith("/admin")) return;

      const now = Date.now();
      if (now - lastClickAtRef.current < 180) return;

      const target = e.target?.closest?.(
        'button, a, [role="button"], [data-analytics-label], [data-product-id]'
      );
      if (!target) return;

      lastClickAtRef.current = now;
      const label = extractElementLabel(target);
      const productId = target.getAttribute("data-product-id") || "";
      const productTitle = target.getAttribute("data-product-title") || "";

      trackEvent({
        eventType: "click",
        path: pathname,
        label,
        elementTag: target.tagName?.toLowerCase() || "element",
        productId,
        productTitle,
        userId: user?.id || user?._id || "",
        userEmail: user?.email || "",
      });
    };

    document.addEventListener("click", handleDocumentClick, { capture: true, passive: true });
    return () => {
      document.removeEventListener("click", handleDocumentClick, { capture: true });
    };
  }, [user?.id, user?._id, user?.email]);

  return null;
}

export default SiteAnalyticsTracker;
