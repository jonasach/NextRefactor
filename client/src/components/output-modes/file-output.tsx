import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Document, Page, pdfjs } from 'react-pdf';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Download, FileText, File, Calendar, ChevronDown, ChevronUp, Sparkles, Brain, Lightbulb, CheckCircle, RotateCcw } from 'lucide-react';
import { FaFileAlt, FaInfo, FaClock } from 'react-icons/fa';
import { useArena } from '@/contexts/arena-context';
import 'react-pdf/dist/Page/TextLayer.css';
import 'react-pdf/dist/Page/AnnotationLayer.css';

// Types for AI Analysis
interface AIAnalysisResult {
  summary: string;
  documentType: string;
  keyInsights: string[];
  actionItems: string[];
  confidence: number;
}

// Set up PDF.js worker - using local copy to avoid CDN issues
pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.js';

interface FileOutputProps {
  fileGuid?: string;
}

export function FileOutput({ fileGuid }: FileOutputProps = {}) {
  const [pdfData, setPdfData] = useState<Blob | null>(null);
  const [numPages, setNumPages] = useState<number | null>(null);
  const [isLoadingFile, setIsLoadingFile] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [isMetadataOpen, setIsMetadataOpen] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState<AIAnalysisResult | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  
  const { selectedGUID, arenaSessionId, arenaGet } = useArena();
  
  // Use the passed fileGuid or fall back to selectedGUID
  const activeFileGuid = fileGuid || selectedGUID;

  // Fetch file metadata
  const { data: itemData, isLoading: isLoadingData, error: dataError } = useQuery({
    queryKey: ['arena-item-detail', activeFileGuid],
    queryFn: async () => {
      if (!activeFileGuid || !arenaSessionId) {
        throw new Error('No selected GUID or session ID');
      }
      return await arenaGet(`files/${activeFileGuid}`);
    },
    enabled: !!activeFileGuid && !!arenaSessionId,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  useEffect(() => {
    const fetchFileContent = async () => {
      if (!activeFileGuid || !arenaSessionId) return;

      setIsLoadingFile(true);
      setFileError(null);

      try {
        const response = await fetch(`/api/arena/filecontent?guid=${activeFileGuid}`, {
          headers: {
            'arena-session-id': arenaSessionId,
          },
        });

        if (!response.ok) {
          throw new Error('Failed to fetch file content');
        }

        const arrayBuffer = await response.arrayBuffer();
        const blob = new Blob([arrayBuffer], { type: 'application/pdf' });
        setPdfData(blob);
      } catch (err) {
        console.error('Error fetching file content:', err);
        setFileError(err instanceof Error ? err.message : 'Failed to load file');
      } finally {
        setIsLoadingFile(false);
      }
    };

    fetchFileContent();
  }, [activeFileGuid, arenaSessionId]);

  const onDocumentLoadSuccess = ({ numPages }: { numPages: number }) => {
    setNumPages(numPages);
  };

  const onDocumentLoadError = (error: Error) => {
    setPdfError(error.message);
  };

  const analyzeDocument = async () => {
    if (!selectedGUID || !arenaSessionId || isAnalyzing) return;

    setIsAnalyzing(true);
    setAnalysisError(null);

    try {
      const response = await fetch('/api/analyze-pdf', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'arena-session-id': arenaSessionId,
        },
        body: JSON.stringify({ guid: selectedGUID }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Analysis failed');
      }

      const result = await response.json();
      setAiAnalysis(result.analysis);
    } catch (error) {
      console.error('AI analysis error:', error);
      setAnalysisError(error instanceof Error ? error.message : 'Analysis failed');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const resetAnalysis = () => {
    setAiAnalysis(null);
    setAnalysisError(null);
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
      {/* Compact File Header with Collapsible Metadata */}
      <div className="border-b bg-gradient-to-r from-blue-50 to-indigo-50">
        {/* Compact Title Section - Always Visible */}
        <div className="p-4 space-y-3">
          <div className="flex items-start justify-between">
            <div className="flex items-center space-x-3">
              <div className="h-10 w-10 rounded-lg bg-green-100 flex items-center justify-center flex-shrink-0">
                <FaFileAlt className="h-5 w-5 text-green-600" />
              </div>
              <div className="space-y-1">
                <h1 className="text-lg font-bold text-blue-800">
                  {itemData.name || itemData.number || itemData.title || 'Untitled File'}
                </h1>
                <p className="text-sm text-blue-600 font-medium">
                  {itemData.title || itemData.description || 'No description'}
                </p>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              {itemData.format && (
                <Badge variant="secondary" className="bg-blue-100 text-blue-700 border-blue-300">
                  {itemData.format.toUpperCase()}
                </Badge>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={handleDownload}
                disabled={!pdfData}
                className="border-blue-300 text-blue-700 hover:bg-blue-50 hover:border-blue-400"
                data-testid="button-download"
              >
                <Download className="h-4 w-4 mr-2" />
                Download
              </Button>
            </div>
          </div>
          
          {/* Collapsible Trigger */}
          <Collapsible open={isMetadataOpen} onOpenChange={setIsMetadataOpen}>
            <CollapsibleTrigger asChild>
              <Button 
                variant="ghost" 
                size="sm" 
                className="w-full justify-center text-blue-700 hover:bg-blue-100"
              >
                <div className="flex items-center gap-2">
                  <FaInfo className="h-4 w-4" />
                  <span className="font-medium">{isMetadataOpen ? 'Hide' : 'Show'} File Details</span>
                  {isMetadataOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </div>
              </Button>
            </CollapsibleTrigger>
            
            <CollapsibleContent className="space-y-4 pt-4">
              <Separator className="bg-blue-200" />
              
              {/* Metadata Cards - Now Collapsible */}
              <div className="grid grid-cols-1 gap-4">
                {/* Conditionally render metadata cards or just AI Analysis */}
                {!aiAnalysis ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* File Information */}
                    <Card className="border-blue-200 bg-white/70 backdrop-blur">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base font-bold text-blue-800 flex items-center">
                      <div className="h-6 w-6 rounded bg-blue-100 flex items-center justify-center mr-2">
                        <File className="h-3 w-3 text-blue-600" />
                      </div>
                      File Information
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    {itemData.number && (
                      <div className="flex justify-between">
                        <span className="font-medium text-blue-700">Number:</span>
                        <span className="text-blue-600">{itemData.number}</span>
                      </div>
                    )}
                    {itemData.name && (
                      <div className="flex justify-between">
                        <span className="font-medium text-blue-700">Name:</span>
                        <span className="text-blue-600">{itemData.name}</span>
                      </div>
                    )}
                    {itemData.format && (
                      <div className="flex justify-between">
                        <span className="font-medium text-blue-700">Format:</span>
                        <span className="text-blue-600">{itemData.format}</span>
                      </div>
                    )}
                    {itemData.storageMethod && (
                      <div className="flex justify-between">
                        <span className="font-medium text-blue-700">Storage:</span>
                        <span className="text-blue-600">{itemData.storageMethod.name || itemData.storageMethod}</span>
                      </div>
                    )}
                  </CardContent>
                    </Card>

                    {/* File Details */}
                    <Card className="border-orange-200 bg-white/70 backdrop-blur">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base font-bold text-blue-800 flex items-center">
                      <div className="h-6 w-6 rounded bg-orange-100 flex items-center justify-center mr-2">
                        <FaClock className="h-3 w-3 text-orange-600" />
                      </div>
                      File Details
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    {itemData.category && (
                      <div className="flex justify-between">
                        <span className="font-medium text-blue-700">Category:</span>
                        <span className="text-blue-600">{itemData.category.name || itemData.category}</span>
                      </div>
                    )}
                    {itemData.author && (
                      <div className="flex justify-between">
                        <span className="font-medium text-blue-700">Author:</span>
                        <span className="text-blue-600">{itemData.author.fullName || itemData.author}</span>
                      </div>
                    )}
                    {itemData.creationDateTime && (
                      <div className="flex justify-between">
                        <span className="font-medium text-blue-700">Created:</span>
                        <span className="text-blue-600">{new Date(itemData.creationDateTime).toLocaleDateString()}</span>
                      </div>
                    )}
                    {itemData.lastModifiedDateTime && (
                      <div className="flex justify-between">
                        <span className="font-medium text-blue-700">Modified:</span>
                        <span className="text-blue-600">{new Date(itemData.lastModifiedDateTime).toLocaleDateString()}</span>
                      </div>
                    )}
                  </CardContent>
                    </Card>
                  </div>
                ) : null}

                {/* AI Analysis Panel - Full width when showing analysis */}
                <Card className="border-purple-200 bg-white/70 backdrop-blur">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base font-bold text-blue-800 flex items-center justify-between">
                      <div className="flex items-center">
                        <div className="h-6 w-6 rounded bg-purple-100 flex items-center justify-center mr-2">
                          <Brain className="h-3 w-3 text-purple-600" />
                        </div>
                        AI Analysis
                      </div>
                      <div className="flex gap-2">
                        {aiAnalysis && (
                          <Button
                            onClick={resetAnalysis}
                            size="sm"
                            variant="outline"
                            className="border-purple-300 text-purple-700 hover:bg-purple-50"
                            data-testid="button-reset-analysis"
                          >
                            <RotateCcw className="h-3 w-3 mr-2" />
                            Reset
                          </Button>
                        )}
                        <Button
                          onClick={analyzeDocument}
                          disabled={isAnalyzing || !pdfData}
                          size="sm"
                          className="bg-purple-600 hover:bg-purple-700 text-white"
                          data-testid="button-analyze-pdf"
                        >
                          {isAnalyzing ? (
                            <div className="flex items-center">
                              <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-white mr-2"></div>
                              Analyzing...
                            </div>
                          ) : (
                            <div className="flex items-center">
                              <Sparkles className="h-3 w-3 mr-2" />
                              {aiAnalysis ? 'Re-analyze' : 'Analyze'}
                            </div>
                          )}
                        </Button>
                      </div>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    {analysisError && (
                      <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                        <p className="text-red-700 text-xs">{analysisError}</p>
                      </div>
                    )}
                    
                    {!aiAnalysis && !analysisError && !isAnalyzing && (
                      <div className="text-center py-4">
                        <Brain className="h-8 w-8 mx-auto text-purple-400 mb-2" />
                        <p className="text-purple-600 font-medium">Click "Analyze" to get AI insights</p>
                        <p className="text-xs text-gray-500 mt-1">Document summary, key insights & action items</p>
                      </div>
                    )}
                    
                    {aiAnalysis && (
                      <div className="space-y-4">
                        {/* Document Type */}
                        <div>
                          <div className="flex items-center mb-2">
                            <FileText className="h-3 w-3 text-purple-600 mr-1" />
                            <span className="font-medium text-purple-700 text-xs">Document Type</span>
                          </div>
                          <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-300 text-xs">
                            {aiAnalysis.documentType}
                          </Badge>
                        </div>

                        {/* Summary */}
                        <div>
                          <div className="flex items-center mb-2">
                            <File className="h-3 w-3 text-blue-600 mr-1" />
                            <span className="font-medium text-blue-700 text-xs">Summary</span>
                          </div>
                          <p className="text-blue-600 text-xs leading-relaxed">{aiAnalysis.summary}</p>
                        </div>

                        {/* Key Insights */}
                        {aiAnalysis.keyInsights && aiAnalysis.keyInsights.length > 0 && (
                          <div>
                            <div className="flex items-center mb-2">
                              <Lightbulb className="h-3 w-3 text-yellow-600 mr-1" />
                              <span className="font-medium text-yellow-700 text-xs">Key Insights</span>
                            </div>
                            <ul className="space-y-1">
                              {aiAnalysis.keyInsights.slice(0, 3).map((insight, index) => (
                                <li key={index} className="text-xs text-yellow-600 flex items-start">
                                  <span className="inline-block w-1 h-1 bg-yellow-400 rounded-full mt-2 mr-2 flex-shrink-0"></span>
                                  <span className="leading-relaxed">{insight}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {/* Action Items */}
                        {aiAnalysis.actionItems && aiAnalysis.actionItems.length > 0 && (
                          <div>
                            <div className="flex items-center mb-2">
                              <CheckCircle className="h-3 w-3 text-green-600 mr-1" />
                              <span className="font-medium text-green-700 text-xs">Action Items</span>
                            </div>
                            <ul className="space-y-1">
                              {aiAnalysis.actionItems.slice(0, 3).map((item, index) => (
                                <li key={index} className="text-xs text-green-600 flex items-start">
                                  <CheckCircle className="h-2 w-2 mt-1 mr-2 flex-shrink-0" />
                                  <span className="leading-relaxed">{item}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {/* Confidence Score */}
                        <div className="pt-2 border-t border-purple-100">
                          <div className="flex justify-between items-center">
                            <span className="text-xs font-medium text-purple-700">Analysis Confidence:</span>
                            <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-300 text-xs">
                              {Math.round((aiAnalysis.confidence || 0) * 100)}%
                            </Badge>
                          </div>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </CollapsibleContent>
          </Collapsible>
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
                    width={Math.min(1200, window.innerWidth * 0.95)}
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