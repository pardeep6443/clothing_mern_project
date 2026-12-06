import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import axios from "axios";
import { API_URL } from "@/config/api";

const initialState = {
  isLoading: false,
  productList: [],
};

export const addNewProduct = createAsyncThunk(
  "/products/addnewproduct",
  async (formData) => {
    try {
      const result = await axios.post(
        `${API_URL}/api/admin/products/add`,
        formData,
        {
          headers: {
            "Content-Type": "application/json",
          },
        }
      );

      return result?.data;
    } catch (error) {
      return (
        error?.response?.data || {
          success: false,
          message: error?.message || "Failed to create product",
        }
      );
    }
  }
);

export const fetchAllProducts = createAsyncThunk(
  "/products/fetchAllProducts",
  async () => {
    const result = await axios.get(`${API_URL}/api/admin/products/get`);

    return result?.data;
  }
);

export const editProduct = createAsyncThunk(
  "/products/editProduct",
  async ({ id, formData }) => {
    try {
      const result = await axios.put(
        `${API_URL}/api/admin/products/edit/${id}`,
        formData,
        {
          headers: {
            "Content-Type": "application/json",
          },
        }
      );

      return result?.data;
    } catch (error) {
      return (
        error?.response?.data || {
          success: false,
          message: error?.message || "Failed to update product",
        }
      );
    }
  }
);

export const deleteProduct = createAsyncThunk(
  "/products/deleteProduct",
  async (id) => {
    try {
      const result = await axios.delete(
        `${API_URL}/api/admin/products/delete/${id}`
      );

      return result?.data;
    } catch (error) {
      return (
        error?.response?.data || {
          success: false,
          message: error?.message || "Failed to delete product",
        }
      );
    }
  }
);

const AdminProductsSlice = createSlice({
  name: "adminProducts",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchAllProducts.pending, (state) => {
        state.isLoading = true;
      })
      .addCase(fetchAllProducts.fulfilled, (state, action) => {
        state.isLoading = false;
        const rawList = Array.isArray(action.payload?.data) ? action.payload.data : [];
        const seen = new Set();
        state.productList = rawList.filter((item) => {
          const id = item?._id || item?.id;
          if (!id || seen.has(id)) return false;
          seen.add(id);
          return true;
        });
      })
      .addCase(fetchAllProducts.rejected, (state, action) => {
        state.isLoading = false;
        state.productList = [];
      });
  },
});

export default AdminProductsSlice.reducer;