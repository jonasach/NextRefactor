import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Download, FileText, Info, Settings, Code, Loader2 } from 'lucide-react';
// Professional CAD file information viewer - shows real file data

interface CADViewerProps {
  fileData: Blob;
  fileName: string;
  onDownload: () => void;
}

export function CADViewer({ fileData, fileName, onDownload }: CADViewerProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fileSize, setFileSize] = useState<string>('');
  const [fileAnalysis, setFileAnalysis] = useState<any>(null);
  const [fileContent, setFileContent] = useState<string>('');

  useEffect(() => {
    analyzeFile();
  }, []);

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const analyzeFile = async () => {
    try {
      setIsLoading(true);
      
      const size = formatFileSize(fileData.size);
      setFileSize(size);

      // Read file content
      const arrayBuffer = await fileData.arrayBuffer();
      const textContent = new TextDecoder().decode(arrayBuffer.slice(0, 4096)); // Read first 4KB
      setFileContent(textContent);
      
      // Analyze the STEP file content
      const analysis = analyzeSTEPFile(textContent);
      setFileAnalysis(analysis);
      
      setIsLoading(false);

    } catch (err) {
      console.error('File analysis error:', err);
      setError(err instanceof Error ? err.message : 'Failed to analyze CAD file');
      setIsLoading(false);
    }
  };

  
  // Analyze STEP file content to extract meaningful information
  const analyzeSTEPFile = (content: string) => {
    const analysis = {
      hasHoles: false,
      hasCylinders: false,
      hasCircles: false,
      entities: [] as string[],
      units: '',
      application: ''
    };
    
    // Look for common STEP entities
    if (content.includes('CYLINDRICAL_SURFACE') || content.includes('CYLINDER')) {
      analysis.hasCylinders = true;
    }
    
    if (content.includes('CIRCLE') || content.includes('CIRCULAR')) {
      analysis.hasCircles = true;
    }
    
    if (content.includes('HOLE') || content.includes('CYLINDRICAL_SURFACE')) {
      analysis.hasHoles = true;
    }
    
    // Extract application info
    const appMatch = content.match(/FILE_NAME.*?'([^']*)',/);
    if (appMatch) {
      analysis.application = appMatch[1];
    }
    
    // Extract units
    const unitMatch = content.match(/\(LENGTH_UNIT\(\)\)\s*NAMED_UNIT\(\*\)\s*SI_UNIT\(.M.,([^)]*)\)/);
    if (unitMatch) {
      analysis.units = unitMatch[1];
    }
    
    return analysis;
  };








  if (error) {
    return (
      <div className="flex-1 flex justify-center items-center bg-gray-100 p-4">
        <Card className="w-full max-w-lg">
          <CardContent className="pt-6">
            <div className="text-center space-y-6">
              <div className="text-6xl mb-4">⚙️</div>
              <div>
                <h3 className="text-xl font-semibold mb-2">CAD File Preview Error</h3>
                <p className="text-sm font-medium text-muted-foreground mb-3">
                  {fileName}
                </p>
                <p className="text-sm text-red-600 mb-6 leading-relaxed">
                  {error}
                </p>
                <Button onClick={onDownload} className="w-full" size="lg">
                  <Download className="h-5 w-5 mr-2" />
                  Download CAD File
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-gray-100">
      {/* Controls Bar */}
      <div className="bg-white border-b p-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h3 className="font-semibold text-gray-800">CAD File Analyzer</h3>
          <span className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded">
            File Analysis
          </span>
          <span className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded">
            {fileSize}
          </span>
          {isLoading && (
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading... {loadProgress}%
            </div>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={onDownload} size="sm">
            <Download className="h-4 w-4 mr-2" />
            Download
          </Button>
        </div>
      </div>

      {/* File Content Display */}
      <div className="flex-1 p-6 space-y-6">
        {isLoading ? (
          <div className="flex items-center justify-center h-64">
            <div className="text-center space-y-4">
              <Loader2 className="h-8 w-8 animate-spin mx-auto text-blue-600" />
              <p className="text-gray-600">Analyzing CAD file...</p>
            </div>
          </div>
        ) : (
          <>
            {/* File Properties Card */}
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center gap-3 mb-4">
                  <Info className="h-5 w-5 text-blue-600" />
                  <h4 className="font-semibold">File Properties</h4>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <span className="text-sm text-gray-500">File Name</span>
                    <p className="font-medium">{fileName}</p>
                  </div>
                  <div>
                    <span className="text-sm text-gray-500">File Size</span>
                    <p className="font-medium">{fileSize}</p>
                  </div>
                  <div>
                    <span className="text-sm text-gray-500">File Type</span>
                    <p className="font-medium">{fileName.split('.').pop()?.toUpperCase()} CAD File</p>
                  </div>
                  <div>
                    <span className="text-sm text-gray-500">Format</span>
                    <p className="font-medium">
                      {fileName.toLowerCase().includes('.step') || fileName.toLowerCase().includes('.stp') 
                        ? 'STEP (Standard for Exchange of Product Data)'
                        : fileName.toLowerCase().includes('.igs') || fileName.toLowerCase().includes('.iges')
                        ? 'IGES (Initial Graphics Exchange Specification)'
                        : 'CAD Exchange Format'
                      }
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Content Analysis */}
            {fileAnalysis && (
              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center gap-3 mb-4">
                    <Settings className="h-5 w-5 text-green-600" />
                    <h4 className="font-semibold">Content Analysis</h4>
                  </div>
                  
                  {fileAnalysis.application && (
                    <div className="mb-4">
                      <span className="text-sm text-gray-500">Created with</span>
                      <p className="font-medium">{fileAnalysis.application}</p>
                    </div>
                  )}
                  
                  {fileAnalysis.units && (
                    <div className="mb-4">
                      <span className="text-sm text-gray-500">Units</span>
                      <p className="font-medium">{fileAnalysis.units}</p>
                    </div>
                  )}
                  
                  <div className="mb-4">
                    <span className="text-sm text-gray-500">Detected Features</span>
                    <div className="flex flex-wrap gap-2 mt-2">
                      {fileAnalysis.hasCylinders && (
                        <span className="bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-sm">
                          Cylindrical Surfaces
                        </span>
                      )}
                      {fileAnalysis.hasCircles && (
                        <span className="bg-green-100 text-green-800 px-3 py-1 rounded-full text-sm">
                          Circular Features
                        </span>
                      )}
                      {fileAnalysis.hasHoles && (
                        <span className="bg-purple-100 text-purple-800 px-3 py-1 rounded-full text-sm">
                          Holes/Voids
                        </span>
                      )}
                      {!fileAnalysis.hasCylinders && !fileAnalysis.hasCircles && !fileAnalysis.hasHoles && (
                        <span className="bg-gray-100 text-gray-600 px-3 py-1 rounded-full text-sm">
                          Basic Geometry
                        </span>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* File Content Preview */}
            {fileContent && (
              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center gap-3 mb-4">
                    <Code className="h-5 w-5 text-orange-600" />
                    <h4 className="font-semibold">File Content Preview</h4>
                    <span className="text-sm text-gray-500">(First 500 characters)</span>
                  </div>
                  <div className="bg-gray-100 rounded-lg p-4 font-mono text-sm overflow-auto max-h-48">
                    <pre className="whitespace-pre-wrap text-gray-700">
                      {fileContent.slice(0, 500)}
                      {fileContent.length > 500 && '...'}
                    </pre>
                  </div>
                </CardContent>
              </Card>
            )}
          </>
        )}
      </div>

    </div>
  );
}