import { useQuery } from "@tanstack/react-query";
import { versionQuery } from "@/modules/system/api/system.api";

export const useCloudServer = () => useQuery({ ...versionQuery, select: (view) => view.cloud }).data === true;
