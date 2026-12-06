import ProductImageUpload from "@/components/admin-view/image-upload";
import AdminProductTile from "@/components/admin-view/product-tile";
import RunwayExperienceFields from "@/components/admin-view/runway-experience-fields";
import CommonForm from "@/components/common/form";
import PackageQrModal from "@/components/shopping-view/package-qr-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useToast } from "@/components/ui/use-toast";
import { addProductFormElements } from "@/config";
import { API_URL } from "@/config/api";
import {
  addNewProduct,
  deleteProduct,
  editProduct,
  fetchAllProducts,
} from "@/store/admin/products-slice";
import axios from "axios";
import { Search, Plus } from "lucide-react";
import { Fragment, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";

const initialFormData = {
  image: null,
  images: [],
  title: "",
  description: "",
  category: [],
  brand: "",
  price: "",
  salePrice: "",
  totalStock: "",
  averageReview: 0,
  sizes: ["XS", "S", "M", "L", "XL", "XXL"],
  isPreOrder: false,
  preOrderReleaseDate: "",
  productCode: "",
  qrSerial: "",
  runwayVideoUrl: "",
  runwayBeatStyle: "none",
  runwayBeatBpm: 120,
  runwayAudioUrl: "",
  modelHeight: '182 cm (5\'11.5")',
  modelWearingSize: "M",
  fabricNotes: "100% GOTS Pure Cotton • 380 GSM",
};

function AdminProducts() {
  const [openCreateProductsDialog, setOpenCreateProductsDialog] =
    useState(false);
  const [formData, setFormData] = useState(initialFormData);
  const [imageFile, setImageFile] = useState(null);
  const [uploadedImageUrl, setUploadedImageUrl] = useState("");
  const [uploadedImageUrls, setUploadedImageUrls] = useState([]);
  const [imageLoadingState, setImageLoadingState] = useState(false);
  const [currentEditedId, setCurrentEditedId] = useState(null);
  const [qrModalProduct, setQrModalProduct] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");

  const { productList } = useSelector((state) => state.adminProducts);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { toast } = useToast();

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return productList || [];
    return (productList || []).filter((item) => {
      const code = String(item?.productCode || item?.fixedProductId || "").toLowerCase();
      const title = String(item?.title || "").toLowerCase();
      const brand = String(item?.brand || "").toLowerCase();
      const idStr = String(item?._id || item?.id || "").toLowerCase();
      return (
        code.includes(q) ||
        title.includes(q) ||
        brand.includes(q) ||
        idStr.includes(q)
      );
    });
  }, [productList, searchQuery]);

  async function handleOpenCreateDialog() {
    setFormData(initialFormData);
    setUploadedImageUrl("");
    setUploadedImageUrls([]);
    setImageFile(null);
    setCurrentEditedId(null);
    setOpenCreateProductsDialog(true);

    try {
      const res = await axios.get(`${API_URL}/api/admin/products/next-code`);
      const nextCode = res?.data?.productCode || res?.data?.data?.productCode;
      if (nextCode) {
        setFormData((prev) => ({
          ...prev,
          productCode: prev.productCode || nextCode,
          qrSerial: prev.qrSerial || `DAYLIGHT-ATELIER-${nextCode}`,
        }));
      }
    } catch {
      // Backend will still auto-assign a unique Fixed Product ID on submit
    }
  }

  function onSubmit(event) {
    event.preventDefault();

    const activeImages =
      Array.isArray(uploadedImageUrls) && uploadedImageUrls.length > 0
        ? uploadedImageUrls
        : uploadedImageUrl
        ? [uploadedImageUrl]
        : Array.isArray(formData.images) && formData.images.length > 0
        ? formData.images
        : formData.image
        ? [formData.image]
        : [];

    const primaryImage =
      activeImages[0] || uploadedImageUrl || formData.image || "";

    const categoriesArray = Array.isArray(formData.category)
      ? formData.category.filter(Boolean)
      : typeof formData.category === "string" && formData.category.trim()
      ? formData.category
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      : [];

    const dataToSubmit = {
      ...formData,
      category: categoriesArray,
      categories: categoriesArray,
      image: primaryImage,
      images: activeImages,
      runwayBeatBpm: Number(formData.runwayBeatBpm) || 120,
    };

    if (currentEditedId !== null) {
      dispatch(
        editProduct({
          id: currentEditedId,
          formData: dataToSubmit,
        })
      ).then((data) => {
        if (data?.payload?.success) {
          const savedCode =
            data?.payload?.data?.productCode || formData.productCode;
          dispatch(fetchAllProducts());
          setFormData(initialFormData);
          setUploadedImageUrl("");
          setUploadedImageUrls([]);
          setImageFile(null);
          setOpenCreateProductsDialog(false);
          setCurrentEditedId(null);
          toast({
            title: "Product updated successfully",
            description: savedCode
              ? `Fixed Product ID ${savedCode} and Runway QR settings saved.`
              : "Product details saved.",
          });
        } else {
          toast({
            title: data?.payload?.message || "Failed to update product",
            variant: "destructive",
          });
        }
      });
    } else {
      dispatch(addNewProduct(dataToSubmit)).then((data) => {
        if (data?.payload?.success) {
          const savedProduct = data?.payload?.data;
          const savedCode = savedProduct?.productCode || formData.productCode;
          dispatch(fetchAllProducts());
          setOpenCreateProductsDialog(false);
          setImageFile(null);
          setUploadedImageUrl("");
          setUploadedImageUrls([]);
          setFormData(initialFormData);
          toast({
            title: "Product listed with Fixed Product ID",
            description: savedCode
              ? `Assigned permanent ID ${savedCode}. QR Card is now ready to print.`
              : "Product added successfully.",
          });
        } else {
          toast({
            title: data?.payload?.message || "Failed to add product",
            variant: "destructive",
          });
        }
      });
    }
  }

  function handleDelete(getCurrentProductId) {
    dispatch(deleteProduct(getCurrentProductId)).then((data) => {
      if (data?.payload?.success) {
        dispatch(fetchAllProducts());
        toast({
          title: "Product deleted successfully",
        });
      } else {
        toast({
          title: data?.payload?.message || "Failed to delete product",
          variant: "destructive",
        });
      }
    });
  }

  function isFormValid() {
    const requiredFields = ["title", "description", "price", "totalStock"];
    const hasRequired = requiredFields.every((key) => {
      const val = formData[key];
      return val !== undefined && val !== null && String(val).trim() !== "";
    });

    const hasCategory = Array.isArray(formData.category)
      ? formData.category.length > 0
      : Boolean(formData.category && String(formData.category).trim());

    const hasSizes = Array.isArray(formData.sizes) && formData.sizes.length > 0;
    const hasImage = Boolean(
      (uploadedImageUrls && uploadedImageUrls.length > 0) ||
        uploadedImageUrl ||
        formData.image ||
        (formData.images && formData.images.length > 0)
    );

    return hasRequired && hasCategory && hasSizes && hasImage;
  }

  useEffect(() => {
    dispatch(fetchAllProducts());
  }, [dispatch]);

  const activeEditingProduct = useMemo(() => {
    if (!currentEditedId) return null;
    return (
      (productList || []).find(
        (p) =>
          p?._id === currentEditedId ||
          p?.id === currentEditedId ||
          p?.productCode === currentEditedId
      ) || {
        ...formData,
        _id: currentEditedId,
      }
    );
  }, [currentEditedId, productList, formData]);

  return (
    <Fragment>
      <div className="mb-5 w-full flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500 dark:text-neutral-400" />
          <Input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by Fixed Product ID (e.g. DL-1001) or title..."
            className="pl-9 bg-white dark:bg-[#121214] text-neutral-950 dark:text-neutral-100 placeholder:text-neutral-500 dark:placeholder:text-neutral-400 border-neutral-300 dark:border-[#3F3F46] text-xs font-mono"
            aria-label="Search listed products by Fixed Product ID or title"
          />
        </div>

        <Button
          onClick={handleOpenCreateDialog}
          className="cursor-pointer flex items-center gap-1.5 bg-neutral-950 dark:bg-neutral-100 text-white dark:text-neutral-950 hover:bg-neutral-800 dark:hover:bg-white font-medium"
        >
          <Plus className="w-4 h-4" />
          <span>Add New Product</span>
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {filteredProducts && filteredProducts.length > 0 ? (
          filteredProducts.map((productItem, index) => (
            <AdminProductTile
              key={`${productItem?.productCode || productItem?._id || productItem?.id || "admin-prod"}-${index}`}
              setFormData={setFormData}
              setOpenCreateProductsDialog={setOpenCreateProductsDialog}
              setCurrentEditedId={setCurrentEditedId}
              setUploadedImageUrl={setUploadedImageUrl}
              setUploadedImageUrls={setUploadedImageUrls}
              product={productItem}
              handleDelete={handleDelete}
              onOpenQrCard={(prod) => setQrModalProduct(prod)}
            />
          ))
        ) : (
          <div className="col-span-full py-12 text-center border border-dashed border-neutral-300 dark:border-[#3F3F46] rounded-lg bg-white dark:bg-[#121214] text-xs font-mono text-neutral-600 dark:text-neutral-400">
            {searchQuery
              ? `No listed products match "${searchQuery}".`
              : "No products listed yet. Click Add New Product to create one."}
          </div>
        )}
      </div>

      <Sheet
        open={openCreateProductsDialog}
        onOpenChange={(isOpen) => {
          if (!isOpen) {
            setOpenCreateProductsDialog(false);
            setCurrentEditedId(null);
            setUploadedImageUrl("");
            setUploadedImageUrls([]);
            setImageFile(null);
            setFormData(initialFormData);
          }
        }}
      >
        <SheetContent
          side="right"
          className="overflow-auto w-full sm:max-w-xl bg-white dark:bg-[#121214] text-neutral-950 dark:text-neutral-100 border-l border-neutral-200 dark:border-[#27272A] p-6"
        >
          <SheetHeader className="px-0 pb-3 border-b border-neutral-200 dark:border-[#27272A]">
            <SheetTitle className="text-lg font-bold text-neutral-950 dark:text-neutral-50">
              {currentEditedId !== null ? "Edit Product" : "Add New Product"}
            </SheetTitle>
          </SheetHeader>

          <ProductImageUpload
            imageFile={imageFile}
            setImageFile={setImageFile}
            uploadedImageUrl={uploadedImageUrl}
            setUploadedImageUrl={setUploadedImageUrl}
            uploadedImageUrls={uploadedImageUrls}
            setUploadedImageUrls={setUploadedImageUrls}
            setImageLoadingState={setImageLoadingState}
            imageLoadingState={imageLoadingState}
            isEditMode={currentEditedId !== null}
          />

          <RunwayExperienceFields
            formData={formData}
            setFormData={setFormData}
            isEditMode={currentEditedId !== null}
            onOpenQrCard={
              activeEditingProduct
                ? () => setQrModalProduct(activeEditingProduct)
                : undefined
            }
            onPreviewRunway={
              formData.productCode || currentEditedId
                ? () => {
                    const targetCode = formData.productCode || currentEditedId;
                    setOpenCreateProductsDialog(false);
                    navigate(`/experience/${targetCode}`);
                  }
                : undefined
            }
          />

          <div className="py-6">
            <CommonForm
              onSubmit={onSubmit}
              formData={formData}
              setFormData={setFormData}
              buttonText={
                currentEditedId !== null ? "Save Changes" : "Create Product"
              }
              formControls={addProductFormElements}
              isBtnDisabled={!isFormValid()}
            />
          </div>
        </SheetContent>
      </Sheet>

      {/* Admin Packaging QR Card Modal */}
      <PackageQrModal
        open={Boolean(qrModalProduct)}
        onOpenChange={(isOpen) => {
          if (!isOpen) setQrModalProduct(null);
        }}
        product={qrModalProduct}
      />
    </Fragment>
  );
}

export default AdminProducts;