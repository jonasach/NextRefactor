import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { AlertCircle, MoreHorizontal, FileText, Download, Eye, ArrowUpDown, ArrowUp, ArrowDown, File, Image, Video } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { useToast } from '@/hooks/use-toast';
import { FileOutput } from './file-output';
import { useArena } from '@/contexts/arena-context';
import { useScreenSize } from '@/hooks/use-mobile';
import { cn } from '@/lib/utils';
import { BaseTableOutput, BaseArenaItem, formatDate } from './base-table-output';

// Files-specific interfaces extending the base
interface ArenaFile extends BaseArenaItem {
  format?: string;
  edition?: string;
  checkedOut?: boolean;
  corrected?: boolean;
  storageMethodName?: string;
  url?: {
    download?: string;
    view?: string;
  };
  size?: number;
  lastModifiedDateTime?: string;
  owner?: {
    fullName: string;
    email: string;
  };
}

export function FilesTableOutput() {
  const baseTable = BaseTableOutput({ 
    worldLabel: "Files", 
    entityName: "Files", 
    categoryName: "File Categories" 
  });
  
  const {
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
    LoadingSkeleton,
    EmptyState,
    PaginationControls,
    SearchHeader,
  } = baseTable;

  const { arenaGet, secondarySearchTerm } = useArena();
  const { toast } = useToast();

  // Files-specific state
  const [selectedFileGuid, setSelectedFileGuid] = useState<string | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);

  // Fetch files for the selected category
  const { data: filesData, isLoading, error, refetch } = useQuery({
    queryKey: ['arena-category-files', selectedGUID, selectedItemWorld?.arenaEndPoint],
    queryFn: async () => {
      if (!selectedGUID || !arenaSessionId) {
        return null;
      }

      try {
        let endpoint = '';
        
        // For Files: use files endpoint with category filter
        endpoint = `files?limit=400&category.guid=${selectedGUID}`;
        
        // Add secondary search term as 'any' parameter if it exists
        if (secondarySearchTerm && secondarySearchTerm.trim()) {
          endpoint += `&any=${encodeURIComponent(secondarySearchTerm.trim())}`;
          console.log('FilesTableOutput: Fetching files for category with search term:', selectedGUID, secondarySearchTerm.trim());
        } else {
          console.log('FilesTableOutput: Fetching files for category:', selectedGUID);
        }
        
        const response = await arenaGet(endpoint);
        console.log('FilesTableOutput: Fetched category files:', selectedGUID, response);
        return response;
      } catch (error) {
        console.error('Failed to fetch category files:', error);
        throw error;
      }
    },
    enabled: !!selectedGUID && !!arenaSessionId && !!selectedItemWorld?.arenaEndPoint,
    staleTime: 2 * 60 * 1000, // 2 minutes
  });

  // Filter and sort files based on search term and sort configuration
  const { items, totalCount, totalPages } = useMemo(() => {
    let filtered = filesData?.results || [];
    
    // Apply search filter
    if (searchTerm.trim()) {
      const searchLower = searchTerm.toLowerCase().trim();
      filtered = filtered.filter((file: ArenaFile) => 
        file.name?.toLowerCase().includes(searchLower) ||
        file.number?.toLowerCase().includes(searchLower) ||
        file.title?.toLowerCase().includes(searchLower) ||
        file.format?.toLowerCase().includes(searchLower) ||
        (typeof file.category === 'object' ? file.category.name : file.category)?.toLowerCase().includes(searchLower)
      );
    }

    // Apply sorting
    if (sortConfig.key) {
      filtered.sort((a: ArenaFile, b: ArenaFile) => {
        const aValue = a[sortConfig.key as keyof ArenaFile];
        const bValue = b[sortConfig.key as keyof ArenaFile];
        
        if (aValue == null && bValue == null) return 0;
        if (aValue == null) return 1;
        if (bValue == null) return -1;
        
        if (typeof aValue === 'string' && typeof bValue === 'string') {
          return sortConfig.direction === 'asc' 
            ? aValue.localeCompare(bValue)
            : bValue.localeCompare(aValue);
        }
        
        if (aValue < bValue) return sortConfig.direction === 'asc' ? -1 : 1;
        if (aValue > bValue) return sortConfig.direction === 'asc' ? 1 : -1;
        return 0;
      });
    }

    const totalCount = filtered.length;
    const totalPages = Math.ceil(totalCount / itemsPerPage);
    const startIndex = (currentPage - 1) * itemsPerPage;
    const items = filtered.slice(startIndex, startIndex + itemsPerPage);

    return { items, totalCount, totalPages };
  }, [filesData?.results, searchTerm, currentPage, sortConfig]);

  // Handle sorting
  const handleSort = (key: keyof ArenaFile) => {
    setSortConfig(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc'
    }));
  };

  // Get sort icon for column headers
  const getSortIcon = (key: keyof ArenaFile) => {
    if (sortConfig.key !== key) return <ArrowUpDown className="h-4 w-4" />;
    return sortConfig.direction === 'asc' 
      ? <ArrowUp className="h-4 w-4" /> 
      : <ArrowDown className="h-4 w-4" />;
  };

  // Get file icon based on format
  const getFileIcon = (format?: string) => {
    if (!format) return <File className="h-4 w-4" />;
    
    const lowerFormat = format.toLowerCase();
    if (['jpg', 'jpeg', 'png', 'gif', 'svg', 'bmp', 'webp'].includes(lowerFormat)) {
      return <Image className="h-4 w-4" />;
    }
    if (['mp4', 'avi', 'mov', 'wmv', 'flv', 'webm'].includes(lowerFormat)) {
      return <Video className="h-4 w-4" />;
    }
    if (['pdf', 'doc', 'docx', 'txt', 'rtf'].includes(lowerFormat)) {
      return <FileText className="h-4 w-4" />;
    }
    return <File className="h-4 w-4" />;
  };

  // Format file size
  const formatFileSize = (bytes?: number) => {
    if (!bytes) return 'N/A';
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    if (bytes === 0) return '0 Byte';
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return Math.round(bytes / Math.pow(1024, i) * 100) / 100 + ' ' + sizes[i];
  };

  // Handle file download
  const handleDownload = async (file: ArenaFile) => {
    try {
      if (file.url?.download) {
        window.open(file.url.download, '_blank');
      } else {
        // Use our backend to proxy the download
        const downloadUrl = `/api/arena/file/${file.guid}/download`;
        window.open(downloadUrl, '_blank');
      }
    } catch (error) {
      toast({
        title: "Download Failed",
        description: "Failed to download the file. Please try again.",
        variant: "destructive",
      });
    }
  };

  // Handle file preview
  const handlePreview = (file: ArenaFile) => {
    setSelectedFileGuid(file.guid);
    setIsPreviewOpen(true);
  };

  if (!selectedGUID) {
    return (
      <div className="h-full flex items-center justify-center">
        <EmptyState hasSearch={false} />
      </div>
    );
  }

  if (isLoading) {
    return (
      <Card className="h-full flex flex-col">
        <SearchHeader title="Files in Categories" subtitle="Loading files..." />
        <CardContent className="flex-1 overflow-hidden p-4">
          <LoadingSkeleton />
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="h-full flex flex-col">
        <SearchHeader title="Files in Categories" />
        <CardContent className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <AlertCircle className="h-12 w-12 text-destructive mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-destructive mb-2">Failed to Load Files</h3>
            <p className="text-muted-foreground mb-4">There was an error loading the files data.</p>
            <Button onClick={() => refetch()} variant="outline">
              Try Again
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!filesData?.results || filesData.results.length === 0) {
    return (
      <Card className="h-full flex flex-col">
        <SearchHeader title="Files in Categories" />
        <CardContent className="flex-1 flex items-center justify-center">
          <EmptyState hasSearch={!!searchTerm.trim()} />
        </CardContent>
      </Card>
    );
  }

  // Render table view
  const renderTableView = () => (
    <div className="rounded-md border overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-12">Type</TableHead>
            <TableHead className="cursor-pointer" onClick={() => handleSort('number')}>
              <div className="flex items-center gap-2">
                Number {getSortIcon('number')}
              </div>
            </TableHead>
            <TableHead className="cursor-pointer" onClick={() => handleSort('name')}>
              <div className="flex items-center gap-2">
                Name {getSortIcon('name')}
              </div>
            </TableHead>
            <TableHead className="cursor-pointer" onClick={() => handleSort('title')}>
              <div className="flex items-center gap-2">
                Title {getSortIcon('title')}
              </div>
            </TableHead>
            <TableHead className="cursor-pointer" onClick={() => handleSort('format')}>
              <div className="flex items-center gap-2">
                Format {getSortIcon('format')}
              </div>
            </TableHead>
            <TableHead className="cursor-pointer" onClick={() => handleSort('edition')}>
              <div className="flex items-center gap-2">
                Edition {getSortIcon('edition')}
              </div>
            </TableHead>
            <TableHead>Size</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="cursor-pointer" onClick={() => handleSort('creationDateTime')}>
              <div className="flex items-center gap-2">
                Created {getSortIcon('creationDateTime')}
              </div>
            </TableHead>
            <TableHead>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((file: ArenaFile) => (
            <TableRow 
              key={file.guid}
              className="cursor-pointer hover:bg-muted/50"
              data-testid={`row-file-${file.number || file.guid}`}
            >
              <TableCell>
                <div className="flex items-center justify-center">
                  {getFileIcon(file.format)}
                </div>
              </TableCell>
              <TableCell className="font-medium text-blue-600 dark:text-blue-400">
                {file.number || 'N/A'}
              </TableCell>
              <TableCell className="font-medium">
                {file.name || 'Unnamed File'}
              </TableCell>
              <TableCell>
                {file.title || file.name || 'No title'}
              </TableCell>
              <TableCell>
                {file.format && (
                  <Badge variant="secondary">{file.format.toUpperCase()}</Badge>
                )}
              </TableCell>
              <TableCell>
                {file.edition && (
                  <Badge variant="outline">v{file.edition}</Badge>
                )}
              </TableCell>
              <TableCell className="text-muted-foreground">
                {formatFileSize(file.size)}
              </TableCell>
              <TableCell>
                <div className="flex items-center gap-2">
                  {file.checkedOut && (
                    <Badge variant="destructive">Checked Out</Badge>
                  )}
                  {file.corrected && (
                    <Badge variant="default">Corrected</Badge>
                  )}
                  {!file.checkedOut && !file.corrected && (
                    <Badge variant="secondary">Available</Badge>
                  )}
                </div>
              </TableCell>
              <TableCell className="text-muted-foreground">
                {formatDate(file.creationDateTime)}
              </TableCell>
              <TableCell onClick={(e) => e.stopPropagation()}>
                <div className="flex items-center gap-1">
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handlePreview(file)}
                          data-testid={`button-preview-${file.guid}`}
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>Preview File</TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                  
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDownload(file)}
                          data-testid={`button-download-${file.guid}`}
                        >
                          <Download className="h-4 w-4" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>Download File</TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                  
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setSelectedFileGuid(file.guid);
                      // Add any additional file details logic here
                    }}
                    data-testid={`button-view-details-${file.guid}`}
                  >
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );

  // Main render
  return (
    <Card className="h-full flex flex-col">
      <SearchHeader title="Files in Categories" subtitle={`${totalCount} files found`} />
      
      <CardContent className="flex-1 overflow-hidden p-0">
        <div className="h-full overflow-auto">
          <div className="p-4">
            {viewMode === 'table' && renderTableView()}
            {/* Add cards and single view here later */}
          </div>
        </div>
      </CardContent>
      
      {/* Pagination */}
      {totalPages > 1 && viewMode !== 'single' && (
        <PaginationControls
          totalPages={totalPages}
          totalCount={totalCount}
          startIndex={(currentPage - 1) * itemsPerPage}
          endIndex={Math.min(currentPage * itemsPerPage, totalCount)}
        />
      )}

      {/* File Preview Modal */}
      {selectedFileGuid && isPreviewOpen && (
        <FileOutput
          fileGuid={selectedFileGuid}
          isOpen={isPreviewOpen}
          onClose={() => {
            setIsPreviewOpen(false);
            setSelectedFileGuid(null);
          }}
        />
      )}
    </Card>
  );
}