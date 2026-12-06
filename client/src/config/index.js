export const registerFormControls = [
  {
    name: "userName",
    label: "User Name",
    placeholder: "Enter your user name",
    componentType: "input",
    type: "text",
  },
  {
    name: "email",
    label: "Email",
    placeholder: "Enter your email",
    componentType: "input",
    type: "email",
  },
  {
    name: "password",
    label: "Password",
    placeholder: "Enter your password",
    componentType: "input",
    type: "password",
  },
];

export const loginFormControls = [
  {
    name: "email",
    label: "Email",
    placeholder: "Enter your email",
    componentType: "input",
    type: "email",
  },
  {
    name: "password",
    label: "Password",
    placeholder: "Enter your password",
    componentType: "input",
    type: "password",
  },
];

export const addProductFormElements = [
  {
    label: "Title",
    name: "title",
    componentType: "input",
    type: "text",
    placeholder: "Enter product title",
  },
  {
    label: "Description",
    name: "description",
    componentType: "textarea",
    placeholder: "Enter product description",
  },
  {
    label: "Category",
    name: "category",
    componentType: "category-manager",
  },
  {
    label: "Brand / Collection Line (Optional)",
    name: "brand",
    componentType: "input",
    type: "text",
    placeholder: "Optional brand or collection line",
  },
  {
    label: "Price",
    name: "price",
    componentType: "input",
    type: "number",
    placeholder: "Enter product price",
  },
  {
    label: "Sale Price",
    name: "salePrice",
    componentType: "input",
    type: "number",
    placeholder: "Enter sale price (optional)",
  },
  {
    label: "Total Stock",
    name: "totalStock",
    componentType: "input",
    type: "number",
    placeholder: "Enter total stock",
  },
  {
    label: "Available Sizes",
    name: "sizes",
    componentType: "size-selector",
  },
  {
    label: "Pre-Order Product",
    name: "isPreOrder",
    componentType: "checkbox",
    placeholder: "Enable pre-order status for this upcoming product",
  },
  {
    label: "Estimated Release / Shipping Date",
    name: "preOrderReleaseDate",
    componentType: "input",
    type: "text",
    placeholder: "e.g., November 2026 or Dec 15, 2026",
  },
];

export const shoppingViewHeaderMenuItems = [
  {
    id: "home",
    label: "Home",
    path: "/shop/home",
  },
  {
    id: "products",
    label: "Products",
    path: "/shop/listing",
  },
  {
    id: "men",
    label: "Men",
    path: "/shop/listing?category=men",
  },
  {
    id: "women",
    label: "Women",
    path: "/shop/listing?category=women",
  },
  {
    id: "kids",
    label: "Kids",
    path: "/shop/listing?category=kids",
  },
  {
    id: "accessories",
    label: "Accessories",
    path: "/shop/listing?category=accessories",
  },
  {
    id: "footwear",
    label: "Footwear",
    path: "/shop/listing?category=footwear",
  },
];

export const categoryOptionsMap = {
  men: "Men",
  women: "Women",
  kids: "Kids",
  accessories: "Accessories",
  footwear: "Footwear",
};

export const brandOptionsMap = {
  nike: "Nike",
  adidas: "Adidas",
  puma: "Puma",
  levi: "Levi",
  zara: "Zara",
  "h&m": "H&M",
};

export const filterOptions = {
  category: [
    { id: "men", label: "Men" },
    { id: "women", label: "Women" },
    { id: "kids", label: "Kids" },
    { id: "accessories", label: "Accessories" },
    { id: "footwear", label: "Footwear" },
  ],
};

export const sortOptions = [
  { id: "price-lowtohigh", label: "Price: Low to High" },
  { id: "price-hightolow", label: "Price: High to Low" },
  { id: "title-atoz", label: "Title: A to Z" },
  { id: "title-ztoa", label: "Title: Z to A" },
];

export const addressFormControls = [
  {
    label: "Street Address",
    name: "address",
    componentType: "input",
    type: "text",
    placeholder: "Street address, house number, area",
    autoComplete: "street-address",
  },
  {
    label: "City / District",
    name: "city",
    componentType: "input",
    type: "text",
    placeholder: "City / Town",
    autoComplete: "address-level2",
  },
  {
    label: "Pincode / Postal Code",
    name: "pincode",
    componentType: "input",
    type: "text",
    placeholder: "6-digit pincode or postal code",
    autoComplete: "postal-code",
  },
  {
    label: "Phone Number",
    name: "phone",
    componentType: "input",
    type: "tel",
    placeholder: "Mobile number for delivery updates",
    autoComplete: "tel",
  },
  {
    label: "Delivery Notes (Optional)",
    name: "notes",
    componentType: "textarea",
    placeholder: "Landmark, gate instructions, or apartment notes (optional)",
    autoComplete: "off",
  },
];