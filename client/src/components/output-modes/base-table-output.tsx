import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Search, ChevronLeft, ChevronRight, TableIcon, Grid, ArrowUpDown, ArrowUp, ArrowDown, FileText as SingleIcon } from 'lucide-react';
import { useArena } from '@/contexts/arena-context';
import { useScreenSize } from '@/hooks/use-mobile';
import { cn } from '@/lib/utils';

// Common interfaces that all worlds will extend
export interface BaseArenaItem {
  guid: string;
  number?: string;
  name?: string;
  title?: string;
  description?: string;
  category?: {
    name: string;
    guid: string;
  } | string;
  creator?: {
    fullName: string;
    email: string;
  };
  creationDateTime?: string;
}

export interface BaseTableOutputProps {
  worldLabel: string; // e.g., "Items", "Files", "Changes"
  entityName: string; // e.g., "Items", "Files", "Change Requests"
  categoryName: string; // e.g., "Categories", "File Categories", "Change Categories"
  children?: React.ReactNode;
}

// Format date from ISO string to MM/DD/YYYY
export const formatDate = (dateString: string | undefined) => {
  if (!dateString) return 'N/A';
  try {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: '2-digit',
      day: '2-digit', 
      year: 'numeric'
    });
  } catch {
    return 'Invalid Date';
  }
};

export function BaseTableOutput({ worldLabel, entityName, categoryName, children }: BaseTableOutputProps) {
  const screenSize = useScreenSize();
  const { selectedGUID, selectedItemWorld, arenaSessionId } = useArena();
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [viewMode, setViewMode] = useState<'table' | 'cards' | 'single'>('table');
  const [sortConfig, setSortConfig] = useState<{
    key: string | null;
    direction: 'asc' | 'desc';
  }>({ key: null, direction: 'asc' });
  
  const itemsPerPage = 50;

  // Common loading skeleton
  const LoadingSkeleton = () => (
    <div className="space-y-4">
      {Array.from({ length: 5 }).map((_, i) => (
        <Card key={i} className="p-4">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-6 w-16" />
            </div>
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-2/3" />
          </div>
        </Card>
      ))}
    </div>
  );

  // Common empty state
  const EmptyState = ({ hasSearch }: { hasSearch: boolean }) => (
    <div className="flex-1 flex items-center justify-center">
      <div className="text-center">
        <div className="h-16 w-16 rounded-full bg-blue-100 dark:bg-blue-900/50 flex items-center justify-center mx-auto mb-3">
          <svg className="h-8 w-8 text-blue-500 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
        </div>
        <p className="text-blue-600 dark:text-blue-400 font-medium">
          {hasSearch ? `No ${entityName.toLowerCase()} match "${searchTerm}"` : `No ${entityName.toLowerCase()} found`}
        </p>
        <p className="text-blue-400 dark:text-blue-500 text-sm mt-1">
          {hasSearch ? 'Try adjusting your search criteria' : `Select a ${categoryName.toLowerCase().slice(0, -1)} to view ${entityName.toLowerCase()}`}
        </p>
      </div>
    </div>
  );

  // Common view mode buttons
  const ViewModeButtons = () => (
    <div className="flex items-center gap-1 p-1 bg-muted rounded-md">
      <Button
        variant={viewMode === 'table' ? 'default' : 'ghost'}
        size="sm"
        onClick={() => setViewMode('table')}
        className="h-7 px-2"
        data-testid="button-view-table"
      >
        <TableIcon className="h-4 w-4" />
      </Button>
      <Button
        variant={viewMode === 'cards' ? 'default' : 'ghost'}
        size="sm"
        onClick={() => setViewMode('cards')}
        className="h-7 px-2"
        data-testid="button-view-cards"
      >
        <Grid className="h-4 w-4" />
      </Button>
      <Button
        variant={viewMode === 'single' ? 'default' : 'ghost'}
        size="sm"
        onClick={() => setViewMode('single')}
        className="h-7 px-2"
        data-testid="button-view-single"
      >
        <SingleIcon className="h-4 w-4" />
      </Button>
    </div>
  );

  // Common pagination controls
  const PaginationControls = ({ totalPages, totalCount, startIndex, endIndex }: {
    totalPages: number;
    totalCount: number;
    startIndex: number;
    endIndex: number;
  }) => (
    <div className="border-t p-3 flex items-center justify-between flex-shrink-0">
      <div className="text-sm text-muted-foreground">
        Showing {startIndex + 1} to {endIndex} of {totalCount}
      </div>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
          disabled={currentPage === 1}
          data-testid="button-previous-page"
        >
          <ChevronLeft className="h-4 w-4" />
          Previous
        </Button>
        <div className="flex items-center gap-1">
          <span className="text-sm text-muted-foreground">Page</span>
          <span className="text-sm font-medium">{currentPage}</span>
          <span className="text-sm text-muted-foreground">of {totalPages}</span>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
          disabled={currentPage === totalPages}
          data-testid="button-next-page"
        >
          Next
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );

  // Common search header
  const SearchHeader = ({ title, subtitle }: { title: string; subtitle?: string }) => (
    <CardHeader className="pb-4">
      <div className="flex items-center justify-between">
        <div>
          <CardTitle className="flex items-center gap-2 text-blue-800 dark:text-blue-300">
            {title}
          </CardTitle>
          {subtitle && (
            <p className="text-sm text-muted-foreground mt-1">{subtitle}</p>
          )}
        </div>
        <ViewModeButtons />
      </div>
      
      <div className="flex items-center gap-3 mt-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            type="text"
            placeholder={`Search ${entityName.toLowerCase()}...`}
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1); // Reset to first page when searching
            }}
            className="pl-10"
            data-testid="input-search-items"
          />
        </div>
      </div>
    </CardHeader>
  );

  return {
    // Export all common utilities and components
    screenSize,
    selectedGUID,
    selectedItemWorld,
    arenaSessionId,
    searchTerm,
    setSearchTerm,
    currentPage,
    setCurrentPage,
    viewMode,
    setViewMode,
    sortConfig,
    setSortConfig,
    itemsPerPage,
    formatDate,
    LoadingSkeleton,
    EmptyState,
    ViewModeButtons,
    PaginationControls,
    SearchHeader,
  };
}