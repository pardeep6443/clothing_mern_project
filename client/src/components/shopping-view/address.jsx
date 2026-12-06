import { useEffect, useState, useMemo, useCallback } from "react";
import CommonForm from "../common/form";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";
import { addressFormControls } from "@/config";
import { useDispatch, useSelector } from "react-redux";
import {
  addNewAddress,
  deleteAddress,
  editaAddress,
  fetchAllAddresses,
} from "@/store/shop/address-slice";
import AddressCard from "./address-card";
import { useToast } from "../ui/use-toast";
import {
  PlusCircle,
  MapPin,
  Sparkles,
  Globe,
  Navigation,
  Check,
  X,
  Loader2,
  CheckCircle2,
  ChevronDown,
  ShieldCheck,
  AlertCircle,
  Star,
  Compass,
} from "lucide-react";
import { Button } from "../ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "../ui/dialog";
import {
  getStoredBrowserAddress,
  saveAddressToBrowserStorage,
  isAddressEqual,
  requestBrowserProfileAddress,
  detectAddressViaGeolocation,
} from "@/lib/browser-address-helper";

const initialAddressFormData = {
  address: "",
  city: "",
  phone: "",
  pincode: "",
  notes: "",
};

function Address({ setCurrentSelectedAddress, selectedId }) {
  const [formData, setFormData] = useState(initialAddressFormData);
  const [currentEditedId, setCurrentEditedId] = useState(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isImportingFromBrowser, setIsImportingFromBrowser] = useState(false);
  const [detectedBrowserAddress, setDetectedBrowserAddress] = useState(null);
  const [showAddressPickerList, setShowAddressPickerList] = useState(false);

  // Auto-Detect & Permission Modal states
  const [showPermissionModal, setShowPermissionModal] = useState(false);
  const [permissionStep, setPermissionStep] = useState("ask_permission"); // 'ask_permission' | 'fetching' | 'denied' | 'error'
  const [permissionProgressText, setPermissionProgressText] = useState("");
  const [permissionErrorMessage, setPermissionErrorMessage] = useState("");

  // Priority Comparison Modal (for old users with saved address)
  const [showPriorityChoiceModal, setShowPriorityChoiceModal] = useState(false);
  const [detectedComparisonAddress, setDetectedComparisonAddress] = useState(null);

  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const { addressList } = useSelector((state) => state.shopAddress);
  const { toast } = useToast();

  const isCheckoutMode = Boolean(setCurrentSelectedAddress);

  // Highest priority saved address for old/existing users
  const prioritySavedAddress = useMemo(() => {
    return addressList && addressList.length > 0 ? addressList[0] : null;
  }, [addressList]);

  const hasOldUserSavedAddress = Boolean(prioritySavedAddress);

  // Fetch addresses on mount
  useEffect(() => {
    if (user?.id) {
      dispatch(fetchAllAddresses(user?.id));
    }
  }, [dispatch, user?.id]);

  /**
   * Automatic Address Selection with Old User Priority:
   * 1. Old User with Saved Addresses: Saved address ALWAYS takes top priority!
   * 2. New User without Saved Addresses: Check if browser has cached/profile address.
   */
  useEffect(() => {
    if (!isCheckoutMode) return;

    if (addressList && addressList.length > 0) {
      // Prioritize the user's saved account address
      const isSelectedInList =
        selectedId?._id && addressList.some((item) => item._id === selectedId._id);

      if (!isSelectedInList) {
        const topPriority = addressList[0];
        setCurrentSelectedAddress(topPriority);
        saveAddressToBrowserStorage(topPriority);
      }
    } else if (addressList && addressList.length === 0 && !selectedId) {
      // For users with no saved address in database, check browser storage
      const stored = getStoredBrowserAddress();
      if (stored && stored.address) {
        setDetectedBrowserAddress(stored);
      }
    }
  }, [addressList, selectedId, isCheckoutMode, setCurrentSelectedAddress]);

  /**
   * User accepts the detected browser or GPS address:
   * Adds to DB if not already saved, and selects it.
   */
  const handleAcceptBrowserAddress = useCallback(
    async (targetAddr) => {
      const addrToUse = targetAddr || detectedBrowserAddress;
      if (!addrToUse) return;

      saveAddressToBrowserStorage(addrToUse);

      // Check if this address already exists in user's saved address list
      const existingMatch = addressList.find((item) =>
        isAddressEqual(item, addrToUse)
      );

      if (existingMatch) {
        if (setCurrentSelectedAddress) {
          setCurrentSelectedAddress(existingMatch);
        }
        setDetectedBrowserAddress(null);
        setShowPriorityChoiceModal(false);
        toast({
          title: "Saved Address Selected",
          description: "Using your verified shipping destination for this order.",
        });
        return;
      }

      // Not saved yet in database: Add it automatically
      try {
        const payload = {
          userId: user?.id,
          address: addrToUse.address,
          city: addrToUse.city,
          pincode: addrToUse.pincode,
          phone: addrToUse.phone || "9876543210",
          notes: addrToUse.notes || "Autofilled from GPS / Browser",
        };

        const res = await dispatch(addNewAddress(payload));
        if (res?.payload?.success) {
          const newlyAdded = res.payload.data;
          dispatch(fetchAllAddresses(user?.id));
          if (setCurrentSelectedAddress) {
            setCurrentSelectedAddress(newlyAdded);
          }
          setDetectedBrowserAddress(null);
          setShowPriorityChoiceModal(false);
          toast({
            title: "Address Saved & Selected!",
            description: "Your address was saved and set as delivery destination.",
          });
        } else {
          if (setCurrentSelectedAddress) {
            setCurrentSelectedAddress({
              _id: "browser_session_" + Date.now(),
              ...payload,
            });
          }
          setDetectedBrowserAddress(null);
          setShowPriorityChoiceModal(false);
        }
      } catch (err) {
        console.error("Failed to auto-save address:", err);
        if (setCurrentSelectedAddress) {
          setCurrentSelectedAddress(addrToUse);
        }
        setDetectedBrowserAddress(null);
        setShowPriorityChoiceModal(false);
      }
    },
    [detectedBrowserAddress, addressList, dispatch, user?.id, setCurrentSelectedAddress, toast]
  );

  /**
   * Request address stored in Browser Profile (Chrome, Edge, Safari across other websites)
   */
  async function handleImportFromBrowserProfile() {
    setIsImportingFromBrowser(true);
    try {
      const result = await requestBrowserProfileAddress();
      if (result.address) {
        // If user is an old user with saved address, give priority to review
        if (hasOldUserSavedAddress) {
          const isMatch = addressList.some((item) => isAddressEqual(item, result.address));
          if (isMatch) {
            toast({
              title: "Matches Your Saved Address",
              description: "Prioritizing your verified saved account address.",
            });
            setCurrentSelectedAddress?.(prioritySavedAddress);
            return;
          }
          setDetectedComparisonAddress(result.address);
          setShowPriorityChoiceModal(true);
        } else {
          setDetectedBrowserAddress(result.address);
          toast({
            title: "Browser Address Detected",
            description: "Please review and confirm this address for delivery.",
          });
        }
      } else if (!result.cancelled) {
        const stored = getStoredBrowserAddress();
        if (stored) {
          setDetectedBrowserAddress(stored);
        } else {
          setIsFormOpen(true);
          toast({
            title: "Browser Autofill Ready",
            description: "Click any field in the form below to use browser autofill.",
          });
        }
      }
    } catch (e) {
      console.warn("Browser address import error:", e);
      setIsFormOpen(true);
    } finally {
      setIsImportingFromBrowser(false);
    }
  }

  /**
   * Step 1: Open Location Permission Modal when Auto-Detect is clicked
   */
  function handleInitiateAutoDetect() {
    setPermissionStep("ask_permission");
    setPermissionProgressText("");
    setPermissionErrorMessage("");
    setShowPermissionModal(true);
  }

  /**
   * Step 2: User confirms "Allow Permission & Fetch Location"
   * Requests browser geolocation permission, fetches coordinates, and reverse-geocodes.
   */
  async function handleExecuteLocationDetection() {
    setPermissionStep("fetching");
    setPermissionProgressText("Requesting location permission from browser...");

    try {
      const detected = await detectAddressViaGeolocation((progressKey) => {
        if (progressKey === "coordinates_received") {
          setPermissionProgressText("GPS coordinates acquired! Resolving address...");
        } else if (progressKey === "reverse_geocoding") {
          setPermissionProgressText("Finding street name, city, and pincode...");
        }
      });

      if (detected) {
        setShowPermissionModal(false);

        // PRIORITY CHECK FOR OLD USERS:
        // If the user already has saved address(es), give their saved address priority!
        if (hasOldUserSavedAddress) {
          const isMatch = addressList.some((item) => isAddressEqual(item, detected));
          if (isMatch) {
            toast({
              title: "GPS Location Matches Saved Address",
              description: `Kept your prioritized saved address: ${prioritySavedAddress.address}`,
            });
            if (setCurrentSelectedAddress) {
              setCurrentSelectedAddress(prioritySavedAddress);
            }
          } else {
            // Distinct detected location: present choice while prioritizing saved address!
            setDetectedComparisonAddress(detected);
            setShowPriorityChoiceModal(true);
          }
        } else {
          // New user with no saved addresses: show confirmation banner to accept
          setDetectedBrowserAddress(detected);
          toast({
            title: "Location Detected!",
            description: `${detected.address}, ${detected.city}`,
          });
        }
      }
    } catch (err) {
      console.error("Auto detect error:", err);
      if (err.isPermissionDenied || err.code === 1) {
        setPermissionStep("denied");
      } else {
        setPermissionStep("error");
        setPermissionErrorMessage(
          err.message || "Could not retrieve GPS location. You can enter your address manually."
        );
      }
    }
  }

  function handleManageAddress(event) {
    event.preventDefault();

    if (addressList.length >= 3 && currentEditedId === null) {
      setFormData(initialAddressFormData);
      toast({
        title: "You can add max 3 addresses",
        variant: "destructive",
      });
      return;
    }

    const payload = {
      ...formData,
      notes: formData.notes && formData.notes.trim() ? formData.notes.trim() : "Standard Delivery",
    };

    if (currentEditedId !== null) {
      dispatch(
        editaAddress({
          userId: user?.id,
          addressId: currentEditedId,
          formData: payload,
        })
      ).then((data) => {
        if (data?.payload?.success) {
          dispatch(fetchAllAddresses(user?.id));
          saveAddressToBrowserStorage(payload);
          setCurrentEditedId(null);
          setFormData(initialAddressFormData);
          setIsFormOpen(false);
          toast({
            title: "Address updated successfully",
          });
        }
      });
    } else {
      dispatch(
        addNewAddress({
          ...payload,
          userId: user?.id,
        })
      ).then((data) => {
        if (data?.payload?.success) {
          const created = data.payload.data;
          dispatch(fetchAllAddresses(user?.id));
          saveAddressToBrowserStorage(payload);
          if (setCurrentSelectedAddress && created) {
            setCurrentSelectedAddress(created);
          }
          setFormData(initialAddressFormData);
          setIsFormOpen(false);
          toast({
            title: "Address saved & selected for delivery",
          });
        }
      });
    }
  }

  function handleDeleteAddress(getCurrentAddress) {
    dispatch(
      deleteAddress({ userId: user?.id, addressId: getCurrentAddress._id })
    ).then((data) => {
      if (data?.payload?.success) {
        dispatch(fetchAllAddresses(user?.id));
        if (selectedId?._id === getCurrentAddress._id && setCurrentSelectedAddress) {
          setCurrentSelectedAddress(null);
        }
        toast({
          title: "Address deleted successfully",
        });
      }
    });
  }

  function handleEditAddress(getCurrentAddress) {
    setCurrentEditedId(getCurrentAddress?._id);
    setIsFormOpen(true);
    setFormData({
      address: getCurrentAddress?.address || "",
      city: getCurrentAddress?.city || "",
      phone: getCurrentAddress?.phone || "",
      pincode: getCurrentAddress?.pincode || "",
      notes: getCurrentAddress?.notes || "",
    });
  }

  function isFormValid() {
    return (
      Boolean(formData.address && formData.address.trim()) &&
      Boolean(formData.city && formData.city.trim()) &&
      Boolean(formData.pincode && formData.pincode.trim()) &&
      Boolean(formData.phone && formData.phone.trim())
    );
  }

  return (
    <div className="space-y-5 text-gray-900 dark:text-[#EDEDED]">
      {/* =========================================================================
          DIALOG 1: LOCATION PERMISSION & FETCHING MODAL
          ========================================================================= */}
      <Dialog open={showPermissionModal} onOpenChange={setShowPermissionModal}>
        <DialogContent className="max-w-md bg-white dark:bg-[#121214] border border-gray-200 dark:border-[#27272A] p-6 rounded-xl shadow-2xl text-gray-900 dark:text-[#EDEDED]">
          <DialogHeader className="text-left space-y-2">
            <div className="w-12 h-12 rounded-full bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-blue-600 dark:text-blue-400 mb-1">
              {permissionStep === "fetching" ? (
                <Loader2 className="w-6 h-6 animate-spin text-blue-600 dark:text-blue-400" />
              ) : permissionStep === "denied" ? (
                <AlertCircle className="w-6 h-6 text-red-600 dark:text-red-400" />
              ) : (
                <Navigation className="w-6 h-6 text-blue-600 dark:text-blue-400" />
              )}
            </div>

            <DialogTitle className="text-lg font-bold text-gray-900 dark:text-[#EDEDED]">
              {permissionStep === "ask_permission" && "Allow Location Permission"}
              {permissionStep === "fetching" && "Detecting Your Location..."}
              {permissionStep === "denied" && "Location Permission Denied"}
              {permissionStep === "error" && "Location Detection Issue"}
            </DialogTitle>

            <DialogDescription className="text-xs text-gray-600 dark:text-[#A1A1AA] leading-relaxed">
              {permissionStep === "ask_permission" &&
                "To auto-detect your delivery address, your browser will ask for permission to access your device's location. This pinpoints your street address, city, and pincode."}
              {permissionStep === "fetching" && permissionProgressText}
              {permissionStep === "denied" &&
                "Your browser or device settings blocked location access. You can grant access from your browser's address bar or continue with your saved address."}
              {permissionStep === "error" &&
                (permissionErrorMessage || "Unable to determine your GPS location.")}
            </DialogDescription>
          </DialogHeader>

          {/* Prompt Step: Notice for Old Users with Saved Address */}
          {permissionStep === "ask_permission" && (
            <div className="space-y-3 pt-2">
              {hasOldUserSavedAddress ? (
                <div className="p-3 bg-amber-50/90 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 rounded-lg text-xs space-y-1">
                  <div className="flex items-center gap-1.5 text-amber-900 dark:text-amber-200 font-bold font-mono text-[11px] uppercase tracking-wider">
                    <Star className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 fill-amber-500" />
                    Priority: Verified Saved Address on File
                  </div>
                  <p className="text-amber-800 dark:text-amber-200/90 text-[11px]">
                    Your saved address (<strong>{prioritySavedAddress.address}, {prioritySavedAddress.city}</strong>) has priority. Detecting your location will not overwrite your saved address without your choice.
                  </p>
                </div>
              ) : (
                <div className="p-3 bg-gray-50 dark:bg-[#18181B] border border-gray-200 dark:border-[#27272A] rounded-lg text-[11px] text-gray-600 dark:text-[#A1A1AA] space-y-1">
                  <p className="font-semibold text-gray-800 dark:text-[#EDEDED] flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    Secure & Private
                  </p>
                  <p>Location data is used solely to autofill your shipping destination.</p>
                </div>
              )}
            </div>
          )}

          {/* Fetching Animation Step */}
          {permissionStep === "fetching" && (
            <div className="py-4 space-y-3">
              <div className="flex items-center gap-3 p-3 bg-blue-50 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900 rounded-lg">
                <Loader2 className="w-4 h-4 animate-spin text-blue-600 dark:text-blue-400 shrink-0" />
                <span className="text-xs font-mono text-blue-900 dark:text-blue-200 font-medium">
                  {permissionProgressText || "Connecting to GPS..."}
                </span>
              </div>
              <p className="text-[11px] text-gray-500 dark:text-[#A1A1AA] text-center">
                Please click "Allow" if your browser shows a popup.
              </p>
            </div>
          )}

          {/* Denied Step: Clear recovery actions */}
          {permissionStep === "denied" && (
            <div className="space-y-3 pt-2">
              <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg text-xs text-red-900 dark:text-red-200 space-y-1.5">
                <p className="font-bold text-[11px] uppercase tracking-wider font-mono">
                  How to enable location:
                </p>
                <ol className="list-decimal pl-4 space-y-0.5 text-[11px] text-red-800 dark:text-red-200/90">
                  <li>Click the lock 🔒 or site settings icon in your browser address bar.</li>
                  <li>Toggle <strong>Location</strong> permission to <strong>Allow</strong>.</li>
                  <li>Click "Try Again" below or proceed with your saved address.</li>
                </ol>
              </div>

              {hasOldUserSavedAddress && (
                <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-lg text-xs space-y-1">
                  <span className="font-mono text-[11px] font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    Your Saved Address is Ready
                  </span>
                  <p className="text-[11px] text-emerald-800 dark:text-emerald-200/90">
                    {prioritySavedAddress.address}, {prioritySavedAddress.city} — {prioritySavedAddress.pincode}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Modal Action Buttons */}
          <DialogFooter className="flex flex-col sm:flex-row gap-2 pt-3 border-t border-gray-100 dark:border-[#27272A]">
            {permissionStep === "ask_permission" && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowPermissionModal(false)}
                  className="font-mono text-xs border-gray-300 dark:border-[#3F3F46] text-gray-700 dark:text-[#EDEDED] bg-white dark:bg-[#18181B] h-9"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  onClick={handleExecuteLocationDetection}
                  className="bg-[#111111] dark:bg-white hover:bg-black dark:hover:bg-neutral-200 text-white dark:text-[#111111] font-mono text-xs font-bold h-9 px-4 flex items-center gap-1.5 shadow-sm"
                >
                  <Navigation className="w-3.5 h-3.5 text-blue-400 dark:text-blue-600" />
                  Allow Permission & Fetch Location
                </Button>
              </>
            )}

            {permissionStep === "denied" && (
              <>
                {hasOldUserSavedAddress ? (
                  <Button
                    type="button"
                    onClick={() => {
                      setShowPermissionModal(false);
                      if (setCurrentSelectedAddress) {
                        setCurrentSelectedAddress(prioritySavedAddress);
                      }
                      toast({
                        title: "Saved Address Prioritized",
                        description: `${prioritySavedAddress.address}, ${prioritySavedAddress.city}`,
                      });
                    }}
                    className="bg-[#111111] dark:bg-white hover:bg-black dark:hover:bg-neutral-200 text-white dark:text-[#111111] font-mono text-xs font-bold h-9 px-3 flex items-center gap-1.5"
                  >
                    <Check className="w-3.5 h-3.5 text-amber-400 dark:text-amber-600" />
                    Use Prioritized Saved Address
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setShowPermissionModal(false);
                      setIsFormOpen(true);
                    }}
                    className="font-mono text-xs border-gray-300 dark:border-[#3F3F46] text-gray-700 dark:text-[#EDEDED] bg-white dark:bg-[#18181B] h-9"
                  >
                    Enter Manually
                  </Button>
                )}

                <Button
                  type="button"
                  variant="outline"
                  onClick={handleExecuteLocationDetection}
                  className="border-blue-300 dark:border-blue-700 text-blue-800 dark:text-blue-300 bg-white dark:bg-[#18181B] hover:bg-blue-50 dark:hover:bg-blue-950/40 font-mono text-xs h-9"
                >
                  Try Again
                </Button>
              </>
            )}

            {permissionStep === "error" && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowPermissionModal(false)}
                  className="font-mono text-xs border-gray-300 dark:border-[#3F3F46] text-gray-700 dark:text-[#EDEDED] bg-white dark:bg-[#18181B] h-9"
                >
                  Close
                </Button>
                <Button
                  type="button"
                  onClick={handleExecuteLocationDetection}
                  className="bg-[#111111] dark:bg-white hover:bg-black dark:hover:bg-neutral-200 text-white dark:text-[#111111] font-mono text-xs font-bold h-9 px-3"
                >
                  Retry Detection
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* =========================================================================
          DIALOG 2: OLD USER PRIORITY COMPARISON MODAL
          ========================================================================= */}
      <Dialog open={showPriorityChoiceModal} onOpenChange={setShowPriorityChoiceModal}>
        <DialogContent className="max-w-lg bg-white dark:bg-[#121214] border border-gray-200 dark:border-[#27272A] p-6 rounded-xl shadow-2xl text-gray-900 dark:text-[#EDEDED]">
          <DialogHeader className="text-left space-y-1">
            <div className="flex items-center gap-2">
              <span className="p-1.5 bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 rounded-md">
                <Star className="w-4 h-4 fill-amber-500 text-amber-600 dark:text-amber-400" />
              </span>
              <DialogTitle className="text-lg font-bold text-gray-900 dark:text-[#EDEDED]">
                Choose Delivery Address
              </DialogTitle>
            </div>
            <DialogDescription className="text-xs text-gray-600 dark:text-[#A1A1AA]">
              As an existing customer, your saved address is given top priority. You can keep your saved address or switch to the detected GPS location.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 pt-2">
            {/* OPTION 1: OLD USER SAVED ADDRESS (PRIORITY - RECOMMENDED) */}
            {prioritySavedAddress && (
              <div className="border-2 border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/30 rounded-xl p-4 space-y-2 relative shadow-xs">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-emerald-900 dark:text-emerald-200 uppercase tracking-wider bg-emerald-100 dark:bg-emerald-950/70 border border-emerald-300 dark:border-emerald-700 px-2 py-0.5 rounded">
                    <Star className="w-3.5 h-3.5 fill-emerald-600 text-emerald-600 dark:text-emerald-400" />
                    ★ PRIORITY: YOUR SAVED ADDRESS (RECOMMENDED)
                  </span>
                  <span className="text-[11px] font-mono text-emerald-800 dark:text-emerald-300 font-bold">
                    PIN: {prioritySavedAddress.pincode}
                  </span>
                </div>

                <div className="pt-1 text-xs">
                  <p className="font-bold text-gray-900 dark:text-[#EDEDED] text-sm">{prioritySavedAddress.address}</p>
                  <p className="text-gray-700 dark:text-[#D4D4D8] font-medium">{prioritySavedAddress.city}</p>
                  {prioritySavedAddress.phone && (
                    <p className="text-gray-600 dark:text-[#A1A1AA] font-mono text-[11px] mt-0.5">
                      Phone: {prioritySavedAddress.phone}
                    </p>
                  )}
                </div>

                <div className="pt-2">
                  <Button
                    type="button"
                    onClick={() => {
                      if (setCurrentSelectedAddress) {
                        setCurrentSelectedAddress(prioritySavedAddress);
                      }
                      setShowPriorityChoiceModal(false);
                      toast({
                        title: "Priority Saved Address Kept",
                        description: `${prioritySavedAddress.address}, ${prioritySavedAddress.city}`,
                      });
                    }}
                    className="w-full bg-[#111111] dark:bg-white hover:bg-black dark:hover:bg-neutral-200 text-white dark:text-[#111111] font-mono text-xs font-bold h-9 flex items-center justify-center gap-1.5 shadow-sm"
                  >
                    <Check className="w-3.5 h-3.5 text-amber-400 dark:text-amber-600" />
                    ✓ KEEP MY SAVED ADDRESS (PRIORITY CHOICE)
                  </Button>
                </div>
              </div>
            )}

            {/* OPTION 2: DETECTED GPS ADDRESS */}
            {detectedComparisonAddress && (
              <div className="border border-gray-300 dark:border-[#3F3F46] bg-gray-50/70 dark:bg-[#18181B] hover:bg-white dark:hover:bg-[#202024] rounded-xl p-4 space-y-2 transition-colors">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-gray-700 dark:text-[#EDEDED] uppercase tracking-wider bg-gray-200 dark:bg-[#27272A] px-2 py-0.5 rounded">
                    <Navigation className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                    OPTION 2: DETECTED GPS LOCATION
                  </span>
                  {detectedComparisonAddress.pincode && (
                    <span className="text-[11px] font-mono text-gray-600 dark:text-[#A1A1AA]">
                      PIN: {detectedComparisonAddress.pincode}
                    </span>
                  )}
                </div>

                <div className="pt-1 text-xs">
                  <p className="font-bold text-gray-900 dark:text-[#EDEDED]">{detectedComparisonAddress.address}</p>
                  <p className="text-gray-700 dark:text-[#D4D4D8]">{detectedComparisonAddress.city}</p>
                </div>

                <div className="pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => handleAcceptBrowserAddress(detectedComparisonAddress)}
                    className="w-full border-gray-300 dark:border-[#3F3F46] bg-white dark:bg-[#121214] text-gray-800 dark:text-[#EDEDED] hover:bg-gray-100 dark:hover:bg-[#27272A] font-mono text-xs h-9"
                  >
                    Switch to This Detected Location
                  </Button>
                </div>
              </div>
            )}
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setShowPriorityChoiceModal(false)}
              className="text-xs text-gray-500 dark:text-[#A1A1AA] hover:text-black dark:hover:text-white font-mono"
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* =========================================================================
          BANNER 1: NEW USER DETECTED ADDRESS CONFIRMATION
          ========================================================================= */}
      {detectedBrowserAddress && (
        <div className="bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/40 dark:to-orange-950/30 border-2 border-amber-300 dark:border-amber-700 rounded-xl p-4 sm:p-5 shadow-md animate-in fade-in slide-in-from-top-2 duration-300">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-full bg-amber-500 text-white">
                <Globe className="w-4 h-4" />
              </div>
              <div>
                <span className="font-mono text-xs uppercase tracking-wider font-bold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  Address Found in Your Browser Profile
                </span>
                <p className="text-xs text-amber-800 dark:text-amber-200/90 mt-0.5">
                  Saved from previous website checkout. Would you like to use this for delivery?
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setDetectedBrowserAddress(null)}
              className="text-amber-700 dark:text-amber-300 hover:text-black dark:hover:text-white p-1"
              title="Dismiss"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Address Details Preview */}
          <div className="mt-3 bg-white dark:bg-[#18181B] p-3.5 rounded-lg border border-amber-200 dark:border-amber-800/70 text-xs font-sans space-y-1">
            <div className="flex items-start gap-2">
              <MapPin className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-gray-900 dark:text-[#EDEDED]">{detectedBrowserAddress.address}</p>
                <p className="text-gray-700 dark:text-[#D4D4D8] font-medium">
                  {detectedBrowserAddress.city} {detectedBrowserAddress.pincode && `— ${detectedBrowserAddress.pincode}`}
                </p>
              </div>
            </div>
            {detectedBrowserAddress.phone && (
              <p className="text-gray-600 dark:text-[#A1A1AA] pl-6 font-mono text-[11px]">
                Phone: {detectedBrowserAddress.phone}
              </p>
            )}
          </div>

          {/* User's Choice: Choose this address or not */}
          <div className="mt-3.5 flex flex-wrap items-center gap-2">
            <Button
              type="button"
              onClick={() => handleAcceptBrowserAddress(detectedBrowserAddress)}
              className="bg-[#111111] dark:bg-white hover:bg-black dark:hover:bg-neutral-200 text-white dark:text-[#111111] text-xs font-mono font-bold h-9 px-4 flex items-center gap-1.5 shadow-sm"
            >
              <Check className="w-3.5 h-3.5 text-amber-400 dark:text-amber-600" />
              ✓ YES, USE THIS ADDRESS (NO NEED TO TYPE)
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setDetectedBrowserAddress(null);
                setIsFormOpen(true);
              }}
              className="bg-white dark:bg-[#18181B] border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-950/60 text-xs font-sans h-9 px-3"
            >
              Choose or Enter Another
            </Button>
          </div>
        </div>
      )}

      {/* =========================================================================
          BANNER 2: ACTIVE SELECTED ADDRESS (WITH OLD USER PRIORITY TAG)
          ========================================================================= */}
      {isCheckoutMode && selectedId && !detectedBrowserAddress && (
        <div className="bg-emerald-50/80 dark:bg-emerald-950/30 border-2 border-emerald-500/40 dark:border-emerald-700/60 rounded-xl p-4 shadow-xs">
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-emerald-200 dark:border-emerald-800/70 flex-wrap gap-1">
            <span className="font-mono text-xs font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5 uppercase tracking-wider">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              Delivery Destination Confirmed
            </span>

            <div className="flex items-center gap-1.5 flex-wrap">
              {hasOldUserSavedAddress && selectedId?._id === prioritySavedAddress?._id && (
                <span className="text-[10px] font-mono text-amber-900 dark:text-amber-200 bg-amber-100 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 px-2 py-0.5 rounded font-bold flex items-center gap-1">
                  <Star className="w-3 h-3 fill-amber-500 text-amber-600 dark:text-amber-400" />
                  Prioritized Saved Address
                </span>
              )}
              <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-950/60 px-2 py-0.5 rounded font-bold">
                ✓ Ready for Checkout
              </span>
            </div>
          </div>

          <div className="flex items-start justify-between gap-3 flex-wrap sm:flex-nowrap">
            <div className="space-y-1">
              <p className="font-sans font-bold text-sm text-gray-900 dark:text-[#EDEDED]">
                {selectedId.address}
              </p>
              <p className="text-xs font-medium text-gray-700 dark:text-[#D4D4D8]">
                {selectedId.city} — PIN: {selectedId.pincode}
              </p>
              {selectedId.phone && (
                <p className="text-xs font-mono text-gray-600 dark:text-[#A1A1AA]">
                  Tel: {selectedId.phone}
                </p>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-1.5 shrink-0">
              {addressList && addressList.length > 1 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowAddressPickerList((prev) => !prev)}
                  className="h-8 text-xs font-mono border-emerald-300 dark:border-emerald-700 bg-white dark:bg-[#18181B] hover:bg-emerald-100 dark:hover:bg-emerald-950/50 text-emerald-900 dark:text-emerald-200"
                >
                  {showAddressPickerList ? "Hide Saved (List)" : `Switch Address (${addressList.length})`}
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setIsFormOpen(true);
                  setCurrentEditedId(null);
                  setFormData(initialAddressFormData);
                }}
                className="h-8 text-xs font-mono border-gray-300 dark:border-[#3F3F46] bg-white dark:bg-[#18181B] hover:bg-gray-100 dark:hover:bg-[#27272A] text-gray-800 dark:text-[#EDEDED]"
              >
                + Add Different
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          BANNER 3: BROWSER AUTOFILL & LOCATION ONE-CLICK ACTIONS
          ========================================================================= */}
      <div className="p-3.5 bg-gray-50 dark:bg-[#18181B] border border-gray-200 dark:border-[#27272A] rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div>
          <span className="font-mono text-xs uppercase font-bold text-gray-800 dark:text-[#EDEDED] flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            Automatic Address Detection
          </span>
          <p className="text-[11px] text-gray-600 dark:text-[#A1A1AA]">
            {hasOldUserSavedAddress
              ? "Your saved account address has priority. You can also auto-detect GPS with permission."
              : "Auto-detect with GPS or take your address saved in Chrome, Edge, Safari across other websites."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* AUTO-DETECT GPS WITH PERMISSION DIALOG */}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleInitiateAutoDetect}
            className="bg-white dark:bg-[#121214] border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/40 hover:border-blue-300 font-mono text-xs font-bold h-8 px-3 flex items-center gap-1.5 shadow-xs"
          >
            <Navigation className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            Auto-Detect GPS
          </Button>

          {/* 1-CLICK BROWSER PROFILE AUTOFILL */}
          <Button
            type="button"
            size="sm"
            onClick={handleImportFromBrowserProfile}
            disabled={isImportingFromBrowser}
            className="bg-[#111111] dark:bg-white hover:bg-black dark:hover:bg-neutral-200 text-white dark:text-[#111111] font-mono text-xs font-bold h-8 px-3 shadow-xs flex items-center gap-1.5"
          >
            {isImportingFromBrowser ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5 text-amber-400 dark:text-amber-600" />
            )}
            Autofill from Browser
          </Button>
        </div>
      </div>

      {/* =========================================================================
          SECTION 4: SAVED ADDRESS LIST (PRIORITIZED FOR OLD USERS)
          ========================================================================= */}
      {(showAddressPickerList || !selectedId || !isCheckoutMode) && addressList && addressList.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between pb-1 flex-wrap gap-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-mono uppercase tracking-wider font-bold text-gray-800 dark:text-[#EDEDED] flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-gray-900 dark:text-[#EDEDED]" />
                SAVED ADDRESSES (PRIORITY SELECTION)
              </span>
              <span className="text-[10px] font-mono bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 font-bold px-1.5 py-0.5 rounded border border-amber-300 dark:border-amber-700">
                ★ Old User Priority Active
              </span>
            </div>
            <span className="text-[11px] font-mono text-gray-500 dark:text-[#A1A1AA]">
              {addressList.length} / 3 Saved
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {addressList.map((singleAddressItem, idx) => (
              <AddressCard
                key={`${singleAddressItem?._id || singleAddressItem?.id || "addr"}-${idx}`}
                selectedId={selectedId}
                isPriority={idx === 0}
                handleDeleteAddress={handleDeleteAddress}
                addressInfo={singleAddressItem}
                handleEditAddress={handleEditAddress}
                setCurrentSelectedAddress={(addr) => {
                  if (setCurrentSelectedAddress) {
                    setCurrentSelectedAddress(addr);
                    saveAddressToBrowserStorage(addr);
                    setShowAddressPickerList(false);
                    toast({
                      title: "Shipping destination updated",
                      description: `${addr.address}, ${addr.city}`,
                    });
                  }
                }}
              />
            ))}
          </div>
        </div>
      )}

      {/* When no saved addresses exist and no address is selected */}
      {(!addressList || addressList.length === 0) && !selectedId && !detectedBrowserAddress && (
        <div className="p-5 bg-white dark:bg-[#18181B] border border-dashed border-gray-300 dark:border-[#3F3F46] rounded-lg text-center space-y-2">
          <p className="text-xs font-sans text-gray-700 dark:text-[#D4D4D8] font-medium">
            No saved address found. Click "Auto-Detect GPS" or "Autofill from Browser" above to fetch your address without typing.
          </p>
        </div>
      )}

      {/* =========================================================================
          SECTION 5: MANUAL FORM (COLLAPSED BY DEFAULT IF ADDRESS IS SELECTED)
          ========================================================================= */}
      {(!selectedId || isFormOpen || currentEditedId !== null) && (
        <Card className="bg-white dark:bg-[#18181B] text-gray-900 dark:text-[#EDEDED] border border-gray-200 dark:border-[#27272A] shadow-sm rounded-lg overflow-hidden animate-in fade-in duration-200">
          <CardHeader className="bg-gray-50/80 dark:bg-[#121214] border-b border-gray-100 dark:border-[#27272A] py-3 px-4 flex flex-row items-center justify-between">
            <CardTitle className="text-sm font-bold text-gray-900 dark:text-[#EDEDED] flex items-center gap-2">
              <PlusCircle className="w-4 h-4 text-gray-900 dark:text-[#EDEDED]" />
              {currentEditedId !== null ? "Edit Delivery Address" : "Enter New Delivery Address"}
            </CardTitle>
            {isCheckoutMode && selectedId && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setIsFormOpen(false)}
                className="h-7 text-xs text-gray-600 dark:text-[#A1A1AA] hover:text-black dark:hover:text-white"
              >
                Close Form
              </Button>
            )}
          </CardHeader>
          <CardContent className="p-4 space-y-3 text-gray-900 dark:text-[#EDEDED]">
            <div className="text-[11px] font-mono text-gray-600 dark:text-[#A1A1AA] bg-gray-50 dark:bg-[#121214] p-2 rounded border border-gray-200 dark:border-[#27272A] flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-green-600 dark:text-emerald-400" />
              Browser autofill enabled: clicking fields will offer your saved address.
            </div>

            <CommonForm
              formControls={addressFormControls}
              formData={formData}
              setFormData={setFormData}
              buttonText={currentEditedId !== null ? "Save Changes" : "Save & Use This Address"}
              onSubmit={handleManageAddress}
              isBtnDisabled={!isFormValid()}
            />
          </CardContent>
        </Card>
      )}

      {/* Toggle button to open manual form if closed and address is selected */}
      {isCheckoutMode && selectedId && !isFormOpen && currentEditedId === null && (
        <div className="flex justify-center pt-1">
          <button
            type="button"
            onClick={() => setIsFormOpen(true)}
            className="text-xs font-mono font-semibold text-gray-600 dark:text-[#A1A1AA] hover:text-black dark:hover:text-white hover:underline flex items-center gap-1 cursor-pointer"
          >
            <span>Need to enter a different address manually? Click here</span>
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

export default Address;
