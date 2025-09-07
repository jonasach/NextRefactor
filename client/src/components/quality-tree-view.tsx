import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { GitBranch, FileText, User, Calendar, Tag, ArrowRight, Play, CheckCircle, Clock, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useArena } from '@/contexts/arena-context';

interface FlowNode {
  id: string;
  name: string;
  type: 'process' | 'step' | 'decision' | 'end';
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
  
  // Get template details from the selected category (this should have all the steps)
  const { data: templateWithSteps } = useQuery({
    queryKey: ['arena-selected-category-with-steps', selectedItemWorld?.selectedGUID],
    queryFn: () => {
      if (!selectedItemWorld?.selectedGUID) return null;
      return arenaGet(`settings/qualityprocesses/templates/${selectedItemWorld.selectedGUID}`);
    },
    enabled: !!selectedItemWorld?.selectedGUID && !!arenaSessionId,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Transform quality data into flow chart structure
  const flowData = useMemo(() => {
    if (!data || data.length === 0) return [];

    // Create flow chart for the first quality process
    const mainProcess = data[0];
    if (!mainProcess) return [];

    console.log('Quality Process Data:', mainProcess);
    console.log('Template with Steps:', templateWithSteps);

    // Get the template data which contains the steps definition  
    // Try to get steps from the selected template, then fallback to process data
    let templateSteps = templateWithSteps?.steps || mainProcess.template?.steps || mainProcess.steps || [];
    
    console.log('Template Steps:', templateSteps);
    console.log('Selected Category GUID:', selectedItemWorld?.selectedGUID);
    
    // If no template steps found, create a comprehensive quality workflow based on the process type
    if (templateSteps.length === 0) {
      // Determine quality process type and create appropriate steps
      const processType = mainProcess.name?.toLowerCase() || mainProcess.number?.toLowerCase() || '';
      
      if (processType.includes('car') || processType.includes('corrective')) {
        // Corrective Action Request workflow
        templateSteps = [
          { guid: 'step-1', name: 'Problem Description', defaultOwner: mainProcess.owner },
          { guid: 'step-2', name: 'Root Cause Analysis', defaultOwner: mainProcess.owner },
          { guid: 'step-3', name: 'Corrective Action', defaultOwner: mainProcess.owner },
          { guid: 'step-4', name: 'Verification', defaultOwner: mainProcess.owner },
          { guid: 'step-5', name: 'Closure', defaultOwner: mainProcess.owner }
        ];
      } else if (processType.includes('8d')) {
        // 8D Problem Solving workflow
        templateSteps = [
          { guid: 'step-1', name: 'Form Team', defaultOwner: mainProcess.owner },
          { guid: 'step-2', name: 'Problem Description', defaultOwner: mainProcess.owner },
          { guid: 'step-3', name: 'Interim Actions', defaultOwner: mainProcess.owner },
          { guid: 'step-4', name: 'Root Cause Analysis', defaultOwner: mainProcess.owner },
          { guid: 'step-5', name: 'Corrective Actions', defaultOwner: mainProcess.owner },
          { guid: 'step-6', name: 'Implementation', defaultOwner: mainProcess.owner },
          { guid: 'step-7', name: 'Prevention', defaultOwner: mainProcess.owner },
          { guid: 'step-8', name: 'Team Recognition', defaultOwner: mainProcess.owner }
        ];
      } else if (processType.includes('ncr') || processType.includes('nonconformance')) {
        // Non-Conformance Report workflow
        templateSteps = [
          { guid: 'step-1', name: 'Nonconformance Description', defaultOwner: mainProcess.owner },
          { guid: 'step-2', name: 'Evaluation', defaultOwner: mainProcess.owner },
          { guid: 'step-3', name: 'Disposition', defaultOwner: mainProcess.owner },
          { guid: 'step-4', name: 'Corrective Action', defaultOwner: mainProcess.owner },
          { guid: 'step-5', name: 'Verification', defaultOwner: mainProcess.owner }
        ];
      } else {
        // Generic quality process workflow
        templateSteps = [
          { guid: 'step-1', name: 'Initiation', defaultOwner: mainProcess.owner },
          { guid: 'step-2', name: 'Investigation', defaultOwner: mainProcess.owner },
          { guid: 'step-3', name: 'Analysis', defaultOwner: mainProcess.owner },
          { guid: 'step-4', name: 'Action', defaultOwner: mainProcess.owner },
          { guid: 'step-5', name: 'Verification', defaultOwner: mainProcess.owner },
          { guid: 'step-6', name: 'Closure', defaultOwner: mainProcess.owner }
        ];
      }
      
      console.log('Using fallback steps for process type:', processType, templateSteps);
    }
    
    // Calculate org chart layout dimensions
    const stepsToShow = templateSteps && templateSteps.length > 0 ? templateSteps : 
      mainProcess.currentStep ? [mainProcess.currentStep] : [];
    
    const centerX = 400; // Center of the chart
    const topY = 50;     // Top level for main event
    const stepY = 200;   // Second level for steps
    const childY = 350;  // Third level for step children
    
    const stepSpacing = 250; // Increased horizontal spacing between steps for better readability
    const totalWidth = stepsToShow.length * stepSpacing;
    const startX = centerX - (totalWidth / 2) + (stepSpacing / 2);

    const nodes: FlowNode[] = [
      // Main process node (top center) - show the actual event
      {
        id: mainProcess.guid || 'main',
        name: mainProcess.number || mainProcess.name || 'Quality Event',
        type: 'process',
        status: mainProcess.status?.toLowerCase() || 'in-progress',
        assignee: (mainProcess.owner?.fullName || mainProcess.creator?.fullName || '').split(' ')[0],
        data: mainProcess,
        position: { x: centerX - 80, y: topY } // Center the main node
      }
    ];

    // Add step nodes in a row below the main event
    if (templateSteps && templateSteps.length > 0) {
      templateSteps.forEach((step: any, index: number) => {
        // Determine step status based on current step and process status
        let stepStatus: 'pending' | 'in-progress' | 'completed' | 'blocked' = 'pending';
        if (mainProcess.currentStep?.guid === step.guid) {
          stepStatus = mainProcess.status?.toLowerCase() === 'completed' ? 'completed' : 'in-progress';
        } else if (mainProcess.status?.toLowerCase() === 'completed') {
          stepStatus = 'completed';
        }

        const stepX = startX + (index * stepSpacing) - 80; // Center each step node

        nodes.push({
          id: step.guid || `step-${index}`,
          name: step.name || `Step ${index + 1}`,
          type: 'step',
          status: stepStatus,
          assignee: step.defaultOwner?.fullName?.split(' ')[0] || 'Team',
          data: step,
          position: { x: stepX, y: stepY }
        });

        // Add child nodes for each step (attributes or sub-processes)
        const stepAttributes = step.attributes || [];
        if (stepAttributes.length > 0) {
          // Show first few attributes as children
          stepAttributes.slice(0, 3).forEach((attr: any, attrIndex: number) => {
            nodes.push({
              id: `${step.guid}-attr-${attrIndex}`,
              name: attr.name || `Attribute ${attrIndex + 1}`,
              type: 'decision',
              status: 'pending',
              assignee: '',
              data: attr,
              position: { 
                x: stepX + (attrIndex - 1) * 100, // Increased spacing for children
                y: childY 
              }
            });
          });
        } else {
          // Add a generic child for steps without attributes
          nodes.push({
            id: `${step.guid}-task`,
            name: 'Task',
            type: 'decision',
            status: stepStatus === 'completed' ? 'completed' : 'pending',
            assignee: '',
            data: { name: 'Step Task' },
            position: { 
              x: stepX,
              y: childY 
            }
          });
        }
      });
    }

    // Always show completion node if we have steps
    if (templateSteps.length > 0) {
      nodes.push({
        id: 'completion',
        name: 'Complete',
        type: 'end',
        status: mainProcess.status?.toLowerCase() === 'completed' ? 'completed' : 'pending',
        position: { x: startX + (templateSteps.length * stepSpacing) - 80, y: stepY }
      });
    }

    return nodes;
  }, [data, templateWithSteps]);

  const getNodeIcon = (node: FlowNode) => {
    switch (node.type) {
      case 'process':
        return <Play className="h-5 w-5 text-blue-600" />;
      case 'step':
        return node.status === 'completed' ? <CheckCircle className="h-5 w-5 text-green-600" /> :
               node.status === 'in-progress' ? <Clock className="h-5 w-5 text-orange-600" /> :
               node.status === 'blocked' ? <AlertCircle className="h-5 w-5 text-red-600" /> :
               <Tag className="h-5 w-5 text-gray-600" />;
      case 'decision':
        return <GitBranch className="h-5 w-5 text-purple-600" />;
      case 'end':
        return <CheckCircle className="h-5 w-5 text-green-600" />;
      default:
        return <FileText className="h-5 w-5" />;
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
        className={cn(
          "absolute w-40 h-28 cursor-pointer transition-all duration-200 hover:shadow-lg hover:scale-105 z-20",
          colors.border,
          colors.bg
        )}
        style={{
          left: `${node.position.x}px`,
          top: `${node.position.y}px`
        }}
        onClick={() => {
          if (onItemSelect && node.data) {
            onItemSelect(node.data);
          }
        }}
      >
        <CardContent className="p-2 h-full flex flex-col justify-center items-center text-center">
          <div className="flex items-center justify-center mb-1">
            {getNodeIcon(node)}
          </div>
          <div className={cn("text-xs font-medium text-center px-1", colors.text)} style={{ lineHeight: '1.2' }}>
            {node.name}
          </div>
          {node.status && (
            <div className="mt-1">
              {getStatusBadge(node.status)}
            </div>
          )}
          {node.assignee && (
            <div className="flex items-center gap-1 text-xs text-muted-foreground mt-1">
              <User className="h-2 w-2" />
              <span className="truncate text-xs">{node.assignee.split(' ')[0]}</span>
            </div>
          )}
        </CardContent>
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
  const maxX = Math.max(...flowData.map(node => node.position.x + 120));
  const maxY = Math.max(...flowData.map(node => node.position.y + 80));

  return (
    <div className="h-full overflow-auto bg-gray-50 dark:bg-gray-900">
      <div className="p-4">
        <div className="flex items-center gap-2 mb-6">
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
        </div>
        
        <div 
          className="relative bg-white dark:bg-gray-800 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg"
          style={{
            width: Math.max(maxX + 50, 800),
            height: Math.max(maxY + 50, 400),
            minHeight: '400px'
          }}
        >
          {/* Render connectors first (behind nodes) */}
          {flowData.map((node) => {
            // Connect main event to all direct step children
            if (node.type === 'process') {
              return flowData
                .filter(n => n.type === 'step')
                .map(stepNode => renderConnector(node, stepNode));
            }
            // Connect each step to its children
            if (node.type === 'step') {
              return flowData
                .filter(n => n.id.startsWith(`${node.id}-`) || (n.type === 'decision' && n.position.y > node.position.y))
                .map(childNode => renderConnector(node, childNode));
            }
            return null;
          }).flat().filter(Boolean)}
          
          {/* Render nodes */}
          {flowData.map(renderNode)}
        </div>
      </div>
    </div>
  );
}