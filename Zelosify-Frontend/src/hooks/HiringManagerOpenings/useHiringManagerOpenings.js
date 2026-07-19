import { useSelector, useDispatch } from "react-redux";
import { useCallback } from "react";
import {
  fetchHmOpenings,
  fetchOpeningProfiles,
  shortlistProfile,
  rejectProfile,
  clearError,
  resetHmOpenings,
  selectHmOpenings,
  selectHmPagination,
  selectHmProfiles,
  selectHmCurrentOpening,
  selectHmLoading,
  selectHmProfilesLoading,
  selectHmError,
  selectHmActioningProfileId,
} from "@/redux/features/HiringManagerOpenings/hiringManagerOpeningsSlice";

/**
 * Custom hook exposing HIRING_MANAGER openings state + operations.
 *
 * @returns {Object} state and memoized handlers
 */
const useHiringManagerOpenings = () => {
  const dispatch = useDispatch();

  const openings = useSelector(selectHmOpenings);
  const pagination = useSelector(selectHmPagination);
  const profiles = useSelector(selectHmProfiles);
  const currentOpening = useSelector(selectHmCurrentOpening);
  const isLoading = useSelector(selectHmLoading);
  const isProfilesLoading = useSelector(selectHmProfilesLoading);
  const error = useSelector(selectHmError);
  const actioningProfileId = useSelector(selectHmActioningProfileId);

  const handleFetchOpenings = useCallback(
    (params = {}) => dispatch(fetchHmOpenings(params)),
    [dispatch]
  );

  const handleFetchProfiles = useCallback(
    (openingId) => dispatch(fetchOpeningProfiles(openingId)),
    [dispatch]
  );

  const handleShortlist = useCallback(
    (profileId) => dispatch(shortlistProfile(profileId)),
    [dispatch]
  );

  const handleReject = useCallback(
    (profileId) => dispatch(rejectProfile(profileId)),
    [dispatch]
  );

  const handleClearError = useCallback(() => dispatch(clearError()), [dispatch]);
  const handleReset = useCallback(() => dispatch(resetHmOpenings()), [dispatch]);

  return {
    // State
    openings,
    pagination,
    profiles,
    currentOpening,
    isLoading,
    isProfilesLoading,
    error,
    actioningProfileId,

    // Actions
    handleFetchOpenings,
    handleFetchProfiles,
    handleShortlist,
    handleReject,
    handleClearError,
    handleReset,
  };
};

export default useHiringManagerOpenings;
