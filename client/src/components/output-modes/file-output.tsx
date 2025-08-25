import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Download, FileText, File, Calendar } from 'lucide-react';
import { useArena } from '@/contexts/arena-context';

export function FileOutput() {
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [isLoadingFile, setIsLoadingFile] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  
  const { selectedGUID, arenaSessionId, arenaGet } = useArena();

  // Fetch file metadata
  const { data: itemData, isLoading: isLoadingData, error: dataError } = useQuery({
    queryKey: ['arena-item-detail', selectedGUID],
    queryFn: async () => {
      if (!selectedGUID || !arenaSessionId) {
        throw new Error('No selected GUID or session ID');
      }
      return await arenaGet(`files/${selectedGUID}`);
    },
    enabled: !!selectedGUID && !!arenaSessionId,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  useEffect(() => {
    const fetchFileContent = async () => {
      if (!selectedGUID || !arenaSessionId) return;

      setIsLoadingFile(true);
      setFileError(null);

      try {
        const response = await fetch(`/api/arena/filecontent?guid=${selectedGUID}`, {
          headers: {
            'arena-session-id': arenaSessionId,
          },
        });

        if (!response.ok) {
          throw new Error('Failed to fetch file content');
        }

        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        setPdfUrl(url);
      } catch (err) {
        console.error('Error fetching file content:', err);
        setFileError(err instanceof Error ? err.message : 'Failed to load file');
      } finally {
        setIsLoadingFile(false);
      }
    };

    fetchFileContent();

    // Cleanup URL when component unmounts or dependencies change
    return () => {
      if (pdfUrl) {
        URL.revokeObjectURL(pdfUrl);
      }
    };
  }, [selectedGUID, arenaSessionId]);

  const handleDownload = () => {
    if (pdfUrl) {
      const link = document.createElement('a');
      link.href = pdfUrl;
      link.download = `file-${selectedGUID}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  if (isLoadingData || isLoadingFile) {
    return (
      <div className="h-full flex flex-col">
        <div className="p-6 space-y-6">
          {/* Header skeleton */}
          <div className="space-y-2">
            <Skeleton className="h-8 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
          </div>
          
          {/* Metadata cards skeleton */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <Skeleton className="h-6 w-1/3" />
              </CardHeader>
              <CardContent className="space-y-4">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-3/4" />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <Skeleton className="h-6 w-1/3" />
              </CardHeader>
              <CardContent className="space-y-4">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-2/3" />
              </CardContent>
            </Card>
          </div>
        </div>
        
        <div className="flex-1 border-t">
          <Skeleton className="h-full w-full" />
        </div>
      </div>
    );
  }

  if (dataError || fileError) {
    return (
      <div className="h-full flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6">
            <div className="text-center space-y-4">
              <FileText className="h-12 w-12 mx-auto text-muted-foreground" />
              <div>
                <h3 className="text-lg font-semibold">Unable to Load File</h3>
                <p className="text-sm text-destructive">
                  {dataError?.message || fileError || 'Failed to load file'}
                </p>
              </div>
            </div>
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
            <div className="text-center space-y-4">
              <FileText className="h-12 w-12 mx-auto text-muted-foreground" />
              <div>
                <h3 className="text-lg font-semibold">No File Selected</h3>
                <p className="text-sm text-muted-foreground">
                  Select a file from the list to view its content
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      {/* File Metadata Header */}
      <div className="p-6 space-y-6 border-b bg-background/95 backdrop-blur">
        {/* Title Section */}
        <div className="space-y-2">
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <h1 className="text-2xl font-bold tracking-tight">
                {itemData.name || itemData.number || itemData.title || 'Untitled File'}
              </h1>
              <p className="text-muted-foreground">
                {itemData.title || itemData.description || 'No description'}
              </p>
            </div>
            <div className="flex items-center space-x-2">
              {itemData.format && (
                <Badge variant="secondary">
                  {itemData.format.toUpperCase()}
                </Badge>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={handleDownload}
                disabled={!pdfUrl}
                data-testid="button-download"
              >
                <Download className="h-4 w-4 mr-2" />
                Download
              </Button>
            </div>
          </div>
          <Separator />
        </div>

        {/* Metadata Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* File Information */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center">
                <File className="h-5 w-5 mr-2" />
                File Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {itemData.number && (
                <div className="space-y-2">
                  <label className="text-sm font-medium text-muted-foreground">Number</label>
                  <p className="text-sm">{itemData.number}</p>
                </div>
              )}
              
              {itemData.name && (
                <div className="space-y-2">
                  <label className="text-sm font-medium text-muted-foreground">Name</label>
                  <p className="text-sm">{itemData.name}</p>
                </div>
              )}
              
              {itemData.format && (
                <div className="space-y-2">
                  <label className="text-sm font-medium text-muted-foreground">Format</label>
                  <p className="text-sm">{itemData.format}</p>
                </div>
              )}
              
              {itemData.storageMethod && (
                <div className="space-y-2">
                  <label className="text-sm font-medium text-muted-foreground">Storage Method</label>
                  <p className="text-sm">{itemData.storageMethod.name || itemData.storageMethod}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* File Details */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center">
                <Calendar className="h-5 w-5 mr-2" />
                File Details
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {itemData.category && (
                <div className="space-y-2">
                  <label className="text-sm font-medium text-muted-foreground">Category</label>
                  <p className="text-sm">{itemData.category.name || itemData.category}</p>
                </div>
              )}
              
              {itemData.author && (
                <div className="space-y-2">
                  <label className="text-sm font-medium text-muted-foreground">Author</label>
                  <p className="text-sm">{itemData.author.fullName || itemData.author}</p>
                </div>
              )}
              
              {itemData.creationDateTime && (
                <div className="space-y-2">
                  <label className="text-sm font-medium text-muted-foreground">Created</label>
                  <p className="text-sm">{new Date(itemData.creationDateTime).toLocaleDateString()}</p>
                </div>
              )}
              
              {itemData.lastModifiedDateTime && (
                <div className="space-y-2">
                  <label className="text-sm font-medium text-muted-foreground">Last Modified</label>
                  <p className="text-sm">{new Date(itemData.lastModifiedDateTime).toLocaleDateString()}</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* File Viewer */}
      <div className="flex-1 overflow-hidden">
        {pdfUrl ? (
          <iframe
            src={pdfUrl}
            className="w-full h-full border-0"
            title="PDF Viewer"
            data-testid="iframe-pdf-viewer"
          >
            <p>
              Your browser does not support PDFs. 
              <Button variant="link" onClick={handleDownload} className="p-0 ml-1">
                Download the PDF
              </Button>
            </p>
          </iframe>
        ) : (
          <div className="h-full flex items-center justify-center bg-muted/10">
            <div className="text-center space-y-4">
              <FileText className="h-16 w-16 mx-auto text-muted-foreground" />
              <div>
                <h3 className="text-lg font-semibold">File Content Loading</h3>
                <p className="text-sm text-muted-foreground">
                  The file content will appear here once loaded
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}