import React, { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ChevronRight, ChevronDown, GitBranch, FileText, User, Calendar, Tag } from 'lucide-react';
import { cn } from '@/lib/utils';

interface QualityTreeNode {
  id: string;
  name: string;
  type: 'template' | 'process' | 'item' | 'step';
  children: QualityTreeNode[];
  data?: any;
  expanded?: boolean;
}

interface QualityTreeViewProps {
  data: any[];
  onItemSelect?: (item: any) => void;
}

export function QualityTreeView({ data, onItemSelect }: QualityTreeViewProps) {
  const [expandedNodes, setExpandedNodes] = useState<Set<string>>(new Set());

  // Transform quality data into tree structure
  const treeData = useMemo(() => {
    if (!data || data.length === 0) return [];

    // Group quality templates and create tree structure
    const treeNodes: QualityTreeNode[] = data.map((item: any, index: number) => ({
      id: item.guid || `node-${index}`,
      name: item.name || item.title || `Quality Process ${index + 1}`,
      type: 'template' as const,
      data: item,
      children: [
        // Mock some process steps for demonstration
        {
          id: `${item.guid}-step-1`,
          name: 'Initial Inspection',
          type: 'step' as const,
          children: [],
          data: { status: 'pending', assignee: 'QA Team' }
        },
        {
          id: `${item.guid}-step-2`, 
          name: 'Documentation Review',
          type: 'step' as const,
          children: [],
          data: { status: 'in-progress', assignee: 'Documentation Team' }
        },
        {
          id: `${item.guid}-items`,
          name: 'Related Items',
          type: 'item' as const,
          children: [
            {
              id: `${item.guid}-item-1`,
              name: `Item Reference ${index + 1}`,
              type: 'item' as const,
              children: [],
              data: { itemType: 'component', status: 'active' }
            }
          ],
          data: { itemCount: 3 }
        }
      ]
    }));

    return treeNodes;
  }, [data]);

  const toggleNode = (nodeId: string) => {
    setExpandedNodes(prev => {
      const newExpanded = new Set(prev);
      if (newExpanded.has(nodeId)) {
        newExpanded.delete(nodeId);
      } else {
        newExpanded.add(nodeId);
      }
      return newExpanded;
    });
  };

  const getNodeIcon = (type: string) => {
    switch (type) {
      case 'template':
        return <GitBranch className="h-4 w-4 text-blue-600" />;
      case 'process':
        return <FileText className="h-4 w-4 text-green-600" />;
      case 'step':
        return <Tag className="h-4 w-4 text-orange-600" />;
      case 'item':
        return <FileText className="h-4 w-4 text-purple-600" />;
      default:
        return <GitBranch className="h-4 w-4" />;
    }
  };

  const getStatusBadge = (status?: string) => {
    if (!status) return null;
    
    const variants: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
      'pending': 'secondary',
      'in-progress': 'default',
      'completed': 'outline',
      'active': 'default'
    };

    return (
      <Badge variant={variants[status] || 'outline'} className="text-xs">
        {status}
      </Badge>
    );
  };

  const renderTreeNode = (node: QualityTreeNode, level: number = 0) => {
    const isExpanded = expandedNodes.has(node.id);
    const hasChildren = node.children && node.children.length > 0;
    
    return (
      <div key={node.id} className={cn("select-none", level > 0 && "ml-6")}>
        <div
          className={cn(
            "flex items-center gap-2 p-2 rounded-md cursor-pointer hover:bg-muted/50 transition-colors",
            "border-l-2 border-transparent hover:border-blue-300"
          )}
          onClick={() => {
            if (hasChildren) {
              toggleNode(node.id);
            }
            if (onItemSelect && node.data) {
              onItemSelect(node.data);
            }
          }}
        >
          {/* Expand/Collapse Icon */}
          <div className="w-4 h-4 flex items-center justify-center">
            {hasChildren ? (
              isExpanded ? (
                <ChevronDown className="h-3 w-3 text-muted-foreground" />
              ) : (
                <ChevronRight className="h-3 w-3 text-muted-foreground" />
              )
            ) : (
              <div className="h-3 w-3" />
            )}
          </div>

          {/* Node Icon */}
          {getNodeIcon(node.type)}

          {/* Node Name */}
          <span className={cn(
            "flex-1 text-sm font-medium",
            node.type === 'template' && "text-blue-700 dark:text-blue-300",
            node.type === 'step' && "text-orange-700 dark:text-orange-300",
            node.type === 'item' && "text-purple-700 dark:text-purple-300"
          )}>
            {node.name}
          </span>

          {/* Status Badge */}
          {node.data?.status && getStatusBadge(node.data.status)}

          {/* Additional Info */}
          {node.data?.assignee && (
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <User className="h-3 w-3" />
              <span>{node.data.assignee}</span>
            </div>
          )}

          {node.data?.itemCount && (
            <Badge variant="outline" className="text-xs">
              {node.data.itemCount} items
            </Badge>
          )}
        </div>

        {/* Render Children */}
        {hasChildren && isExpanded && (
          <div className="mt-1">
            {node.children.map(child => renderTreeNode(child, level + 1))}
          </div>
        )}
      </div>
    );
  };

  if (!treeData || treeData.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center">
          <GitBranch className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-muted-foreground mb-2">No Quality Processes</h3>
          <p className="text-muted-foreground">Select a quality template to view the process tree</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-auto">
      <div className="p-4 space-y-2">
        <div className="flex items-center gap-2 mb-4">
          <GitBranch className="h-5 w-5 text-blue-600" />
          <h3 className="text-lg font-semibold">Quality Process Tree</h3>
          <Badge variant="secondary">{treeData.length} template{treeData.length !== 1 ? 's' : ''}</Badge>
        </div>
        
        {treeData.map(node => renderTreeNode(node))}
      </div>
    </div>
  );
}