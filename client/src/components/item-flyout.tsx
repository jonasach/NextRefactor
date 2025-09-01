import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Loader2, Package, FileText, Settings } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ArenaItem {
  guid: string;
  number?: string;
  name?: string;
  title?: string;
  description?: string;
  status?: string;
  category?: {
    name: string;
    guid: string;
  } | string;
  creator?: {
    fullName: string;
    email: string;
  };
  creationDateTime?: string;
  effectiveDateTime?: string;
  revisionNumber?: string;
  revisionStatus?: string;
  lifecyclePhase?: {
    name: string;
    guid: string;
  };
  implementationStatus?: string;
  lifecycleStatus?: {
    type: string;
  };
  submissionDateTime?: string;
}

interface ItemFlyoutProps {
  item: ArenaItem;
  arenaSessionId: string;
  arenaGet: (endpoint: string) => Promise<any>;
  formatDate: (date: string) => string;
  objectType: 'items' | 'changes' | 'requests' | 'files' | 'suppliers';
}

export function ItemFlyout({ 
  item, 
  arenaSessionId, 
  arenaGet, 
  formatDate,
  objectType = 'items'
}: ItemFlyoutProps) {

  // Fetch detailed item information with correct endpoint based on object type
  const { data: itemDetail, isLoading: isDetailLoading } = useQuery({
    queryKey: ['arena-flyout-detail', objectType, item.guid],
    queryFn: async () => {
      if (!arenaSessionId) return null;
      try {
        let endpoint;
        if (objectType === 'changes') {
          endpoint = `changes/${item.guid}`;
        } else {
          endpoint = `${objectType}/${item.guid}?includeEmptyAdditionalAttributes=true`;
        }
        const result = await arenaGet(endpoint);
        console.log('ItemFlyout: Fetched detail:', objectType, result);
        console.log('ItemFlyout: Additional attributes found:', result?.additionalAttributes);
        console.log('ItemFlyout: All fields in result:', Object.keys(result || {}));
        return result;
      } catch (error) {
        console.error(`Failed to fetch ${objectType} details:`, error);
        return item; // Fallback to basic item data
      }
    },
    enabled: !!item.guid && !!arenaSessionId,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Fetch additional attributes separately for Changes (since they don't return in main response)
  const { data: additionalAttributes } = useQuery({
    queryKey: ['arena-flyout-attributes', objectType, item.guid],
    queryFn: async () => {
      if (!arenaSessionId || objectType !== 'changes') return null;
      try {
        const result = await arenaGet(`changes/${item.guid}/additionalattributes`);
        console.log('ItemFlyout: Fetched additional attributes:', result);
        return result?.results || [];
      } catch (error) {
        console.error('Failed to fetch additional attributes:', error);
        return [];
      }
    },
    enabled: !!item.guid && !!arenaSessionId && objectType === 'changes',
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  const detail = itemDetail || item;
  
  // Combine additional attributes from detail (for Items) or separate query (for Changes)
  const allAdditionalAttributes = objectType === 'changes' 
    ? additionalAttributes 
    : detail.additionalAttributes;

  const getStatusColor = (status: string) => {
    switch (status?.toUpperCase()) {
      case 'COMPLETED':
      case 'DONE':
      case 'EFFECTIVE':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'IN_PROGRESS':
      case 'SUBMITTED_FOR_APPROVAL':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'NOT_STARTED':
      case 'BLANK':
        return 'bg-gray-100 text-gray-800 border-gray-200';
      case 'WORKING':
        return 'bg-green-100 text-green-800 border-green-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getIcon = () => {
    switch (objectType) {
      case 'changes':
        return <Settings className="h-4 w-4" />;
      case 'files':
        return <FileText className="h-4 w-4" />;
      default:
        return <Package className="h-4 w-4" />;
    }
  };

  const getTitle = () => {
    switch (objectType) {
      case 'changes':
        return detail.title || 'Untitled Change';
      case 'files':
        return detail.name || detail.title || 'Untitled File';
      default:
        return detail.name || detail.title || 'Untitled Item';
    }
  };

  if (isDetailLoading) {
    return (
      <div className="w-80 max-w-sm">
        <Card className="shadow-lg border">
          <CardContent className="p-4">
            <div className="flex items-center justify-center h-32">
              <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="w-80 max-w-sm">
      <Card className="shadow-lg border">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            {getIcon()}
            <span className="truncate">{getTitle()}</span>
          </CardTitle>
          <div className="text-sm text-blue-600 font-semibold">
            {detail.number || 'No Number'}
          </div>
        </CardHeader>
        <CardContent className="pt-0 space-y-3">
          {/* Category */}
          <div>
            <label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Category</label>
            <p className="text-sm mt-1">{typeof detail.category === 'object' ? detail.category?.name : detail.category || 'No category'}</p>
          </div>

          {/* Status Information */}
          <div className="grid grid-cols-2 gap-3">
            {objectType === 'changes' ? (
              <>
                {detail.implementationStatus && (
                  <div>
                    <label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Implementation</label>
                    <div className="mt-1">
                      <Badge className={cn("text-xs", getStatusColor(detail.implementationStatus))}>
                        {detail.implementationStatus.replace('_', ' ')}
                      </Badge>
                    </div>
                  </div>
                )}
                {detail.lifecycleStatus && (
                  <div>
                    <label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Lifecycle</label>
                    <div className="mt-1">
                      <Badge className={cn("text-xs", getStatusColor(detail.lifecycleStatus.type))}>
                        {detail.lifecycleStatus.type.replace('_', ' ')}
                      </Badge>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <>
                {detail.revisionStatus && (
                  <div>
                    <label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Revision</label>
                    <div className="mt-1">
                      <Badge className={cn("text-xs", getStatusColor(detail.revisionStatus))}>
                        {detail.revisionStatus}
                      </Badge>
                    </div>
                  </div>
                )}
                {detail.lifecyclePhase && (
                  <div>
                    <label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Lifecycle</label>
                    <div className="mt-1">
                      <Badge className={cn("text-xs", getStatusColor(detail.lifecyclePhase.name))}>
                        {detail.lifecyclePhase.name}
                      </Badge>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Dates */}
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="font-semibold text-gray-600 uppercase tracking-wide">Created</label>
              <p className="mt-1">{formatDate(detail.creationDateTime)}</p>
            </div>
            {objectType === 'changes' ? (
              detail.submissionDateTime && (
                <div>
                  <label className="font-semibold text-gray-600 uppercase tracking-wide">Submitted</label>
                  <p className="mt-1">{formatDate(detail.submissionDateTime)}</p>
                </div>
              )
            ) : (
              detail.effectiveDateTime && (
                <div>
                  <label className="font-semibold text-gray-600 uppercase tracking-wide">Effective</label>
                  <p className="mt-1">{formatDate(detail.effectiveDateTime)}</p>
                </div>
              )
            )}
          </div>

          {/* Creator */}
          <div>
            <label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Creator</label>
            <p className="text-sm mt-1">{detail.creator?.fullName || 'Unknown'}</p>
          </div>

          {/* Additional Attributes */}
          {allAdditionalAttributes && allAdditionalAttributes.length > 0 && (
            <div>
              <label className="text-xs font-semibold text-gray-600 uppercase tracking-wide mb-2 block">
                Custom Attributes ({allAdditionalAttributes.length})
              </label>
              <ScrollArea className="h-24">
                <div className="space-y-1">
                  {allAdditionalAttributes.slice(0, 5).map((attr: any, index: number) => (
                    <div key={attr.guid || index} className="flex justify-between items-start text-xs">
                      <span className="font-medium text-gray-600 truncate w-1/2">{attr.name}:</span>
                      <span className="text-gray-800 truncate w-1/2 text-right">
                        {attr.value && attr.value !== '(blank)' ? attr.value : 'N/A'}
                      </span>
                    </div>
                  ))}
                  {allAdditionalAttributes.length > 5 && (
                    <div className="text-xs text-gray-500 text-center pt-1">
                      +{allAdditionalAttributes.length - 5} more...
                    </div>
                  )}
                </div>
              </ScrollArea>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}