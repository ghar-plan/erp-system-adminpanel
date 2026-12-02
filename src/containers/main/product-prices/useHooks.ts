import { ProductPrices_APIS } from "@/libs/apis/product-prices.api";
import { Gharplans_APIS } from "@/libs/apis/gharplans.api";
import {
  successToaster,
  errorToaster,
} from "@/utils/helpers/common/alert-service";
import {
  ProductPrice,
  ProductPriceHistory,
} from "@/utils/helpers/models/product-prices/product-price.dto";
import { extractSkusFromResponse } from "@/utils/helpers/models/product-sku-options";
import { ProductSku } from "@/utils/helpers/models/product-sku";

const useProductPrices = () => {
  const getProducts = async (
    setData: Function,
    params: any = {},
    setTotalElements?: Function,
  ) => {
    const response = await Gharplans_APIS.getProducts(params);
    const { status = false, data = [] } = response || {};
    if (status && data) {
      // One row per SKU (variant); pagination stays product-based.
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

  const getPriceMap = async (): Promise<Record<string, ProductPrice>> => {
    const response = await ProductPrices_APIS.getMap();
    const { status = false, data = null } = response || {};
    if (status && data) {
      return data as Record<string, ProductPrice>;
    }
    return {};
  };

  /**
   * After Gharplans recreates variants (new ids) on product/price update,
   * remap ERP cost + history onto the current catalog variants.
   */
  const reconcilePrices = async (
    skus: Array<{
      productId: string;
      variantId: string;
      variantName?: string | null;
    }>,
  ): Promise<number> => {
    if (!skus.length) return 0;
    const response = await ProductPrices_APIS.reconcile(
      skus.map((sku) => ({
        productId: sku.productId,
        variantId: sku.variantId,
        variantName: sku.variantName,
      })),
    );
    const { status = false, data = null } = response || {};
    if (!status) return 0;
    return Number((data as { remapped?: number })?.remapped || 0);
  };

  /** Current ERP purchase/cost rate, or null when not configured. */
  const getCurrentRate = async (
    productId: string,
    variantId: string = "",
    variantName?: string | null,
  ): Promise<number | null> => {
    if (!productId) return null;
    const response = await ProductPrices_APIS.getByProduct(
      productId,
      variantId,
      variantName,
    );
    const { status = false, data = null } = response || {};
    if (!status || !data) return null;
    const rate = Number((data as ProductPrice).rate);
    return Number.isFinite(rate) && rate > 0 ? rate : null;
  };

  const getHistory = async (
    productId: string,
    variantId: string = "",
    variantName?: string | null,
  ): Promise<ProductPriceHistory[]> => {
    if (!productId) return [];
    const response = await ProductPrices_APIS.getHistory(
      productId,
      variantId,
      variantName,
    );
    const { status = false, data = [] } = response || {};
    if (status && Array.isArray(data)) return data as ProductPriceHistory[];
    return [];
  };

  const upsertPrice = async (body: {
    productId: string;
    productName: string;
    variantId: string;
    variantName: string | null;
    rate: number;
    sellingPrice?: number | null;
    effectiveFrom?: string;
  }) => {
    const response = await ProductPrices_APIS.upsert(body);
    const { status = false, message = "" } = response || {};
    if (status) {
      successToaster(message || "Product price saved");
      return true;
    }
    if (!response?.error) {
      errorToaster(message || "Failed to save product price");
    }
    return false;
  };

  const updateHistory = async (
    id: string,
    body: {
      rate: number;
      sellingPrice: number | null;
      effectiveFrom: string;
      effectiveTo: string | null;
    },
  ) => {
    const response = await ProductPrices_APIS.updateHistory(id, body);
    const { status = false, message = "" } = response || {};
    if (status) {
      successToaster(message || "Price history updated");
      return true;
    }
    if (!response?.error) {
      errorToaster(message || "Failed to update price history");
    }
    return false;
  };

  const clearPrice = async (productId: string, variantId: string = "") => {
    const response = await ProductPrices_APIS.clear(productId, variantId);
    const { status = false, message = "" } = response || {};
    if (status) {
      successToaster(message || "Product price removed");
      return true;
    }
    return false;
  };

  return {
    getProducts,
    getAllProducts,
    getPriceMap,
    reconcilePrices,
    getCurrentRate,
    getHistory,
    upsertPrice,
    updateHistory,
    clearPrice,
  };
};

export default useProductPrices;
