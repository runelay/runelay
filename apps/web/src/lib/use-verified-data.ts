import type { UseQueryResult } from "@tanstack/react-query";
import { useState } from "react";
import { ApiError } from "@/lib/api-client";

const transient = (error: Error) =>
  !(error instanceof ApiError) || error.status >= 500 || error.status === 408 || error.code === "RATE_LIMITED";

export function useVerifiedData<T>(query: UseQueryResult<T>) {
  const [verified, setVerified] = useState(query.isSuccess);
  const available = query.isSuccess || (verified && query.isRefetchError && transient(query.error));
  if (verified !== available) setVerified(available);
  return available ? query.data : undefined;
}
