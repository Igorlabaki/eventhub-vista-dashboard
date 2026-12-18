import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  clearReferralAttempt, invalidLinkTreeReferral, LINK_TREE_REFERRAL_PARAM, referralOriginLocked,
} from "@/lib/referral-capture";

export function useLinkTreeReferral(venueId: string) {
  const [unavailable, setUnavailable] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const search = searchParams.toString();
  const blocked = unavailable || invalidLinkTreeReferral(search);

  function handleFailure(error: unknown) {
    const response = (error as { response?: { data?: { code?: string } } })?.response;
    if (response?.data?.code !== "LINK_TREE_REFERRAL_UNAVAILABLE") return false;
    setUnavailable(true);
    return true;
  }

  function continueWithoutReferral() {
    const next = new URLSearchParams(searchParams);
    next.delete(LINK_TREE_REFERRAL_PARAM);
    next.delete("indicacao");
    setSearchParams(next, { replace: true });
    clearReferralAttempt(venueId);
    setUnavailable(false);
  }

  return { originLocked: referralOriginLocked(search), blocked, handleFailure, continueWithoutReferral };
}
