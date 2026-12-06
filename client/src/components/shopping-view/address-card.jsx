import React from "react";
import { Button } from "../ui/button";
import { Check, MapPin, Phone, Edit2, Trash2, CheckCircle2 } from "lucide-react";

function AddressCard({
  addressInfo,
  handleDeleteAddress,
  handleEditAddress,
  setCurrentSelectedAddress,
  selectedId,
  isPriority,
}) {
  const isSelected =
    (selectedId?._id && addressInfo?._id && selectedId._id === addressInfo._id) ||
    (selectedId?.address &&
      addressInfo?.address &&
      selectedId.address === addressInfo.address &&
      selectedId.pincode === addressInfo.pincode);

  return (
    <div
      onClick={
        setCurrentSelectedAddress
          ? () => setCurrentSelectedAddress(addressInfo)
          : null
      }
      className={`cursor-pointer transition-all rounded-lg p-4 bg-white dark:bg-[#18181B] text-gray-900 dark:text-[#EDEDED] flex flex-col justify-between ${
        isSelected
          ? "border-2 border-[#111111] dark:border-white ring-2 ring-black/10 dark:ring-white/15 bg-amber-50/20 dark:bg-amber-950/20 shadow-md"
          : "border border-gray-200 dark:border-[#27272A] hover:border-gray-400 dark:hover:border-neutral-500 hover:bg-gray-50/40 dark:hover:bg-[#202024] shadow-xs"
      }`}
    >
      <div className="space-y-2.5">
        {/* Header Badge & Pincode */}
        <div className="flex justify-between items-center pb-2 border-b border-gray-100 dark:border-[#27272A] flex-wrap gap-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            {isSelected ? (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold text-white dark:text-[#111111] bg-[#111111] dark:bg-white px-2.5 py-1 rounded shadow-xs">
                <Check className="w-3.5 h-3.5 text-amber-400 dark:text-amber-600" />
                ACTIVE SHIPPING ADDRESS
              </span>
            ) : (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (setCurrentSelectedAddress) setCurrentSelectedAddress(addressInfo);
                }}
                className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-gray-700 dark:text-[#EDEDED] bg-gray-100 dark:bg-[#27272A] hover:bg-gray-900 hover:text-white dark:hover:bg-white dark:hover:text-[#111111] px-2 py-0.5 rounded transition-colors"
              >
                ○ USE THIS ADDRESS
              </button>
            )}

            {isPriority && (
              <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold text-amber-900 dark:text-amber-200 bg-amber-100 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 px-1.5 py-0.5 rounded">
                ★ Priority Saved
              </span>
            )}
          </div>

          <span className="font-mono text-xs font-bold text-gray-800 dark:text-[#EDEDED] bg-gray-100 dark:bg-[#27272A] px-2 py-0.5 rounded border border-gray-200 dark:border-[#3F3F46]">
            PIN: {addressInfo?.pincode}
          </span>
        </div>

        {/* Street Address */}
        <div className="flex items-start gap-2 pt-1">
          <MapPin className={`w-4 h-4 shrink-0 mt-0.5 ${isSelected ? "text-amber-600 dark:text-amber-400" : "text-gray-500 dark:text-[#A1A1AA]"}`} />
          <div className="min-w-0">
            <p className="text-sm font-sans font-bold text-gray-900 dark:text-[#EDEDED] leading-snug">
              {addressInfo?.address}
            </p>
            <p className="text-xs font-semibold text-gray-700 dark:text-[#D4D4D8] mt-0.5">
              {addressInfo?.city}
            </p>
          </div>
        </div>

        {/* Phone */}
        <div className="flex items-center gap-2 text-xs font-mono text-gray-800 dark:text-[#D4D4D8] pt-0.5">
          <Phone className="w-3.5 h-3.5 text-gray-500 dark:text-[#A1A1AA] shrink-0" />
          <span className="font-semibold text-gray-900 dark:text-[#EDEDED]">{addressInfo?.phone}</span>
        </div>

        {/* Optional Notes */}
        {addressInfo?.notes && (
          <div className="bg-amber-50/70 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-[11px] p-2 rounded leading-tight italic">
            <strong className="font-semibold not-italic">Note:</strong> {addressInfo?.notes}
          </div>
        )}
      </div>

      {/* Action Buttons */}
      <div className="pt-3 mt-3 border-t border-gray-100 dark:border-[#27272A] flex items-center justify-between">
        {setCurrentSelectedAddress && !isSelected && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setCurrentSelectedAddress(addressInfo);
            }}
            className="text-[11px] font-mono font-bold text-blue-700 dark:text-blue-400 hover:text-blue-900 dark:hover:text-blue-300 flex items-center gap-1"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Select for Order
          </button>
        )}
        {isSelected && (
          <span className="text-[10px] font-mono text-emerald-700 dark:text-emerald-400 font-bold uppercase tracking-wider">
            ✓ Confirmed Destination
          </span>
        )}

        <div className="flex justify-end gap-1.5 ml-auto">
          {handleEditAddress && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="bg-white dark:bg-[#121214] border-gray-300 dark:border-[#3F3F46] text-gray-800 dark:text-[#EDEDED] hover:bg-gray-100 dark:hover:bg-[#27272A] hover:text-black dark:hover:text-white text-xs font-semibold h-7 px-2 flex items-center gap-1"
              onClick={(e) => {
                e.stopPropagation();
                handleEditAddress(addressInfo);
              }}
            >
              <Edit2 className="w-3 h-3 text-gray-600 dark:text-[#A1A1AA]" />
              Edit
            </Button>
          )}
          {handleDeleteAddress && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="bg-white dark:bg-[#121214] border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 hover:border-red-300 text-xs font-semibold h-7 px-2 flex items-center gap-1"
              onClick={(e) => {
                e.stopPropagation();
                handleDeleteAddress(addressInfo);
              }}
            >
              <Trash2 className="w-3 h-3 text-red-500 dark:text-red-400" />
              Delete
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

export default AddressCard;
