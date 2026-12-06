import React, { useState } from "react";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { DialogContent, DialogHeader, DialogTitle, DialogDescription } from "../ui/dialog";
import { Package, MapPin, MailCheck, Mail, QrCode } from "lucide-react";
import EmailReceiptModal from "./email-receipt-modal";

function ShoppingOrderDetailsView({ orderDetails }) {
  const { user } = useSelector((state) => state.auth);
  const navigate = useNavigate();
  const [showEmailModal, setShowEmailModal] = useState(false);
  const orderId = orderDetails?._id || orderDetails?.id || "ORD";
  const customerEmail =
    orderDetails?.customerEmail ||
    orderDetails?.addressInfo?.email ||
    user?.email ||
    "matavasihnodevimandir@gmail.com";

  return (
    <>
      <DialogContent className="w-[94vw] max-w-2xl lg:max-w-3xl bg-white dark:bg-[#121214] text-[#111111] dark:text-[#EDEDED] border border-[#E5E5E5] dark:border-[#27272A] p-6 sm:p-8 max-h-[90vh] overflow-y-auto rounded-xl shadow-2xl">
        <DialogHeader className="border-b border-[#E5E5E5] dark:border-[#27272A] pb-4 text-left">
          <div className="flex items-center justify-between gap-2 pr-6">
            <div>
              <DialogTitle className="text-xl font-bold font-sans text-[#111111] dark:text-[#EDEDED] tracking-tight flex items-center gap-2">
                <Package className="w-5 h-5 text-[#111111] dark:text-[#EDEDED]" />
                Order Confirmation
              </DialogTitle>
              <DialogDescription className="text-xs text-[#666666] dark:text-[#A1A1AA] font-mono mt-1">
                Receipt Reference: #{orderId}
              </DialogDescription>
            </div>
            {orderDetails?.orderStatus && (
              <Badge
                className={`py-1 px-3 text-xs font-mono font-bold uppercase tracking-wider ${
                  orderDetails?.orderStatus === "confirmed"
                    ? "bg-green-700 text-white"
                    : orderDetails?.orderStatus === "rejected"
                    ? "bg-red-700 text-white"
                    : orderDetails?.orderStatus === "delivered"
                    ? "bg-blue-700 text-white"
                    : "bg-[#111111] text-white dark:bg-[#27272A] dark:text-[#EDEDED]"
                }`}
              >
                {orderDetails?.orderStatus}
              </Badge>
            )}
          </div>
        </DialogHeader>

        {!orderDetails ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3 text-center">
            <div className="w-8 h-8 border-2 border-[#111111] dark:border-[#EDEDED] border-t-transparent rounded-full animate-spin" />
            <p className="font-mono text-xs uppercase tracking-widest text-[#666666] dark:text-[#A1A1AA]">Loading order records...</p>
          </div>
        ) : (
          <div className="grid gap-6 text-[#111111] dark:text-[#EDEDED] font-sans pt-2">
            {/* Metadata Card */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#FAF9F6] dark:bg-[#18181B] p-4 rounded-lg border border-[#E5E5E5] dark:border-[#27272A] text-sm">
              <div className="flex items-center justify-between p-2 bg-white dark:bg-[#121214] rounded border border-[#E5E5E5] dark:border-[#27272A]">
                <span className="font-medium text-xs text-[#666666] dark:text-[#A1A1AA] uppercase font-mono">Order ID</span>
                <span className="font-mono text-xs font-bold text-[#111111] dark:text-[#EDEDED] truncate max-w-[170px]" title={orderId}>
                  #{orderId}
                </span>
              </div>
              <div className="flex items-center justify-between p-2 bg-white dark:bg-[#121214] rounded border border-[#E5E5E5] dark:border-[#27272A]">
                <span className="font-medium text-xs text-[#666666] dark:text-[#A1A1AA] uppercase font-mono">Order Date</span>
                <span className="font-mono text-xs text-[#111111] dark:text-[#EDEDED]">
                  {orderDetails?.orderDate ? orderDetails.orderDate.split("T")[0] : "N/A"}
                </span>
              </div>
              <div className="flex items-center justify-between p-2 bg-white dark:bg-[#121214] rounded border border-[#E5E5E5] dark:border-[#27272A]">
                <span className="font-medium text-xs text-[#666666] dark:text-[#A1A1AA] uppercase font-mono">Order Total</span>
                <div className="text-right">
                  <span className="font-mono text-base font-bold text-[#111111] dark:text-[#EDEDED]">
                    ₹{orderDetails?.totalAmount}
                  </span>
                  {orderDetails?.couponApplied && (
                    <span className="block font-mono text-[10px] text-emerald-700 dark:text-emerald-400 font-semibold">
                      Saved ₹{orderDetails?.discountAmount?.toFixed ? orderDetails.discountAmount.toFixed(2) : orderDetails?.discountAmount} ({orderDetails?.couponCode})
                    </span>
                  )}
                </div>
              </div>
              <div className="flex items-center justify-between p-2 bg-white dark:bg-[#121214] rounded border border-[#E5E5E5] dark:border-[#27272A]">
                <span className="font-medium text-xs text-[#666666] dark:text-[#A1A1AA] uppercase font-mono">Payment Mode</span>
                <span className="uppercase text-xs font-bold text-blue-900 dark:text-blue-200 bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 rounded border border-blue-200 dark:border-blue-800/70 font-mono">
                  {orderDetails?.payment_mode || orderDetails?.paymentMethod || "Razorpay"}
                </span>
              </div>
              <div className="flex items-center justify-between p-2 bg-white dark:bg-[#121214] rounded border border-[#E5E5E5] dark:border-[#27272A] sm:col-span-2">
                <span className="font-medium text-xs text-[#666666] dark:text-[#A1A1AA] uppercase font-mono">Payment Status</span>
                <Badge
                  className={`font-mono text-xs font-bold py-0.5 px-2.5 ${
                    orderDetails?.payment_status === "Paid via Razorpay" ||
                    orderDetails?.paymentStatus === "Paid via Razorpay" ||
                    orderDetails?.paymentStatus === "paid"
                      ? "bg-green-100 dark:bg-emerald-950/70 text-green-800 dark:text-emerald-300 border border-green-300 dark:border-emerald-800"
                      : "bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800"
                  }`}
                >
                  {orderDetails?.payment_status || orderDetails?.paymentStatus || "pending"}
                </Badge>
              </div>
              {orderDetails?.razorpay_payment_id && (
                <div className="flex items-center justify-between p-2 bg-white dark:bg-[#121214] rounded border border-[#E5E5E5] dark:border-[#27272A] sm:col-span-2">
                  <span className="font-medium text-xs text-[#666666] dark:text-[#A1A1AA] uppercase font-mono">Transaction Ref</span>
                  <span className="font-mono text-xs text-emerald-800 dark:text-emerald-300 font-bold bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-200 dark:border-emerald-800">
                    {orderDetails.razorpay_payment_id}
                  </span>
                </div>
              )}

              {/* AUTOMATED EMAIL RECEIPT BANNER IN ORDER DETAILS */}
              <div className="p-3 bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 rounded sm:col-span-2 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <MailCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                  <div className="text-xs">
                    <span className="font-mono font-bold text-emerald-950 dark:text-emerald-200 uppercase">
                      Automated Nodemailer Receipt
                    </span>
                    <span className="block text-emerald-800 dark:text-emerald-300 text-[11px]">
                      Delivered to: <strong>{customerEmail}</strong>
                    </span>
                  </div>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setShowEmailModal(true)}
                  className="h-7 text-xs font-mono bg-white dark:bg-[#18181B] border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 flex items-center gap-1.5 cursor-pointer"
                >
                  <Mail className="w-3 h-3 text-emerald-700 dark:text-emerald-400" />
                  <span>View / Resend Email</span>
                </Button>
              </div>
            </div>

            {/* Ordered Line Items with Sizes */}
            <div className="space-y-3">
              <div className="font-bold text-xs uppercase tracking-wider text-[#111111] dark:text-[#EDEDED] flex items-center gap-1.5">
                <Package className="w-4 h-4 text-[#555555] dark:text-[#A1A1AA]" />
                Ordered Items & Sizes
              </div>
              <ul className="grid gap-2.5">
                {orderDetails?.cartItems && orderDetails?.cartItems.length > 0 ? (
                  orderDetails?.cartItems.map((item, index) => (
                    <li
                      key={`${item.productId?._id || item.productId || item._id || "item"}_${item.size || "M"}_${index}`}
                      className="flex items-center justify-between gap-4 p-3 bg-white dark:bg-[#18181B] border border-[#E5E5E5] dark:border-[#27272A] rounded-lg shadow-2xs"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {item.image ? (
                          <img
                            src={item.image}
                            alt={item.title}
                            className="w-14 h-16 object-cover rounded-md bg-gray-100 dark:bg-[#27272A] border border-[#E5E5E5] dark:border-[#3F3F46] shrink-0"
                          />
                        ) : (
                          <div className="w-14 h-16 bg-gray-100 dark:bg-[#27272A] rounded-md border border-[#E5E5E5] dark:border-[#3F3F46] shrink-0 flex items-center justify-center text-[10px] text-[#767676] dark:text-[#A1A1AA] font-mono">
                            NO IMG
                          </div>
                        )}
                        <div className="flex flex-col min-w-0">
                          <span className="font-bold text-[#111111] dark:text-[#EDEDED] truncate text-sm">
                            {item.title}
                          </span>
                          <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                            {(item.productCode || item.fixedProductId) && (
                              <span className="inline-flex items-center px-2 py-0.5 text-[10px] font-mono font-bold bg-neutral-100 dark:bg-[#27272A] text-neutral-900 dark:text-[#EDEDED] border border-neutral-300 dark:border-[#3F3F46] rounded">
                                ID: {item.productCode || item.fixedProductId}
                              </span>
                            )}
                            <span className="inline-flex items-center px-2 py-0.5 text-xs font-mono font-bold bg-[#111111] text-white dark:bg-[#EDEDED] dark:text-[#0B0B0B] rounded">
                              SIZE: {item.size || "M"}
                            </span>
                            {item.isPreOrder && (
                              <span className="inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono font-bold uppercase bg-amber-600 text-white rounded">
                                PRE-ORDER {item.preOrderReleaseDate ? `(${item.preOrderReleaseDate})` : ""}
                              </span>
                            )}
                            <span className="text-xs text-[#666666] dark:text-[#A1A1AA] font-mono">
                              ₹{item.price} each
                            </span>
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
                              className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#111111] hover:bg-black text-[#C5A880] border border-[#C5A880]/40 font-mono text-[9px] uppercase tracking-wider rounded cursor-pointer transition-colors"
                            >
                              <QrCode className="w-2.5 h-2.5" />
                              <span>Model Runway &amp; QR</span>
                            </button>
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-col items-end shrink-0 font-mono text-xs">
                        <span className="text-[#666666] dark:text-[#A1A1AA] font-medium">Qty: {item.quantity}</span>
                        <span className="font-bold text-[#111111] dark:text-[#EDEDED] text-sm mt-0.5">
                          ₹{(Number(item.price || 0) * Number(item.quantity || 1)).toFixed(2)}
                        </span>
                      </div>
                    </li>
                  ))
                ) : (
                  <li className="p-4 bg-[#FAF9F6] dark:bg-[#18181B] border border-dashed border-[#E5E5E5] dark:border-[#27272A] rounded-lg text-center text-xs text-[#666666] dark:text-[#A1A1AA] font-mono">
                    No products found in this order.
                  </li>
                )}
              </ul>
            </div>

            {/* Delivery & Recipient Details */}
            <div className="space-y-3">
              <div className="font-bold text-xs uppercase tracking-wider text-[#111111] dark:text-[#EDEDED] flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-[#555555] dark:text-[#A1A1AA]" />
                Delivery Information
              </div>
              <div className="grid gap-2 p-4 bg-[#FAF9F6] dark:bg-[#18181B] rounded-lg border border-[#E5E5E5] dark:border-[#27272A] text-xs text-[#111111] dark:text-[#EDEDED]">
                <div className="flex items-center justify-between">
                  <span className="text-[#666666] dark:text-[#A1A1AA] font-mono">Recipient:</span>
                  <span className="font-bold text-[#111111] dark:text-[#EDEDED] text-sm">{user?.userName || "Customer"}</span>
                </div>
                <div className="flex items-start justify-between">
                  <span className="text-[#666666] dark:text-[#A1A1AA] font-mono">Address:</span>
                  <span className="font-medium text-[#111111] dark:text-[#EDEDED] text-right max-w-[320px]">
                    {orderDetails?.addressInfo?.address || "N/A"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#666666] dark:text-[#A1A1AA] font-mono">City & Postal:</span>
                  <span className="font-medium text-[#111111] dark:text-[#EDEDED]">
                    {orderDetails?.addressInfo?.city || "N/A"} — {orderDetails?.addressInfo?.pincode || "N/A"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#666666] dark:text-[#A1A1AA] font-mono">Phone:</span>
                  <span className="font-mono font-medium text-[#111111] dark:text-[#EDEDED]">
                    {orderDetails?.addressInfo?.phone || "N/A"}
                  </span>
                </div>
                {orderDetails?.addressInfo?.notes && (
                  <div className="flex items-start justify-between pt-2 border-t border-[#E5E5E5] dark:border-[#27272A]">
                    <span className="text-[#666666] dark:text-[#A1A1AA] font-mono">Notes:</span>
                    <span className="text-[#555555] dark:text-[#D4D4D8] italic max-w-[320px] text-right">
                      {orderDetails.addressInfo.notes}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </DialogContent>

      {/* Email Receipt Modal */}
      <EmailReceiptModal
        orderId={orderId}
        recipientEmail={customerEmail}
        open={showEmailModal}
        onOpenChange={setShowEmailModal}
      />
    </>
  );
}

export default ShoppingOrderDetailsView;
