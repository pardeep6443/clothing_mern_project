import React, { useState, useEffect } from "react";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/use-toast";
import axios from "axios";
import { API_URL } from "@/config/api";
import {
  Mail,
  MailCheck,
  Loader2,
  Send,
  Copy,
  Check,
  Lock,
  LogIn,
  UserPlus,
  ShoppingBag,
} from "lucide-react";

export default function EmailReceiptModal({
  orderId,
  recipientEmail,
  open,
  onOpenChange,
}) {
  const { user, isAuthenticated } = useSelector((state) => state.auth);
  const { toast } = useToast();
  const navigate = useNavigate();

  const isLoggedIn = Boolean(isAuthenticated && user?.id);

  const [emailHtml, setEmailHtml] = useState("");
  const [resolvedOrderId, setResolvedOrderId] = useState("");
  const [isLoadingHtml, setIsLoadingHtml] = useState(false);
  const [resendEmail, setResendEmail] = useState("");
  const [isResending, setIsResending] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [emptyNotice, setEmptyNotice] = useState("");

  useEffect(() => {
    if (!isLoggedIn) {
      setEmailHtml("");
      setResolvedOrderId("");
      setResendEmail("");
      setEmptyNotice("");
      return;
    }
    if (recipientEmail) {
      setResendEmail(recipientEmail);
    } else if (user?.email) {
      setResendEmail(user.email);
    }
  }, [isLoggedIn, recipientEmail, user?.email]);

  useEffect(() => {
    if (!open) return;
    if (!isLoggedIn) {
      setEmailHtml("");
      setResolvedOrderId("");
      setEmptyNotice("");
      return;
    }
    if (orderId) {
      loadEmailPreview();
    }
  }, [open, orderId, isLoggedIn, user?.id]);

  async function loadEmailPreview() {
    if (!isLoggedIn) return;
    setIsLoadingHtml(true);
    setEmptyNotice("");
    setEmailHtml("");
    try {
      const targetId = orderId || "latest";
      const res = await axios.get(
        `${API_URL}/api/shop/order/email-preview/${encodeURIComponent(targetId)}`,
        { withCredentials: true }
      );
      if (res.data?.success && res.data.html) {
        setEmailHtml(res.data.html);
        setResolvedOrderId(res.data.orderId || targetId);
        if (res.data.recipientEmail) {
          setResendEmail(res.data.recipientEmail);
        }
      } else {
        setEmptyNotice(res.data?.message || "No order receipt found for your account yet.");
      }
    } catch (err) {
      if (err?.response?.status === 404) {
        setEmptyNotice("No order confirmation receipts found under your account yet.");
      } else if (err?.response?.status === 401) {
        setEmptyNotice("");
      } else {
        setEmptyNotice(
          err?.response?.data?.message || "Could not load your order confirmation receipt."
        );
      }
    } finally {
      setIsLoadingHtml(false);
    }
  }

  async function handleResendEmail(e) {
    if (e) e.preventDefault();
    if (!isLoggedIn) return;
    const target = resendEmail?.trim() || recipientEmail || user?.email || "";
    if (!target) {
      toast({
        title: "Please enter a recipient email address",
        variant: "destructive",
      });
      return;
    }
    setIsResending(true);

    try {
      const resolvedName =
        user?.userName ||
        (target && target.includes("@") ? target.split("@")[0] : "Customer");

      const res = await axios.post(
        `${API_URL}/api/shop/order/email/resend`,
        {
          orderId: resolvedOrderId || orderId || "latest",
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
        loadEmailPreview();
      } else {
        toast({
          title: "Dispatch Status",
          description: res.data?.message || "Triggered confirmation email.",
        });
      }
    } catch (err) {
      toast({
        title: "Dispatch notice",
        description: err.response?.data?.message || err.message,
        variant: "destructive",
      });
    } finally {
      setIsResending(false);
    }
  }

  function handleCopyShareLink() {
    if (!isLoggedIn || !resolvedOrderId) return;
    const url = `${API_URL}/api/shop/order/email-preview/${resolvedOrderId}?format=html`;
    navigator.clipboard.writeText(url).then(() => {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
      toast({ title: "Link copied to clipboard" });
    });
  }

  function handleNavigateAuth(path) {
    if (onOpenChange) onOpenChange(false);
    navigate(path);
  }

  const effectiveEmail = resendEmail || recipientEmail || user?.email || "";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl w-full max-h-[90vh] bg-white dark:bg-[#121214] border border-[#E5E5E5] dark:border-[#27272A] p-0 rounded-xl overflow-hidden shadow-2xl flex flex-col text-[#111111] dark:text-[#EDEDED]">
        {/* Header */}
        <DialogHeader className="p-4 sm:p-5 bg-[#FAF9F6] dark:bg-[#18181B] border-b border-[#E5E5E5] dark:border-[#27272A] text-left">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <DialogTitle className="text-base font-bold font-mono uppercase tracking-wider text-[#111111] dark:text-[#EDEDED] flex items-center gap-2">
                {isLoggedIn ? (
                  <MailCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <Lock className="w-5 h-5 text-[#111111] dark:text-[#EDEDED]" />
                )}
                Order Confirmation Receipt
              </DialogTitle>
              <DialogDescription className="text-xs text-[#666666] dark:text-[#A1A1AA] mt-0.5">
                {isLoggedIn ? (
                  <>
                    Recipient:{" "}
                    <strong className="text-[#111111] dark:text-[#EDEDED] font-semibold">
                      {effectiveEmail || "Your Account"}
                    </strong>
                    {resolvedOrderId ? ` • Order #${resolvedOrderId}` : ""}
                  </>
                ) : (
                  "Sign in or create an account to access your private order receipts."
                )}
              </DialogDescription>
            </div>
          </div>

          {/* Quick Resend Action Bar (Only when logged in AND an order receipt exists) */}
          {isLoggedIn && emailHtml && (
            <div className="mt-3 pt-3 border-t border-[#E5E5E5] dark:border-[#27272A] flex flex-col sm:flex-row items-center justify-between gap-2">
              <form
                onSubmit={handleResendEmail}
                className="flex items-center gap-2 w-full sm:w-auto flex-1"
              >
                <div className="relative flex-1 max-w-sm">
                  <Mail className="w-3.5 h-3.5 text-[#767676] dark:text-[#A1A1AA] absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <Input
                    type="email"
                    value={resendEmail}
                    onChange={(e) => setResendEmail(e.target.value)}
                    placeholder="Recipient email address"
                    className="h-8 pl-8 text-xs font-mono bg-white dark:bg-[#121214] text-[#111111] dark:text-[#EDEDED] border-[#D4D4D8] dark:border-[#3F3F46]"
                  />
                </div>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isResending}
                  className="h-8 text-xs font-mono bg-[#111111] hover:bg-black text-white dark:bg-[#EDEDED] dark:text-[#0B0B0B] dark:hover:bg-white px-3 shrink-0 flex items-center gap-1.5 cursor-pointer"
                >
                  {isResending ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Send className="w-3 h-3" />
                  )}
                  <span>Resend Email</span>
                </Button>
              </form>

              <div className="flex items-center gap-2 self-end sm:self-auto">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleCopyShareLink}
                  className="h-8 text-xs font-mono bg-white dark:bg-[#121214] text-[#111111] dark:text-[#EDEDED] border-[#D4D4D8] dark:border-[#3F3F46] hover:bg-[#F5F5F5] dark:hover:bg-[#27272A] flex items-center gap-1 cursor-pointer"
                >
                  {copiedLink ? (
                    <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  <span>{copiedLink ? "Copied" : "Copy Link"}</span>
                </Button>
              </div>
            </div>
          )}
        </DialogHeader>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-[#F6F5F2] dark:bg-[#0B0B0B]">
          {!isLoggedIn ? (
            <div className="py-12 px-6 bg-white dark:bg-[#121214] border border-[#E5E5E5] dark:border-[#27272A] rounded-lg text-center max-w-lg mx-auto space-y-5 shadow-xs">
              <div className="w-14 h-14 mx-auto rounded-full bg-[#FAF9F6] dark:bg-[#18181B] border border-[#E5E5E5] dark:border-[#27272A] flex items-center justify-center">
                <Lock className="w-6 h-6 text-[#111111] dark:text-[#EDEDED]" />
              </div>

              <div className="space-y-1.5">
                <h3 className="font-display text-lg uppercase tracking-[0.14em] text-[#111111] dark:text-[#EDEDED]">
                  Open Your Account
                </h3>
                <p className="text-xs sm:text-sm text-[#666666] dark:text-[#A1A1AA] leading-relaxed">
                  You are currently signed out. Sign in or create a Daylight account to view your order confirmation details and receipts.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
                <Button
                  type="button"
                  onClick={() => handleNavigateAuth("/auth/login")}
                  className="w-full sm:w-auto flex-1 h-10 bg-[#111111] hover:bg-black text-white dark:bg-[#EDEDED] dark:text-[#0B0B0B] dark:hover:bg-white font-sans text-xs uppercase tracking-[0.16em] font-semibold rounded-none flex items-center justify-center gap-2 cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Open Account / Login</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleNavigateAuth("/auth/register")}
                  className="w-full sm:w-auto flex-1 h-10 bg-white dark:bg-[#18181B] hover:bg-[#F5F5F5] dark:hover:bg-[#27272A] text-[#111111] dark:text-[#EDEDED] border border-[#111111] dark:border-[#52525B] font-sans text-xs uppercase tracking-[0.16em] font-semibold rounded-none flex items-center justify-center gap-2 cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Register</span>
                </Button>
              </div>
            </div>
          ) : isLoadingHtml ? (
            <div className="py-20 flex flex-col items-center justify-center gap-2 text-[#666666] dark:text-[#A1A1AA]">
              <Loader2 className="w-6 h-6 animate-spin text-[#111111] dark:text-[#EDEDED]" />
              <span className="text-xs font-mono">
                Loading your confirmation email preview...
              </span>
            </div>
          ) : emailHtml ? (
            <>
              <div className="mb-3 p-3 bg-white dark:bg-[#18181B] border border-[#E5E5E5] dark:border-[#27272A] rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="font-mono text-[#555555] dark:text-[#A1A1AA]">
                    Status:{" "}
                    <strong className="text-[#111111] dark:text-[#EDEDED]">
                      Receipt Generated &amp; Delivered
                    </strong>
                  </span>
                </div>
                {effectiveEmail && (
                  <div className="flex items-center gap-1.5 text-[#666666] dark:text-[#A1A1AA] font-mono text-[11px]">
                    <span>Sent to:</span>
                    <span className="bg-gray-100 dark:bg-[#27272A] px-2 py-0.5 rounded font-bold text-[#111111] dark:text-[#EDEDED]">
                      {effectiveEmail}
                    </span>
                  </div>
                )}
              </div>

              <div
                className="bg-white text-[#111111] rounded-lg shadow-sm border border-[#E5E5E5] dark:border-[#27272A] overflow-hidden"
                dangerouslySetInnerHTML={{ __html: emailHtml }}
              />
            </>
          ) : (
            <div className="py-12 px-6 bg-white dark:bg-[#121214] border border-[#E5E5E5] dark:border-[#27272A] rounded-lg text-center max-w-lg mx-auto space-y-4">
              <ShoppingBag className="w-7 h-7 mx-auto text-[#767676] dark:text-[#A1A1AA]" />
              <p className="text-xs font-mono uppercase tracking-wider text-[#555555] dark:text-[#D4D4D8]">
                {emptyNotice || "No order confirmation receipts found yet."}
              </p>
              <Button
                type="button"
                onClick={() => handleNavigateAuth("/shop/listing")}
                className="h-9 px-5 bg-[#111111] hover:bg-black text-white dark:bg-[#EDEDED] dark:text-[#0B0B0B] font-sans text-xs uppercase tracking-[0.16em] rounded-none cursor-pointer"
              >
                Explore Collection
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
