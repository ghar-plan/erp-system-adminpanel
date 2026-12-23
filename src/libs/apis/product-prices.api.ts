import {
  getRequest,
  postRequest,
  putRequest,
  patchRequest,
  deleteRequest,
} from "../../utils/helpers/common/http-methods";
import { normalizeVariantId } from "../../utils/helpers/models/product-sku";

const variantParams = (
  variantId?: string | null,
  variantName?: string | null,
  exact?: boolean,
) => ({
  variantId: normalizeVariantId(variantId),
  ...(variantName ? { variantName } : {}),
  ...(exact ? { exact: true } : {}),
});

export const ProductPrices_APIS = {
  getAll: (params: any = {}) => getRequest("/v1/product-prices", params),
  getMap: () => getRequest("/v1/product-prices/map"),
  getByProduct: (
    productId: string,
    variantId?: string | null,
    variantName?: string | null,
    exact?: boolean,
  ) =>
    getRequest(
      `/v1/product-prices/product/${productId}`,
      variantParams(variantId, variantName, exact),
    ),
  getHistory: (
    productId: string,
    variantId?: string | null,
    variantName?: string | null,
  ) =>
    getRequest(
      `/v1/product-prices/product/${productId}/history`,
      variantParams(variantId, variantName),
    ),
  reconcile: (
    variants: Array<{
      productId: string;
      variantId: string;
      variantName?: string | null;
    }>,
  ) => postRequest("/v1/product-prices/reconcile", { variants }),
  upsert: (body: any) => putRequest("/v1/product-prices", body),
  updateHistory: (
    id: string,
    body: {
      rate: number;
      sellingPrice: number | null;
      effectiveFrom: string;
      effectiveTo: string | null;
    },
  ) => patchRequest(`/v1/product-prices/history/${id}`, body),
  clear: (productId: string, variantId?: string | null) =>
    deleteRequest(
      `/v1/product-prices/product/${productId}`,
      variantParams(variantId),
    ),
};
