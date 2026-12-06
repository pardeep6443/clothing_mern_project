import { useEffect, useMemo, useState } from "react";
import { Button } from "../ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";
import { Dialog } from "../ui/dialog";
import { Input } from "../ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../ui/table";
import AdminOrderDetailsView from "./order-details";
import { useDispatch, useSelector } from "react-redux";
import {
  getAllOrdersForAdmin,
  getOrderDetailsForAdmin,
  resetOrderDetails,
  updateOrderStatus,
} from "@/store/admin/order-slice";
import { useToast } from "../ui/use-toast";
import { Eye, Search } from "lucide-react";

const ORDER_STATUS_OPTIONS = [
  { id: "pending", label: "Pending" },
  { id: "confirmed", label: "Confirmed" },
  { id: "inProcess", label: "In Process" },
  { id: "inShipping", label: "In Shipping" },
  { id: "delivered", label: "Delivered" },
  { id: "rejected", label: "Rejected" },
];

const PAYMENT_STATUS_OPTIONS = [
  { id: "pending", label: "Pending" },
  { id: "paid", label: "Paid" },
  { id: "Paid via Razorpay", label: "Paid via Razorpay" },
  { id: "failed", label: "Failed" },
  { id: "refunded", label: "Refunded" },
];

const PAYMENT_METHOD_OPTIONS = [
  { id: "Razorpay", label: "Razorpay" },
  { id: "COD", label: "COD" },
  { id: "UPI", label: "UPI" },
  { id: "Bank Transfer", label: "Bank Transfer" },
  { id: "Card", label: "Card" },
];

function getStatusSelectClasses(status) {
  switch (status) {
    case "confirmed":
      return "bg-emerald-600 text-white border-emerald-700";
    case "delivered":
      return "bg-blue-600 text-white border-blue-700";
    case "rejected":
      return "bg-red-600 text-white border-red-700";
    case "inProcess":
    case "inShipping":
      return "bg-amber-600 text-white border-amber-700";
    default:
      return "bg-neutral-900 dark:bg-neutral-800 text-white border-neutral-950 dark:border-neutral-600";
  }
}

function getPaymentStatusSelectClasses(status) {
  const normalized = String(status || "").toLowerCase();
  if (normalized === "paid" || normalized === "paid via razorpay") {
    return "bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-950/70 dark:text-emerald-200 dark:border-emerald-700";
  }
  if (normalized === "failed") {
    return "bg-red-100 text-red-900 border-red-300 dark:bg-red-950/70 dark:text-red-200 dark:border-red-700";
  }
  if (normalized === "refunded") {
    return "bg-purple-100 text-purple-900 border-purple-300 dark:bg-purple-950/70 dark:text-purple-200 dark:border-purple-700";
  }
  return "bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/70 dark:text-amber-200 dark:border-amber-700";
}

function AdminOrdersView() {
  const [openDetailsDialog, setOpenDetailsDialog] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState(null);
  const [updatingOrderKey, setUpdatingOrderKey] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState("all");

  const { orderList, orderDetails } = useSelector((state) => state.adminOrder);
  const dispatch = useDispatch();
  const { toast } = useToast();

  function handleFetchOrderDetails(orderItem) {
    const targetId = orderItem?._id || orderItem?.id;
    setSelectedOrderId(targetId || null);
    setOpenDetailsDialog(true);
    if (targetId) {
      dispatch(getOrderDetailsForAdmin(targetId));
    }
  }

  async function handleInlineUpdate(orderItem, field, newValue) {
    const targetId = orderItem?._id || orderItem?.id;
    if (!targetId || !newValue) return;

    const currentValue =
      field === "orderStatus"
        ? orderItem?.orderStatus
        : field === "paymentStatus"
        ? orderItem?.payment_status || orderItem?.paymentStatus || "pending"
        : orderItem?.payment_mode || orderItem?.paymentMethod || "Razorpay";

    if (newValue === currentValue) return;

    setUpdatingOrderKey(`${targetId}:${field}`);
    try {
      const result = await dispatch(
        updateOrderStatus({ id: targetId, [field]: newValue })
      );
      if (result?.payload?.success) {
        const label =
          field === "orderStatus"
            ? "Order status"
            : field === "paymentStatus"
            ? "Payment status"
            : "Payment mode";
        toast({
          title: `${label} updated to "${newValue}"`,
        });
        dispatch(getAllOrdersForAdmin());
      } else {
        toast({
          title: result?.payload?.message || "Failed to update order",
          variant: "destructive",
        });
      }
    } finally {
      setUpdatingOrderKey(null);
    }
  }

  useEffect(() => {
    dispatch(getAllOrdersForAdmin());
  }, [dispatch]);

  const filteredOrders = useMemo(() => {
    const list = Array.isArray(orderList) ? orderList : [];
    const q = searchQuery.trim().toLowerCase();

    return list.filter((order) => {
      if (statusFilter !== "all" && (order?.orderStatus || "pending") !== statusFilter) {
        return false;
      }
      const payStat = order?.payment_status || order?.paymentStatus || "pending";
      if (paymentFilter !== "all") {
        if (paymentFilter === "paid_any") {
          const lower = payStat.toLowerCase();
          if (lower !== "paid" && lower !== "paid via razorpay") return false;
        } else if (payStat !== paymentFilter) {
          return false;
        }
      }
      if (!q) return true;
      const idStr = String(order?._id || order?.id || "").toLowerCase();
      const payIdStr = String(order?.razorpay_payment_id || order?.paymentId || "").toLowerCase();
      const recipientStr = String(order?.addressInfo?.name || order?.customerName || "").toLowerCase();
      const itemsStr = (order?.cartItems || [])
        .map((i) => `${i.title || ""} ${i.productCode || ""}`)
        .join(" ")
        .toLowerCase();
      return (
        idStr.includes(q) ||
        payIdStr.includes(q) ||
        recipientStr.includes(q) ||
        itemsStr.includes(q)
      );
    });
  }, [orderList, searchQuery, statusFilter, paymentFilter]);

  const fallbackSelectedOrder = selectedOrderId
    ? (orderList || []).find(
        (o) => String(o?._id || o?.id) === String(selectedOrderId)
      ) || null
    : null;
  const activeModalOrder =
    orderDetails &&
    selectedOrderId &&
    String(orderDetails._id || orderDetails.id) === String(selectedOrderId)
      ? orderDetails
      : fallbackSelectedOrder;

  return (
    <Card className="bg-white dark:bg-[#121214] border border-neutral-200 dark:border-[#27272A] shadow-sm rounded-lg overflow-hidden text-neutral-950 dark:text-neutral-100">
      <CardHeader className="bg-neutral-50/90 dark:bg-[#18181B] border-b border-neutral-200 dark:border-[#27272A] py-4 px-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <CardTitle className="text-lg font-bold text-neutral-950 dark:text-neutral-50 tracking-tight">
            Customer Orders &amp; Payment Management
          </CardTitle>
          <p className="text-xs text-neutral-600 dark:text-neutral-400 font-mono mt-0.5">
            Showing {filteredOrders.length} of {orderList?.length || 0} order records
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[210px] flex-1 sm:flex-initial">
            <Search className="w-3.5 h-3.5 text-neutral-500 dark:text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search order ID, item, payment..."
              className="pl-8 h-9 text-xs bg-white dark:bg-[#121214] text-neutral-950 dark:text-neutral-100 placeholder:text-neutral-500 dark:placeholder:text-neutral-400 border-neutral-300 dark:border-[#3F3F46]"
            />
          </div>

          <select
            aria-label="Filter by order status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 px-2.5 rounded-md border border-neutral-300 dark:border-[#3F3F46] bg-white dark:bg-[#121214] text-neutral-900 dark:text-neutral-100 text-xs font-sans cursor-pointer"
          >
            <option value="all" className="bg-white dark:bg-[#18181B] text-neutral-900 dark:text-neutral-100">
              All Order Statuses
            </option>
            {ORDER_STATUS_OPTIONS.map((opt) => (
              <option
                key={opt.id}
                value={opt.id}
                className="bg-white dark:bg-[#18181B] text-neutral-900 dark:text-neutral-100"
              >
                {opt.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by payment status"
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
            className="h-9 px-2.5 rounded-md border border-neutral-300 dark:border-[#3F3F46] bg-white dark:bg-[#121214] text-neutral-900 dark:text-neutral-100 text-xs font-sans cursor-pointer"
          >
            <option value="all" className="bg-white dark:bg-[#18181B] text-neutral-900 dark:text-neutral-100">
              All Payment Statuses
            </option>
            <option value="paid_any" className="bg-white dark:bg-[#18181B] text-neutral-900 dark:text-neutral-100">
              All Paid
            </option>
            {PAYMENT_STATUS_OPTIONS.map((opt) => (
              <option
                key={opt.id}
                value={opt.id}
                className="bg-white dark:bg-[#18181B] text-neutral-900 dark:text-neutral-100"
              >
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </CardHeader>

      <CardContent className="p-0 overflow-x-auto">
        <Table>
          <TableHeader className="bg-neutral-50 dark:bg-[#18181B] border-b border-neutral-200 dark:border-[#27272A]">
            <TableRow className="hover:bg-transparent border-neutral-200 dark:border-[#27272A]">
              <TableHead className="font-mono text-xs uppercase tracking-wider text-neutral-700 dark:text-neutral-300">
                Order ID
              </TableHead>
              <TableHead className="font-mono text-xs uppercase tracking-wider text-neutral-700 dark:text-neutral-300">
                Order Date
              </TableHead>
              <TableHead className="font-mono text-xs uppercase tracking-wider text-neutral-700 dark:text-neutral-300">
                Items &amp; Sizes
              </TableHead>
              <TableHead className="font-mono text-xs uppercase tracking-wider text-neutral-700 dark:text-neutral-300">
                Payment Mode
              </TableHead>
              <TableHead className="font-mono text-xs uppercase tracking-wider text-neutral-700 dark:text-neutral-300">
                Payment Status
              </TableHead>
              <TableHead className="font-mono text-xs uppercase tracking-wider text-neutral-700 dark:text-neutral-300">
                Order Status
              </TableHead>
              <TableHead className="font-mono text-xs uppercase tracking-wider text-neutral-700 dark:text-neutral-300">
                Total Price
              </TableHead>
              <TableHead className="text-right pr-6 font-mono text-xs uppercase tracking-wider text-neutral-700 dark:text-neutral-300">
                Action
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredOrders.length > 0 ? (
              filteredOrders.map((orderItem) => {
                const rowId = orderItem?._id || orderItem?.id;
                const currentPaymentMode =
                  orderItem?.payment_mode || orderItem?.paymentMethod || "Razorpay";
                const currentPaymentStatus =
                  orderItem?.payment_status || orderItem?.paymentStatus || "pending";
                const currentOrderStatus = orderItem?.orderStatus || "pending";

                const isUpdatingMode =
                  updatingOrderKey === `${rowId}:paymentMethod`;
                const isUpdatingPayStatus =
                  updatingOrderKey === `${rowId}:paymentStatus`;
                const isUpdatingOrderStatus =
                  updatingOrderKey === `${rowId}:orderStatus`;

                return (
                  <TableRow
                    key={rowId}
                    className="border-neutral-200 dark:border-[#27272A] hover:bg-neutral-50/80 dark:hover:bg-[#1B1B20] transition-colors"
                  >
                    <TableCell className="font-mono text-xs font-semibold text-neutral-950 dark:text-neutral-100">
                      <span className="block truncate max-w-[140px]" title={rowId}>
                        {rowId}
                      </span>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-neutral-700 dark:text-neutral-300 whitespace-nowrap">
                      {orderItem?.orderDate ? orderItem.orderDate.split("T")[0] : "N/A"}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-1 max-w-[240px]">
                        {orderItem?.cartItems && orderItem?.cartItems.length > 0 ? (
                          orderItem.cartItems.map((item, idx) => (
                            <div key={idx} className="flex items-center gap-1.5 text-xs">
                              <span
                                className="font-medium text-neutral-900 dark:text-neutral-100 truncate max-w-[130px]"
                                title={item.title}
                              >
                                {item.title}
                              </span>
                              <span className="px-1.5 py-0.5 text-[10px] font-mono font-bold bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 rounded">
                                {item.size || "M"}
                              </span>
                              <span className="text-neutral-600 dark:text-neutral-400 font-mono text-[11px]">
                                x{item.quantity}
                              </span>
                            </div>
                          ))
                        ) : (
                          <span className="text-xs text-neutral-500 dark:text-neutral-400 font-mono">
                            No items
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <select
                        aria-label={`Change payment mode for order ${rowId}`}
                        value={
                          PAYMENT_METHOD_OPTIONS.some((o) => o.id === currentPaymentMode)
                            ? currentPaymentMode
                            : "Razorpay"
                        }
                        disabled={isUpdatingMode}
                        onChange={(e) =>
                          handleInlineUpdate(orderItem, "paymentMethod", e.target.value)
                        }
                        className="py-1 px-2 rounded-md border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/60 text-blue-900 dark:text-blue-200 font-mono text-[11px] font-bold cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-400 disabled:opacity-60"
                      >
                        {PAYMENT_METHOD_OPTIONS.map((opt) => (
                          <option
                            key={opt.id}
                            value={opt.id}
                            className="bg-white dark:bg-[#18181B] text-neutral-900 dark:text-neutral-100 font-sans"
                          >
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </TableCell>
                    <TableCell>
                      <select
                        aria-label={`Change payment status for order ${rowId}`}
                        value={
                          PAYMENT_STATUS_OPTIONS.some((o) => o.id === currentPaymentStatus)
                            ? currentPaymentStatus
                            : "pending"
                        }
                        disabled={isUpdatingPayStatus}
                        onChange={(e) =>
                          handleInlineUpdate(orderItem, "paymentStatus", e.target.value)
                        }
                        className={`py-1 px-2 rounded-md border font-mono text-[11px] font-bold cursor-pointer focus:outline-none focus:ring-2 focus:ring-neutral-400 disabled:opacity-60 ${getPaymentStatusSelectClasses(
                          currentPaymentStatus
                        )}`}
                      >
                        {PAYMENT_STATUS_OPTIONS.map((opt) => (
                          <option
                            key={opt.id}
                            value={opt.id}
                            className="bg-white dark:bg-[#18181B] text-neutral-900 dark:text-neutral-100 font-sans"
                          >
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </TableCell>
                    <TableCell>
                      <select
                        aria-label={`Change status for order ${rowId}`}
                        value={currentOrderStatus}
                        disabled={isUpdatingOrderStatus}
                        onChange={(e) =>
                          handleInlineUpdate(orderItem, "orderStatus", e.target.value)
                        }
                        className={`py-1 px-2.5 rounded-md border font-mono text-[11px] font-bold uppercase cursor-pointer focus:outline-none focus:ring-2 focus:ring-neutral-400 disabled:opacity-60 ${getStatusSelectClasses(
                          currentOrderStatus
                        )}`}
                      >
                        {ORDER_STATUS_OPTIONS.map((opt) => (
                          <option
                            key={opt.id}
                            value={opt.id}
                            className="bg-white dark:bg-[#18181B] text-neutral-900 dark:text-neutral-100 font-sans normal-case"
                          >
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </TableCell>
                    <TableCell className="font-mono font-bold text-sm text-neutral-950 dark:text-neutral-50 whitespace-nowrap">
                      ₹{orderItem?.totalAmount}
                    </TableCell>
                    <TableCell className="text-right pr-6">
                      <Button
                        size="sm"
                        className="h-8 px-3 text-xs font-medium bg-neutral-950 dark:bg-neutral-100 text-white dark:text-neutral-950 hover:bg-neutral-800 dark:hover:bg-white transition-all flex items-center gap-1.5 ml-auto cursor-pointer"
                        onClick={() => handleFetchOrderDetails(orderItem)}
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Manage
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })
            ) : (
              <TableRow>
                <TableCell
                  colSpan={8}
                  className="text-center py-8 text-neutral-600 dark:text-neutral-400 font-mono text-xs"
                >
                  {orderList && orderList.length > 0
                    ? "No orders match your current search or filter."
                    : "No orders found in the database."}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>

      {/* Single Modal Dialog outside the table */}
      <Dialog
        open={openDetailsDialog}
        onOpenChange={(open) => {
          setOpenDetailsDialog(open);
          if (!open) {
            setSelectedOrderId(null);
            dispatch(resetOrderDetails());
          }
        }}
      >
        <AdminOrderDetailsView
          orderDetails={activeModalOrder}
          onClose={() => setOpenDetailsDialog(false)}
        />
      </Dialog>
    </Card>
  );
}

export default AdminOrdersView;
