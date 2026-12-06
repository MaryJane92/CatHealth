/**
 * Хуки TanStack Query для документов.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { documentsApi } from "@/api/documents";
import { qk } from "@/api/queryKeys";
import { onMutationError } from "@/utils/error";
import { message } from "antd";

export function useDocumentsQuery(params?: { animal_id?: number }) {
  return useQuery({
    queryKey: qk.documentsList(params),
    queryFn: () => documentsApi.list(params),
  });
}

export function useDeleteDocument() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => documentsApi.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.documents });
      message.success("Документ удалён");
    },
    onError: (e) => onMutationError(e, "Не удалось удалить документ"),
  });
}
