import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ExternalLink } from "lucide-react";

interface WhereUsedSectionProps {
  itemGuid: string;
}

interface WhereUsedItem {
  guid: string;
  number: string;
  name: string;
  quantity?: number;
  assemblyType?: string;
  url?: {
    app?: string;
  };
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
        // Try different potential endpoints for where-used data
        let result;
        // Try multiple Arena API patterns for where-used data
        console.log(`WhereUsed: Trying multiple endpoints for GUID: ${itemGuid}`);
        
        // First try the most common where-used endpoint format
        try {
          console.log(`Trying: items/${itemGuid}/where-used`);
          result = await arenaGet(`items/${itemGuid}/where-used`);
          console.log('Where-used result:', result);
        } catch (error) {
          console.log('where-used failed, trying bomUsage...');
          try {
            console.log(`Trying: items/${itemGuid}/bomUsage`);
            result = await arenaGet(`items/${itemGuid}/bomUsage`);
            console.log('bomUsage result:', result);
          } catch (secondError) {
            console.log('bomUsage failed, trying assemblies...');
            try {
              console.log(`Trying: assemblies?bomItemGuid=${itemGuid}`);
              result = await arenaGet(`assemblies?bomItemGuid=${itemGuid}`);
              console.log('assemblies result:', result);
            } catch (thirdError) {
              console.log('All where-used methods failed:', thirdError);
              throw thirdError;
            }
          }
        }
        console.log('WhereUsed: Fetched data for', itemGuid, ':', result);
        const finalData = result.results || result || [];
        console.log('WhereUsed: Final processed data:', finalData);
        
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
        <div key={item.guid} className="flex items-center justify-between p-2 bg-orange-25 rounded border border-orange-200">
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-orange-800">{item.number}</span>
              {item.quantity && (
                <Badge variant="secondary" className="text-xs">
                  Qty: {item.quantity}
                </Badge>
              )}
            </div>
            <p className="text-xs text-orange-600 mt-1">{item.name}</p>
          </div>
          {item.url?.app && (
            <a
              href={item.url.app}
              target="_blank"
              rel="noopener noreferrer"
              className="text-orange-600 hover:text-orange-800"
            >
              <ExternalLink className="h-4 w-4" />
            </a>
          )}
        </div>
      ))}
      {whereUsed.length > 5 && (
        <p className="text-xs text-orange-600 text-center">
          +{whereUsed.length - 5} more items...
        </p>
      )}
    </div>
  );
}