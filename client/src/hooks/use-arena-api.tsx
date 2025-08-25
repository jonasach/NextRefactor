import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import type { PlmObject, Document, Activity } from "@shared/schema";

export function useObjects() {
  return useQuery<PlmObject[]>({
    queryKey: ["/api/objects"],
  });
}

export function useObject(id: string | null) {
  return useQuery<PlmObject>({
    queryKey: ["/api/objects", id],
    enabled: !!id,
  });
}

export function useObjectDocuments(objectId: string | null) {
  return useQuery<Document[]>({
    queryKey: ["/api/objects", objectId, "documents"],
    enabled: !!objectId,
  });
}

export function useObjectActivities(objectId: string | null) {
  return useQuery<Activity[]>({
    queryKey: ["/api/objects", objectId, "activities"],
    enabled: !!objectId,
  });
}

export function useCreateObject() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (data: Partial<PlmObject>) => {
      const response = await apiRequest("POST", "/api/objects", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/objects"] });
    },
  });
}

export function useUpdateObject() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ id, ...data }: { id: string } & Partial<PlmObject>) => {
      const response = await apiRequest("PUT", `/api/objects/${id}`, data);
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/objects"] });
      queryClient.invalidateQueries({ queryKey: ["/api/objects", data.id] });
    },
  });
}

export function useDeleteObject() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/objects/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/objects"] });
    },
  });
}

export function useCreateDocument() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ objectId, ...data }: { objectId: string } & Partial<Document>) => {
      const response = await apiRequest("POST", `/api/objects/${objectId}/documents`, data);
      return response.json();
    },
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ 
        queryKey: ["/api/objects", variables.objectId, "documents"] 
      });
    },
  });
}
