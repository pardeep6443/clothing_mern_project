/**
 * Browser Address Helper
 * Facilitates auto-retrieving and autofilling customer addresses saved
 * in their browser profile (Chrome/Edge/Safari/Firefox), across other websites,
 * or from previous local sessions.
 */

// Retrieve address previously cached in browser local storage
export function getStoredBrowserAddress() {
  try {
    const raw = localStorage.getItem("browser_saved_shipping_address");
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.address && parsed.city && parsed.pincode) {
        return parsed;
      }
    }
  } catch (e) {
    console.warn("Could not read browser stored address:", e);
  }
  return null;
}

// Persist an address to browser local storage for future 1-click checkout
export function saveAddressToBrowserStorage(addressObj) {
  try {
    if (!addressObj) return;
    const clean = {
      address: addressObj.address || "",
      city: addressObj.city || "",
      pincode: addressObj.pincode || "",
      phone: addressObj.phone || "",
      notes: addressObj.notes || "Saved from browser profile",
      source: addressObj.source || "browser_profile",
      savedAt: new Date().toISOString(),
    };
    localStorage.setItem("browser_saved_shipping_address", JSON.stringify(clean));
    localStorage.setItem("last_used_shipping_address", JSON.stringify(clean));
  } catch (e) {
    console.warn("Could not persist address to browser storage:", e);
  }
}

/**
 * Checks if two addresses match (to avoid duplicate additions in DB)
 */
export function isAddressEqual(a, b) {
  if (!a || !b) return false;
  const normalize = (str) =>
    String(str || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");

  const addrMatch = normalize(a.address) === normalize(b.address);
  const cityMatch = normalize(a.city) === normalize(b.city);
  const pinMatch = normalize(a.pincode) === normalize(b.pincode);

  return addrMatch && cityMatch && pinMatch;
}

/**
 * Requests customer shipping address from Browser Profile (saved across other websites).
 * Uses W3C standard PaymentRequest with requestShipping: true.
 * Chrome, Edge, and Safari store customer addresses from prior purchases across the web
 * and display a native address picker UI.
 */
export async function requestBrowserProfileAddress() {
  if (typeof window === "undefined" || !window.PaymentRequest) {
    return {
      supported: false,
      address: null,
      message: "Browser PaymentRequest API is not supported on this device/browser.",
    };
  }

  try {
    const supportedInstruments = [
      {
        supportedMethods: "basic-card",
        data: {
          supportedNetworks: ["visa", "mastercard", "amex", "rupay"],
        },
      },
    ];

    const details = {
      total: {
        label: "Address Verification",
        amount: { currency: "USD", value: "0.01" },
      },
      shippingOptions: [
        {
          id: "standard",
          label: "Standard Delivery",
          amount: { currency: "USD", value: "0.00" },
          selected: true,
        },
      ],
    };

    const options = {
      requestShipping: true,
      requestPayerName: true,
      requestPayerPhone: true,
      requestPayerEmail: true,
    };

    const request = new window.PaymentRequest(supportedInstruments, details, options);

    // Can make payment check
    const canMake = request.canMakePayment ? await request.canMakePayment() : true;
    if (!canMake) {
      // Continue anyway as some browsers return false for basic-card but still allow address picking
    }

    let capturedAddress = null;

    request.addEventListener("shippingaddresschange", (event) => {
      const addr = request.shippingAddress;
      if (addr) {
        const addressLines = Array.isArray(addr.addressLine)
          ? addr.addressLine.filter(Boolean).join(", ")
          : addr.addressLine || "";

        capturedAddress = {
          address: addressLines || addr.recipient || "Residential Address",
          city: addr.city || addr.region || "",
          pincode: addr.postalCode || "",
          phone: addr.phone || request.payerPhone || "",
          notes: `Imported from browser profile (${addr.country || ""})`,
          recipient: addr.recipient || "",
          source: "browser_payment_request",
        };
      }
      event.updateWith(details);
    });

    // Show native browser address & payment picker
    const response = await request.show();
    const addr = response.shippingAddress || request.shippingAddress;

    if (addr) {
      const addressLines = Array.isArray(addr.addressLine)
        ? addr.addressLine.filter(Boolean).join(", ")
        : addr.addressLine || "";

      capturedAddress = {
        address: addressLines || addr.recipient || "Residential Address",
        city: addr.city || addr.region || "",
        pincode: addr.postalCode || "",
        phone: addr.phone || response.payerPhone || "",
        notes: `Imported from browser profile (${addr.country || ""})`,
        recipient: addr.recipient || response.payerName || "",
        source: "browser_payment_request",
      };
    }

    try {
      await response.complete("success");
    } catch (_) {
      // ignore
    }

    if (capturedAddress) {
      saveAddressToBrowserStorage(capturedAddress);
      return { supported: true, address: capturedAddress, message: "Address imported successfully." };
    }

    return { supported: true, address: null, message: "No address selected in browser." };
  } catch (err) {
    console.log("Browser address request status:", err.name, err.message);
    // User cancelled or aborted
    return {
      supported: true,
      address: null,
      cancelled: err.name === "AbortError" || String(err.message).includes("cancel"),
      message: err.message,
    };
  }
}

/**
 * Uses Geolocation and reverse-geocoding (Nominatim + BigDataCloud fallback) to resolve current address.
 * Supports onProgress callback and specific permission denial handling.
 */
export async function detectAddressViaGeolocation(onProgress) {
  if (typeof window === "undefined" || !navigator.geolocation) {
    const error = new Error("Geolocation is not supported by your browser.");
    error.isNotSupported = true;
    throw error;
  }

  if (onProgress) onProgress("requesting_permission");

  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          if (onProgress) onProgress("coordinates_received");
          const { latitude, longitude } = position.coords;

          if (onProgress) onProgress("reverse_geocoding");

          // 1. Try OpenStreetMap Nominatim reverse geocoder
          try {
            const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}`;
            const res = await fetch(url, {
              headers: { "Accept-Language": "en" },
              signal: AbortSignal.timeout(6000),
            });
            if (res.ok) {
              const data = await res.json();
              if (data && data.address) {
                const addrObj = data.address;
                const street =
                  addrObj.road ||
                  addrObj.suburb ||
                  addrObj.neighbourhood ||
                  addrObj.residential ||
                  (data.display_name ? data.display_name.split(",")[0] : "") ||
                  "Current Location";
                const city =
                  addrObj.city ||
                  addrObj.town ||
                  addrObj.village ||
                  addrObj.county ||
                  addrObj.state ||
                  "";
                const pincode = addrObj.postcode || "";

                const detected = {
                  address: street.trim(),
                  city: city.trim(),
                  pincode: pincode.trim(),
                  phone: "",
                  notes: `Auto-detected via GPS (${addrObj.country || ""})`,
                  source: "geolocation",
                  coords: { latitude, longitude },
                };

                saveAddressToBrowserStorage(detected);
                return resolve(detected);
              }
            }
          } catch (osmErr) {
            console.warn("OSM Nominatim failed, trying BigDataCloud fallback:", osmErr);
          }

          // 2. Fallback to BigDataCloud client reverse geocoding API (free, reliable client API)
          try {
            const bdcUrl = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`;
            const bdcRes = await fetch(bdcUrl, { signal: AbortSignal.timeout(6000) });
            if (bdcRes.ok) {
              const bdcData = await bdcRes.json();
              if (bdcData) {
                const street =
                  bdcData.locality ||
                  bdcData.principalSubdivision ||
                  "Current Location";
                const city =
                  bdcData.city ||
                  bdcData.locality ||
                  bdcData.principalSubdivision ||
                  "";
                const pincode = bdcData.postcode || "";

                const detected = {
                  address: street.trim(),
                  city: city.trim(),
                  pincode: pincode.trim(),
                  phone: "",
                  notes: `Auto-detected via GPS (${bdcData.countryName || ""})`,
                  source: "geolocation",
                  coords: { latitude, longitude },
                };

                saveAddressToBrowserStorage(detected);
                return resolve(detected);
              }
            }
          } catch (bdcErr) {
            console.warn("BigDataCloud fallback failed:", bdcErr);
          }

          // 3. Fallback coordinates representation
          const fallbackAddress = {
            address: `GPS Pin (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`,
            city: "Current Location",
            pincode: "",
            phone: "",
            notes: "Auto-detected via GPS coordinates",
            source: "geolocation",
            coords: { latitude, longitude },
          };
          saveAddressToBrowserStorage(fallbackAddress);
          resolve(fallbackAddress);
        } catch (err) {
          reject(err);
        }
      },
      (err) => {
        const error = new Error(
          err.code === 1
            ? "Location permission was denied. Please allow location access in your browser settings."
            : err.message || "Failed to retrieve device location."
        );
        error.code = err.code;
        error.isPermissionDenied = err.code === 1; // 1 === PERMISSION_DENIED
        reject(error);
      },
      { timeout: 12000, enableHighAccuracy: true, maximumAge: 30000 }
    );
  });
}

