import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "../ui/dialog";
import { Label } from "../ui/label";
import { Input } from "../ui/input";
import { Badge } from "../ui/badge";
import { useDispatch, useSelector } from "react-redux";
import {
  getAllOrdersForAdmin,
  getOrderDetailsForAdmin,
  updateOrderStatus,
} from "@/store/admin/order-slice";
import { useToast } from "../ui/use-toast";
import PackageQrModal from "../shopping-view/package-qr-modal";
import {
  Package,
  MapPin,
  CreditCard,
  QrCode,
  ExternalLink,
  Save,
} from "lucide-react";

const ORDER_STATUS_OPTIONS = [
  { id: "pending", label: "Pending" },
  { id: "confirmed", label: "Confirmed" },
  { id: "inProcess", label: "In Process" },
  { id: "inShipping", label: "In Shipping" },
  { id: "delivered", label: "Delivered" },
  { id: "rejected", label: "Rejected" },
];

const PAYMENT_STATUS_OPTIONS = [
  { id: "pending", label: "Pending" },
  { id: "paid", label: "Paid" },
  { id: "Paid via Razorpay", label: "Paid via Razorpay" },
  { id: "failed", label: "Failed" },
  { id: "refunded", label: "Refunded" },
];

const PAYMENT_METHOD_OPTIONS = [
  { id: "Razorpay", label: "Razorpay" },
  { id: "COD", label: "COD" },
  { id: "UPI", label: "UPI" },
  { id: "Bank Transfer", label: "Bank Transfer" },
  { id: "Card", label: "Card" },
];

function getPaymentBadgeClasses(status) {
  const lower = String(status || "").toLowerCase();
  if (lower === "paid" || lower === "paid via razorpay") {
    return "bg-emerald-100 text-emerald-900 border border-emerald-300 dark:bg-emerald-950/80 dark:text-emerald-200 dark:border-emerald-700";
  }
  if (lower === "failed") {
    return "bg-red-100 text-red-900 border border-red-300 dark:bg-red-950/80 dark:text-red-200 dark:border-red-700";
  }
  if (lower === "refunded") {
    return "bg-purple-100 text-purple-900 border border-purple-300 dark:bg-purple-950/80 dark:text-purple-200 dark:border-purple-700";
  }
  return "bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-950/80 dark:text-amber-200 dark:border-amber-700";
}

function AdminOrderDetailsView({ orderDetails, onClose }) {
  const [formData, setFormData] = useState({
    orderStatus: "pending",
    paymentStatus: "pending",
    paymentMethod: "Razorpay",
    razorpay_payment_id: "",
    deliveryNotes: "",
  });
  const [qrModalItem, setQrModalItem] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const { user } = useSelector((state) => state.auth);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    if (!orderDetails) return;
    const rawPayStatus =
      orderDetails.payment_status || orderDetails.paymentStatus || "pending";
    const rawPayMode =
      orderDetails.payment_mode || orderDetails.paymentMethod || "Razorpay";

    setFormData({
      orderStatus: orderDetails.orderStatus || "pending",
      paymentStatus: PAYMENT_STATUS_OPTIONS.some((o) => o.id === rawPayStatus)
        ? rawPayStatus
        : "pending",
      paymentMethod: PAYMENT_METHOD_OPTIONS.some((o) => o.id === rawPayMode)
        ? rawPayMode
        : "Razorpay",
      razorpay_payment_id:
        orderDetails.razorpay_payment_id || orderDetails.paymentId || "",
      deliveryNotes: orderDetails.addressInfo?.notes || "",
    });
  }, [
    orderDetails?._id,
    orderDetails?.id,
    orderDetails?.orderStatus,
    orderDetails?.paymentStatus,
    orderDetails?.payment_status,
    orderDetails?.paymentMethod,
    orderDetails?.payment_mode,
    orderDetails?.razorpay_payment_id,
    orderDetails?.paymentId,
    orderDetails?.addressInfo?.notes,
  ]);

  async function handleSaveOrderChanges(event) {
    event.preventDefault();
    const targetId = orderDetails?._id || orderDetails?.id;

    if (!targetId) {
      toast({
        title: "Order reference missing",
        variant: "destructive",
      });
      return;
    }

    setIsSaving(true);
    try {
      const data = await dispatch(
        updateOrderStatus({
          id: targetId,
          orderStatus: formData.orderStatus,
          paymentStatus: formData.paymentStatus,
          paymentMethod: formData.paymentMethod,
          razorpay_payment_id: formData.razorpay_payment_id,
          deliveryNotes: formData.deliveryNotes,
        })
      );
      if (data?.payload?.success) {
        dispatch(getOrderDetailsForAdmin(targetId));
        dispatch(getAllOrdersForAdmin());
        toast({
          title: "Order & payment details updated successfully!",
        });
      } else {
        toast({
          title: data?.payload?.message || "Failed to update order",
          variant: "destructive",
        });
      }
    } finally {
      setIsSaving(false);
    }
  }

  const orderId = orderDetails?._id || orderDetails?.id || "ORD";
  const displayPaymentStatus =
    orderDetails?.payment_status || orderDetails?.paymentStatus || "pending";
  const displayPaymentMode =
    orderDetails?.payment_mode || orderDetails?.paymentMethod || "Razorpay";

  return (
    <>
      <DialogContent className="w-[94vw] max-w-2xl lg:max-w-3xl bg-white dark:bg-[#121214] text-neutral-950 dark:text-neutral-100 border border-neutral-200 dark:border-[#27272A] p-6 sm:p-8 max-h-[90vh] overflow-y-auto rounded-xl shadow-2xl">
        <DialogHeader className="border-b border-neutral-200 dark:border-[#27272A] pb-4 text-left">
          <div className="flex items-center justify-between gap-2 pr-6">
            <div>
              <DialogTitle className="text-xl font-bold font-sans text-neutral-950 dark:text-neutral-50 tracking-tight flex items-center gap-2">
                <Package className="w-5 h-5 text-neutral-900 dark:text-neutral-100" />
                Order &amp; Payment Management
              </DialogTitle>
              <DialogDescription className="text-xs text-neutral-600 dark:text-neutral-400 font-mono mt-1">
                Reference: #{orderId}
              </DialogDescription>
            </div>
            {orderDetails?.orderStatus && (
              <Badge
                className={`py-1 px-3 text-xs font-mono font-bold uppercase tracking-wider ${
                  orderDetails?.orderStatus === "confirmed"
                    ? "bg-emerald-700 text-white"
                    : orderDetails?.orderStatus === "rejected"
                    ? "bg-red-700 text-white"
                    : orderDetails?.orderStatus === "delivered"
                    ? "bg-blue-700 text-white"
                    : orderDetails?.orderStatus === "inProcess" ||
                      orderDetails?.orderStatus === "inShipping"
                    ? "bg-amber-600 text-white"
                    : "bg-neutral-900 dark:bg-neutral-700 text-white"
                }`}
              >
                {orderDetails?.orderStatus}
              </Badge>
            )}
          </div>
        </DialogHeader>

        {!orderDetails ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3 text-center">
            <div className="w-8 h-8 border-2 border-neutral-900 dark:border-neutral-100 border-t-transparent rounded-full animate-spin" />
            <p className="font-mono text-xs uppercase tracking-widest text-neutral-600 dark:text-neutral-400">
              Fetching order details...
            </p>
          </div>
        ) : (
          <div className="grid gap-6 text-neutral-950 dark:text-neutral-100 font-sans pt-2">
            {/* Metadata Summary Card */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-neutral-50 dark:bg-[#18181B] p-4 rounded-lg border border-neutral-200 dark:border-[#27272A] text-sm">
              <div className="flex items-center justify-between p-2.5 bg-white dark:bg-[#121214] rounded border border-neutral-200 dark:border-[#27272A]">
                <span className="font-medium text-xs text-neutral-600 dark:text-neutral-400 uppercase font-mono">
                  Order ID
                </span>
                <span
                  className="font-mono text-xs font-bold text-neutral-950 dark:text-neutral-100 truncate max-w-[170px]"
                  title={orderId}
                >
                  {orderId}
                </span>
              </div>

              <div className="flex items-center justify-between p-2.5 bg-white dark:bg-[#121214] rounded border border-neutral-200 dark:border-[#27272A]">
                <span className="font-medium text-xs text-neutral-600 dark:text-neutral-400 uppercase font-mono">
                  Date
                </span>
                <span className="font-mono text-xs text-neutral-950 dark:text-neutral-100">
                  {orderDetails?.orderDate ? orderDetails.orderDate.split("T")[0] : "N/A"}
                </span>
              </div>

              <div className="flex items-center justify-between p-2.5 bg-white dark:bg-[#121214] rounded border border-neutral-200 dark:border-[#27272A]">
                <span className="font-medium text-xs text-neutral-600 dark:text-neutral-400 uppercase font-mono">
                  Total Price
                </span>
                <div className="text-right">
                  <span className="font-mono text-base font-bold text-neutral-950 dark:text-neutral-50">
                    ₹{orderDetails?.totalAmount}
                  </span>
                  {orderDetails?.couponApplied && (
                    <span className="block font-mono text-[10px] text-emerald-700 dark:text-emerald-400 font-semibold">
                      Saved ₹{orderDetails?.discountAmount} ({orderDetails?.couponCode})
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between p-2.5 bg-white dark:bg-[#121214] rounded border border-neutral-200 dark:border-[#27272A]">
                <span className="font-medium text-xs text-neutral-600 dark:text-neutral-400 uppercase font-mono">
                  Payment Mode
                </span>
                <span className="uppercase text-xs font-mono font-bold text-blue-900 dark:text-blue-200 bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 rounded border border-blue-200 dark:border-blue-800">
                  {displayPaymentMode}
                </span>
              </div>

              <div className="flex items-center justify-between p-2.5 bg-white dark:bg-[#121214] rounded border border-neutral-200 dark:border-[#27272A] sm:col-span-2">
                <span className="font-medium text-xs text-neutral-600 dark:text-neutral-400 uppercase font-mono">
                  Payment Status
                </span>
                <Badge
                  className={`font-mono text-xs font-bold py-0.5 px-2.5 ${getPaymentBadgeClasses(
                    displayPaymentStatus
                  )}`}
                >
                  {displayPaymentStatus}
                </Badge>
              </div>

              {orderDetails?.razorpay_order_id && (
                <div className="flex items-center justify-between p-2.5 bg-white dark:bg-[#121214] rounded border border-neutral-200 dark:border-[#27272A] sm:col-span-2">
                  <span className="font-medium text-xs text-neutral-600 dark:text-neutral-400 uppercase font-mono">
                    Gateway Order ID
                  </span>
                  <span className="font-mono text-xs text-neutral-800 dark:text-neutral-200">
                    {orderDetails.razorpay_order_id}
                  </span>
                </div>
              )}

              {(orderDetails?.razorpay_payment_id || orderDetails?.paymentId) && (
                <div className="flex items-center justify-between p-2.5 bg-white dark:bg-[#121214] rounded border border-neutral-200 dark:border-[#27272A] sm:col-span-2">
                  <span className="font-medium text-xs text-neutral-600 dark:text-neutral-400 uppercase font-mono">
                    Payment Ref / ID
                  </span>
                  <span className="font-mono text-xs text-emerald-800 dark:text-emerald-200 font-bold bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-200 dark:border-emerald-800">
                    {orderDetails.razorpay_payment_id || orderDetails.paymentId}
                  </span>
                </div>
              )}
            </div>

            {/* Ordered Line Items with Fixed Product ID & Packaging QR */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="font-bold text-xs uppercase tracking-wider text-neutral-900 dark:text-neutral-100 flex items-center gap-1.5">
                  <Package className="w-4 h-4 text-neutral-700 dark:text-neutral-300" />
                  Ordered Items, Sizes &amp; Packaging QR
                </div>
                <span className="text-xs font-mono text-neutral-600 dark:text-neutral-400">
                  {orderDetails?.cartItems?.length || 0} line items
                </span>
              </div>

              <ul className="grid gap-2.5">
                {orderDetails?.cartItems && orderDetails?.cartItems.length > 0 ? (
                  orderDetails?.cartItems.map((item, index) => {
                    const fixedId =
                      item.productCode ||
                      item.fixedProductId ||
                      item.productId?._id ||
                      item.productId ||
                      item._id ||
                      "";

                    return (
                      <li
                        key={`${fixedId || "item"}_${item.size || "M"}_${index}`}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-white dark:bg-[#18181B] border border-neutral-200 dark:border-[#27272A] rounded-lg"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {String(item?.image || "").trim() ? (
                            <img
                              src={String(item.image).trim()}
                              alt={item.title || "Item"}
                              className="w-14 h-16 object-cover rounded-md bg-neutral-100 dark:bg-[#222226] border border-neutral-200 dark:border-[#27272A] shrink-0"
                            />
                          ) : (
                            <div className="w-14 h-16 bg-neutral-100 dark:bg-[#222226] rounded-md border border-neutral-200 dark:border-[#27272A] shrink-0 flex items-center justify-center text-[10px] text-neutral-500 font-mono">
                              NO IMG
                            </div>
                          )}
                          <div className="flex flex-col min-w-0">
                            <span className="font-bold text-neutral-950 dark:text-neutral-100 truncate text-sm">
                              {item.title}
                            </span>
                            <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                              {fixedId && (
                                <span className="inline-flex items-center px-2 py-0.5 text-[10px] font-mono font-bold bg-neutral-100 dark:bg-[#27272A] text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-[#3F3F46] rounded">
                                  ID: {fixedId}
                                </span>
                              )}
                              <span className="inline-flex items-center px-2 py-0.5 text-[10px] font-mono font-bold bg-neutral-950 dark:bg-neutral-100 text-white dark:text-neutral-950 rounded">
                                SIZE: {item.size || "M"}
                              </span>
                              {item.isPreOrder && (
                                <span className="inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono font-bold uppercase bg-amber-600 text-white rounded">
                                  PRE-ORDER{" "}
                                  {item.preOrderReleaseDate
                                    ? `(${item.preOrderReleaseDate})`
                                    : ""}
                                </span>
                              )}
                              <span className="text-xs text-neutral-600 dark:text-neutral-400 font-mono">
                                ₹{item.price} each
                              </span>
                            </div>

                            {fixedId && (
                              <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setQrModalItem({
                                      _id: item.productId?._id || item.productId || item._id,
                                      productCode: item.productCode || fixedId,
                                      qrSerial: `DAYLIGHT-ATELIER-${String(fixedId).toUpperCase()}`,
                                      title: item.title,
                                      price: item.price,
                                      image: item.image,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 px-2 py-0.5 bg-neutral-950 hover:bg-black text-[#C5A880] border border-[#C5A880]/40 font-mono text-[10px] uppercase tracking-wider rounded cursor-pointer transition-colors"
                                >
                                  <QrCode className="w-3 h-3" />
                                  <span>Print QR Card</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (onClose) onClose();
                                    navigate(`/experience/${fixedId}`);
                                  }}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 bg-neutral-100 dark:bg-[#27272A] hover:bg-neutral-200 dark:hover:bg-[#3F3F46] text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-[#3F3F46] font-mono text-[10px] uppercase tracking-wider rounded cursor-pointer transition-colors"
                                >
                                  <ExternalLink className="w-3 h-3" />
                                  <span>Runway</span>
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="flex sm:flex-col items-center sm:items-end justify-between shrink-0 font-mono text-xs border-t sm:border-t-0 pt-2 sm:pt-0 border-neutral-200 dark:border-[#27272A]">
                          <span className="text-neutral-600 dark:text-neutral-400 font-medium">
                            Qty: {item.quantity}
                          </span>
                          <span className="font-bold text-neutral-950 dark:text-neutral-100 text-sm sm:mt-0.5">
                            ₹
                            {(
                              Number(item.price || 0) * Number(item.quantity || 1)
                            ).toFixed(2)}
                          </span>
                        </div>
                      </li>
                    );
                  })
                ) : (
                  <li className="p-4 bg-neutral-50 dark:bg-[#18181B] border border-dashed border-neutral-300 dark:border-[#3F3F46] rounded-lg text-center text-xs text-neutral-600 dark:text-neutral-400 font-mono">
                    No products registered in this order record.
                  </li>
                )}
              </ul>
            </div>

            {/* Shipping & Recipient Details */}
            <div className="space-y-3">
              <div className="font-bold text-xs uppercase tracking-wider text-neutral-900 dark:text-neutral-100 flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-neutral-700 dark:text-neutral-300" />
                Delivery &amp; Recipient Information
              </div>
              <div className="grid gap-2 p-4 bg-neutral-50 dark:bg-[#18181B] rounded-lg border border-neutral-200 dark:border-[#27272A] text-xs text-neutral-900 dark:text-neutral-100">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-neutral-600 dark:text-neutral-400 font-mono">
                    Recipient:
                  </span>
                  <span className="font-bold text-neutral-950 dark:text-neutral-50 text-sm">
                    {orderDetails?.addressInfo?.name ||
                      orderDetails?.customerName ||
                      user?.userName ||
                      "Customer"}
                  </span>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <span className="text-neutral-600 dark:text-neutral-400 font-mono">
                    Address:
                  </span>
                  <span className="font-medium text-neutral-900 dark:text-neutral-100 text-right max-w-[320px]">
                    {orderDetails?.addressInfo?.address || "N/A"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-neutral-600 dark:text-neutral-400 font-mono">
                    City &amp; Postal:
                  </span>
                  <span className="font-medium text-neutral-900 dark:text-neutral-100">
                    {orderDetails?.addressInfo?.city || "N/A"} —{" "}
                    {orderDetails?.addressInfo?.pincode || "N/A"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-neutral-600 dark:text-neutral-400 font-mono">
                    Phone:
                  </span>
                  <span className="font-mono font-medium text-neutral-900 dark:text-neutral-100">
                    {orderDetails?.addressInfo?.phone || "N/A"}
                  </span>
                </div>
              </div>
            </div>

            {/* Full Order & Payment Edit Form */}
            <div className="pt-4 border-t border-neutral-200 dark:border-[#27272A]">
              <div className="font-bold text-xs uppercase tracking-wider text-neutral-900 dark:text-neutral-100 flex items-center gap-1.5 mb-3">
                <CreditCard className="w-4 h-4 text-neutral-700 dark:text-neutral-300" />
                Edit Order &amp; Payment Details
              </div>

              <form onSubmit={handleSaveOrderChanges} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <Label
                      htmlFor="admin-order-status-select"
                      className="text-[11px] font-mono font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider"
                    >
                      Order Status
                    </Label>
                    <select
                      id="admin-order-status-select"
                      value={formData.orderStatus}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          orderStatus: e.target.value,
                        }))
                      }
                      disabled={isSaving}
                      className="w-full h-10 px-3 text-xs font-sans font-medium bg-white dark:bg-[#18181B] text-neutral-950 dark:text-neutral-100 border border-neutral-300 dark:border-[#3F3F46] rounded-md focus:outline-none focus:border-neutral-900 dark:focus:border-white cursor-pointer disabled:opacity-60"
                    >
                      {ORDER_STATUS_OPTIONS.map((option) => (
                        <option
                          key={option.id}
                          value={option.id}
                          className="bg-white dark:bg-[#18181B] text-neutral-950 dark:text-neutral-100"
                        >
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <Label
                      htmlFor="admin-payment-status-select"
                      className="text-[11px] font-mono font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider"
                    >
                      Payment Status
                    </Label>
                    <select
                      id="admin-payment-status-select"
                      value={formData.paymentStatus}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          paymentStatus: e.target.value,
                        }))
                      }
                      disabled={isSaving}
                      className="w-full h-10 px-3 text-xs font-sans font-medium bg-white dark:bg-[#18181B] text-neutral-950 dark:text-neutral-100 border border-neutral-300 dark:border-[#3F3F46] rounded-md focus:outline-none focus:border-neutral-900 dark:focus:border-white cursor-pointer disabled:opacity-60"
                    >
                      {PAYMENT_STATUS_OPTIONS.map((option) => (
                        <option
                          key={option.id}
                          value={option.id}
                          className="bg-white dark:bg-[#18181B] text-neutral-950 dark:text-neutral-100"
                        >
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <Label
                      htmlFor="admin-payment-mode-select"
                      className="text-[11px] font-mono font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider"
                    >
                      Payment Mode
                    </Label>
                    <select
                      id="admin-payment-mode-select"
                      value={formData.paymentMethod}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          paymentMethod: e.target.value,
                        }))
                      }
                      disabled={isSaving}
                      className="w-full h-10 px-3 text-xs font-sans font-medium bg-white dark:bg-[#18181B] text-neutral-950 dark:text-neutral-100 border border-neutral-300 dark:border-[#3F3F46] rounded-md focus:outline-none focus:border-neutral-900 dark:focus:border-white cursor-pointer disabled:opacity-60"
                    >
                      {PAYMENT_METHOD_OPTIONS.map((option) => (
                        <option
                          key={option.id}
                          value={option.id}
                          className="bg-white dark:bg-[#18181B] text-neutral-950 dark:text-neutral-100"
                        >
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label
                      htmlFor="admin-payment-ref-input"
                      className="text-[11px] font-mono font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider"
                    >
                      Payment Reference / Transaction ID
                    </Label>
                    <Input
                      id="admin-payment-ref-input"
                      type="text"
                      value={formData.razorpay_payment_id}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          razorpay_payment_id: e.target.value,
                        }))
                      }
                      placeholder="e.g. pay_xxx, UPI UTR, or COD receipt"
                      disabled={isSaving}
                      className="h-10 text-xs font-mono bg-white dark:bg-[#18181B] text-neutral-950 dark:text-neutral-100 placeholder:text-neutral-500 dark:placeholder:text-neutral-400 border-neutral-300 dark:border-[#3F3F46]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label
                      htmlFor="admin-delivery-notes-input"
                      className="text-[11px] font-mono font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider"
                    >
                      Delivery / Admin Notes
                    </Label>
                    <Input
                      id="admin-delivery-notes-input"
                      type="text"
                      value={formData.deliveryNotes}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          deliveryNotes: e.target.value,
                        }))
                      }
                      placeholder="Tracking number, courier note, or payment remark"
                      disabled={isSaving}
                      className="h-10 text-xs bg-white dark:bg-[#18181B] text-neutral-950 dark:text-neutral-100 placeholder:text-neutral-500 dark:placeholder:text-neutral-400 border-neutral-300 dark:border-[#3F3F46]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSaving}
                  className="w-full h-11 bg-neutral-950 dark:bg-white hover:bg-neutral-800 dark:hover:bg-neutral-200 text-white dark:text-neutral-950 uppercase font-sans tracking-[0.18em] text-xs font-semibold shadow-md transition-colors cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-2 rounded-md"
                >
                  <Save className="w-4 h-4" />
                  <span>
                    {isSaving ? "Saving Changes..." : "Save Order & Payment Changes"}
                  </span>
                </button>
              </form>
            </div>
          </div>
        )}
      </DialogContent>
      <PackageQrModal
        open={Boolean(qrModalItem)}
        onOpenChange={(isOpen) => {
          if (!isOpen) setQrModalItem(null);
        }}
        product={qrModalItem}
      />
    </>
  );
}

export default AdminOrderDetailsView;
