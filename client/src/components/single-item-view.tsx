import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Package, Info, FileText } from 'lucide-react';
import { cn } from '@/lib/utils';
import WhereUsedSection from '@/components/where-used-section';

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
  assemblyType?: string;
  inAssembly?: boolean;
}

interface SingleItemViewProps {
  item: ArenaItem;
  currentIndex: number;
  arenaSessionId: string | null;
  arenaGet: (endpoint: string) => Promise<any>;
  formatDate: (date: string | undefined) => string;
}

export default function SingleItemView({ 
  item, 
  currentIndex, 
  arenaSessionId: propSessionId, 
  arenaGet, 
  formatDate 
}: SingleItemViewProps) {
  // Use the passed session ID or get from localStorage as fallback
  const arenaSessionId = propSessionId || (() => {
    try {
      const user = localStorage.getItem('user');
      if (user) {
        const parsed = JSON.parse(user);
        return parsed.arenaSessionId;
      }
    } catch (error) {
      console.error('Error parsing user from localStorage:', error);
    }
    return null;
  })();
  
  // Fetch detailed item information
  const { data: itemDetail, isLoading: isDetailLoading } = useQuery({
    queryKey: ['arena-item-detail', item.guid],
    queryFn: async () => {
      if (!arenaSessionId) return null;
      try {
        const result = await arenaGet(`items/${item.guid}?includeEmptyAdditionalAttributes=true`);
        console.log('SingleItemView: Fetched item detail:', result);
        return result;
      } catch (error) {
        console.error('Failed to fetch item details:', error);
        return null;
      }
    },
    enabled: !!item.guid && !!arenaSessionId,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Fetch item image/thumbnail
  const { data: itemImage, isLoading: isImageLoading } = useQuery({
    queryKey: ['arena-item-image', item.guid],
    queryFn: async () => {
      if (!arenaSessionId) return null;
      
      // Use the correct Arena thumbnail endpoint
      console.log(`Using Arena thumbnail endpoint: items/${item.guid}/image/content`);
      return `/api/arena/thumbnail/${item.guid}?sessionId=${arenaSessionId}`;
    },
    enabled: !!item.guid && !!arenaSessionId,
    staleTime: 10 * 60 * 1000, // 10 minutes
  });

  const detail = itemDetail || item;

  return (
    <ScrollArea className="flex-1">
      <div className="p-6 space-y-4">
        {isDetailLoading ? (
          <div className="space-y-4">
            {/* Loading skeleton */}
            <div className="flex items-start gap-3 mb-6">
              <div className="w-12 h-12 bg-gray-200 rounded animate-pulse"></div>
              <div className="flex-1 space-y-2">
                <div className="h-6 bg-gray-200 rounded animate-pulse w-3/4"></div>
                <div className="h-4 bg-gray-200 rounded animate-pulse w-1/2"></div>
              </div>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div className="h-48 bg-gray-200 rounded animate-pulse"></div>
                <div className="h-32 bg-gray-200 rounded animate-pulse"></div>
              </div>
              <div className="space-y-4">
                <div className="h-48 bg-gray-200 rounded animate-pulse"></div>
                <div className="h-32 bg-gray-200 rounded animate-pulse"></div>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Main Header */}
            <div className="flex items-start gap-3 mb-6">
              <div className="w-12 h-12 bg-blue-100 rounded flex items-center justify-center flex-shrink-0">
                <Package className="h-6 w-6 text-blue-600" />
              </div>
              <div className="flex-1">
                <h1 className="text-xl font-bold text-blue-600">
                  {item.name || item.title || 'Unnamed Item'}
                </h1>
                <p className="text-sm text-muted-foreground mt-1">
                  {typeof item.category === 'object' ? item.category?.name : item.category || 'No category'}
                </p>
              </div>
              <div className="text-right">
                <div className="text-lg font-bold text-foreground">{currentIndex + 1}</div>
              </div>
            </div>

            {/* Two Column Layout */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Left Column - Basic Information */}
              <div className="space-y-4">
                <Card className="bg-blue-50 border-blue-200">
                  <CardHeader className="pb-3 bg-blue-100 border-b border-blue-200">
                    <CardTitle className="text-base text-blue-800 flex items-center gap-2">
                      <Info className="h-4 w-4" />
                      Basic Information
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-4 space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="text-xs font-semibold text-blue-700">Number:</label>
                        <p className="text-sm font-medium text-blue-600">{item.number || 'N/A'}</p>
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-blue-700">Name:</label>
                        <p className="text-sm font-medium">{item.name || 'N/A'}</p>
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-blue-700">Description:</label>
                      <p className="text-sm">{detail.description || item.description || 'No description available'}</p>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-blue-700">Category:</label>
                      <p className="text-sm">{typeof item.category === 'object' ? item.category?.name : item.category || 'N/A'}</p>
                    </div>
                  </CardContent>
                </Card>

                {/* Item Image Section */}
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base text-orange-700 flex items-center gap-2">
                      <FileText className="h-4 w-4" />
                      Item Image
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-4">
                    {isImageLoading ? (
                      <div className="w-[250px] h-[250px] bg-gray-200 rounded-lg animate-pulse mx-auto"></div>
                    ) : (itemImage || detail.imageUrl || detail.image || detail.thumbnail) ? (
                      <img 
                        src={itemImage || detail.imageUrl || detail.image || detail.thumbnail} 
                        alt={item.name || 'Item image'}
                        className="w-[250px] h-[250px] object-cover rounded-lg border mx-auto"
                        onError={(e) => {
                          console.log('Image failed to load:', itemImage || detail.imageUrl || detail.image || detail.thumbnail);
                          e.currentTarget.style.display = 'none';
                        }}
                      />
                    ) : (
                      <div className="w-[250px] h-[250px] bg-gray-50 border-2 border-dashed border-gray-200 rounded-lg flex items-center justify-center mx-auto">
                        <Package className="h-8 w-8 text-gray-400" />
                        <div className="ml-2 text-xs text-gray-500">No image available</div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* Right Column - Status & Additional Info */}
              <div className="space-y-4">
                <Card className="bg-green-50 border-green-200">
                  <CardHeader className="pb-3 bg-green-100 border-b border-green-200">
                    <CardTitle className="text-base text-green-800 flex items-center gap-2">
                      <div className="w-2 h-2 bg-green-500 rounded-full" />
                      Status & Lifecycle
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-4 space-y-4">
                    <div>
                      <label className="text-xs font-semibold text-green-700">Status:</label>
                      <div className="mt-1">
                        {item.revisionStatus && (
                          <Badge variant="outline" className="text-xs border-blue-300 text-blue-700 bg-blue-50">
                            {item.revisionStatus}
                          </Badge>
                        )}
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-green-700">Lifecycle Phase:</label>
                      <div className="mt-1">
                        {item.lifecyclePhase && (
                          <Badge 
                            variant="outline" 
                            className={cn(
                              "text-xs",
                              (item.lifecyclePhase.name.toLowerCase().includes('production') || 
                               item.lifecyclePhase.name.toLowerCase().includes('released')) && "border-green-500 text-green-700 bg-green-50",
                              item.lifecyclePhase.name.toLowerCase().includes('design') && "border-blue-500 text-blue-700 bg-blue-50",
                              (item.lifecyclePhase.name.toLowerCase().includes('unreleased') || 
                               item.lifecyclePhase.name.toLowerCase().includes('pending') ||
                               item.lifecyclePhase.name.toLowerCase().includes('draft')) && "border-red-500 text-red-700 bg-red-50"
                            )}
                          >
                            {item.lifecyclePhase.name}
                          </Badge>
                        )}
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-green-700">Owner:</label>
                      <p className="text-sm">{item.creator?.fullName || 'N/A'}</p>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-green-700">Created:</label>
                      <p className="text-sm">{formatDate(item.creationDateTime)}</p>
                    </div>
                  </CardContent>
                </Card>

                {/* Custom Attributes Section */}
                {detail.additionalAttributes && detail.additionalAttributes.length > 0 && (
                  <Card className="bg-purple-50 border-purple-200">
                    <CardHeader className="pb-3 bg-purple-100 border-b border-purple-200">
                      <CardTitle className="text-base text-purple-800 flex items-center gap-2">
                        <div className="w-2 h-2 bg-purple-500 rounded-full" />
                        Custom Attributes ({detail.additionalAttributes.length})
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="pt-4">
                      <div className="grid grid-cols-1 gap-3 max-h-80 overflow-y-auto">
                        {detail.additionalAttributes.map((attr: any, index: number) => (
                          <div key={attr.guid || index} className="border-b border-purple-100 pb-2 last:border-b-0">
                            <label className="text-xs font-semibold text-purple-700 block">
                              {attr.name}:
                            </label>
                            <div className="mt-1">
                              {attr.fieldType === 'MULTI_LINE_TEXT' ? (
                                <p className="text-sm bg-white p-2 rounded border border-purple-200 whitespace-pre-wrap max-h-20 overflow-y-auto">
                                  {attr.value === '(blank)' || !attr.value ? 'No value' : attr.value}
                                </p>
                              ) : attr.fieldType === 'BOOLEAN' ? (
                                <Badge variant={attr.value === 'true' ? 'default' : 'secondary'} className="text-xs">
                                  {attr.value === 'true' ? 'Yes' : attr.value === 'false' ? 'No' : attr.value || 'N/A'}
                                </Badge>
                              ) : attr.fieldType === 'FIXED_DROP_DOWN' && Array.isArray(attr.value) ? (
                                <div className="flex flex-wrap gap-1">
                                  {attr.value.map((val: string, idx: number) => (
                                    <Badge key={idx} variant="outline" className="text-xs border-purple-300 text-purple-700 bg-purple-50">
                                      {val}
                                    </Badge>
                                  ))}
                                </div>
                              ) : (
                                <p className="text-sm bg-white p-1 px-2 rounded border border-purple-200">
                                  {attr.value === '(blank)' || !attr.value ? 'No value' : attr.value}
                                </p>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Where Used Section */}
                <Card className="bg-orange-50 border-orange-200">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base text-orange-700 flex items-center gap-2">
                      <div className="w-2 h-2 bg-orange-500 rounded-full" />
                      Where Used
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-4 space-y-2">
                    <WhereUsedSection itemGuid={item.guid} />
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        )}
      </div>
    </ScrollArea>
  );
}