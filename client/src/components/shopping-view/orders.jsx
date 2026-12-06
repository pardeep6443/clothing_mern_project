import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Button } from "../ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";
import { Dialog } from "../ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../ui/table";
import ShoppingOrderDetailsView from "./order-details";
import { useDispatch, useSelector } from "react-redux";
import {
  getAllOrdersByUserId,
  getOrderDetails,
  resetOrderDetails,
} from "@/store/shop/order-slice";
import { Badge } from "../ui/badge";
import { Eye, Mail } from "lucide-react";
import EmailReceiptModal from "./email-receipt-modal";

function ShoppingOrders() {
  const [openDetailsDialog, setOpenDetailsDialog] = useState(false);
  const [openEmailDialog, setOpenEmailDialog] = useState(false);
  const [selectedEmailOrder, setSelectedEmailOrder] = useState(null);
  const [searchParams] = useSearchParams();
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const { orderList, orderDetails } = useSelector((state) => state.shopOrder);

  function handleFetchOrderDetails(getId) {
    if (!getId) return;
    setOpenDetailsDialog(true);
    dispatch(getOrderDetails(getId));
  }

  // Auto-open order dialog if orderId is provided in URL search parameters
  useEffect(() => {
    const qOrderId = searchParams.get("orderId");
    if (qOrderId) {
      handleFetchOrderDetails(qOrderId);
    }
  }, [searchParams]);

  useEffect(() => {
    if (user?.id) {
      dispatch(getAllOrdersByUserId(user?.id));
    }
  }, [dispatch, user?.id]);

  return (
    <Card className="bg-white dark:bg-[#121214] border border-[#E5E5E5] dark:border-[#27272A] shadow-xs rounded-none overflow-hidden text-[#111111] dark:text-[#EDEDED]">
      <CardHeader className="bg-[#FAF9F6] dark:bg-[#18181B] border-b border-[#E5E5E5] dark:border-[#27272A] py-4 px-6 flex flex-row items-center justify-between">
        <div>
          <CardTitle className="text-base font-display uppercase tracking-widest text-[#111111] dark:text-[#EDEDED]">
            Order History & Acquisitions
          </CardTitle>
          <p className="text-xs text-[#666666] dark:text-[#A1A1AA] font-sans mt-0.5">
            {orderList?.length || 0} registered order{orderList?.length === 1 ? "" : "s"}
          </p>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto w-full">
          <Table className="min-w-[720px]">
            <TableHeader className="bg-[#FAF9F6]/80 dark:bg-[#18181B]/80 border-b border-[#E5E5E5] dark:border-[#27272A]">
              <TableRow className="border-b border-[#E5E5E5] dark:border-[#27272A]">
                <TableHead className="font-mono text-[11px] uppercase tracking-wider text-[#555555] dark:text-[#A1A1AA] py-3.5">Order Reference</TableHead>
                <TableHead className="font-mono text-[11px] uppercase tracking-wider text-[#555555] dark:text-[#A1A1AA]">Order Date</TableHead>
                <TableHead className="font-mono text-[11px] uppercase tracking-wider text-[#555555] dark:text-[#A1A1AA]">Items & Sizes</TableHead>
                <TableHead className="font-mono text-[11px] uppercase tracking-wider text-[#555555] dark:text-[#A1A1AA]">Order Status</TableHead>
                <TableHead className="font-mono text-[11px] uppercase tracking-wider text-[#555555] dark:text-[#A1A1AA]">Total Price</TableHead>
                <TableHead className="text-right pr-6 font-mono text-[11px] uppercase tracking-wider text-[#555555] dark:text-[#A1A1AA]">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orderList && orderList.length > 0 ? (
                orderList.map((orderItem) => (
                  <TableRow key={orderItem?._id} className="hover:bg-[#FAF9F6]/60 dark:hover:bg-[#18181B]/70 transition-colors border-b border-[#F0F0F0] dark:border-[#27272A]">
                    <TableCell className="font-mono text-xs font-semibold text-[#111111] dark:text-[#EDEDED]">
                      #{orderItem?._id}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-[#666666] dark:text-[#A1A1AA]">
                      {orderItem?.orderDate ? orderItem.orderDate.split("T")[0] : "N/A"}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-1 max-w-[260px]">
                        {orderItem?.cartItems && orderItem?.cartItems.length > 0 ? (
                          orderItem.cartItems.map((item, idx) => (
                            <div key={idx} className="flex items-center gap-1.5 text-xs">
                              <span className="font-medium text-[#111111] dark:text-[#EDEDED] truncate max-w-[140px]" title={item.title}>
                                {item.title}
                              </span>
                              <span className="px-1.5 py-0.5 text-[9px] font-mono font-bold bg-[#111111] text-white dark:bg-[#EDEDED] dark:text-[#0B0B0B] rounded">
                                {item.size || "M"}
                              </span>
                              <span className="text-[#666666] dark:text-[#A1A1AA] font-mono text-[11px]">
                                ×{item.quantity}
                              </span>
                            </div>
                          ))
                        ) : (
                          <span className="text-xs text-[#767676] dark:text-[#A1A1AA] font-mono">No items</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge
                        className={`py-1 px-3 font-mono text-[11px] font-bold uppercase rounded-none ${
                          orderItem?.orderStatus === "confirmed"
                            ? "bg-emerald-700 text-white"
                            : orderItem?.orderStatus === "delivered"
                            ? "bg-blue-700 text-white"
                            : orderItem?.orderStatus === "rejected"
                            ? "bg-rose-700 text-white"
                            : "bg-[#111111] text-white dark:bg-[#27272A] dark:text-[#EDEDED]"
                        }`}
                      >
                        {orderItem?.orderStatus}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono font-bold text-sm text-[#111111] dark:text-[#EDEDED]">
                      ₹{orderItem?.totalAmount}
                    </TableCell>
                    <TableCell className="text-right pr-6">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 px-2.5 text-xs font-mono bg-white dark:bg-[#18181B] text-[#111111] dark:text-[#EDEDED] hover:bg-[#F5F5F5] dark:hover:bg-[#27272A] border-[#D4D4D8] dark:border-[#3F3F46] flex items-center gap-1 cursor-pointer"
                          onClick={() => {
                            setSelectedEmailOrder(orderItem);
                            setOpenEmailDialog(true);
                          }}
                          title="View or resend confirmation email"
                        >
                          <Mail className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span className="hidden sm:inline">Email Receipt</span>
                        </Button>

                        <Button
                          size="sm"
                          className="h-8 px-3 text-xs font-medium bg-[#111111] text-white hover:bg-black dark:bg-[#EDEDED] dark:text-[#0B0B0B] dark:hover:bg-white transition-all flex items-center gap-1.5 rounded-none cursor-pointer"
                          onClick={() => handleFetchOrderDetails(orderItem?._id)}
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View Details</span>
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-16 text-[#666666] dark:text-[#A1A1AA]">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <p className="font-mono text-xs uppercase tracking-widest text-[#555555] dark:text-[#D4D4D8]">
                        No orders registered under this account yet.
                      </p>
                      <p className="text-xs text-[#767676] dark:text-[#A1A1AA] max-w-sm">
                        When you acquire pieces from the atelier, your receipts and order tracking will appear here.
                      </p>
                    </div>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>

      <Dialog
        open={openDetailsDialog}
        onOpenChange={(open) => {
          setOpenDetailsDialog(open);
          if (!open) {
            dispatch(resetOrderDetails());
          }
        }}
      >
        <ShoppingOrderDetailsView orderDetails={orderDetails} />
      </Dialog>

      {/* Email Receipt Modal for selected order */}
      <EmailReceiptModal
        orderId={selectedEmailOrder?._id || "latest"}
        recipientEmail={
          selectedEmailOrder?.customerEmail ||
          selectedEmailOrder?.addressInfo?.email ||
          user?.email ||
          ""
        }
        open={openEmailDialog}
        onOpenChange={setOpenEmailDialog}
      />
    </Card>
  );
}

export default ShoppingOrders;
