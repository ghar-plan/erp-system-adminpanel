import { ProductLifespans_APIS } from "@/libs/apis/product-lifespans.api";
import { Gharplans_APIS } from "@/libs/apis/gharplans.api";
import {
  successToaster,
  errorToaster,
} from "@/utils/helpers/common/alert-service";
import {
  ProductLifespan,
  ProductLifespanAvailability,
} from "@/utils/helpers/models/product-lifespans/product-lifespan.dto";
import { extractSkusFromResponse } from "@/utils/helpers/models/product-sku-options";
import { ProductSku } from "@/utils/helpers/models/product-sku";

const useTimeSpan = () => {
  const getProducts = async (
    setData: Function,
    params: any = {},
    setTotalElements?: Function,
  ) => {
    const response = await Gharplans_APIS.getProducts(params);
    const { status = false, data = [] } = response || {};
    if (status && data) {
      setData(extractSkusFromResponse(response));
      setTotalElements?.(response?.total ?? data.length);
    } else {
      setData([]);
      setTotalElements?.(0);
    }
  };

  /** Walk Gharplans product pages so status filters can run across the full catalog. */
  const getAllProducts = async (params: { name?: string } = {}): Promise<{
    skus: ProductSku[];
    productTotal: number;
  }> => {
    const pageSize = 100;
    let offset = 0;
    let productTotal = Infinity;
    const skus: ProductSku[] = [];

    while (offset < productTotal) {
      const response = await Gharplans_APIS.getProducts({
        limit: pageSize,
        offset,
        ...(params.name ? { name: params.name } : {}),
      });
      const { status = false, data = [] } = response || {};
      if (!status || !Array.isArray(data) || data.length === 0) break;
      skus.push(...extractSkusFromResponse(response));
      productTotal = Number(response?.total ?? offset + data.length);
      offset += data.length;
      if (data.length < pageSize) break;
    }

    return { skus, productTotal: Number.isFinite(productTotal) ? productTotal : 0 };
  };

  const getLifespanMap = async (): Promise<Record<string, ProductLifespan>> => {
    const response = await ProductLifespans_APIS.getMap();
    const { status = false, data = null } = response || {};
    if (status && data) {
      return data as Record<string, ProductLifespan>;
    }
    return {};
  };

  const getByProduct = async (
    productId: string,
    variantId: string = "",
  ): Promise<ProductLifespanAvailability | null> => {
    if (!productId) return null;
    const response = await ProductLifespans_APIS.getByProduct(
      productId,
      variantId,
    );
    const { status = false, data = null } = response || {};
    if (status && data) return data as ProductLifespanAvailability;
    return null;
  };

  const upsertLifespan = async (body: {
    productId: string;
    productName: string;
    variantId: string;
    variantName: string | null;
    years?: number;
    months?: number;
    days?: number;
  }) => {
    const response = await ProductLifespans_APIS.upsert(body);
    const { status = false, message = "" } = response || {};
    if (status) {
      successToaster(message || "Time span saved");
      return true;
    }
    if (!response?.error) {
      errorToaster(message || "Failed to save time span");
    }
    return false;
  };

  const clearLifespan = async (productId: string, variantId: string = "") => {
    const response = await ProductLifespans_APIS.clear(productId, variantId);
    const { status = false, message = "" } = response || {};
    if (status) {
      successToaster(message || "Set to lifetime");
      return true;
    }
    return false;
  };

  return {
    getProducts,
    getAllProducts,
    getLifespanMap,
    getByProduct,
    upsertLifespan,
    clearLifespan,
  };
};

export default useTimeSpan;
