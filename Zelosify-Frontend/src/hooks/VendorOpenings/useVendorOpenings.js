import { useSelector, useDispatch } from "react-redux";
import { useCallback } from "react";
import {
  fetchVendorOpenings,
  fetchVendorOpeningDetail,
  presignVendorProfiles,
  uploadVendorProfiles,
  deleteVendorProfile,
  clearError,
  clearUploadResult,
  resetVendorOpenings,
  selectVendorOpenings,
  selectVendorPagination,
  selectVendorOpeningDetail,
  selectVendorLoading,
  selectVendorDetailLoading,
  selectVendorUploading,
  selectVendorError,
  selectVendorUploadResult,
} from "@/redux/features/VendorOpenings/vendorOpeningsSlice";

/**
 * Custom hook exposing IT_VENDOR openings state + operations.
 *
 * @returns {Object} state and memoized handlers
 */
const useVendorOpenings = () => {
  const dispatch = useDispatch();

  const openings = useSelector(selectVendorOpenings);
  const pagination = useSelector(selectVendorPagination);
  const detail = useSelector(selectVendorOpeningDetail);
  const isLoading = useSelector(selectVendorLoading);
  const isDetailLoading = useSelector(selectVendorDetailLoading);
  const isUploading = useSelector(selectVendorUploading);
  const error = useSelector(selectVendorError);
  const uploadResult = useSelector(selectVendorUploadResult);

  const handleFetchOpenings = useCallback(
    (params = {}) => dispatch(fetchVendorOpenings(params)),
    [dispatch]
  );

  const handleFetchOpeningDetail = useCallback(
    (openingId) => dispatch(fetchVendorOpeningDetail(openingId)),
    [dispatch]
  );

  /**
   * Full upload flow: presign each file, then multipart-upload the bytes.
   * Returns the { succeeded, failed } result, then refreshes the detail view.
   */
  const handleUploadFiles = useCallback(
    async (openingId, files) => {
      const presignPayload = files.map((f) => ({
        filename: f.name,
        contentType: f.type || "application/octet-stream",
      }));

      const tokens = await dispatch(
        presignVendorProfiles({ openingId, files: presignPayload })
      ).unwrap();

      const result = await dispatch(
        uploadVendorProfiles({ openingId, files, tokens })
      ).unwrap();

      // Refresh the detail so newly uploaded profiles appear.
      await dispatch(fetchVendorOpeningDetail(openingId));
      return result;
    },
    [dispatch]
  );

  const handleDeleteProfile = useCallback(
    (openingId, profileId) =>
      dispatch(deleteVendorProfile({ openingId, profileId })),
    [dispatch]
  );

  const handleClearError = useCallback(() => dispatch(clearError()), [dispatch]);
  const handleClearUploadResult = useCallback(
    () => dispatch(clearUploadResult()),
    [dispatch]
  );
  const handleReset = useCallback(
    () => dispatch(resetVendorOpenings()),
    [dispatch]
  );

  return {
    // State
    openings,
    pagination,
    detail,
    isLoading,
    isDetailLoading,
    isUploading,
    error,
    uploadResult,

    // Actions
    handleFetchOpenings,
    handleFetchOpeningDetail,
    handleUploadFiles,
    handleDeleteProfile,
    handleClearError,
    handleClearUploadResult,
    handleReset,
  };
};

export default useVendorOpenings;
