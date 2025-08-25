import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { List, Grid, ArrowUpDown, FileText, Loader2 } from "lucide-react";
import type { PlmObject } from "@shared/schema";

interface ObjectListProps {
  objects: PlmObject[];
  selectedObjectId: string | null;
  onSelectObject: (id: string) => void;
  isLoading: boolean;
}

export default function ObjectList({ objects, selectedObjectId, onSelectObject, isLoading }: ObjectListProps) {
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

  const formatModifiedTime = (date: Date | string | null) => {
    if (!date) return "Unknown";
    
    // Convert to Date object if it's a string
    const dateObj = typeof date === 'string' ? new Date(date) : date;
    
    // Check if we have a valid date
    if (isNaN(dateObj.getTime())) return "Unknown";
    
    const now = new Date();
    const diffMs = now.getTime() - dateObj.getTime();
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffHours / 24);
    
    if (diffHours < 1) return "Just now";
    if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? "s" : ""} ago`;
    if (diffDays < 7) return `${diffDays} day${diffDays > 1 ? "s" : ""} ago`;
    
    return dateObj.toLocaleDateString();
  };

  return (
    <div className="w-1/3 bg-ms-surface border-r border-ms-border flex flex-col" data-testid="object-list-container">
      {/* List Header */}
      <div className="p-4 border-b border-ms-border">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-semibold text-ms-text">Objects</h2>
          <div className="flex items-center space-x-2">
            <Button variant="ghost" size="sm" className="p-1" title="List View" data-testid="view-list">
              <List className="h-4 w-4 text-ms-blue" />
            </Button>
            <Button variant="ghost" size="sm" className="p-1" title="Grid View" data-testid="view-grid">
              <Grid className="h-4 w-4 text-gray-400" />
            </Button>
          </div>
        </div>
        
        <div className="flex items-center space-x-2">
          <Select defaultValue="modified" data-testid="sort-select">
            <SelectTrigger className="text-sm border border-ms-border">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="modified">Sort by Modified</SelectItem>
              <SelectItem value="name">Sort by Name</SelectItem>
              <SelectItem value="status">Sort by Status</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="ghost" size="sm" className="text-ms-blue hover:text-ms-blue-dark" data-testid="sort-order">
            <ArrowUpDown className="h-4 w-4" />
          </Button>
        </div>
      </div>
      
      {/* Object List */}
      <div className="flex-1 overflow-y-auto">
        {isLoading ? (
          <div className="p-4">
            <div className="flex items-center space-x-3 mb-4">
              <Loader2 className="h-4 w-4 animate-spin text-ms-blue" />
              <span className="text-sm text-gray-600">Loading objects...</span>
            </div>
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="p-4 border-b border-gray-100">
                <Skeleton className="h-4 w-3/4 mb-2" />
                <Skeleton className="h-3 w-1/2 mb-2" />
                <div className="flex items-center space-x-4">
                  <Skeleton className="h-5 w-16" />
                  <Skeleton className="h-3 w-20" />
                </div>
              </div>
            ))}
          </div>
        ) : objects.length === 0 ? (
          <div className="p-8 text-center">
            <FileText className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No objects found</h3>
            <p className="text-sm text-gray-500">Try adjusting your search or filters.</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {objects.map((object) => (
              <div
                key={object.id}
                onClick={() => onSelectObject(object.id)}
                className={`p-4 hover:bg-gray-50 cursor-pointer transition-colors ${
                  selectedObjectId === object.id 
                    ? "border-l-3 border-ms-blue bg-blue-50" 
                    : "border-l-3 border-transparent"
                }`}
                data-testid={`object-item-${object.id}`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <h3 className="text-sm font-medium text-ms-text truncate">
                      {object.name}
                    </h3>
                    <p className="text-xs text-gray-500 mt-1">
                      {object.type}
                    </p>
                    <div className="flex items-center space-x-4 mt-2">
                      <Badge 
                        variant="secondary" 
                        className={`text-xs font-medium ${getStatusColor(object.status)}`}
                      >
                        {object.status}
                      </Badge>
                      <span className="text-xs text-gray-400">
                        {formatModifiedTime(object.modifiedAt)}
                      </span>
                    </div>
                  </div>
                  <div className="ml-2">
                    <FileText className="h-4 w-4 text-gray-400" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
