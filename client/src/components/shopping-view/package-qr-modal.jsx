import React, { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import QRCode from "qrcode";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Download,
  Copy,
  Printer,
  ShieldCheck,
  ExternalLink,
  Check,
  Lock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";

export default function PackageQrModal({ open, onOpenChange, product }) {
  const { toast } = useToast();
  const navigate = useNavigate();
  const cardRef = useRef(null);
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [isCopied, setIsCopied] = useState(false);

  const fixedId =
    product?.productCode ||
    product?.fixedProductId ||
    product?._id ||
    product?.id ||
    "";
  const experienceUrl = fixedId
    ? `${window.location.origin}/experience/${fixedId}`
    : "";

  const serialNo =
    product?.qrSerial ||
    (fixedId ? `DAYLIGHT-ATELIER-${String(fixedId).toUpperCase()}` : "DAYLIGHT-ATELIER");

  useEffect(() => {
    if (!fixedId || !experienceUrl) {
      setQrDataUrl("");
      return;
    }
    QRCode.toDataURL(experienceUrl, {
      width: 360,
      margin: 1,
      color: {
        dark: "#111111",
        light: "#FFFFFF",
      },
      errorCorrectionLevel: "H",
    })
      .then((url) => setQrDataUrl(url))
      .catch((err) => console.error("QR Code generation error:", err));
  }, [experienceUrl, fixedId]);

  const handleCopyLink = () => {
    if (!experienceUrl) return;
    navigator.clipboard.writeText(experienceUrl);
    setIsCopied(true);
    toast({
      title: "Runway Experience Link Copied",
      description: `Fixed Product ID ${fixedId} URL copied to clipboard.`,
    });
    setTimeout(() => setIsCopied(false), 2500);
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const safeTitle = (product?.title || "Piece").replace(/[^a-zA-Z0-9-]+/g, "-");
    const link = document.createElement("a");
    link.href = qrDataUrl;
    link.download = `DAYLIGHT-QR-${fixedId || safeTitle}.png`;
    link.click();
    toast({
      title: "QR Code Downloaded",
      description: `Saved PNG for Fixed Product ID ${fixedId}.`,
    });
  };

  const handlePrintCard = () => {
    window.print();
  };

  const handleOpenExperience = () => {
    if (!fixedId) return;
    if (onOpenChange) onOpenChange(false);
    navigate(`/experience/${fixedId}`);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl bg-[#0F0F12] border border-white/20 text-white p-6 sm:p-8 rounded-none shadow-2xl overflow-y-auto max-h-[92vh]">
        <DialogHeader className="border-b border-white/10 pb-4 text-left">
          <div className="flex items-center gap-2 text-[#C5A880] text-xs font-mono tracking-widest uppercase">
            <ShieldCheck className="w-4 h-4" />
            <span>Maison Daylight • Fixed Product ID QR System</span>
          </div>
          <DialogTitle className="font-literature text-2xl sm:text-3xl tracking-wide uppercase font-light text-white mt-1">
            Product Packaging QR Card
          </DialogTitle>
          <p className="text-xs text-white/60 font-sans mt-1">
            Permanently bound to Fixed Product ID{" "}
            <span className="font-mono text-[#C5A880] font-semibold">
              {fixedId || "N/A"}
            </span>
            . Scanning this card launches this product&apos;s unique Runway Model Video &amp; Beat Experience.
          </p>
        </DialogHeader>

        {/* PHYSICAL PACKAGING CARD PREVIEW */}
        <div
          ref={cardRef}
          className="relative my-4 p-6 sm:p-7 bg-gradient-to-br from-[#18181D] via-[#121215] to-[#0A0A0C] border-2 border-[#C5A880]/60 shadow-[0_12px_40px_rgba(0,0,0,0.8)] text-white select-none"
        >
          {/* Corner Luxe Accents */}
          <div className="absolute top-2 left-2 w-3 h-3 border-t-2 border-l-2 border-[#C5A880]" />
          <div className="absolute top-2 right-2 w-3 h-3 border-t-2 border-r-2 border-[#C5A880]" />
          <div className="absolute bottom-2 left-2 w-3 h-3 border-b-2 border-l-2 border-[#C5A880]" />
          <div className="absolute bottom-2 right-2 w-3 h-3 border-b-2 border-r-2 border-[#C5A880]" />

          <div className="flex flex-col sm:flex-row items-center gap-6">
            {/* Real QR Code Container */}
            <div className="p-3 bg-white border border-[#C5A880] shrink-0 shadow-lg flex flex-col items-center">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`QR Code for ${product?.title || fixedId}`}
                  className="w-36 h-36 sm:w-40 sm:h-40 object-contain"
                />
              ) : (
                <div className="w-36 h-36 sm:w-40 sm:h-40 bg-neutral-200 animate-pulse flex items-center justify-center text-black font-mono text-[10px]">
                  Generating QR...
                </div>
              )}
              <span className="font-mono text-[8px] text-black tracking-widest uppercase mt-1 font-semibold">
                SCAN WITH PHONE CAMERA
              </span>
            </div>

            {/* Card Content & Details */}
            <div className="flex-1 space-y-2 text-center sm:text-left min-w-0">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5">
                <span className="inline-block px-2 py-0.5 bg-[#C5A880]/20 text-[#C5A880] border border-[#C5A880]/40 font-mono text-[9px] uppercase tracking-wider">
                  CERTIFICATE OF AUTHENTICITY
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-white text-black font-mono text-[9px] font-bold uppercase tracking-wider">
                  <Lock className="w-2.5 h-2.5" />
                  ID: {fixedId || "N/A"}
                </span>
              </div>
              <h3 className="font-literature text-lg sm:text-xl uppercase tracking-wider font-medium text-white truncate">
                {product?.title || "DAYLIGHT HAUTE COUTURE"}
              </h3>
              <p className="text-[11px] text-white/70 font-sans leading-relaxed">
                Scan this authenticated QR card to stream the model runway video and
                curated background beat assigned to this piece.
              </p>

              <div className="pt-2 border-t border-white/10 space-y-1 font-mono text-[10px] text-white/60">
                <div>
                  <span className="text-[#C5A880]">FIXED ID:</span> {fixedId || "N/A"}
                </div>
                <div>
                  <span className="text-[#C5A880]">SERIAL:</span> {serialNo}
                </div>
                <div>
                  <span className="text-[#C5A880]">ATELIER:</span> DAYLIGHT MAISON • EDITION 2026
                </div>
                <div className="truncate" title={experienceUrl}>
                  <span className="text-[#C5A880]">URL:</span> {experienceUrl}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ACTION BUTTONS */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
          <Button
            type="button"
            onClick={handleCopyLink}
            variant="outline"
            className="h-10 text-xs font-mono border-white/20 bg-transparent text-white hover:bg-white hover:text-black rounded-none flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {isCopied ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>{isCopied ? "Copied" : "Copy URL"}</span>
          </Button>

          <Button
            type="button"
            onClick={handleDownloadQr}
            variant="outline"
            className="h-10 text-xs font-mono border-white/20 bg-transparent text-white hover:bg-white hover:text-black rounded-none flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download</span>
          </Button>

          <Button
            type="button"
            onClick={handlePrintCard}
            variant="outline"
            className="h-10 text-xs font-mono border-white/20 bg-transparent text-white hover:bg-white hover:text-black rounded-none flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Card</span>
          </Button>

          <Button
            type="button"
            onClick={handleOpenExperience}
            className="h-10 text-xs font-mono bg-[#C5A880] text-black hover:bg-[#d5ba94] font-semibold rounded-none flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Open Page</span>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
