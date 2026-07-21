import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import axiosInstance from "@/utils/Axios/AxiosInstance";

/**
 * Redux slice for the IT_VENDOR contract-openings feature.
 *
 * Handles:
 * - Fetching the paginated list of openings (tenant-scoped by the backend)
 * - Fetching a single opening's detail + the vendor's own uploaded profiles
 * - Presigning + uploading candidate resumes (PDF/PPTX)
 * - Soft-deleting an uploaded profile
 *
 * All requests go through the shared axiosInstance (cookie auth, baseURL from env).
 */

// ---- Async thunks -----------------------------------------------------------

/** Fetch the paginated openings list. */
export const fetchVendorOpenings = createAsyncThunk(
  "vendorOpenings/fetchVendorOpenings",
  async (params = {}, { rejectWithValue }) => {
    try {
      const { page = 1, limit = 10 } = params;
      const response = await axiosInstance.get("/vendor/openings", {
        params: { page, limit },
      });
      return response.data; // { data, pagination }
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.error ||
          error.response?.data?.message ||
          "Failed to fetch openings"
      );
    }
  }
);

/** Fetch a single opening's detail (includes the vendor's own profiles). */
export const fetchVendorOpeningDetail = createAsyncThunk(
  "vendorOpenings/fetchVendorOpeningDetail",
  async (openingId, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.get(`/vendor/openings/${openingId}`);
      return response.data.data;
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.error ||
          error.response?.data?.message ||
          "Failed to fetch opening detail"
      );
    }
  }
);

/** Step 1 of upload: presign — get encrypted upload tokens for each file. */
export const presignVendorProfiles = createAsyncThunk(
  "vendorOpenings/presignVendorProfiles",
  async ({ openingId, files }, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.post(
        `/vendor/openings/${openingId}/profiles/presign`,
        { files } // [{ filename, contentType }]
      );
      return response.data.data; // [{ filename, token, s3Key }]
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.error ||
          error.response?.data?.message ||
          "Failed to presign upload"
      );
    }
  }
);

/**
 * Step 2 of upload: multipart submit — binary files under `files`, plus a
 * `tokens` JSON field pairing each filename to its presigned token.
 */
export const uploadVendorProfiles = createAsyncThunk(
  "vendorOpenings/uploadVendorProfiles",
  async ({ openingId, files, tokens }, { rejectWithValue }) => {
    try {
      const formData = new FormData();
      // Presign sanitizes filenames server-side (lowercased, unsafe chars ->
      // "_") and the upload endpoint matches each file to its token by exact
      // filename equality — so the multipart filename must be the sanitized
      // one from presign, not the original browser File.name, or files with
      // spaces/parens/uppercase letters never match their own token.
      files.forEach((file, i) => {
        const sanitizedName = tokens[i]?.filename || file.name;
        formData.append("files", file, sanitizedName);
      });
      formData.append(
        "tokens",
        JSON.stringify(
          tokens.map((t) => ({ filename: t.filename, token: t.token }))
        )
      );

      const response = await axiosInstance.post(
        `/vendor/openings/${openingId}/profiles/upload`,
        formData,
        { headers: { "Content-Type": "multipart/form-data" } }
      );
      return response.data.data; // { succeeded, failed }
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.error ||
          error.response?.data?.message ||
          "Upload failed"
      );
    }
  }
);

/** Soft-delete one of the vendor's own uploaded profiles. */
export const deleteVendorProfile = createAsyncThunk(
  "vendorOpenings/deleteVendorProfile",
  async ({ openingId, profileId }, { rejectWithValue }) => {
    try {
      await axiosInstance.delete(
        `/vendor/openings/${openingId}/profiles/${profileId}`
      );
      return profileId;
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.error ||
          error.response?.data?.message ||
          "Failed to delete profile"
      );
    }
  }
);

// ---- Initial state ----------------------------------------------------------

const initialState = {
  // List
  openings: [],
  pagination: { page: 1, limit: 10, total: 0, totalPages: 1 },

  // Detail
  detail: null,

  // UI
  isLoading: false,
  isDetailLoading: false,
  isUploading: false,
  error: null,
  uploadResult: null, // { succeeded, failed }
};

// ---- Slice ------------------------------------------------------------------

const vendorOpeningsSlice = createSlice({
  name: "vendorOpenings",
  initialState,
  reducers: {
    clearError: (state) => {
      state.error = null;
    },
    clearUploadResult: (state) => {
      state.uploadResult = null;
    },
    resetVendorOpenings: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      // List
      .addCase(fetchVendorOpenings.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchVendorOpenings.fulfilled, (state, action) => {
        state.isLoading = false;
        state.openings = action.payload.data || [];
        if (action.payload.pagination) state.pagination = action.payload.pagination;
      })
      .addCase(fetchVendorOpenings.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload;
      })
      // Detail
      .addCase(fetchVendorOpeningDetail.pending, (state) => {
        state.isDetailLoading = true;
        state.error = null;
      })
      .addCase(fetchVendorOpeningDetail.fulfilled, (state, action) => {
        state.isDetailLoading = false;
        state.detail = action.payload;
      })
      .addCase(fetchVendorOpeningDetail.rejected, (state, action) => {
        state.isDetailLoading = false;
        state.error = action.payload;
      })
      // Upload
      .addCase(uploadVendorProfiles.pending, (state) => {
        state.isUploading = true;
        state.error = null;
        state.uploadResult = null;
      })
      .addCase(uploadVendorProfiles.fulfilled, (state, action) => {
        state.isUploading = false;
        state.uploadResult = action.payload;
      })
      .addCase(uploadVendorProfiles.rejected, (state, action) => {
        state.isUploading = false;
        state.error = action.payload;
      })
      // Soft delete — optimistically drop from the detail's profile list
      .addCase(deleteVendorProfile.fulfilled, (state, action) => {
        if (state.detail?.myProfiles) {
          state.detail.myProfiles = state.detail.myProfiles.filter(
            (p) => p.id !== action.payload
          );
        }
      })
      .addCase(deleteVendorProfile.rejected, (state, action) => {
        state.error = action.payload;
      });
  },
});

export const { clearError, clearUploadResult, resetVendorOpenings } =
  vendorOpeningsSlice.actions;

// Selectors
export const selectVendorOpenings = (state) => state.vendorOpenings.openings;
export const selectVendorPagination = (state) => state.vendorOpenings.pagination;
export const selectVendorOpeningDetail = (state) => state.vendorOpenings.detail;
export const selectVendorLoading = (state) => state.vendorOpenings.isLoading;
export const selectVendorDetailLoading = (state) =>
  state.vendorOpenings.isDetailLoading;
export const selectVendorUploading = (state) => state.vendorOpenings.isUploading;
export const selectVendorError = (state) => state.vendorOpenings.error;
export const selectVendorUploadResult = (state) =>
  state.vendorOpenings.uploadResult;

export default vendorOpeningsSlice.reducer;
