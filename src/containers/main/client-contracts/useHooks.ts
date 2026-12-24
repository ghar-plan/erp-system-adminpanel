import { Contracts_APIS } from "@/libs/apis/contracts.api";
import { useNavigate } from "react-router-dom";
import {
  successToaster,
  errorToaster,
  confirmationPopup,
} from "@/utils/helpers/common/alert-service";
import { siteRoutes } from "@/utils/helpers/enums/routes.enum";

const useClientContracts = () => {
  const navigate = useNavigate();

  const getClientContracts = async (
    setData: Function,
    queryParams: any = {},
    setTotalElements?: Function,
  ) => {
    const response = await Contracts_APIS.getAll({
      ...queryParams,
      type: "client",
    });
    const { status = false, data = [] } = response || {};
    if (status && data) {
      setData(data);
      setTotalElements?.(response?.total || data.length);
    } else {
      setData([]);
      setTotalElements?.(0);
    }
  };

  const getClientContractById = async (id: string, setData: Function) => {
    const response = await Contracts_APIS.getById(id);
    const { status = false, data = null } = response || {};
    if (status && data) {
      setData(data);
    }
  };

  const createClientContract = async (body: any) => {
    const response = await Contracts_APIS.create({
      ...body,
      type: "client",
    });
    const { status = false, message = "" } = response || {};
    if (status) {
      successToaster(message || "Client contract created successfully");
      navigate(siteRoutes.clientContracts);
      return response;
    }
  };

  /** Create multiple client documents (main / payment plan / others) in one go. */
  const createClientContractsBatch = async (
    items: Array<Record<string, any>>,
  ) => {
    if (!items.length) {
      errorToaster("Add at least one document to upload");
      return;
    }

    for (const body of items) {
      const response = await Contracts_APIS.create({
        ...body,
        type: "client",
      });
      if (!response?.status) {
        errorToaster(
          response?.message || "Failed to create one of the client documents",
        );
        return;
      }
    }

    successToaster(
      items.length === 1
        ? "Client contract created successfully"
        : `${items.length} client documents created successfully`,
    );
    navigate(siteRoutes.clientContracts);
  };

  const updateClientContract = async (id: string, body: any) => {
    const response = await Contracts_APIS.update(id, body);
    const { status = false, message = "" } = response || {};
    if (status) {
      successToaster(message || "Client contract updated successfully");
      navigate(siteRoutes.clientContracts);
      return response;
    }
  };

  /** Update without navigating away (for multi-doc edit save). */
  const updateClientContractSilent = async (id: string, body: any) => {
    const response = await Contracts_APIS.update(id, body);
    return Boolean(response?.status);
  };

  /** Create without navigating away (for multi-doc edit save). */
  const createClientContractSilent = async (body: any) => {
    const response = await Contracts_APIS.create({
      ...body,
      type: "client",
    });
    return Boolean(response?.status);
  };

  const getAllClientContracts = async () => {
    const response = await Contracts_APIS.getAllWithoutPagination({
      type: "client",
    });
    if (response?.status && Array.isArray(response.data)) {
      return response.data;
    }
    return [];
  };

  const deleteClientContract = async (id: string, callback?: Function) => {
    const result = await confirmationPopup(
      `Delete Client Contract`,
      "Are you sure you want to delete this client contract? This action cannot be undone.",
    );
    if (result.isConfirmed) {
      const response = await Contracts_APIS.delete(id);
      const { status = false, message = "" } = response || {};
      if (status) {
        successToaster(message);
        callback?.();
      } else {
        errorToaster(message);
      }
    }
  };

  const deleteClientContractsForProject = async (
    ids: string[],
    projectName: string,
    callback?: Function,
  ) => {
    if (!ids.length) return;
    const result = await confirmationPopup(
      `Delete Client Contract`,
      `Are you sure you want to delete all client contract documents for ${projectName}? This action cannot be undone.`,
    );
    if (!result.isConfirmed) return;

    for (const id of ids) {
      const response = await Contracts_APIS.delete(id);
      if (!response?.status) {
        errorToaster(
          response?.message || "Failed to delete one of the client documents",
        );
        callback?.();
        return;
      }
    }

    successToaster("Client contract documents deleted successfully");
    callback?.();
  };

  const uploadContractPdf = async (file: File) => {
    const formData = new FormData();
    formData.append("files", file);

    const response = await Contracts_APIS.uploadPdf(formData);
    const data = response?.data || response || [];
    if (Array.isArray(data) && data.length > 0) {
      return data[0];
    }
    if (!response?.error) {
      errorToaster("Failed to upload PDF");
    }
    return null;
  };

  return {
    getClientContracts,
    getClientContractById,
    getAllClientContracts,
    createClientContract,
    createClientContractSilent,
    createClientContractsBatch,
    updateClientContract,
    updateClientContractSilent,
    deleteClientContract,
    deleteClientContractsForProject,
    uploadContractPdf,
  };
};

export default useClientContracts;
