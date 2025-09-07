import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { GitBranch, FileText, User, Calendar, Tag, ArrowRight, Play, CheckCircle, Clock, AlertCircle } from 'lucide-react';
import { MdMemory, MdSync, MdVerifiedUser, MdBusiness } from 'react-icons/md';
import { FaFolder, FaCogs } from 'react-icons/fa';
import { cn } from '@/lib/utils';
import { useArena } from '@/contexts/arena-context';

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
            console.log(`Found ${result?.results?.length || 0} affected items for step instance ${stepInstanceGuid}`);
          } catch (error) {
            console.log(`No affected items found for step instance ${stepInstanceGuid}`, error);
            affectedResults[stepInstanceGuid] = [];
          }
        })
      );
      
      return affectedResults;
    },
    enabled: !!mainProcess?.guid && !!stepInstanceGuids.length && !!arenaSessionId,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Get all affected item details
  const allAffectedItemsList = Object.values(allAffectedItems || {}).flat();
  
  const { data: affectedItemDetails } = useQuery({
    queryKey: ['arena-affected-item-details', allAffectedItemsList.map(item => item.affected?.guid).filter(Boolean)],
    queryFn: async () => {
      if (!allAffectedItemsList.length) return {};
      
      const detailsResults: Record<string, any> = {};
      
      // Fetch details for each affected item based on its type
      await Promise.all(
        allAffectedItemsList.map(async (affectedItem: any) => {
          const { guid, type } = affectedItem.affected || {};
          if (!guid || !type) return;
          
          try {
            let endpoint = '';
            switch (type.toUpperCase()) {
              case 'ITEM':
                endpoint = `items/${guid}`;
                break;
              case 'FILE':
                endpoint = `files/${guid}`;
                break;
              case 'QUALITY':
                endpoint = `qualityprocesses/${guid}`;
                break;
              case 'CHANGE':
                endpoint = `changes/${guid}`;
                break;
              case 'SUPPLIER':
                endpoint = `suppliers/${guid}`;
                break;
              default:
                console.log(`Unknown affected item type: ${type}`);
                return;
            }
            
            const result = await arenaGet(endpoint);
            detailsResults[guid] = result;
          } catch (error) {
            console.log(`Failed to fetch details for ${type} ${guid}:`, error);
            detailsResults[guid] = null;
          }
        })
      );
      
      return detailsResults;
    },
    enabled: !!allAffectedItemsList.length && !!arenaSessionId,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Transform quality data into flow chart structure
  const flowData = useMemo(() => {
    if (!data || data.length === 0) return [];

    // Create timeline for the first quality process
    if (!mainProcess) return [];

    console.log('Quality Process Data:', mainProcess);
    console.log('Template with Steps:', templateWithSteps);
    console.log('Template GUID:', templateGuid);

    // First try to get steps from the fetched template, then from embedded template, then from process itself
    let templateSteps = templateWithSteps?.steps || mainProcess.template?.steps || mainProcess.steps || [];
    
    console.log('Template Steps:', templateSteps);
    console.log('Template Steps Length:', templateSteps.length);
    console.log('Main Process Template:', mainProcess.template);
    console.log('Main Process Steps:', mainProcess.steps);
    
    // Don't use fallback steps - only show real Arena template steps
    if (templateSteps.length === 0) {
      console.log('No template steps found - will only show main process without steps');
      console.log('Template data check:', {
        templateWithSteps,
        mainProcessTemplate: mainProcess.template,
        mainProcessSteps: mainProcess.steps,
        templateGuid
      });
    }
    
    // Calculate branching decision tree layout
    const stepsToShow = templateSteps && templateSteps.length > 0 ? templateSteps : 
      mainProcess.currentStep ? [mainProcess.currentStep] : [];
    
    const rootX = 100;       // X position for main event (far left)
    const rootY = 250;       // Y position for main event (center)
    const level1X = 400;     // X position for first level steps  
    const level2X = 750;     // X position for second level affected items
    const levelSpacing = 120; // Vertical spacing between nodes at same level

    const nodes: FlowNode[] = [
      // Main process node (root of decision tree)
      {
        id: mainProcess.guid || 'main',
        name: mainProcess.number || mainProcess.name || 'Quality Event',
        type: 'process',
        status: mainProcess.status?.toLowerCase() || 'in-progress',
        assignee: (mainProcess.owner?.fullName || mainProcess.creator?.fullName || '').split(' ')[0],
        data: mainProcess,
        position: { x: rootX, y: rootY }
      }
    ];

    // Add ALL template steps as children (no third level)
    if (templateSteps && templateSteps.length > 0) {
      const startY = rootY - ((templateSteps.length - 1) * levelSpacing / 2);
      
      templateSteps.forEach((step: any, index: number) => {
        let stepStatus: 'pending' | 'in-progress' | 'completed' | 'blocked' = 'pending';
        if (mainProcess.currentStep?.name === step.name) {
          stepStatus = mainProcess.status?.toLowerCase() === 'completed' ? 'completed' : 'in-progress';
        } else if (mainProcess.status?.toLowerCase() === 'completed') {
          stepStatus = 'completed';
        }

        const stepY = startY + (index * levelSpacing);

        nodes.push({
          id: step.guid || `step-${index}`,
          name: step.name || `Step ${index + 1}`,
          type: 'step',
          status: stepStatus,
          assignee: step.defaultOwner?.fullName?.split(' ')[0] || 'Team',
          data: step,
          position: { x: level1X, y: stepY }
        });

        // Find the corresponding step instance and add affected items
        const stepInstance = stepInstances.find((si: any) => 
          si.template?.guid === step.guid || si.name === step.name
        );
        
        console.log(`Step ${step.name}: stepInstance found:`, !!stepInstance, 'stepInstance.guid:', stepInstance?.guid);
        
        if (stepInstance) {
          const stepAffectedItems = allAffectedItems?.[stepInstance.guid] || [];
          console.log(`Step ${step.name}: affected items count:`, stepAffectedItems.length);
          
          stepAffectedItems.forEach((affectedItem: any, affectedIndex: number) => {
            const affectedY = stepY - ((stepAffectedItems.length - 1) * 60 / 2) + (affectedIndex * 60);
            
            // Get the actual item details
            const itemGuid = affectedItem.affected?.guid;
            const itemDetails = affectedItemDetails?.[itemGuid];
            
            // Generate display name based on type and available details
            let displayName = `${affectedItem.affected?.type || 'Item'} ${affectedIndex + 1}`;
            if (itemDetails) {
              const name = itemDetails.name || itemDetails.title || displayName;
              const number = itemDetails.number;
              if (number && number !== name) {
                displayName = `${number}, ${name}`;
              } else {
                displayName = name;
              }
            }
            
            nodes.push({
              id: `${step.guid}-affected-${affectedIndex}`,
              name: displayName,
              type: 'affected',
              status: 'pending',
              assignee: '',
              data: { ...affectedItem, details: itemDetails, affectedType: affectedItem.affected?.type },
              position: { x: level2X, y: affectedY }
            });
          });
        }
      });
    }

    console.log('Generated nodes:', nodes.length, nodes.map(n => ({ id: n.id, name: n.name, type: n.type, position: n.position })));
    return nodes;
  }, [data, templateWithSteps, allAffectedItems, stepInstances, affectedItemDetails]);

  const getNodeIcon = (node: FlowNode) => {
    switch (node.type) {
      case 'process':
        return <MdVerifiedUser className="h-4 w-4 text-green-600" />; // Quality processes use approval icon
      case 'step':
        return node.status === 'completed' ? <CheckCircle className="h-4 w-4 text-green-600" /> :
               node.status === 'in-progress' ? <Clock className="h-4 w-4 text-orange-600" /> :
               node.status === 'blocked' ? <AlertCircle className="h-4 w-4 text-red-600" /> :
               <Tag className="h-4 w-4 text-gray-400" />;
      case 'affected':
        // Use different icons based on the affected item type
        const affectedType = node.data?.affectedType?.toUpperCase();
        switch (affectedType) {
          case 'ITEM':
            return <MdMemory className="h-4 w-4 text-blue-600" />;
          case 'FILE':
            return <FaFolder className="h-4 w-4 text-yellow-600" />;
          case 'QUALITY':
            return <MdVerifiedUser className="h-4 w-4 text-green-600" />;
          case 'CHANGE':
            return <MdSync className="h-4 w-4 text-green-600" />;
          case 'SUPPLIER':
            return <MdBusiness className="h-4 w-4 text-green-600" />;
          case 'EQUIPMENT':
            return <FaCogs className="h-4 w-4 text-blue-600" />;
          default:
            return <FileText className="h-4 w-4 text-gray-400" />;
        }
      case 'decision':
        return <GitBranch className="h-4 w-4 text-purple-600" />;
      case 'end':
        return <CheckCircle className="h-4 w-4 text-green-600" />;
      default:
        return <FileText className="h-4 w-4" />;
    }
  };

  const getNodeColors = (node: FlowNode) => {
    switch (node.status) {
      case 'completed':
        return {
          border: 'border-green-300',
          bg: 'bg-green-50 dark:bg-green-950',
          text: 'text-green-800 dark:text-green-200'
        };
      case 'in-progress':
        return {
          border: 'border-orange-300',
          bg: 'bg-orange-50 dark:bg-orange-950',
          text: 'text-orange-800 dark:text-orange-200'
        };
      case 'blocked':
        return {
          border: 'border-red-300',
          bg: 'bg-red-50 dark:bg-red-950',
          text: 'text-red-800 dark:text-red-200'
        };
      case 'pending':
      default:
        return {
          border: 'border-gray-300 dark:border-gray-600',
          bg: 'bg-white dark:bg-gray-800',
          text: 'text-gray-800 dark:text-gray-200'
        };
    }
  };

  const getStatusBadge = (status?: string) => {
    if (!status) return null;
    
    const variants: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
      'pending': 'secondary',
      'in-progress': 'default', 
      'completed': 'outline',
      'blocked': 'destructive',
      'open': 'default'
    };

    return (
      <Badge variant={variants[status] || 'outline'} className="text-xs">
        {status.replace('-', ' ')}
      </Badge>
    );
  };

  const renderConnector = (fromNode: FlowNode, toNode: FlowNode) => {
    const startX = fromNode.position.x + 80; // Center of from node (160/2)
    const startY = fromNode.position.y + 112; // Bottom of from node (28 * 4 = 112px)
    const endX = toNode.position.x + 80;     // Center of to node
    const endY = toNode.position.y;         // Top of to node
    
    return (
      <svg
        key={`connector-${fromNode.id}-${toNode.id}`}
        className="absolute top-0 left-0 pointer-events-none z-10"
        style={{
          width: '100%',
          height: '100%'
        }}
      >
        <defs>
          <marker
            id="arrowhead"
            markerWidth="10"
            markerHeight="7"
            refX="9"
            refY="3.5"
            orient="auto"
          >
            <polygon
              points="0 0, 10 3.5, 0 7"
              fill="#6b7280"
            />
          </marker>
        </defs>
        <line
          x1={startX}
          y1={startY}
          x2={endX}
          y2={endY}
          stroke="#6b7280"
          strokeWidth="2"
          markerEnd="url(#arrowhead)"
        />
      </svg>
    );
  };

  const renderNode = (node: FlowNode) => {
    const colors = getNodeColors(node);
    
    return (
      <Card
        key={node.id}
        className="absolute cursor-pointer transition-all duration-200 hover:opacity-90 z-20 rounded-full px-3 py-0.5 bg-gray-800 dark:bg-gray-700 text-white border border-gray-600"
        style={{
          left: `${node.position.x}px`,
          top: `${node.position.y}px`,
          minWidth: 'fit-content',
          height: 'fit-content'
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
          <span className="text-sm font-medium text-white">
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

  if (!flowData || flowData.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center">
          <GitBranch className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-muted-foreground mb-2">No Quality Process Selected</h3>
          <p className="text-muted-foreground">Select a quality process to view the flow chart</p>
        </div>
      </div>
    );
  }

  // Calculate the bounds for the flow chart
  const minX = Math.min(...flowData.map(node => node.position.x)) - 50;
  const minY = Math.min(...flowData.map(node => node.position.y)) - 50;
  const maxX = Math.max(...flowData.map(node => node.position.x + 300));
  const maxY = Math.max(...flowData.map(node => node.position.y + 40));

  const [zoom, setZoom] = React.useState(1);
  const [panX, setPanX] = React.useState(0);
  const [panY, setPanY] = React.useState(0);

  return (
    <div className="h-full overflow-hidden bg-gray-50 dark:bg-gray-900">
      <div className="p-4 h-full flex flex-col">
        <div className="flex items-center gap-2 mb-4">
          <h3 className="text-lg font-semibold">Quality Process Flow</h3>
          <Badge variant="secondary" className="text-sm font-medium">
            {data[0]?.name || data[0]?.title || 'Quality Event'} 
            {data[0]?.number && ` (${data[0].number})`}
          </Badge>
          {data[0]?.status && (
            <Badge variant={data[0].status.toLowerCase() === 'completed' ? 'outline' : 'default'}>
              {data[0].status}
            </Badge>
          )}
          <div className="flex items-center gap-2 ml-auto">
            <button
              onClick={() => setZoom(Math.max(0.5, zoom - 0.25))}
              className="px-2 py-1 text-xs bg-gray-200 dark:bg-gray-700 rounded hover:bg-gray-300 dark:hover:bg-gray-600"
            >
              −
            </button>
            <span className="text-xs font-mono w-12 text-center">{Math.round(zoom * 100)}%</span>
            <button
              onClick={() => setZoom(Math.min(2, zoom + 0.25))}
              className="px-2 py-1 text-xs bg-gray-200 dark:bg-gray-700 rounded hover:bg-gray-300 dark:hover:bg-gray-600"
            >
              +
            </button>
            <button
              onClick={() => { setZoom(1); setPanX(0); setPanY(0); }}
              className="px-2 py-1 text-xs bg-blue-500 text-white rounded hover:bg-blue-600"
            >
              Reset
            </button>
          </div>
        </div>
        
        <div 
          className="relative bg-white dark:bg-gray-800 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg overflow-auto flex-1"
          onWheel={(e) => {
            if (e.ctrlKey || e.metaKey) {
              e.preventDefault();
              const delta = e.deltaY > 0 ? -0.1 : 0.1;
              setZoom(Math.max(0.5, Math.min(2, zoom + delta)));
            }
          }}
        >
          <div
            className="relative origin-top-left"
            style={{
              width: Math.max(maxX - minX + 200, 1400),
              height: Math.max(maxY - minY + 200, 600),
              minHeight: '600px',
              minWidth: '1400px',
              transform: `scale(${zoom}) translate(${panX - minX}px, ${panY - minY}px)`
            }}
          >
          {/* Render all connections */}
          <svg
            className="absolute top-0 left-0 pointer-events-none z-10"
            style={{ width: '100%', height: '100%' }}
          >
            {/* Draw all connections systematically */}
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
    </div>
  );
}