import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  Check,
  Package,
  ShoppingBag,
  ShieldCheck,
  MailCheck,
  Loader2,
  RefreshCw,
  Lock,
  LogIn,
  UserPlus,
} from "lucide-react";
import { useSelector } from "react-redux";
import { useToast } from "@/components/ui/use-toast";
import axios from "axios";
import { API_URL } from "@/config/api";
import EmailReceiptModal from "@/components/shopping-view/email-receipt-modal";

function PaymentSuccessPage() {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useSelector((state) => state.auth);
  const { toast } = useToast();

  const isLoggedIn = Boolean(isAuthenticated && user?.id);

  const [orderId, setOrderId] = useState("");
  const [orderEmail, setOrderEmail] = useState("");
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [isResendingQuick, setIsResendingQuick] = useState(false);

  useEffect(() => {
    if (!isLoggedIn) {
      setOrderId("");
      setOrderEmail("");
      setShowEmailModal(false);
      return;
    }

    async function resolveOrder() {
      let resolvedId = null;
      let resolvedEmail = null;

      try {
        const storedId = sessionStorage.getItem("currentOrderId");
        if (storedId) resolvedId = JSON.parse(storedId);
        const storedEmail =
          sessionStorage.getItem("currentOrderEmail") ||
          localStorage.getItem("checkout_customer_email");
        if (storedEmail) resolvedEmail = JSON.parse(storedEmail);
      } catch (_) {}

      if (resolvedId) {
        setOrderId(resolvedId);
      } else {
        try {
          const res = await axios.get(
            `${API_URL}/api/shop/order/email-preview/latest`,
            { withCredentials: true }
          );
          if (res.data?.success && res.data.orderId) {
            setOrderId(res.data.orderId);
            if (!resolvedEmail && res.data.recipientEmail) {
              resolvedEmail = res.data.recipientEmail;
            }
          }
        } catch (_) {}
      }

      if (resolvedEmail) {
        setOrderEmail(resolvedEmail);
      } else if (user?.email) {
        setOrderEmail(user.email);
      } else {
        setOrderEmail("");
      }
    }

    resolveOrder();
  }, [isLoggedIn, user?.id, user?.email]);

  async function handleQuickResend() {
    if (!isLoggedIn) return;
    const target = orderEmail || user?.email || "";
    if (!target) {
      toast({
        title: "No email address associated with this account",
        variant: "destructive",
      });
      return;
    }
    setIsResendingQuick(true);
    try {
      const resolvedName =
        user?.userName ||
        (target && target.includes("@") ? target.split("@")[0] : "Customer");

      const res = await axios.post(
        `${API_URL}/api/shop/order/email/resend`,
        {
          orderId: orderId || "latest",
          email: target,
          name: resolvedName,
        },
        { withCredentials: true }
      );

      if (res.data?.success) {
        toast({
          title: "Confirmation Email Sent!",
          description: `Dispatched to ${target}. Check your inbox or spam folder.`,
        });
      } else {
        toast({
          title: "Email Dispatch Status",
          description: res.data?.message || "Confirmation email triggered.",
        });
      }
    } catch (err) {
      toast({
        title: "Email Dispatcher",
        description: err.response?.data?.message || "Could not resend confirmation email.",
        variant: "destructive",
      });
    } finally {
      setIsResendingQuick(false);
    }
  }

  if (!isLoggedIn) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] dark:bg-[#0B0B0B] text-[#111111] dark:text-[#EDEDED] pt-28 sm:pt-36 md:pt-40 pb-20 px-4 sm:px-6 lg:px-8 flex items-center justify-center transition-colors">
        <div className="max-w-lg w-full bg-white dark:bg-[#121214] border border-[#E5E5E5] dark:border-[#27272A] p-7 sm:p-10 shadow-sm text-center space-y-5">
          <div className="w-16 h-16 bg-[#FAF9F6] dark:bg-[#18181B] border border-[#E5E5E5] dark:border-[#27272A] rounded-full flex items-center justify-center mx-auto">
            <Lock className="w-7 h-7 text-[#111111] dark:text-[#EDEDED]" />
          </div>

          <div className="space-y-2">
            <span className="font-sans text-[10px] sm:text-[11px] uppercase tracking-[0.3em] text-[#666666] dark:text-[#A1A1AA] block font-medium">
              MAISON DAYLIGHT // ACCOUNT REQUIRED
            </span>
            <h1 className="font-display text-2xl sm:text-3xl uppercase tracking-[0.12em] font-normal text-[#111111] dark:text-[#EDEDED]">
              OPEN YOUR ACCOUNT
            </h1>
            <p className="font-serif italic text-[#555555] dark:text-[#A1A1AA] text-xs sm:text-sm max-w-md mx-auto leading-relaxed">
              You are currently signed out. Sign in or register to view your order confirmation details and receipts.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <Button
              type="button"
              onClick={() => navigate("/auth/login")}
              className="w-full sm:w-auto flex-1 py-3 px-6 bg-[#111111] hover:bg-black text-white dark:bg-[#EDEDED] dark:text-[#0B0B0B] dark:hover:bg-white font-sans text-xs uppercase tracking-[0.18em] font-semibold rounded-none flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>Open Account / Login</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate("/auth/register")}
              className="w-full sm:w-auto flex-1 py-3 px-6 bg-white dark:bg-[#18181B] hover:bg-[#F5F5F5] dark:hover:bg-[#27272A] text-[#111111] dark:text-[#EDEDED] border border-[#111111] dark:border-[#52525B] font-sans text-xs uppercase tracking-[0.18em] font-semibold rounded-none flex items-center justify-center gap-2 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>Register</span>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const displayEmail = orderEmail || user?.email || "";

  return (
    <div className="min-h-screen bg-[#FAF9F6] dark:bg-[#0B0B0B] text-[#111111] dark:text-[#EDEDED] pt-28 sm:pt-36 md:pt-40 pb-20 px-4 sm:px-6 lg:px-8 flex items-center justify-center transition-colors">
      <div className="max-w-xl w-full bg-white dark:bg-[#121214] border border-[#E5E5E5] dark:border-[#27272A] p-6 sm:p-10 shadow-sm text-center">
        {/* Success Icon */}
        <div className="w-16 h-16 sm:w-20 sm:h-20 bg-[#111111] text-white dark:bg-[#EDEDED] dark:text-[#0B0B0B] rounded-full flex items-center justify-center mx-auto mb-5 shadow-md">
          <Check className="w-8 h-8 sm:w-10 sm:h-10 stroke-[2.5]" />
        </div>

        {/* Eyebrow */}
        <span className="font-sans text-[10px] sm:text-[11px] uppercase tracking-[0.3em] text-[#666666] dark:text-[#A1A1AA] block mb-2 font-medium">
          MAISON DAYLIGHT // ORDER CONFIRMED
        </span>

        {/* Heading */}
        <h1 className="font-display text-2xl sm:text-3xl md:text-4xl uppercase tracking-[0.12em] font-normal text-[#111111] dark:text-[#EDEDED] mb-2">
          PAYMENT SUCCESSFUL
        </h1>

        <p className="font-serif italic text-[#555555] dark:text-[#A1A1AA] text-xs sm:text-sm mb-6 max-w-md mx-auto leading-relaxed">
          Thank you for your acquisition. Your order has been registered, and our master artisans are curating your pieces with signature atelier packaging.
        </p>

        {/* Order ID Receipt Reference */}
        {orderId && (
          <div className="bg-[#FAF9F6] dark:bg-[#18181B] border border-[#E5E5E5] dark:border-[#27272A] p-3 mb-5 rounded flex flex-col sm:flex-row items-center justify-between gap-2 max-w-md mx-auto text-left">
            <span className="font-sans text-[11px] uppercase tracking-wider text-[#666666] dark:text-[#A1A1AA]">
              RECEIPT REFERENCE:
            </span>
            <span className="font-mono text-xs font-bold text-[#111111] dark:text-[#EDEDED] bg-white dark:bg-[#121214] px-2.5 py-1 border border-[#E0E0E0] dark:border-[#3F3F46] rounded">
              #{orderId}
            </span>
          </div>
        )}

        {/* Simple Email Confirmation Notice */}
        {displayEmail && (
          <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 rounded p-3.5 mb-6 max-w-md mx-auto text-left flex items-start gap-3">
            <MailCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-xs text-[#222222] dark:text-emerald-100 leading-snug">
                Order confirmation email sent to{" "}
                <strong className="font-semibold text-[#000000] dark:text-white break-all">
                  {displayEmail}
                </strong>
              </p>
              <div className="mt-2 flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleQuickResend}
                  disabled={isResendingQuick}
                  className="h-6 text-[11px] px-2 bg-white dark:bg-[#18181B] border-[#D4D4D8] dark:border-emerald-800 text-[#111111] dark:text-[#EDEDED] hover:bg-[#F5F5F5] dark:hover:bg-[#27272A] flex items-center gap-1 cursor-pointer"
                >
                  {isResendingQuick ? (
                    <Loader2 className="w-2.5 h-2.5 animate-spin" />
                  ) : (
                    <RefreshCw className="w-2.5 h-2.5" />
                  )}
                  Resend email
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Security & Shipping Notes */}
        <div className="flex items-center justify-center gap-2 text-[10px] uppercase font-sans tracking-wider text-[#666666] dark:text-[#A1A1AA] mb-6">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
          <span>Complimentary Express Shipping Included</span>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 max-w-lg mx-auto">
          {orderId && (
            <Button
              onClick={() => navigate(`/shop/order-tracking?orderId=${orderId}`)}
              className="w-full sm:w-auto flex-1 py-3 px-5 bg-emerald-800 hover:bg-emerald-900 text-white font-sans text-xs uppercase tracking-[0.18em] font-medium transition-all flex items-center justify-center gap-2 rounded-none cursor-pointer shadow-xs"
            >
              <Package className="w-4 h-4" />
              <span>Track Live Status</span>
            </Button>
          )}

          <Button
            onClick={() => navigate("/shop/account?tab=orders")}
            className="w-full sm:w-auto flex-1 py-3 px-5 bg-[#111111] hover:bg-black text-white dark:bg-[#EDEDED] dark:text-[#0B0B0B] dark:hover:bg-white font-sans text-xs uppercase tracking-[0.18em] font-medium transition-all flex items-center justify-center gap-2 rounded-none cursor-pointer"
          >
            <span>My Orders</span>
          </Button>

          <Button
            variant="outline"
            onClick={() => navigate("/shop/listing")}
            className="w-full sm:w-auto flex-1 py-3 px-5 bg-white dark:bg-[#18181B] hover:bg-[#F5F5F5] dark:hover:bg-[#27272A] text-[#111111] dark:text-[#EDEDED] border border-[#111111] dark:border-[#52525B] font-sans text-xs uppercase tracking-[0.18em] font-medium transition-all flex items-center justify-center gap-2 rounded-none cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Storefront</span>
          </Button>
        </div>
      </div>

      {/* Rendered Nodemailer Confirmation Email Modal */}
      <EmailReceiptModal
        orderId={orderId}
        recipientEmail={displayEmail}
        open={showEmailModal}
        onOpenChange={setShowEmailModal}
      />
    </div>
  );
}

export default PaymentSuccessPage;