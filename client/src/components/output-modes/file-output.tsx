import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Document, Page, pdfjs } from 'react-pdf';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Download, FileText, File, Calendar } from 'lucide-react';
import { useArena } from '@/contexts/arena-context';
import 'react-pdf/dist/Page/TextLayer.css';
import 'react-pdf/dist/Page/AnnotationLayer.css';

// Set up PDF.js worker
pdfjs.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.js`;

export function FileOutput() {
  const [pdfData, setPdfData] = useState<Blob | null>(null);
  const [numPages, setNumPages] = useState<number | null>(null);
  const [isLoadingFile, setIsLoadingFile] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);
  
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

        const arrayBuffer = await response.arrayBuffer();
        console.log('Fetched file size:', arrayBuffer.byteLength, 'bytes');
        const blob = new Blob([arrayBuffer], { type: 'application/pdf' });
        console.log('Created PDF blob:', blob.size, 'bytes');
        setPdfData(blob);
        setPdfError(null);
      } catch (err) {
        console.error('Error fetching file content:', err);
        setFileError(err instanceof Error ? err.message : 'Failed to load file');
      } finally {
        setIsLoadingFile(false);
      }
    };

    fetchFileContent();
  }, [selectedGUID, arenaSessionId]);

  const onDocumentLoadSuccess = ({ numPages }: { numPages: number }) => {
    console.log('PDF loaded successfully with', numPages, 'pages');
    setNumPages(numPages);
    setPdfError(null);
  };

  const onDocumentLoadError = (error: Error) => {
    console.error('PDF load error:', error);
    setPdfError(error.message);
  };

  const handleDownload = () => {
    if (pdfData) {
      const url = URL.createObjectURL(pdfData);
      const link = document.createElement('a');
      link.href = url;
      link.download = `file-${selectedGUID}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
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
                disabled={!pdfData}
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
        {pdfData ? (
          <ScrollArea className="h-full">
            <div className="p-4">
              <Document
                file={pdfData}
                onLoadSuccess={onDocumentLoadSuccess}
                onLoadError={onDocumentLoadError}
                loading={<div className="text-center p-8">Loading PDF...</div>}
                error={<div className="text-center p-8 text-red-500">Error loading PDF: {pdfError}</div>}
                className="flex flex-col items-center space-y-4"
              >
                {numPages && Array.from(new Array(numPages), (el, index) => (
                  <Page
                    key={`page_${index + 1}`}
                    pageNumber={index + 1}
                    width={Math.min(800, window.innerWidth * 0.8)}
                    className="shadow-lg border border-gray-200 rounded-lg"
                  />
                ))}
              </Document>
            </div>
          </ScrollArea>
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