import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "../ui/button";
import { Card, CardContent, CardFooter } from "../ui/card";
import { useToast } from "../ui/use-toast";
import {
  Images,
  QrCode,
  ExternalLink,
  Copy,
  Check,
  Video,
  Music,
  VolumeX,
  Lock,
} from "lucide-react";

function AdminProductTile({
  product,
  setFormData,
  setOpenCreateProductsDialog,
  setCurrentEditedId,
  setUploadedImageUrl,
  setUploadedImageUrls,
  handleDelete,
  onOpenQrCard,
}) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [copiedId, setCopiedId] = useState(false);

  let productImages = [];
  if (Array.isArray(product?.images) && product.images.length > 0) {
    productImages = product.images
      .map((img) => (typeof img === "string" ? img : img?.url))
      .filter(Boolean);
  } else if (Array.isArray(product?.image) && product.image.length > 0) {
    productImages = product.image
      .map((img) => (typeof img === "string" ? img : img?.url))
      .filter(Boolean);
  } else if (typeof product?.image === "string" && product.image) {
    productImages = [product.image];
  } else if (product?.image?.url) {
    productImages = [product.image.url];
  }

  const primaryImage =
    productImages[0] ||
    "https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=800&q=80";

  const productCategories =
    Array.isArray(product?.categories) && product.categories.length > 0
      ? product.categories
      : Array.isArray(product?.category) && product.category.length > 0
      ? product.category
      : typeof product?.category === "string" && product.category
      ? product.category
          .split(",")
          .map((c) => c.trim())
          .filter(Boolean)
      : [];

  const fixedProductId =
    product?.productCode || product?.fixedProductId || product?._id || product?.id || "";

  const hasUploadedBeat = Boolean(String(product?.runwayAudioUrl || "").trim());

  const handleCopyFixedId = (e) => {
    e.stopPropagation();
    if (!fixedProductId) return;
    navigator.clipboard.writeText(fixedProductId);
    setCopiedId(true);
    toast({
      title: "Fixed Product ID Copied",
      description: `${fixedProductId} copied to clipboard.`,
    });
    setTimeout(() => setCopiedId(false), 1800);
  };

  return (
    <Card className="w-full max-w-sm mx-auto overflow-hidden flex flex-col justify-between bg-white dark:bg-[#121214] border border-neutral-200 dark:border-[#27272A] text-neutral-950 dark:text-neutral-100">
      <div>
        <div className="relative">
          <img
            src={primaryImage}
            alt={product?.title || "Product"}
            className="w-full h-[260px] object-cover rounded-t-lg"
          />

          {/* Fixed Product ID Pill Overlay */}
          {fixedProductId && (
            <button
              type="button"
              onClick={handleCopyFixedId}
              title="Click to copy Fixed Product ID"
              className="absolute bottom-2.5 left-2.5 bg-black/85 hover:bg-black text-white text-[10px] font-mono font-bold px-2 py-1 rounded shadow-xs uppercase tracking-wider flex items-center gap-1.5 backdrop-blur-xs cursor-pointer border border-white/20"
            >
              <Lock className="w-2.5 h-2.5 text-[#C5A880]" />
              <span>ID: {fixedProductId}</span>
              {copiedId ? (
                <Check className="w-2.5 h-2.5 text-emerald-400" />
              ) : (
                <Copy className="w-2.5 h-2.5 text-white/70" />
              )}
            </button>
          )}

          {product?.isPreOrder && (
            <div className="absolute top-2.5 left-2.5 bg-amber-600 text-white text-[10px] font-mono font-bold px-2 py-1 rounded shadow-xs uppercase tracking-wider">
              PRE-ORDER{" "}
              {product?.preOrderReleaseDate
                ? `· ${product.preOrderReleaseDate}`
                : ""}
            </div>
          )}

          {productImages.length > 1 && (
            <div className="absolute top-2.5 right-2.5 bg-black/75 text-white text-[10px] font-mono px-2 py-1 rounded flex items-center gap-1 backdrop-blur-xs">
              <Images className="w-3 h-3" />
              {productImages.length} Photos
            </div>
          )}
        </div>

        <CardContent className="pt-4 space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <h2 className="text-base font-bold line-clamp-1 text-neutral-950 dark:text-neutral-50">
              {product?.title}
            </h2>
            {productCategories.length > 0 && (
              <div className="flex flex-wrap gap-1 justify-end max-w-[45%]">
                {productCategories.map((c, idx) => (
                  <span
                    key={idx}
                    className="shrink-0 px-1.5 py-0.5 bg-neutral-100 dark:bg-[#27272A] text-neutral-900 dark:text-neutral-100 text-[9px] font-mono uppercase font-semibold rounded"
                  >
                    {c}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-between items-center">
            <span
              className={`${
                product?.salePrice > 0
                  ? "line-through text-neutral-400 dark:text-neutral-500"
                  : "text-neutral-950 dark:text-neutral-100"
              } text-base font-semibold`}
            >
              ₹{product?.price}
            </span>
            {product?.salePrice > 0 ? (
              <span className="text-base font-bold text-neutral-950 dark:text-neutral-50">
                ₹{product?.salePrice}
              </span>
            ) : null}
          </div>

          {/* Runway Video & Beat Metadata Summary */}
          <div className="p-2 rounded bg-neutral-50 dark:bg-[#18181B] border border-neutral-200 dark:border-[#27272A] flex items-center justify-between gap-2 text-[10px] font-mono text-neutral-700 dark:text-neutral-300">
            <span className="inline-flex items-center gap-1 truncate">
              <Video className="w-3 h-3 text-neutral-900 dark:text-neutral-200 shrink-0" />
              <span className="truncate">
                {product?.runwayVideoUrl ? "Custom Video" : "Catwalk Video"}
              </span>
            </span>
            <span className="inline-flex items-center gap-1 shrink-0 uppercase">
              {hasUploadedBeat ? (
                <>
                  <Music className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span className="text-emerald-700 dark:text-emerald-300 font-semibold">
                    Uploaded Beat
                  </span>
                </>
              ) : (
                <>
                  <VolumeX className="w-3 h-3 text-neutral-500 dark:text-neutral-400 shrink-0" />
                  <span className="text-neutral-600 dark:text-neutral-400">
                    No Beat
                  </span>
                </>
              )}
            </span>
          </div>

          {product?.sizes && product?.sizes.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-2 border-t border-neutral-200 dark:border-[#27272A]">
              <span className="text-[10px] text-neutral-600 dark:text-neutral-400 font-mono uppercase tracking-wider block w-full">
                Active Sizes ({product.sizes.length}):
              </span>
              {product.sizes.map((s) => (
                <span
                  key={s}
                  className="px-1.5 py-0.5 bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 text-[10px] font-mono font-bold rounded"
                >
                  {s}
                </span>
              ))}
            </div>
          )}
        </CardContent>
      </div>

      <CardFooter className="flex flex-col gap-2 pb-4 pt-1">
        {/* QR Card & Runway Preview Row */}
        <div className="w-full grid grid-cols-2 gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenQrCard && onOpenQrCard(product)}
            className="h-8 text-[11px] font-mono flex items-center justify-center gap-1.5 cursor-pointer bg-white dark:bg-[#18181B] text-neutral-900 dark:text-neutral-100 border-neutral-300 dark:border-[#3F3F46] hover:bg-neutral-100 dark:hover:bg-[#27272A]"
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>QR Card</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              if (fixedProductId) {
                navigate(`/experience/${fixedProductId}`);
              }
            }}
            className="h-8 text-[11px] font-mono flex items-center justify-center gap-1.5 cursor-pointer bg-white dark:bg-[#18181B] text-neutral-900 dark:text-neutral-100 border-neutral-300 dark:border-[#3F3F46] hover:bg-neutral-900 hover:text-white dark:hover:bg-neutral-100 dark:hover:text-neutral-950"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Runway</span>
          </Button>
        </div>

        {/* Edit & Delete Row */}
        <div className="w-full flex justify-between items-center gap-2">
          <Button
            className="flex-1 cursor-pointer bg-neutral-950 dark:bg-neutral-100 text-white dark:text-neutral-950 hover:bg-neutral-800 dark:hover:bg-white font-medium"
            onClick={() => {
              setOpenCreateProductsDialog(true);
              setCurrentEditedId(product?._id || product?.id);
              if (setUploadedImageUrls) {
                setUploadedImageUrls(
                  productImages.length > 0 ? productImages : [primaryImage]
                );
              }
              if (setUploadedImageUrl) {
                setUploadedImageUrl(primaryImage);
              }
              setFormData({
                title: product?.title || "",
                description: product?.description || "",
                category: productCategories,
                brand: product?.brand || "",
                price: product?.price !== undefined ? product.price : "",
                salePrice:
                  product?.salePrice !== undefined ? product.salePrice : "",
                totalStock:
                  product?.totalStock !== undefined ? product.totalStock : "",
                averageReview: product?.averageReview || 0,
                image: primaryImage,
                images:
                  productImages.length > 0 ? productImages : [primaryImage],
                isPreOrder: Boolean(product?.isPreOrder),
                preOrderReleaseDate: product?.preOrderReleaseDate || "",
                sizes:
                  Array.isArray(product?.sizes) && product.sizes.length > 0
                    ? [...product.sizes]
                    : ["XS", "S", "M", "L", "XL"],
                productCode: product?.productCode || product?.fixedProductId || "",
                qrSerial:
                  product?.qrSerial ||
                  (fixedProductId ? `DAYLIGHT-ATELIER-${fixedProductId}` : ""),
                runwayVideoUrl: product?.runwayVideoUrl || "",
                runwayBeatStyle: "none",
                runwayBeatBpm: product?.runwayBeatBpm || 120,
                runwayAudioUrl: product?.runwayAudioUrl || "",
                modelHeight: product?.modelHeight || '182 cm (5\'11.5")',
                modelWearingSize: product?.modelWearingSize || "M",
                fabricNotes:
                  product?.fabricNotes || "100% GOTS Pure Cotton • 380 GSM",
              });
            }}
          >
            Edit Product
          </Button>
          <Button
            variant="destructive"
            className="cursor-pointer bg-red-600 hover:bg-red-700 text-white"
            onClick={() => handleDelete(product?._id || product?.id)}
          >
            Delete
          </Button>
        </div>
      </CardFooter>
    </Card>
  );
}

export default AdminProductTile;
