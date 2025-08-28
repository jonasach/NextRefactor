import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ExternalLink } from "lucide-react";

interface WhereUsedSectionProps {
  itemGuid: string;
}

interface WhereUsedItem {
  guid: string;
  item?: {
    guid: string;
    name: string;
    number: string;
    revisionNumber?: string;
    revisionStatus?: string;
    url?: {
      api?: string;
      app?: string;
    };
  };
  quantity?: number;
  lineNumber?: string;
  notes?: string;
}

export default function WhereUsedSection({ itemGuid }: WhereUsedSectionProps) {
  // Get Arena session from localStorage with proper key structure
  const arenaSessionId = (() => {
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
  
  console.log('WhereUsedSection: Component mounted for GUID:', itemGuid, 'Session ID exists:', !!arenaSessionId);

  const arenaGet = async (endpoint: string) => {
    const response = await fetch(`/api/arena/get`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        endpoint: endpoint,
        sessionId: arenaSessionId,
      }),
    });

    if (!response.ok) {
      throw new Error(`Arena API request failed: ${response.status}`);
    }

    return await response.json();
  };

  const { data: whereUsed = [], isLoading: isWhereUsedLoading } = useQuery({
    queryKey: ['arena-where-used', itemGuid],
    queryFn: async () => {
      if (!arenaSessionId || !itemGuid) return [];
      
      try {
        // Use the correct Arena API endpoint for where-used functionality
        console.log(`WhereUsed: Using correct endpoint: items/${itemGuid}/whereused`);
        
        const result = await arenaGet(`items/${itemGuid}/whereused`);
        console.log('WhereUsed: Successfully fetched data for', itemGuid, ':', result);
        
        const finalData = result.results || result || [];
        console.log('WhereUsed: Final processed data:', finalData.length, 'items found');
        
        return finalData;
      } catch (error) {
        console.error('Failed to fetch where used data:', (error as Error).message || error);
        return [];
      }
    },
    enabled: !!itemGuid && !!arenaSessionId && itemGuid !== 'undefined',
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  if (isWhereUsedLoading) {
    return (
      <div className="space-y-2">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-4 w-1/2" />
      </div>
    );
  }

  if (!whereUsed.length) {
    return (
      <div className="text-sm text-orange-600">
        <p>No usage information available</p>
        <p className="text-xs mt-1">GUID: {itemGuid.substring(0, 8)}...</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {whereUsed.slice(0, 5).map((item: WhereUsedItem) => (
        <div key={item.guid} className="border border-orange-100 p-3 rounded-lg bg-orange-25 hover:bg-orange-50 transition-colors">
          <div className="flex items-start justify-between mb-2">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-sm font-medium text-orange-800">
                  {item.item?.number || 'Unknown Number'}
                </span>
                {item.item?.revisionStatus && (
                  <Badge variant="outline" className="text-xs border-orange-300 text-orange-700 bg-orange-50">
                    {item.item.revisionStatus}
                  </Badge>
                )}
              </div>
              <p className="text-sm text-orange-700 font-medium">{item.item?.name || 'Unknown Assembly'}</p>
              <div className="flex items-center gap-4 mt-1">
                {item.quantity && (
                  <p className="text-xs text-orange-600">Uses {item.quantity} of this part</p>
                )}
                {item.lineNumber && (
                  <p className="text-xs text-orange-500">Line: {item.lineNumber}</p>
                )}
              </div>
              {item.notes && (
                <p className="text-xs text-orange-500 mt-1 italic">{item.notes}</p>
              )}
            </div>
            {item.item?.url?.app && (
              <a
                href={item.item.url.app}
                target="_blank"
                rel="noopener noreferrer"
                className="text-orange-600 hover:text-orange-800 transition-colors"
                title="Open assembly in Arena"
              >
                <ExternalLink className="h-4 w-4" />
              </a>
            )}
          </div>
        </div>
      ))}
      
      {whereUsed.length > 5 && (
        <div className="text-xs text-orange-600 text-center mt-2">
          + {whereUsed.length - 5} more assemblies
        </div>
      )}
    </div>
  );
}