import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  Box, 
  Edit, 
  ExternalLink, 
  Link as LinkIcon, 
  FileText, 
  Eye, 
  Download, 
  CloudUpload 
} from "lucide-react";
import type { PlmObject, Document, Activity } from "@shared/schema";

interface ObjectDetailProps {
  object: PlmObject | null;
  onOpenActionModal: () => void;
  onOpenPDF: (url: string) => void;
}

export default function ObjectDetail({ object, onOpenActionModal, onOpenPDF }: ObjectDetailProps) {
  const { data: documents = [], isLoading: documentsLoading } = useQuery<Document[]>({
    queryKey: ["/api/objects", object?.id, "documents"],
    enabled: !!object?.id,
  });

  const { data: activities = [], isLoading: activitiesLoading } = useQuery<Activity[]>({
    queryKey: ["/api/objects", object?.id, "activities"],
    enabled: !!object?.id,
  });

  const formatDate = (date: Date | null) => {
    if (!date) return "Unknown";
    return new Intl.DateTimeFormat("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }).format(new Date(date));
  };

  const getFileIcon = (fileType: string) => {
    if (fileType.includes("pdf")) {
      return "fas fa-file-pdf text-red-600";
    } else if (fileType.includes("word")) {
      return "fas fa-file-word text-blue-600";
    } else if (fileType.includes("excel")) {
      return "fas fa-file-excel text-green-600";
    }
    return "fas fa-file text-gray-600";
  };

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case "active":
        return "bg-green-100 text-green-800";
      case "draft":
        return "bg-yellow-100 text-yellow-800";
      case "archived":
        return "bg-gray-100 text-gray-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  if (!object) {
    return (
      <div className="flex-1 flex flex-col bg-ms-surface">
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <Box className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No object selected</h3>
            <p className="text-sm text-gray-500">Select an object from the list to view details.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-ms-surface" data-testid="object-detail-container">
      {/* Detail Header */}
      <div className="p-6 border-b border-ms-border">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-ms-blue rounded-lg flex items-center justify-center">
              <Box className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-semibold text-ms-text" data-testid="object-name">
                {object.name}
              </h1>
              <p className="text-sm text-gray-500" data-testid="object-id">
                ID: {object.id}
              </p>
            </div>
          </div>
          
          <div className="flex items-center space-x-2">
            <Button
              variant="outline"
              size="sm"
              className="text-ms-blue border-ms-blue hover:bg-blue-50"
              data-testid="button-edit"
            >
              <Edit className="h-4 w-4 mr-1" />
              Edit
            </Button>
            <Button
              size="sm"
              onClick={onOpenActionModal}
              className="bg-ms-blue hover:bg-ms-blue-dark"
              data-testid="button-actions"
            >
              <ExternalLink className="h-4 w-4 mr-1" />
              Actions
            </Button>
          </div>
        </div>
        
        {/* Status Bar */}
        <div className="flex items-center space-x-6 text-sm">
          <div className="flex items-center space-x-2">
            <span className="text-gray-500">Status:</span>
            <Badge className={`text-xs font-medium ${getStatusColor(object.status)}`}>
              {object.status}
            </Badge>
          </div>
          <div className="flex items-center space-x-2">
            <span className="text-gray-500">Modified:</span>
            <span className="text-ms-text" data-testid="object-modified">
              {formatDate(object.modifiedAt)}
            </span>
          </div>
          <div className="flex items-center space-x-2">
            <span className="text-gray-500">Owner:</span>
            <span className="text-ms-text" data-testid="object-owner">
              {object.owner}
            </span>
          </div>
        </div>
      </div>
      
      {/* Detail Content */}
      <div className="flex-1 overflow-y-auto p-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Properties Panel */}
          <div className="space-y-6">
            <div>
              <h3 className="text-lg font-medium mb-4">Properties</h3>
              <div className="bg-gray-50 rounded-lg p-4 space-y-3">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Name
                    </label>
                    <p className="mt-1 text-sm text-ms-text">{object.name}</p>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Type
                    </label>
                    <p className="mt-1 text-sm text-ms-text">{object.type}</p>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Version
                    </label>
                    <p className="mt-1 text-sm text-ms-text">{object.version || "N/A"}</p>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Created
                    </label>
                    <p className="mt-1 text-sm text-ms-text">
                      {object.createdAt ? formatDate(object.createdAt) : "Unknown"}
                    </p>
                  </div>
                </div>
                
                {object.description && (
                  <div>
                    <label className="text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Description
                    </label>
                    <p className="mt-1 text-sm text-ms-text">{object.description}</p>
                  </div>
                )}

                {object.properties && typeof object.properties === 'object' && object.properties !== null && (
                  <div>
                    <label className="text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Additional Properties
                    </label>
                    <div className="mt-1 space-y-1">
                      {Object.entries(object.properties as Record<string, string | number>).map(([key, value]) => (
                        <div key={key} className="flex justify-between">
                          <span className="text-sm text-gray-600 capitalize">{key}:</span>
                          <span className="text-sm text-ms-text">{String(value)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
            
            {/* Related Objects would go here - placeholder for now */}
            <div>
              <h3 className="text-lg font-medium mb-4">Related Objects</h3>
              <div className="space-y-2">
                <div className="text-center py-8 text-gray-500">
                  <LinkIcon className="h-8 w-8 mx-auto mb-2 text-gray-300" />
                  <p className="text-sm">No related objects found</p>
                </div>
              </div>
            </div>
          </div>
          
          {/* Documents Panel */}
          <div className="space-y-6">
            <div>
              <h3 className="text-lg font-medium mb-4">Documents & Files</h3>
              <div className="space-y-3">
                {documentsLoading ? (
                  Array.from({ length: 2 }).map((_, i) => (
                    <div key={i} className="p-4 border border-ms-border rounded-lg">
                      <div className="flex items-center space-x-3">
                        <Skeleton className="w-10 h-10 rounded-lg" />
                        <div className="flex-1">
                          <Skeleton className="h-4 w-3/4 mb-1" />
                          <Skeleton className="h-3 w-1/2" />
                        </div>
                      </div>
                    </div>
                  ))
                ) : documents.length > 0 ? (
                  documents.map((doc) => (
                    <div
                      key={doc.id}
                      className="flex items-center justify-between p-4 border border-ms-border rounded-lg hover:bg-gray-50 transition-colors"
                      data-testid={`document-${doc.id}`}
                    >
                      <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center">
                          <FileText className="h-5 w-5 text-red-600" />
                        </div>
                        <div>
                          <p className="text-sm font-medium text-ms-text">{doc.name}</p>
                          <p className="text-xs text-gray-500">
                            {doc.fileSize} • Updated {formatDate(doc.uploadedAt)}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        {doc.fileType.includes("pdf") && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => onOpenPDF(doc.url || "")}
                            className="p-2 text-ms-blue hover:bg-blue-50"
                            title="View PDF"
                            data-testid={`view-pdf-${doc.id}`}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          className="p-2 text-gray-400 hover:bg-gray-50"
                          title="Download"
                          data-testid={`download-${doc.id}`}
                        >
                          <Download className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-8 text-gray-500">
                    <FileText className="h-8 w-8 mx-auto mb-2 text-gray-300" />
                    <p className="text-sm">No documents found</p>
                  </div>
                )}
                
                {/* Upload New File */}
                <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-ms-blue transition-colors cursor-pointer">
                  <CloudUpload className="h-8 w-8 text-gray-400 mx-auto mb-2" />
                  <p className="text-sm text-gray-600">Click to upload files or drag and drop</p>
                  <p className="text-xs text-gray-400 mt-1">PDF, DOC, XLS, IMG up to 10MB</p>
                </div>
              </div>
            </div>
            
            {/* Activity Timeline */}
            <div>
              <h3 className="text-lg font-medium mb-4">Recent Activity</h3>
              <div className="space-y-3">
                {activitiesLoading ? (
                  Array.from({ length: 2 }).map((_, i) => (
                    <div key={i} className="flex space-x-3">
                      <Skeleton className="w-8 h-8 rounded-full" />
                      <div className="flex-1">
                        <Skeleton className="h-4 w-3/4 mb-1" />
                        <Skeleton className="h-3 w-1/4" />
                      </div>
                    </div>
                  ))
                ) : activities.length > 0 ? (
                  activities.map((activity) => (
                    <div key={activity.id} className="flex space-x-3" data-testid={`activity-${activity.id}`}>
                      <div className="w-8 h-8 bg-ms-blue rounded-full flex items-center justify-center flex-shrink-0">
                        <Edit className="h-3 w-3 text-white" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-ms-text">
                          <span className="font-medium">User</span> {activity.description}
                        </p>
                        <p className="text-xs text-gray-500">
                          {activity.timestamp ? formatDate(activity.timestamp) : "Unknown"}
                        </p>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-8 text-gray-500">
                    <FileText className="h-8 w-8 mx-auto mb-2 text-gray-300" />
                    <p className="text-sm">No recent activity</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
