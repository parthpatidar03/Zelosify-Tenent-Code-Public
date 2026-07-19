import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import axiosInstance from "@/utils/Axios/AxiosInstance";

/**
 * Redux slice for the HIRING_MANAGER contract-openings feature.
 *
 * Handles:
 * - Fetching the manager's own openings (backend enforces ownership + tenant)
 * - Fetching submitted profiles for an opening (includes AI recommendation data)
 * - Shortlisting / rejecting a profile (backend enforces opening ownership)
 */

// ---- Async thunks -----------------------------------------------------------

export const fetchHmOpenings = createAsyncThunk(
  "hiringManagerOpenings/fetchHmOpenings",
  async (params = {}, { rejectWithValue }) => {
    try {
      const { page = 1, limit = 10 } = params;
      const response = await axiosInstance.get("/hiring-manager/openings", {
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

export const fetchOpeningProfiles = createAsyncThunk(
  "hiringManagerOpenings/fetchOpeningProfiles",
  async (openingId, { rejectWithValue }) => {
    try {
      const response = await axiosInstance.get(
        `/hiring-manager/openings/${openingId}/profiles`
      );
      return response.data.data; // { opening: {...}, profiles: [...] }
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.error ||
          error.response?.data?.message ||
          "Failed to fetch profiles"
      );
    }
  }
);

export const shortlistProfile = createAsyncThunk(
  "hiringManagerOpenings/shortlistProfile",
  async (profileId, { rejectWithValue }) => {
    try {
      await axiosInstance.post(`/hiring-manager/profiles/${profileId}/shortlist`);
      return { profileId, status: "SHORTLISTED" };
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.error ||
          error.response?.data?.message ||
          "Failed to shortlist"
      );
    }
  }
);

export const rejectProfile = createAsyncThunk(
  "hiringManagerOpenings/rejectProfile",
  async (profileId, { rejectWithValue }) => {
    try {
      await axiosInstance.post(`/hiring-manager/profiles/${profileId}/reject`);
      return { profileId, status: "REJECTED" };
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.error ||
          error.response?.data?.message ||
          "Failed to reject"
      );
    }
  }
);

// ---- Initial state ----------------------------------------------------------

const initialState = {
  openings: [],
  pagination: { page: 1, limit: 10, total: 0, totalPages: 1 },
  profiles: [],
  currentOpening: null, // small opening summary returned alongside its profiles
  isLoading: false,
  isProfilesLoading: false,
  error: null,
  actioningProfileId: null, // which profile currently has a shortlist/reject in flight
};

// ---- Slice ------------------------------------------------------------------

const hiringManagerOpeningsSlice = createSlice({
  name: "hiringManagerOpenings",
  initialState,
  reducers: {
    clearError: (state) => {
      state.error = null;
    },
    resetHmOpenings: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchHmOpenings.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchHmOpenings.fulfilled, (state, action) => {
        state.isLoading = false;
        state.openings = action.payload.data || [];
        if (action.payload.pagination) state.pagination = action.payload.pagination;
      })
      .addCase(fetchHmOpenings.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload;
      })
      .addCase(fetchOpeningProfiles.pending, (state) => {
        state.isProfilesLoading = true;
        state.error = null;
      })
      .addCase(fetchOpeningProfiles.fulfilled, (state, action) => {
        state.isProfilesLoading = false;
        state.profiles = action.payload?.profiles || [];
        state.currentOpening = action.payload?.opening || null;
      })
      .addCase(fetchOpeningProfiles.rejected, (state, action) => {
        state.isProfilesLoading = false;
        state.error = action.payload;
      })
      // Shortlist / reject — optimistic status update on success
      .addCase(shortlistProfile.pending, (state, action) => {
        state.actioningProfileId = action.meta.arg;
      })
      .addCase(shortlistProfile.fulfilled, (state, action) => {
        state.actioningProfileId = null;
        const p = state.profiles.find((x) => x.id === action.payload.profileId);
        if (p) p.status = "SHORTLISTED";
      })
      .addCase(shortlistProfile.rejected, (state, action) => {
        state.actioningProfileId = null;
        state.error = action.payload;
      })
      .addCase(rejectProfile.pending, (state, action) => {
        state.actioningProfileId = action.meta.arg;
      })
      .addCase(rejectProfile.fulfilled, (state, action) => {
        state.actioningProfileId = null;
        const p = state.profiles.find((x) => x.id === action.payload.profileId);
        if (p) p.status = "REJECTED";
      })
      .addCase(rejectProfile.rejected, (state, action) => {
        state.actioningProfileId = null;
        state.error = action.payload;
      });
  },
});

export const { clearError, resetHmOpenings } =
  hiringManagerOpeningsSlice.actions;

// Selectors
export const selectHmOpenings = (state) => state.hiringManagerOpenings.openings;
export const selectHmPagination = (state) =>
  state.hiringManagerOpenings.pagination;
export const selectHmProfiles = (state) => state.hiringManagerOpenings.profiles;
export const selectHmCurrentOpening = (state) =>
  state.hiringManagerOpenings.currentOpening;
export const selectHmLoading = (state) => state.hiringManagerOpenings.isLoading;
export const selectHmProfilesLoading = (state) =>
  state.hiringManagerOpenings.isProfilesLoading;
export const selectHmError = (state) => state.hiringManagerOpenings.error;
export const selectHmActioningProfileId = (state) =>
  state.hiringManagerOpenings.actioningProfileId;

export default hiringManagerOpeningsSlice.reducer;
