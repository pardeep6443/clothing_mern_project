import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import axios from "axios";
import { API_URL } from "@/config/api";

const initialState = {
  isLoading: false,
  isUpdatingStatus: false,
  orderList: [],
  orderDetails: null,
};

export const getAllOrdersForAdmin = createAsyncThunk(
  "/order/getAllOrdersForAdmin",
  async (_, { rejectWithValue }) => {
    try {
      const response = await axios.get(`${API_URL}/api/admin/orders/get`, {
        withCredentials: true,
      });
      return response.data;
    } catch (err) {
      return rejectWithValue(
        err.response?.data || { success: false, message: err.message }
      );
    }
  }
);

export const getOrderDetailsForAdmin = createAsyncThunk(
  "/order/getOrderDetailsForAdmin",
  async (id, { rejectWithValue }) => {
    try {
      const response = await axios.get(
        `${API_URL}/api/admin/orders/details/${id}`,
        { withCredentials: true }
      );
      return response.data;
    } catch (err) {
      return rejectWithValue(
        err.response?.data || { success: false, message: err.message }
      );
    }
  }
);

export const updateOrderStatus = createAsyncThunk(
  "/order/updateOrderStatus",
  async (
    {
      id,
      orderStatus,
      paymentStatus,
      paymentMethod,
      razorpay_payment_id,
      deliveryNotes,
    },
    { rejectWithValue }
  ) => {
    try {
      const payload = {};
      if (orderStatus !== undefined) payload.orderStatus = orderStatus;
      if (paymentStatus !== undefined) payload.paymentStatus = paymentStatus;
      if (paymentMethod !== undefined) payload.paymentMethod = paymentMethod;
      if (razorpay_payment_id !== undefined)
        payload.razorpay_payment_id = razorpay_payment_id;
      if (deliveryNotes !== undefined) payload.deliveryNotes = deliveryNotes;

      const response = await axios.put(
        `${API_URL}/api/admin/orders/update/${id}`,
        payload,
        { withCredentials: true }
      );
      return { ...response.data, id, updates: payload };
    } catch (err) {
      return rejectWithValue(
        err.response?.data || {
          success: false,
          message: err.message || "Failed to update order",
        }
      );
    }
  }
);

const adminOrderSlice = createSlice({
  name: "adminOrderSlice",
  initialState,
  reducers: {
    resetOrderDetails: (state) => {
      state.orderDetails = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(getAllOrdersForAdmin.pending, (state) => {
        state.isLoading = true;
      })
      .addCase(getAllOrdersForAdmin.fulfilled, (state, action) => {
        state.isLoading = false;
        state.orderList = action.payload?.data || [];
      })
      .addCase(getAllOrdersForAdmin.rejected, (state) => {
        state.isLoading = false;
      })
      .addCase(getOrderDetailsForAdmin.pending, (state) => {
        state.isLoading = true;
      })
      .addCase(getOrderDetailsForAdmin.fulfilled, (state, action) => {
        state.isLoading = false;
        state.orderDetails = action.payload?.data || null;
      })
      .addCase(getOrderDetailsForAdmin.rejected, (state) => {
        state.isLoading = false;
      })
      .addCase(updateOrderStatus.pending, (state) => {
        state.isUpdatingStatus = true;
      })
      .addCase(updateOrderStatus.fulfilled, (state, action) => {
        state.isUpdatingStatus = false;
        const { id, updates = {}, data } = action.payload || {};
        if (id) {
          const patch = {
            ...updates,
            ...(updates.paymentStatus
              ? { payment_status: updates.paymentStatus }
              : {}),
            ...(updates.paymentMethod
              ? { payment_mode: updates.paymentMethod }
              : {}),
            ...(data || {}),
          };

          state.orderList = state.orderList.map((order) =>
            String(order?._id || order?.id) === String(id)
              ? { ...order, ...patch }
              : order
          );
          if (
            state.orderDetails &&
            String(state.orderDetails._id || state.orderDetails.id) === String(id)
          ) {
            state.orderDetails = {
              ...state.orderDetails,
              ...patch,
            };
          }
        }
      })
      .addCase(updateOrderStatus.rejected, (state) => {
        state.isUpdatingStatus = false;
      });
  },
});

export const { resetOrderDetails } = adminOrderSlice.actions;

export default adminOrderSlice.reducer;