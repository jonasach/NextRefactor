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
import { CADViewer } from '@/components/cad-viewer';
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

// File type detection
interface FileTypeInfo {
  type: 'pdf' | 'docx' | 'xlsx' | 'cad' | 'image' | 'text' | 'unknown';
  category: string;
  canPreview: boolean;
  previewType: 'pdf' | 'iframe' | 'image' | 'download' | 'cad' | 'none';
}

// Set up PDF.js worker - using local copy to avoid CDN issues
pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.js';

interface FileOutputProps {
  fileGuid?: string;
}

export function FileOutput({ fileGuid }: FileOutputProps = {}) {
  const [fileData, setFileData] = useState<Blob | null>(null);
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

  // Determine file type from file data
  const getFileTypeInfo = (fileData: any): FileTypeInfo => {
    const format = fileData?.format?.toLowerCase() || '';
    const name = fileData?.name?.toLowerCase() || '';
    
    if (format === 'pdf' || name.endsWith('.pdf')) {
      return { type: 'pdf', category: 'Document', canPreview: true, previewType: 'pdf' };
    } else if (format === 'docx' || name.endsWith('.docx') || name.endsWith('.doc')) {
      return { type: 'docx', category: 'Word Document', canPreview: false, previewType: 'download' };
    } else if (format === 'xlsx' || name.endsWith('.xlsx') || name.endsWith('.xls')) {
      return { type: 'xlsx', category: 'Excel Spreadsheet', canPreview: false, previewType: 'download' };
    } else if (name.endsWith('.step') || name.endsWith('.stp') || name.endsWith('.iges') || name.endsWith('.igs')) {
      return { type: 'cad', category: 'CAD File', canPreview: true, previewType: 'cad' };
    } else if (name.endsWith('.dwg')) {
      return { type: 'cad', category: 'CAD File', canPreview: false, previewType: 'download' };
    } else if (name.match(/\.(jpg|jpeg|png|gif|bmp|tiff)$/)) {
      return { type: 'image', category: 'Image', canPreview: true, previewType: 'image' };
    } else if (name.match(/\.(txt|csv|log)$/)) {
      return { type: 'text', category: 'Text File', canPreview: true, previewType: 'iframe' };
    } else {
      return { type: 'unknown', category: 'File', canPreview: false, previewType: 'download' };
    }
  };
  
  const fileTypeInfo = itemData ? getFileTypeInfo(itemData) : { type: 'unknown', category: 'File', canPreview: false, previewType: 'download' } as FileTypeInfo;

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
        // Determine MIME type based on file format
        let mimeType = 'application/octet-stream';
        if (itemData?.format) {
          const format = itemData.format.toLowerCase();
          if (format === 'pdf') mimeType = 'application/pdf';
          else if (format === 'docx') mimeType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
          else if (format === 'xlsx') mimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
          else if (format === 'jpg' || format === 'jpeg') mimeType = 'image/jpeg';
          else if (format === 'png') mimeType = 'image/png';
          else if (format === 'txt') mimeType = 'text/plain';
        }
        const blob = new Blob([arrayBuffer], { type: mimeType });
        setFileData(blob);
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
    if (fileData && itemData) {
      const url = URL.createObjectURL(fileData);
      const link = document.createElement('a');
      link.href = url;
      link.download = itemData.name || `file-${activeFileGuid}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }
  };

  // File viewer component based on file type
  const renderFileViewer = () => {
    if (!fileData || !itemData) return null;

    const fileUrl = URL.createObjectURL(fileData);

    switch (fileTypeInfo.previewType) {
      case 'pdf':
        return (
          <ScrollArea className="h-full">
            <div className="p-4">
              <Document
                file={fileData}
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
        );
      
      case 'image':
        return (
          <div className="flex-1 flex justify-center items-center bg-gray-100 p-4">
            <img 
              src={fileUrl} 
              alt={itemData.name}
              className="max-w-full max-h-full object-contain shadow-lg"
            />
          </div>
        );
      
      case 'iframe':
        return (
          <div className="flex-1 bg-gray-100 p-4">
            <div className="w-full h-full bg-white shadow-lg rounded">
              <iframe
                src={fileUrl}
                className="w-full h-full border-none rounded"
                title={itemData.name}
              />
            </div>
          </div>
        );
      
      case 'cad':
        return (
          <CADViewer 
            fileData={fileData}
            fileName={itemData.name}
            onDownload={handleDownload}
          />
        );
      
      case 'download':
        const getFileIcon = () => {
          switch (fileTypeInfo.type) {
            case 'docx': return '📄';
            case 'xlsx': return '📊';
            case 'cad': return '⚙️';
            default: return '📁';
          }
        };

        const getFileDescription = () => {
          switch (fileTypeInfo.type) {
            case 'docx': return 'Microsoft Word document that can be opened with Word, Google Docs, or other compatible applications.';
            case 'xlsx': return 'Microsoft Excel spreadsheet that can be opened with Excel, Google Sheets, or other compatible applications.';
            case 'cad': return 'CAD file that requires specialized engineering software to view.';
            default: return 'This file type requires specialized software to view.';
          }
        };

        return (
          <div className="flex-1 flex justify-center items-center bg-gray-100 p-4">
            <Card className="w-full max-w-lg">
              <CardContent className="pt-6">
                <div className="text-center space-y-6">
                  <div className="text-6xl mb-4">{getFileIcon()}</div>
                  <div>
                    <h3 className="text-xl font-semibold mb-2">{fileTypeInfo.category}</h3>
                    <p className="text-sm font-medium text-muted-foreground mb-3">
                      {itemData.name}
                    </p>
                    <p className="text-sm text-muted-foreground mb-6 leading-relaxed">
                      {getFileDescription()}
                    </p>
                    <Button onClick={handleDownload} className="w-full" size="lg">
                      <Download className="h-5 w-5 mr-2" />
                      Download & Open File
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        );
      
      default:
        return (
          <div className="flex-1 flex justify-center items-center bg-gray-100 p-4">
            <Card className="w-full max-w-md">
              <CardContent className="pt-6">
                <div className="text-center space-y-4">
                  <FileText className="h-16 w-16 mx-auto text-muted-foreground" />
                  <div>
                    <h3 className="text-lg font-semibold">Preview Not Available</h3>
                    <p className="text-sm text-muted-foreground mb-4">
                      This file type cannot be previewed in the browser.
                    </p>
                    <Button onClick={handleDownload}>
                      <Download className="h-4 w-4 mr-2" />
                      Download File
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        );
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
                disabled={!fileData}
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
                          disabled={isAnalyzing || !fileData}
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
        {fileData ? (
          renderFileViewer()
        ) : (
          <div className="flex items-center justify-center h-full bg-muted/50">
            <div className="text-center p-8">
              <FileText className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No content available</h3>
              <p className="text-sm text-muted-foreground">File content could not be loaded</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}