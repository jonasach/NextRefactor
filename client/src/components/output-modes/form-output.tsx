import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Button } from '@/components/ui/button';
import { FaBox, FaInfo, FaCog, FaUser, FaCalendar, FaChevronDown, FaChevronRight, FaLink } from 'react-icons/fa';
import { MdInventory } from 'react-icons/md';
import { useArena } from '@/contexts/arena-context';

export function FormOutput() {
  const { selectedGUID, selectedItemWorld, arenaSessionId, arenaGet } = useArena();
  
  // All hooks must be declared at the top in consistent order
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(null);
  const [thumbnailLoading, setThumbnailLoading] = useState(false);
  const [isDebugOpen, setIsDebugOpen] = useState(false);

  // Where Used query
  const { data: whereUsedData, isLoading: whereUsedLoading } = useQuery({
    queryKey: ['arena-whereused', selectedGUID],
    queryFn: async () => {
      if (!selectedGUID || !selectedItemWorld?.arenaEndPoint || !arenaSessionId || selectedItemWorld.arenaEndPoint !== 'items') {
        return null;
      }

      try {
        const endpoint = `items/${selectedGUID}/whereused`;
        const response = await arenaGet(endpoint);
        return response;
      } catch (error) {
        console.error('Failed to fetch where used data:', error);
        throw error;
      }
    },
    enabled: !!selectedGUID && !!selectedItemWorld?.arenaEndPoint && !!arenaSessionId && selectedItemWorld.arenaEndPoint === 'items',
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  const { data: itemData, isLoading, error } = useQuery({
    queryKey: ['arena-item-detail', selectedGUID, selectedItemWorld?.arenaEndPoint],
    queryFn: async () => {
      if (!selectedGUID || !selectedItemWorld?.arenaEndPoint || !arenaSessionId) {
        return null;
      }

      try {
        const endpoint = `${selectedItemWorld.arenaEndPoint}/${selectedGUID}`;
        const response = await arenaGet(endpoint);
        return response;
      } catch (error) {
        console.error('Failed to fetch item details:', error);
        throw error;
      }
    },
    enabled: !!selectedGUID && !!selectedItemWorld?.arenaEndPoint && !!arenaSessionId,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Fetch thumbnail for Items world - useEffect must always be called
  React.useEffect(() => {
    const isItemsWorld = selectedItemWorld?.arenaEndPoint === 'items';
    let currentThumbnailUrl: string | null = null;
    
    if (isItemsWorld && selectedGUID && arenaSessionId) {
      setThumbnailLoading(true);
      fetch(`/api/arena/itemthumbnail?guid=${selectedGUID}`, {
        headers: {
          'arena-session-id': arenaSessionId,
        },
      })
      .then(response => {
        if (response.ok) {
          return response.blob();
        }
        throw new Error('Failed to fetch thumbnail');
      })
      .then(blob => {
        const url = URL.createObjectURL(blob);
        currentThumbnailUrl = url;
        setThumbnailUrl(url);
      })
      .catch(error => {
        console.error('Error fetching thumbnail:', error);
        setThumbnailUrl(null);
      })
      .finally(() => {
        setThumbnailLoading(false);
      });
    } else {
      setThumbnailUrl(null);
      setThumbnailLoading(false);
    }

    return () => {
      if (currentThumbnailUrl) {
        URL.revokeObjectURL(currentThumbnailUrl);
      }
    };
  }, [selectedItemWorld?.arenaEndPoint, selectedGUID, arenaSessionId]); // Fixed infinite loop by removing thumbnailUrl dependency

  if (isLoading) {
    return (
      <div className="h-full p-6 space-y-4">
        <Skeleton className="h-8 w-1/3" />
        <Skeleton className="h-4 w-1/2" />
        <Separator />
        <div className="space-y-3">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="space-y-2">
              <Skeleton className="h-4 w-1/4" />
              <Skeleton className="h-6 w-full" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="h-full flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6">
            <p className="text-destructive text-center">
              Failed to load item details
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!itemData) {
    return (
      <div className="h-full flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6">
            <p className="text-muted-foreground text-center">
              No data available
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Check if this is an Items world to show thumbnail
  const isItemsWorld = selectedItemWorld?.arenaEndPoint === 'items';

  return (
    <ScrollArea className="h-full">
      <div className="p-6 space-y-6">
        {/* Header */}
        <div className="p-4 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg border border-blue-200">
          <div className="flex items-start justify-between">
            <div className="flex items-center space-x-3">
              <div className="h-12 w-12 rounded-lg bg-blue-100 flex items-center justify-center flex-shrink-0">
                <MdInventory className="h-6 w-6 text-blue-600" />
              </div>
              <div className="space-y-1">
                <h1 className="text-2xl font-bold text-blue-800">
                  {itemData.name || itemData.number || 'Untitled'}
                </h1>
                <p className="text-blue-600 font-medium">
                  {itemData.title || itemData.description || 'No description'}
                </p>
              </div>
            </div>
            {itemData.status && (
              <Badge variant="secondary" className="bg-green-100 text-green-700 border-green-300">
                {itemData.status}
              </Badge>
            )}
          </div>
        </div>
        <Separator className="bg-blue-200" />

        {/* Attributes Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Basic Information */}
          <Card className="border-blue-200 bg-white/70 backdrop-blur">
            <CardHeader className="bg-gradient-to-r from-blue-50 to-blue-100">
              <CardTitle className="text-lg font-bold text-blue-800 flex items-center">
                <div className="h-6 w-6 rounded bg-blue-100 flex items-center justify-center mr-2">
                  <FaInfo className="h-3 w-3 text-blue-600" />
                </div>
                Basic Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {itemData.number && (
                <div className="flex justify-between items-center py-2 border-b border-blue-100">
                  <span className="text-sm font-semibold text-blue-700">Number:</span>
                  <span className="text-sm text-blue-600">{itemData.number}</span>
                </div>
              )}
              
              {itemData.name && (
                <div className="flex justify-between items-center py-2 border-b border-blue-100">
                  <span className="text-sm font-semibold text-blue-700">Name:</span>
                  <span className="text-sm text-blue-600">{itemData.name}</span>
                </div>
              )}
              
              {itemData.description && (
                <div className="space-y-2">
                  <span className="text-sm font-semibold text-blue-700">Description:</span>
                  <p className="text-sm text-blue-600 bg-blue-50 p-2 rounded">{itemData.description}</p>
                </div>
              )}
              
              {itemData.category && (
                <div className="flex justify-between items-center py-2">
                  <span className="text-sm font-semibold text-blue-700">Category:</span>
                  <span className="text-sm text-blue-600">{itemData.category.name || itemData.category}</span>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Status and Lifecycle */}
          <Card className="border-green-200 bg-white/70 backdrop-blur">
            <CardHeader className="bg-gradient-to-r from-green-50 to-green-100">
              <CardTitle className="text-lg font-bold text-blue-800 flex items-center">
                <div className="h-6 w-6 rounded bg-green-100 flex items-center justify-center mr-2">
                  <FaCog className="h-3 w-3 text-green-600" />
                </div>
                Status & Lifecycle
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {itemData.status && (
                <div className="flex justify-between items-center py-2 border-b border-green-100">
                  <span className="text-sm font-semibold text-blue-700">Status:</span>
                  <Badge variant="outline" className="bg-green-100 text-green-700 border-green-300">{itemData.status}</Badge>
                </div>
              )}
              
              {itemData.lifecyclePhase && (
                <div className="flex justify-between items-center py-2 border-b border-green-100">
                  <span className="text-sm font-semibold text-blue-700">Lifecycle Phase:</span>
                  <span className="text-sm text-blue-600">{itemData.lifecyclePhase.name}</span>
                </div>
              )}
              
              {itemData.owner && (
                <div className="flex justify-between items-center py-2 border-b border-green-100">
                  <span className="text-sm font-semibold text-blue-700 flex items-center gap-1">
                    <FaUser className="h-3 w-3" /> Owner:
                  </span>
                  <span className="text-sm text-blue-600">{itemData.owner.fullName || itemData.owner}</span>
                </div>
              )}
              
              {itemData.creationDateTime && (
                <div className="flex justify-between items-center py-2">
                  <span className="text-sm font-semibold text-blue-700 flex items-center gap-1">
                    <FaCalendar className="h-3 w-3" /> Created:
                  </span>
                  <span className="text-sm text-blue-600">
                    {new Date(itemData.creationDateTime).toLocaleDateString()}
                  </span>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Item Image - Bottom Left */}
          {isItemsWorld && (
            <Card className="bg-white shadow-sm">
              <CardHeader className="bg-gradient-to-r from-gray-50 to-gray-100">
                <CardTitle className="text-lg font-bold text-blue-800 flex items-center">
                  <div className="h-6 w-6 rounded bg-blue-100 flex items-center justify-center mr-2">
                    <FaBox className="h-3 w-3 text-blue-600" />
                  </div>
                  Item Image
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex justify-center items-center h-48">
                  {thumbnailLoading ? (
                    <Skeleton className="w-40 h-40" />
                  ) : thumbnailUrl ? (
                    <img 
                      src={thumbnailUrl} 
                      alt="Item Thumbnail" 
                      className="max-w-40 max-h-40 object-contain"
                      data-testid="img-item-thumbnail"
                    />
                  ) : (
                    <span className="text-gray-400 text-sm">No image available</span>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Where Used - Bottom Right */}
          <Card className="border-orange-200 bg-white/70 backdrop-blur">
            <CardHeader className="bg-gradient-to-r from-orange-50 to-orange-100">
              <CardTitle className="text-lg font-bold text-blue-800 flex items-center">
                <div className="h-6 w-6 rounded bg-orange-100 flex items-center justify-center mr-2">
                  <FaLink className="h-3 w-3 text-orange-600" />
                </div>
                Where Used
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {whereUsedLoading ? (
                <div className="space-y-2">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-4 w-1/2" />
                </div>
              ) : whereUsedData?.results && whereUsedData.results.length > 0 ? (
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {whereUsedData.results.slice(0, 5).map((result: any, index: number) => (
                    <div key={index} className="flex justify-between items-start py-1 border-b border-orange-100 last:border-b-0">
                      <div className="flex-1 min-w-0">
                        <span className="text-xs font-semibold text-blue-700 block truncate">
                          {result.item?.number || 'Unknown'}
                        </span>
                        {result.item?.name && (
                          <span className="text-xs text-blue-600 block truncate">
                            {result.item.name}
                          </span>
                        )}
                        <div className="flex gap-2 text-xs text-orange-600 mt-1">
                          {result.quantity && <span>Qty: {result.quantity}</span>}
                          {result.lineNumber && <span>Line: {result.lineNumber}</span>}
                          {result.item?.revisionNumber && <span>Rev: {result.item.revisionNumber}</span>}
                          {result.item?.revisionStatus && <span>{result.item.revisionStatus}</span>}
                        </div>
                      </div>
                    </div>
                  ))}
                  {whereUsedData.results.length > 5 && (
                    <div className="text-xs text-orange-600 font-medium">
                      +{whereUsedData.results.length - 5} more items
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex justify-center items-center h-32">
                  <span className="text-orange-500 text-sm">No items found</span>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Custom Attributes */}
        {itemData.attributes && itemData.attributes.length > 0 && (
          <Card className="border-purple-200 bg-white/70 backdrop-blur">
            <CardHeader className="bg-gradient-to-r from-purple-50 to-purple-100">
              <CardTitle className="text-lg font-bold text-blue-800 flex items-center">
                <div className="h-6 w-6 rounded bg-purple-100 flex items-center justify-center mr-2">
                  <FaCog className="h-3 w-3 text-purple-600" />
                </div>
                Custom Attributes
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {itemData.attributes.map((attr: any, index: number) => (
                  <div key={index} className="flex justify-between items-center py-2 border-b border-purple-100 last:border-b-0">
                    <span className="text-sm font-semibold text-blue-700">
                      {attr.name}:
                    </span>
                    <span className="text-sm text-blue-600">
                      {attr.value || attr.displayValue || 'N/A'}
                    </span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}


        {/* Raw Data (for debugging) - Collapsible */}
        {process.env.NODE_ENV === 'development' && (
          <Collapsible open={isDebugOpen} onOpenChange={setIsDebugOpen}>
            <Card>
              <CardHeader>
                <CollapsibleTrigger asChild>
                  <Button variant="ghost" className="w-full justify-between p-0 h-auto">
                    <CardTitle className="text-lg">Raw Data (Debug)</CardTitle>
                    {isDebugOpen ? (
                      <FaChevronDown className="h-4 w-4" />
                    ) : (
                      <FaChevronRight className="h-4 w-4" />
                    )}
                  </Button>
                </CollapsibleTrigger>
              </CardHeader>
              <CollapsibleContent>
                <CardContent>
                  <pre className="text-xs overflow-auto bg-muted p-4 rounded max-h-96">
                    {JSON.stringify(itemData, null, 2)}
                  </pre>
                </CardContent>
              </CollapsibleContent>
            </Card>
          </Collapsible>
        )}
      </div>
    </ScrollArea>
  );
}