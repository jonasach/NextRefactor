import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { GitBranch, FileText, User, Calendar, Tag, ArrowRight, Play, CheckCircle, Clock, AlertCircle, ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';
import { MdMemory, MdSync, MdVerifiedUser, MdBusiness } from 'react-icons/md';
import { FaFolder, FaCogs } from 'react-icons/fa';
import { cn } from '@/lib/utils';
import { useArena } from '@/contexts/arena-context';
import { Button } from '@/components/ui/button';

interface FlowNode {
  id: string;
  name: string;
  type: 'process' | 'step' | 'decision' | 'end' | 'affected';
  status?: 'pending' | 'in-progress' | 'completed' | 'blocked';
  assignee?: string;
  data?: any;
  position: { x: number; y: number };
}

interface QualityTreeViewProps {
  data: any[];
  onItemSelect?: (item: any) => void;
}

export function QualityTreeView({ data, onItemSelect }: QualityTreeViewProps) {
  const { arenaGet, arenaSessionId, selectedItemWorld } = useArena();
  const [zoom, setZoom] = useState(1);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  
  // Get template details from the process's template GUID
  const mainProcess = data?.[0];
  const templateGuid = mainProcess?.template?.guid;
  
  // Try to fetch template details - but don't rely on it since it often fails
  const { data: templateWithSteps } = useQuery({
    queryKey: ['arena-quality-template-steps', templateGuid],
    queryFn: () => {
      if (!templateGuid) return null;
      return arenaGet(`settings/qualityprocesses/templates/${templateGuid}`);
    },
    enabled: !!templateGuid && !!arenaSessionId,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Fetch step instances for the quality process
  const { data: processSteps } = useQuery({
    queryKey: ['arena-quality-process-steps', mainProcess?.guid],
    queryFn: () => {
      if (!mainProcess?.guid) return null;
      return arenaGet(`qualityprocesses/${mainProcess.guid}/steps`);
    },
    enabled: !!mainProcess?.guid && !!arenaSessionId,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Get step instance GUIDs (not template step GUIDs)
  const stepInstances = processSteps?.results || [];
  const stepInstanceGuids = stepInstances.map((step: any) => step.guid).filter(Boolean);
  
  const { data: allAffectedItems } = useQuery({
    queryKey: ['arena-quality-affected-items', mainProcess?.guid, stepInstanceGuids],
    queryFn: async () => {
      if (!mainProcess?.guid || !stepInstanceGuids.length) return {};
      
      const affectedResults: Record<string, any[]> = {};
      
      // Fetch affected items for each step instance
      await Promise.all(
        stepInstanceGuids.map(async (stepInstanceGuid: string) => {
          try {
            const result = await arenaGet(`qualityprocesses/${mainProcess.guid}/steps/${stepInstanceGuid}/affected`);
            affectedResults[stepInstanceGuid] = result?.results || [];
          } catch (error) {
            affectedResults[stepInstanceGuid] = [];
          }
        })
      );
      
      return affectedResults;
    },
    enabled: !!mainProcess?.guid && stepInstanceGuids.length > 0 && !!arenaSessionId,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Fetch detailed information for each affected item
  const { data: allAffectedDetails } = useQuery({
    queryKey: ['arena-quality-affected-details', allAffectedItems],
    queryFn: async () => {
      if (!allAffectedItems) return {};
      
      const detailsResults: Record<string, any> = {};
      
      // Get all unique affected items across all steps
      const allItems: Array<{item: any, stepGuid: string}> = [];
      Object.entries(allAffectedItems).forEach(([stepGuid, items]: [string, any[]]) => {
        items.forEach(item => {
          allItems.push({item, stepGuid});
        });
      });
      
      // Fetch details for each affected item based on its type
      await Promise.all(
        allItems.map(async ({item, stepGuid}) => {
          try {
            const key = `${stepGuid}-${item.guid}`;
            const itemType = item.type;
            let endpoint = '';
            
            switch (itemType) {
              case 'ITEM':
                endpoint = `items/${item.guid}`;
                break;
              case 'FILE':
                endpoint = `files/${item.guid}`;
                break;
              case 'QUALITY':
                endpoint = `qualityprocesses/${item.guid}`;
                break;
              case 'CHANGE':
                endpoint = `changes/${item.guid}`;
                break;
              case 'SUPPLIER':
                endpoint = `suppliers/${item.guid}`;
                break;
              case 'EQUIPMENT':
                endpoint = `equipment/${item.guid}`;
                break;
              default:
                // Try items endpoint as fallback
                endpoint = `items/${item.guid}`;
            }
            
            if (endpoint) {
              const details = await arenaGet(endpoint);
              detailsResults[key] = details;
            }
          } catch (error) {
            console.log('Failed to fetch item details:', error);
          }
        })
      );
      
      return detailsResults;
    },
    enabled: !!allAffectedItems && Object.keys(allAffectedItems).length > 0 && !!arenaSessionId,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Generate flow data
  const flowData = useMemo(() => {
    if (!data || !data.length) return [];

    const flowNodes: FlowNode[] = [];
    
    // Main process node (root)
    flowNodes.push({
      id: mainProcess.guid,
      name: mainProcess.number || 'Process',
      type: 'process',
      data: mainProcess,
      position: { x: 100, y: 250 }
    });
    
    // Template steps (these are the step templates, not instances)
    const templateSteps = templateWithSteps?.steps || [];
    
    // Map template steps to their instances and create nodes
    templateSteps.forEach((templateStep: any, index: number) => {
      // Find corresponding step instance
      const stepInstance = stepInstances.find((instance: any) => 
        instance.template?.name === templateStep.name || instance.name === templateStep.name
      );
      
      const stepInstanceGuid = stepInstance?.guid;
      const affectedItems = stepInstanceGuid ? (allAffectedItems?.[stepInstanceGuid] || []) : [];
      
      // Step node
      flowNodes.push({
        id: templateStep.guid,
        name: templateStep.name,
        type: 'step',
        data: { templateStep, stepInstance },
        position: { x: 400, y: -50 + (index * 120) } // Vertical spacing between steps
      });
      
      // Add affected item nodes
      affectedItems.forEach((affected: any, affectedIndex: number) => {
        const detailKey = `${stepInstanceGuid}-${affected.guid}`;
        const itemDetails = allAffectedDetails?.[detailKey] || affected;
        
        // Format the affected item name using the detailed information
        let affectedName = '';
        
        if (itemDetails.number && itemDetails.name) {
          // Use detailed number and name
          affectedName = `${itemDetails.number}, ${itemDetails.name}`;
        } else if (affected.number && affected.name) {
          // Fallback to affected item's basic info
          affectedName = `${affected.number}, ${affected.name}`;
        } else {
          // Last resort fallback
          affectedName = `${affected.guid}`;
        }
        
        flowNodes.push({
          id: `${templateStep.guid}-affected-${affectedIndex}`,
          name: affectedName,
          type: 'affected',
          data: { affected, details: itemDetails },
          position: { x: 750, y: -170 + (index * 120) + (affectedIndex * 60) }
        });
      });
    });
    
    return flowNodes;
  }, [data, mainProcess, templateWithSteps, stepInstances, allAffectedItems, allAffectedDetails]);

  const getNodeIcon = (node: FlowNode) => {
    if (node.type === 'process') return <CheckCircle className="text-lg text-green-400" />;
    if (node.type === 'step') return <GitBranch className="text-lg text-gray-400" />;
    
    // For affected items, use type-specific icons
    const itemType = node.data?.affected?.type || 'UNKNOWN';
    switch (itemType) {
      case 'ITEM': return <MdMemory className="text-lg text-blue-400" />;
      case 'FILE': return <FaFolder className="text-lg text-yellow-400" />;
      case 'QUALITY': return <CheckCircle className="text-lg text-green-400" />;
      case 'CHANGE': return <MdSync className="text-lg text-purple-400" />;
      case 'SUPPLIER': return <MdBusiness className="text-lg text-orange-400" />;
      case 'EQUIPMENT': return <FaCogs className="text-lg text-gray-400" />;
      default: return <FileText className="text-lg text-gray-400" />;
    }
  };

  const renderNode = (node: FlowNode) => {
    return (
      <Card
        key={node.id}
        className={cn(
          "absolute px-3 py-1.5 min-w-[200px] max-w-[400px] border-gray-600 bg-gray-800 hover:bg-gray-700 cursor-pointer transition-colors duration-200",
          node.type === 'process' && "bg-blue-900 border-blue-600",
          node.type === 'step' && "bg-gray-800 border-gray-600", 
          node.type === 'affected' && "bg-gray-900 border-gray-500"
        )}
        style={{
          left: `${node.position.x}px`,
          top: `${node.position.y}px`,
        }}
        onClick={() => {
          if (onItemSelect && node.data) {
            onItemSelect(node.data);
          }
        }}
      >
        <div className="flex items-center gap-1.5 whitespace-nowrap">
          {getNodeIcon(node)}
          {node.status === 'completed' && <span className="text-green-400 text-sm">✓</span>}
          {node.status === 'in-progress' && <span className="text-orange-400 text-sm">⏳</span>}
          {node.status === 'pending' && <span className="text-gray-400 text-sm">○</span>}
          <span className="text-sm font-medium text-white overflow-hidden text-ellipsis">
            {(() => {
              // Extract number and name from formats like "NCMR-000076, Name" or "110-00024, Name"
              const match = node.name.match(/^([A-Z]+-\d+|[0-9-]+),?\s*(.*)$/);
              if (match) {
                const [, number, name] = match;
                const guid = node.data?.details?.guid || node.data?.affected?.guid || node.data?.guid;
                
                if (guid) {
                  return (
                    <>
                      <a 
                        href={`https://app.bom.com/${guid}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-300 hover:text-blue-200 underline"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {number}
                      </a>
                      {name && <span>, {name}</span>}
                    </>
                  );
                }
              }
              return node.name;
            })()}
          </span>
        </div>
      </Card>
    );
  };

  // Calculate bounds for positioning
  const bounds = useMemo(() => {
    if (!flowData.length) return { minX: 0, maxX: 1000, minY: 0, maxY: 500 };
    
    const minX = Math.min(...flowData.map(n => n.position.x)) - 50;
    const maxX = Math.max(...flowData.map(n => n.position.x + 400)) + 50;
    const minY = Math.min(...flowData.map(n => n.position.y)) - 50;
    const maxY = Math.max(...flowData.map(n => n.position.y + 50)) + 50;
    
    return { minX, maxX, minY, maxY };
  }, [flowData]);

  const { minX, maxX, minY, maxY } = bounds;

  if (!data || !data.length) {
    return (
      <div className="flex items-center justify-center h-full text-gray-500">
        <div className="text-center">
          <GitBranch className="mx-auto mb-2 text-4xl" />
          <p>No quality process data available</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full bg-gray-950 overflow-hidden">
      {/* Zoom controls */}
      <div className="absolute top-4 left-4 z-50 flex gap-2">
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setZoom(Math.min(2, zoom + 0.1))}
          className="bg-gray-800 hover:bg-gray-700 border-gray-600 text-white"
        >
          <ZoomIn className="w-4 h-4" />
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setZoom(Math.max(0.5, zoom - 0.1))}
          className="bg-gray-800 hover:bg-gray-700 border-gray-600 text-white"
        >
          <ZoomOut className="w-4 h-4" />
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            setZoom(1);
            setPanX(0);
            setPanY(0);
          }}
          className="bg-gray-800 hover:bg-gray-700 border-gray-600 text-white"
        >
          <RotateCcw className="w-4 h-4 mr-1" />
          Reset
        </Button>
      </div>

      {/* Scrollable container */}
      <div 
        className="w-full h-full overflow-auto"
        style={{
          cursor: zoom > 1 ? 'grab' : 'default',
        }}
      >
        <div
          className="relative"
          style={{
            minHeight: '600px',
            minWidth: '1400px',
            transform: `scale(${zoom}) translate(${panX - minX}px, ${panY - minY}px)`
          }}
        >
          {/* Render all connections systematically */}
          <svg
            className="absolute top-0 left-0 pointer-events-none z-10"
            style={{ width: '100%', height: '100%' }}
          >
            {(() => {
              const allConnections: JSX.Element[] = [];
              
              // 1. Connect root to ALL steps
              const rootNode = flowData.find(n => n.type === 'process');
              const stepNodes = flowData.filter(n => n.type === 'step');
              
              if (rootNode && stepNodes.length > 0) {
                stepNodes.forEach(stepNode => {
                  allConnections.push(
                    <g key={`root-to-${stepNode.id}`}>
                      <line
                        x1={rootNode.position.x + 200}
                        y1={rootNode.position.y + 12}
                        x2={stepNode.position.x}
                        y2={stepNode.position.y + 12}
                        stroke="#6b7280"
                        strokeWidth="2"
                      />
                      <circle
                        cx={stepNode.position.x - 4}
                        cy={stepNode.position.y + 12}
                        r="2"
                        fill="#6b7280"
                      />
                    </g>
                  );
                });
              }
              
              // 2. Connect each step to ALL its affected items  
              stepNodes.forEach(stepNode => {
                const affectedNodes = flowData.filter(n => 
                  n.type === 'affected' && n.id.startsWith(`${stepNode.id}-affected`)
                );
                
                affectedNodes.forEach(affectedNode => {
                  allConnections.push(
                    <g key={`step-to-${affectedNode.id}`}>
                      <line
                        x1={stepNode.position.x + 200}
                        y1={stepNode.position.y + 12}
                        x2={affectedNode.position.x}
                        y2={affectedNode.position.y + 12}
                        stroke="#6b7280"
                        strokeWidth="2"
                      />
                      <circle
                        cx={affectedNode.position.x - 4}
                        cy={affectedNode.position.y + 12}
                        r="2"
                        fill="#6b7280"
                      />
                    </g>
                  );
                });
              });
              
              return allConnections;
            })()}
          </svg>
          
          {/* Render nodes */}
          {flowData.map(renderNode)}
        </div>
      </div>
    </div>
  );
}