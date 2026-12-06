import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import axios from "axios";
import { API_URL } from "@/config/api";

const emptyActiveBanners = {
  light: { desktop: null, mobile: null },
  dark: { desktop: null, mobile: null },
};

const initialState = {
  isLoading: false,
  featureImageList: [],
  activeBanners: emptyActiveBanners,
  hasLoaded: false,
};

export const getFeatureImages = createAsyncThunk(
  "/common/getFeatureImages",
  async () => {
    const response = await axios.get(`${API_URL}/api/common/feature/get`);
    return response.data;
  }
);

export const addFeatureImage = createAsyncThunk(
  "/common/addFeatureImage",
  async (payload) => {
    const body =
      typeof payload === "string"
        ? { image: payload }
        : {
            image: payload?.image,
            theme: payload?.theme || "light",
            device: payload?.device || "desktop",
            focalPoint: payload?.focalPoint || "top",
            label: payload?.label || "",
            setActive: payload?.setActive !== false,
          };

    const response = await axios.post(`${API_URL}/api/common/feature/add`, body);
    return response.data;
  }
);

export const updateFeatureImage = createAsyncThunk(
  "/common/updateFeatureImage",
  async ({ id, ...updates }) => {
    const response = await axios.put(
      `${API_URL}/api/common/feature/update/${id}`,
      updates
    );
    return response.data;
  }
);

export const deleteFeatureImage = createAsyncThunk(
  "/common/deleteFeatureImage",
  async (id) => {
    const response = await axios.delete(
      `${API_URL}/api/common/feature/delete/${id}`
    );
    return { ...response.data, deletedId: id };
  }
);

const commonSlice = createSlice({
  name: "commonSlice",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(getFeatureImages.pending, (state) => {
        state.isLoading = true;
      })
      .addCase(getFeatureImages.fulfilled, (state, action) => {
        state.isLoading = false;
        state.hasLoaded = true;
        state.featureImageList = Array.isArray(action.payload?.data)
          ? action.payload.data
          : [];
        state.activeBanners = action.payload?.activeBanners || emptyActiveBanners;
      })
      .addCase(getFeatureImages.rejected, (state) => {
        state.isLoading = false;
        state.hasLoaded = true;
      });
  },
});

export default commonSlice.reducer;
