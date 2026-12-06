import React, { useState, useEffect } from "react";
import { useSearchParams, useNavigate, Link } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import axios from "axios";
import {
  Package,
  Truck,
  CheckCircle2,
  Clock,
  MapPin,
  CreditCard,
  Mail,
  Search,
  ArrowLeft,
  ShoppingBag,
  ExternalLink,
  ShieldCheck,
  AlertCircle,
  Sparkles,
  QrCode,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/use-toast";
import EmailReceiptModal from "@/components/shopping-view/email-receipt-modal";

const API_URL = import.meta.env.VITE_API_URL || "";

function ShoppingOrderTracking() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user, isAuthenticated } = useSelector((state) => state.auth);

  const initialOrderId = searchParams.get("orderId") || "";
  const [searchInput, setSearchInput] = useState(initialOrderId);
  const [currentOrderId, setCurrentOrderId] = useState(initialOrderId);

  const [orderData, setOrderData] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [openEmailModal, setOpenEmailModal] = useState(false);

  useEffect(() => {
    const qId = searchParams.get("orderId");
    if (qId && qId !== currentOrderId) {
      setCurrentOrderId(qId);
      setSearchInput(qId);
    }
  }, [searchParams]);

  useEffect(() => {
    if (currentOrderId && currentOrderId.trim()) {
      fetchOrderDetails(currentOrderId.trim());
    }
  }, [currentOrderId]);

  async function fetchOrderDetails(orderIdToFetch) {
    if (!orderIdToFetch) return;
    setIsLoading(true);
    setErrorMessage("");

    try {
      const cleanId = orderIdToFetch.replace(/^#/, "").trim();
      const res = await axios.get(`${API_URL}/api/shop/order/details/${cleanId}`);

      if (res.data?.success && res.data?.data) {
        setOrderData(res.data.data);
      } else {
        setOrderData(null);
        setErrorMessage(
          "We could not locate this order reference. Please verify the order ID or log in to your account."
        );
      }
    } catch (err) {
      console.error("Order tracking error:", err);
      setOrderData(null);
      setErrorMessage(
        err.response?.data?.message ||
          "Order reference not found. Please double-check your order number or check your confirmation email."
      );
    } finally {
      setIsLoading(false);
    }
  }

  function handleSearchSubmit(e) {
    e.preventDefault();
    const target = searchInput.trim().replace(/^#/, "");
    if (!target) {
      toast({
        title: "Order ID Required",
        description: "Please enter your order reference to track status.",
        variant: "destructive",
      });
      return;
    }
    setSearchParams({ orderId: target });
    setCurrentOrderId(target);
  }

  // Calculate tracking milestone steps based on status
  const currentStatus = (orderData?.orderStatus || "confirmed").toLowerCase();
  const isPaid =
    orderData?.payment_status === "Paid via Razorpay" ||
    orderData?.paymentStatus === "Paid via Razorpay" ||
    orderData?.paymentStatus === "paid" ||
    orderData?.payment_status === "paid";

  const trackingSteps = [
    {
      key: "confirmed",
      label: "Order Confirmed & Paid",
      desc: isPaid
        ? `Payment verified via ${orderData?.payment_mode || orderData?.paymentMethod || "Razorpay"}`
        : "Order captured in system",
      icon: CheckCircle2,
      isCompleted: true,
      isActive: currentStatus === "confirmed" || currentStatus === "pending",
    },
    {
      key: "processing",
      label: "Atelier Curation & Inspection",
      desc: "Pieces inspected, hand-pressed, and packaged in signature casing",
      icon: Clock,
      isCompleted:
        currentStatus === "inprocess" ||
        currentStatus === "processing" ||
        currentStatus === "inshipping" ||
        currentStatus === "dispatched" ||
        currentStatus === "delivered",
      isActive: currentStatus === "inprocess" || currentStatus === "processing",
    },
    {
      key: "shipping",
      label: "Dispatched / Express Transit",
      desc: "Air express courier en route to verified delivery destination",
      icon: Truck,
      isCompleted:
        currentStatus === "inshipping" ||
        currentStatus === "dispatched" ||
        currentStatus === "delivered",
      isActive: currentStatus === "inshipping" || currentStatus === "dispatched",
    },
    {
      key: "delivered",
      label: "Delivered to Client",
      desc: "Signature receipt handover completed",
      icon: Package,
      isCompleted: currentStatus === "delivered",
      isActive: currentStatus === "delivered",
    },
  ];

  const formattedDate = orderData?.orderDate
    ? new Date(orderData.orderDate).toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "Verified on File";

  const customerDisplayName =
    orderData?.customerName ||
    orderData?.addressInfo?.recipient ||
    orderData?.addressInfo?.name ||
    user?.userName ||
    (orderData?.customerEmail ? orderData.customerEmail.split("@")[0] : "Customer");

  return (
    <div className="min-h-screen bg-[#FAF9F6] dark:bg-[#0B0B0B] text-[#111111] dark:text-[#EDEDED] pt-24 sm:pt-28 md:pt-32 pb-24 transition-colors">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Top Navigation & Breadcrumbs */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8 pb-6 border-b border-[#E5E5E5] dark:border-[#27272A]">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Link
                to="/shop/home"
                className="text-xs uppercase tracking-widest text-[#666666] dark:text-[#A1A1AA] hover:text-[#111111] dark:hover:text-[#EDEDED] flex items-center gap-1 font-mono transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Storefront
              </Link>
              <span className="text-[#CCCCCC] dark:text-[#52525B]">/</span>
              <span className="text-xs uppercase tracking-widest text-[#111111] dark:text-[#EDEDED] font-mono font-medium">
                Live Order Tracking
              </span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl uppercase tracking-[0.12em] font-normal text-[#111111] dark:text-[#EDEDED]">
              Order Status Concierge
            </h1>
            <p className="font-serif italic text-xs sm:text-sm text-[#666666] dark:text-[#A1A1AA] mt-1 max-w-xl">
              Real-time dispatch telemetry, itemized receipt breakdown, and verified fulfillment status.
            </p>
          </div>

          {/* Quick Lookup Bar */}
          <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 max-w-sm w-full">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#767676] dark:text-[#A1A1AA]" />
              <Input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Enter Order ID (#ORD...)"
                className="pl-9 pr-3 h-10 text-xs font-mono bg-white dark:bg-[#18181B] text-[#111111] dark:text-[#EDEDED] border-[#E0E0E0] dark:border-[#3F3F46] rounded-none focus-visible:ring-1 focus-visible:ring-[#111111] dark:focus-visible:ring-[#EDEDED]"
              />
            </div>
            <Button
              type="submit"
              disabled={isLoading}
              className="h-10 px-4 bg-[#111111] text-white hover:bg-black dark:bg-[#EDEDED] dark:text-[#0B0B0B] dark:hover:bg-white text-xs font-mono uppercase tracking-wider rounded-none shrink-0"
            >
              Track
            </Button>
          </form>
        </div>

        {/* Loading State */}
        {isLoading && (
          <div className="bg-white dark:bg-[#121214] border border-[#E5E5E5] dark:border-[#27272A] p-16 text-center shadow-xs">
            <div className="w-9 h-9 border-2 border-[#111111] dark:border-[#EDEDED] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <h3 className="font-display text-base uppercase tracking-widest text-[#111111] dark:text-[#EDEDED]">
              Connecting to Atelier Logistics Network...
            </h3>
            <p className="font-sans text-xs text-[#666666] dark:text-[#A1A1AA] mt-1">
              Retrieving live status for order #{currentOrderId}
            </p>
          </div>
        )}

        {/* Error or Not Found State */}
        {!isLoading && errorMessage && (
          <div className="bg-white dark:bg-[#121214] border border-[#E5E5E5] dark:border-[#27272A] p-10 sm:p-14 text-center shadow-xs">
            <div className="w-12 h-12 bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 rounded-full flex items-center justify-center mx-auto mb-4">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h3 className="font-display text-lg uppercase tracking-wider text-[#111111] dark:text-[#EDEDED] mb-2">
              Order Reference Not Found
            </h3>
            <p className="font-sans text-xs text-[#666666] dark:text-[#A1A1AA] max-w-md mx-auto leading-relaxed mb-6">
              {errorMessage}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Button
                variant="outline"
                onClick={() => {
                  setErrorMessage("");
                  setSearchInput("");
                  setSearchParams({});
                }}
                className="rounded-none text-xs font-mono uppercase tracking-wider bg-white dark:bg-[#18181B] text-[#111111] dark:text-[#EDEDED] border-[#D4D4D8] dark:border-[#3F3F46]"
              >
                Clear Search
              </Button>
              {isAuthenticated ? (
                <Button
                  onClick={() => navigate("/shop/account?tab=orders")}
                  className="rounded-none bg-[#111111] text-white hover:bg-black dark:bg-[#EDEDED] dark:text-[#0B0B0B] dark:hover:bg-white text-xs font-mono uppercase tracking-wider"
                >
                  View My Registered Orders
                </Button>
              ) : (
                <Button
                  onClick={() => navigate("/auth/login?redirect=/shop/account")}
                  className="rounded-none bg-[#111111] text-white hover:bg-black dark:bg-[#EDEDED] dark:text-[#0B0B0B] dark:hover:bg-white text-xs font-mono uppercase tracking-wider"
                >
                  Sign In to Account
                </Button>
              )}
            </div>
          </div>
        )}

        {/* No Order Selected State */}
        {!isLoading && !errorMessage && !orderData && (
          <div className="bg-white dark:bg-[#121214] border border-[#E5E5E5] dark:border-[#27272A] p-12 sm:p-16 text-center shadow-xs">
            <div className="w-14 h-14 bg-[#FAF9F6] dark:bg-[#18181B] border border-[#E5E5E5] dark:border-[#27272A] rounded-full flex items-center justify-center mx-auto mb-4 text-[#666666] dark:text-[#A1A1AA]">
              <Package className="w-7 h-7" />
            </div>
            <h3 className="font-display text-xl uppercase tracking-widest text-[#111111] dark:text-[#EDEDED] mb-2">
              Track Any Order Instantly
            </h3>
            <p className="font-serif italic text-xs sm:text-sm text-[#666666] dark:text-[#A1A1AA] max-w-md mx-auto mb-6">
              Please enter your order reference code from your email confirmation receipt above, or view all your acquisitions in your client space.
            </p>
            <div className="flex items-center justify-center gap-3">
              <Button
                onClick={() => navigate("/shop/account?tab=orders")}
                className="rounded-none bg-[#111111] text-white hover:bg-black dark:bg-[#EDEDED] dark:text-[#0B0B0B] dark:hover:bg-white text-xs uppercase tracking-widest font-sans py-3 px-6"
              >
                Open My Account
              </Button>
            </div>
          </div>
        )}

        {/* Live Order Found View */}
        {!isLoading && orderData && (
          <div className="space-y-8">
            {/* Customer Greeting & Status Banner */}
            <div className="bg-white dark:bg-[#121214] border border-[#E5E5E5] dark:border-[#27272A] p-6 sm:p-8 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#F0F0F0] dark:border-[#27272A]">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-widest text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-1 border border-emerald-200 dark:border-emerald-800/70 inline-block mb-2 font-semibold">
                    ✓ Verified Live Order
                  </span>
                  <h2 className="font-sans text-xl sm:text-2xl font-semibold text-[#111111] dark:text-[#EDEDED]">
                    Hello, <span className="underline decoration-1 underline-offset-4">{customerDisplayName}</span>
                  </h2>
                  <p className="font-sans text-xs text-[#666666] dark:text-[#A1A1AA] mt-1">
                    Your acquisition is confirmed. Below is the real-time fulfillment status of your parcel.
                  </p>
                </div>

                <div className="text-left sm:text-right">
                  <span className="font-mono text-xs text-[#666666] dark:text-[#A1A1AA] block">Order Reference:</span>
                  <span className="font-mono text-base font-bold text-[#111111] dark:text-[#EDEDED] bg-[#FAF9F6] dark:bg-[#18181B] px-3 py-1 border border-[#E5E5E5] dark:border-[#27272A] inline-block mt-0.5">
                    #{orderData?._id}
                  </span>
                </div>
              </div>

              {/* Progress Milestones Bar */}
              <div className="pt-8">
                <div className="relative">
                  {/* Stepper Timeline */}
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                    {trackingSteps.map((step, idx) => {
                      const Icon = step.icon;
                      return (
                        <div
                          key={step.key}
                          className={`relative p-4 border transition-all ${
                            step.isActive
                              ? "bg-[#111111] dark:bg-[#EDEDED] text-white dark:text-[#0B0B0B] border-[#111111] dark:border-[#EDEDED] shadow-sm"
                              : step.isCompleted
                              ? "bg-emerald-50/70 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/70 text-emerald-950 dark:text-emerald-100"
                              : "bg-[#FAFAFA] dark:bg-[#18181B] border-[#EAEAEA] dark:border-[#27272A] text-[#767676] dark:text-[#71717A]"
                          }`}
                        >
                          <div className="flex items-center gap-2 mb-2">
                            <span
                              className={`w-6 h-6 rounded-full flex items-center justify-center font-mono text-[10px] font-bold ${
                                step.isActive
                                  ? "bg-white text-black dark:bg-[#0B0B0B] dark:text-white"
                                  : step.isCompleted
                                  ? "bg-emerald-700 text-white"
                                  : "bg-gray-200 dark:bg-[#27272A] text-[#555555] dark:text-[#A1A1AA]"
                              }`}
                            >
                              {idx + 1}
                            </span>
                            <Icon
                              className={`w-4 h-4 ${
                                step.isActive
                                  ? "text-white dark:text-[#0B0B0B]"
                                  : step.isCompleted
                                  ? "text-emerald-700 dark:text-emerald-400"
                                  : "text-[#767676] dark:text-[#71717A]"
                              }`}
                            />
                          </div>

                          <h4
                            className={`font-sans text-xs uppercase tracking-wider font-semibold ${
                              step.isActive
                                ? "text-white dark:text-[#0B0B0B]"
                                : step.isCompleted
                                ? "text-emerald-900 dark:text-emerald-200"
                                : "text-[#555555] dark:text-[#A1A1AA]"
                            }`}
                          >
                            {step.label}
                          </h4>

                          <p
                            className={`font-sans text-[11px] mt-1 leading-snug ${
                              step.isActive
                                ? "text-gray-300 dark:text-[#3F3F46]"
                                : step.isCompleted
                                ? "text-emerald-800 dark:text-emerald-300"
                                : "text-[#767676] dark:text-[#71717A]"
                            }`}
                          >
                            {step.desc}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Action Toolbar */}
              <div className="mt-8 pt-6 border-t border-[#F0F0F0] dark:border-[#27272A] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-[#666666] dark:text-[#A1A1AA] font-mono">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Placed on {formattedDate}</span>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setOpenEmailModal(true)}
                    className="h-8 text-xs font-mono rounded-none bg-white dark:bg-[#18181B] text-[#111111] dark:text-[#EDEDED] border-[#D0D0D0] dark:border-[#3F3F46] hover:bg-gray-50 dark:hover:bg-[#27272A] flex items-center gap-1.5"
                  >
                    <Mail className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                    <span>View / Resend Email Receipt</span>
                  </Button>

                  <Button
                    size="sm"
                    onClick={() => navigate("/shop/account?tab=orders")}
                    className="h-8 text-xs font-mono bg-[#111111] text-white hover:bg-black dark:bg-[#EDEDED] dark:text-[#0B0B0B] dark:hover:bg-white rounded-none flex items-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open in My Account</span>
                  </Button>
                </div>
              </div>
            </div>

            {/* Split Grid: Items & Shipping Destination */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {/* Left 2 Cols: Itemized Garments */}
              <div className="lg:col-span-2 bg-white dark:bg-[#121214] border border-[#E5E5E5] dark:border-[#27272A] p-6 shadow-xs">
                <div className="flex items-center justify-between pb-4 border-b border-[#ECEAE5] dark:border-[#27272A] mb-4">
                  <h3 className="font-display text-base uppercase tracking-wider text-[#111111] dark:text-[#EDEDED]">
                    Acquired Pieces ({orderData?.cartItems?.length || 0})
                  </h3>
                  <Badge className="bg-[#111111] text-white dark:bg-[#27272A] dark:text-[#EDEDED] font-mono text-[11px] rounded-none">
                    Status: {orderData?.orderStatus || "Confirmed"}
                  </Badge>
                </div>

                <div className="divide-y divide-[#F0F0F0] dark:divide-[#27272A]">
                  {orderData?.cartItems && orderData.cartItems.length > 0 ? (
                    orderData.cartItems.map((item, idx) => {
                      const img =
                        typeof item.image === "string" && item.image.startsWith("http")
                          ? item.image
                          : "https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=150&q=80";

                      return (
                        <div key={idx} className="py-4 flex items-start gap-4">
                          <img
                            src={img}
                            alt={item.title || "Product"}
                            className="w-16 h-20 object-cover border border-[#ECEAE5] dark:border-[#27272A] bg-[#FAF9F6] dark:bg-[#18181B] shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <h4 className="font-sans text-sm font-semibold text-[#111111] dark:text-[#EDEDED] truncate">
                              {item.title}
                            </h4>
                            <div className="flex items-center gap-2 mt-1 flex-wrap">
                              {(item.productCode || item.fixedProductId) && (
                                <span className="font-mono text-[10px] font-bold bg-neutral-100 dark:bg-[#27272A] text-neutral-900 dark:text-[#EDEDED] border border-neutral-300 dark:border-[#3F3F46] px-2 py-0.5 rounded">
                                  ID: {item.productCode || item.fixedProductId}
                                </span>
                              )}
                              <span className="font-mono text-[10px] font-bold bg-[#111111] text-white dark:bg-[#EDEDED] dark:text-[#0B0B0B] px-2 py-0.5 rounded">
                                Size: {item.size || "M"}
                              </span>
                              <span className="font-mono text-xs text-[#666666] dark:text-[#A1A1AA]">
                                Qty: {item.quantity || 1}
                              </span>
                            </div>
                            <p className="font-mono text-xs text-[#555555] dark:text-[#A1A1AA] mt-1">
                              Unit Price: ₹{Number(item.price || 0).toFixed(2)}
                            </p>
                            <div className="mt-2.5">
                              <button
                                type="button"
                                onClick={() => {
                                  const fixedId =
                                    item.productCode ||
                                    item.fixedProductId ||
                                    item.productId?._id ||
                                    item.productId ||
                                    item._id;
                                  if (fixedId) {
                                    navigate(`/experience/${fixedId}`);
                                  }
                                }}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#111111] hover:bg-black text-[#C5A880] border border-[#C5A880]/40 font-mono text-[10px] tracking-wider uppercase transition-colors cursor-pointer shadow-xs"
                              >
                                <QrCode className="w-3 h-3 text-[#C5A880]" />
                                <span>Open Package Runway QR Experience</span>
                              </button>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="font-mono text-sm font-bold text-[#111111] dark:text-[#EDEDED]">
                              ₹{(Number(item.price || 0) * (item.quantity || 1)).toFixed(2)}
                            </span>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <p className="py-6 text-xs text-[#666666] dark:text-[#A1A1AA] font-mono text-center">
                      No items on record for this order.
                    </p>
                  )}
                </div>

                {/* Financial Summary */}
                <div className="mt-6 pt-4 border-t-2 border-[#111111] dark:border-[#EDEDED] space-y-2 text-xs font-mono">
                  <div className="flex justify-between text-[#666666] dark:text-[#A1A1AA]">
                    <span>Subtotal:</span>
                    <span>₹{Number(orderData?.subtotalAmount || orderData?.totalAmount || 0).toFixed(2)}</span>
                  </div>
                  {orderData?.discountAmount > 0 && (
                    <div className="flex justify-between text-emerald-800 dark:text-emerald-400 font-semibold">
                      <span>Promo Coupon Discount ({orderData?.couponCode}):</span>
                      <span>-₹{Number(orderData.discountAmount).toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-[#666666] dark:text-[#A1A1AA]">
                    <span>Complimentary Express Courier:</span>
                    <span className="text-emerald-800 dark:text-emerald-400 font-semibold">₹0.00 (Free)</span>
                  </div>
                  <div className="flex justify-between text-sm sm:text-base font-bold text-[#111111] dark:text-[#EDEDED] pt-2 border-t border-dashed border-[#CCCCCC] dark:border-[#3F3F46]">
                    <span>Paid Total:</span>
                    <span>₹{Number(orderData?.totalAmount || 0).toFixed(2)}</span>
                  </div>
                </div>
              </div>

              {/* Right Col: Delivery Destination & Receipt */}
              <div className="space-y-6">
                {/* Destination Card */}
                <div className="bg-white dark:bg-[#121214] border border-[#E5E5E5] dark:border-[#27272A] p-6 shadow-xs">
                  <div className="flex items-center gap-2 pb-3 border-b border-[#ECEAE5] dark:border-[#27272A] mb-3">
                    <MapPin className="w-4 h-4 text-[#111111] dark:text-[#EDEDED]" />
                    <h3 className="font-display text-sm uppercase tracking-wider text-[#111111] dark:text-[#EDEDED]">
                      Delivery Destination
                    </h3>
                  </div>

                  <div className="text-xs font-sans text-[#111111] dark:text-[#EDEDED] space-y-1 leading-relaxed">
                    <p className="font-semibold text-sm">
                      {orderData?.addressInfo?.recipient ||
                        orderData?.addressInfo?.name ||
                        customerDisplayName}
                    </p>
                    <p className="text-[#555555] dark:text-[#A1A1AA]">
                      {orderData?.addressInfo?.address || "Registered Concierge Address"}
                    </p>
                    {orderData?.addressInfo?.city && (
                      <p className="text-[#555555] dark:text-[#A1A1AA]">
                        {orderData.addressInfo.city}
                        {orderData.addressInfo.pincode ? ` — PIN: ${orderData.addressInfo.pincode}` : ""}
                      </p>
                    )}
                    {orderData?.addressInfo?.phone && (
                      <p className="font-mono text-[11px] text-[#666666] dark:text-[#A1A1AA] pt-1">
                        Contact: {orderData.addressInfo.phone}
                      </p>
                    )}
                    <p className="font-mono text-[11px] text-[#666666] dark:text-[#A1A1AA]">
                      Recipient Email: {orderData?.customerEmail || "Verified in account"}
                    </p>
                  </div>
                </div>

                {/* Payment Verification Card */}
                <div className="bg-white dark:bg-[#121214] border border-[#E5E5E5] dark:border-[#27272A] p-6 shadow-xs">
                  <div className="flex items-center gap-2 pb-3 border-b border-[#ECEAE5] dark:border-[#27272A] mb-3">
                    <CreditCard className="w-4 h-4 text-[#111111] dark:text-[#EDEDED]" />
                    <h3 className="font-display text-sm uppercase tracking-wider text-[#111111] dark:text-[#EDEDED]">
                      Payment Receipt Info
                    </h3>
                  </div>

                  <div className="space-y-2 text-xs font-mono">
                    <div className="flex justify-between">
                      <span className="text-[#666666] dark:text-[#A1A1AA]">Gateway:</span>
                      <span className="font-bold text-[#111111] dark:text-[#EDEDED]">
                        {orderData?.payment_mode || orderData?.paymentMethod || "Razorpay"}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#666666] dark:text-[#A1A1AA]">Status:</span>
                      <span className="text-emerald-800 dark:text-emerald-400 font-bold">
                        {orderData?.payment_status || orderData?.paymentStatus || "Paid"}
                      </span>
                    </div>
                    {(orderData?.razorpay_payment_id || orderData?.paymentId) && (
                      <div className="pt-2 border-t border-[#F0F0F0] dark:border-[#27272A]">
                        <span className="text-[#666666] dark:text-[#A1A1AA] block text-[10px] uppercase">Transaction ID:</span>
                        <span className="text-[11px] font-bold text-[#111111] dark:text-[#EDEDED] break-all">
                          {orderData?.razorpay_payment_id || orderData?.paymentId}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Concierge Assistance */}
                <div className="bg-[#FAF9F6] dark:bg-[#18181B] border border-[#E5E5E5] dark:border-[#27272A] p-5 text-center">
                  <Sparkles className="w-4 h-4 text-[#111111] dark:text-[#EDEDED] mx-auto mb-1.5" />
                  <h4 className="font-display text-xs uppercase tracking-widest text-[#111111] dark:text-[#EDEDED]">
                    Concierge Assistance
                  </h4>
                  <p className="font-serif italic text-[11px] text-[#666666] dark:text-[#A1A1AA] mt-1 mb-3">
                    Have questions about alteration options or express delivery schedules?
                  </p>
                  <a
                    href="mailto:daylight.clothings@gmail.com?subject=Inquiry%20regarding%20Order%20"
                    className="inline-block text-xs font-mono font-bold text-[#111111] dark:text-[#EDEDED] underline hover:opacity-80"
                  >
                    Contact Concierge Desk
                  </a>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Render Email Receipt Modal for this order */}
      {orderData && (
        <EmailReceiptModal
          orderId={orderData._id || "latest"}
          recipientEmail={
            orderData.customerEmail ||
            orderData.addressInfo?.email ||
            user?.email ||
            "matavasihnodevimandir@gmail.com"
          }
          open={openEmailModal}
          onOpenChange={setOpenEmailModal}
        />
      )}
    </div>
  );
}

export default ShoppingOrderTracking;
