import { getRequestSilent } from "../../utils/helpers/common/http-methods";

export const ActivityLogs_APIS = {
  byEntity: (entityId: string) =>
    getRequestSilent("/v1/activity-logs", { entityId }),
};
