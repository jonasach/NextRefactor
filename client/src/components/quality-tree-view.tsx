import React, { useMemo } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { GitBranch, FileText, User, Calendar, Tag, ArrowRight, Play, CheckCircle, Clock, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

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
  // Transform quality data into flow chart structure
  const flowData = useMemo(() => {
    if (!data || data.length === 0) return [];

    // Create flow chart for the first quality process
    const mainProcess = data[0];
    if (!mainProcess) return [];

    // Extract steps from the quality process template
    const templateSteps = mainProcess.template?.steps || mainProcess.steps || [];
    
    const nodes: FlowNode[] = [
      // Main process node (starting point)
      {
        id: mainProcess.guid || 'main',
        name: mainProcess.name || mainProcess.title || 'Quality Process',
        type: 'process',
        status: mainProcess.status?.toLowerCase() || 'in-progress',
        assignee: mainProcess.owner?.fullName || mainProcess.creator?.fullName,
        data: mainProcess,
        position: { x: 50, y: 50 }
      }
    ];

    // Add step nodes flowing horizontally
    templateSteps.forEach((step: any, index: number) => {
      nodes.push({
        id: step.guid || `step-${index}`,
        name: step.name || `Step ${index + 1}`,
        type: 'step',
        status: index === 0 ? 'in-progress' : 'pending',
        assignee: step.assignee || 'Quality Team',
        data: step,
        position: { x: 300 + (index * 250), y: 50 }
      });
    });

    // Add completion node
    if (templateSteps.length > 0) {
      nodes.push({
        id: 'completion',
        name: 'Process Complete',
        type: 'end',
        status: 'pending',
        position: { x: 300 + (templateSteps.length * 250), y: 50 }
      });
    }

    return nodes;
  }, [data]);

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
    const startX = fromNode.position.x + 120; // Node width
    const startY = fromNode.position.y + 40; // Half node height
    const endX = toNode.position.x;
    const endY = toNode.position.y + 40;
    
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
          "absolute w-32 h-20 cursor-pointer transition-all duration-200 hover:shadow-lg hover:scale-105 z-20",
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
          <div className={cn("text-xs font-medium truncate w-full", colors.text)}>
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
          <GitBranch className="h-5 w-5 text-blue-600" />
          <h3 className="text-lg font-semibold">Quality Process Flow</h3>
          <Badge variant="secondary">{flowData[0]?.name || 'Process'}</Badge>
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
          {flowData.map((node, index) => {
            if (index < flowData.length - 1) {
              return renderConnector(node, flowData[index + 1]);
            }
            return null;
          })}
          
          {/* Render nodes */}
          {flowData.map(renderNode)}
        </div>
      </div>
    </div>
  );
}