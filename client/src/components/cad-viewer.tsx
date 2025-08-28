import React, { useRef, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Download, RotateCcw, ZoomIn, ZoomOut, Loader2, Maximize, Grid } from 'lucide-react';

interface CADViewerProps {
  fileData: Blob;
  fileName: string;
  onDownload: () => void;
}

export function CADViewer({ fileData, fileName, onDownload }: CADViewerProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<any>(null);
  
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loadProgress, setLoadProgress] = useState(0);

  useEffect(() => {
    if (!mountRef.current) return;

    initializeViewer();

    return () => {
      if (viewerRef.current) {
        try {
          // Clean up the viewer if possible
          if (typeof viewerRef.current.Clear === 'function') {
            viewerRef.current.Clear();
          }
        } catch (error) {
          console.log('Cleanup error (ignored):', error);
        }
      }
    };
  }, []);

  const initializeViewer = async () => {
    try {
      setIsLoading(true);
      setLoadProgress(10);

      // Import the Online 3D Viewer library
      const OV = await import('online-3d-viewer');
      setLoadProgress(25);

      // Initialize the embedded viewer with proper parameters
      const parentDiv = mountRef.current!;
      
      const viewer = new OV.EmbeddedViewer(parentDiv, {
        camera: new OV.Camera(
          new OV.Coord3D(-2.0, 2.0, 3.0),
          new OV.Coord3D(0.0, 0.0, 0.0),
          new OV.Coord3D(0.0, 1.0, 0.0),
          45.0
        ),
        backgroundColor: new OV.RGBAColor(245, 245, 245, 255),
        defaultColor: new OV.RGBColor(200, 200, 200),
        edgeSettings: new OV.EdgeSettings(false, new OV.RGBColor(0, 0, 0), 1)
      });

      viewerRef.current = viewer;
      setLoadProgress(50);

      // Load the CAD file
      await loadCADFile();

    } catch (err) {
      console.error('Viewer initialization error:', err);
      setError(err instanceof Error ? err.message : 'Failed to initialize 3D viewer');
      setIsLoading(false);
    }
  };

  const loadCADFile = async () => {
    try {
      if (!viewerRef.current) return;

      setLoadProgress(60);

      // Convert blob to array buffer and create a file
      const arrayBuffer = await fileData.arrayBuffer();
      const file = new File([arrayBuffer], fileName, { type: 'application/octet-stream' });
      
      setLoadProgress(70);

      // Create a temporary URL for the file
      const fileUrl = URL.createObjectURL(file);
      
      setLoadProgress(80);

      // Load model from the URL with timeout
      const success = await new Promise((resolve) => {
        // Set a timeout to prevent hanging
        const timeout = setTimeout(() => {
          console.log('CAD loading timeout');
          resolve(false);
        }, 10000); // 10 second timeout

        try {
          console.log('Starting to load CAD file:', fileName, 'Size:', arrayBuffer.byteLength);
          
          viewerRef.current.LoadModelFromUrlList([fileUrl], {
            onSuccess: () => {
              console.log('CAD file loaded successfully');
              clearTimeout(timeout);
              setLoadProgress(95);
              setTimeout(() => {
                setLoadProgress(100);
                setIsLoading(false);
                resolve(true);
              }, 100);
            },
            onError: (error: any) => {
              console.error('Online 3D Viewer onError:', error);
              clearTimeout(timeout);
              resolve(false);
            },
            // Note: onProgress may not be available in all versions
            ...(typeof {} === 'object' && {
              onProgress: (phase: string, percentage: number) => {
                console.log('Loading progress:', phase, percentage + '%');
                const adjustedProgress = 80 + (percentage * 0.15);
                setLoadProgress(Math.min(95, adjustedProgress));
              }
            })
          });
        } catch (error) {
          console.error('LoadModelFromUrlList exception:', error);
          clearTimeout(timeout);
          resolve(false);
        }
      });

      // Clean up the temporary URL
      URL.revokeObjectURL(fileUrl);

      if (!success) {
        throw new Error('Failed to load CAD file - this file format may not be supported by the 3D viewer');
      }

    } catch (err) {
      console.error('CAD loading error:', err);
      setError(err instanceof Error ? err.message : 'Failed to load CAD file');
      setIsLoading(false);
    }
  };

  const resetView = () => {
    if (viewerRef.current) {
      viewerRef.current.FitToWindow();
    }
  };

  const zoomIn = () => {
    if (viewerRef.current) {
      const camera = viewerRef.current.GetCamera();
      const distance = camera.eye.DistanceTo(camera.center);
      const direction = camera.center.Clone().Sub(camera.eye).Normalize();
      direction.MultiplyScalar(distance * 0.1);
      camera.eye.Add(direction);
      viewerRef.current.SetCamera(camera);
    }
  };

  const zoomOut = () => {
    if (viewerRef.current) {
      const camera = viewerRef.current.GetCamera();
      const distance = camera.eye.DistanceTo(camera.center);
      const direction = camera.eye.Clone().Sub(camera.center).Normalize();
      direction.MultiplyScalar(distance * 0.1);
      camera.eye.Add(direction);
      viewerRef.current.SetCamera(camera);
    }
  };

  const toggleWireframe = () => {
    if (viewerRef.current) {
      // This would require accessing the viewer's edge settings
      // Implementation depends on the viewer's API
    }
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
          <h3 className="font-semibold text-gray-800">Professional 3D CAD Viewer</h3>
          <span className="text-xs bg-green-100 text-green-800 px-2 py-1 rounded">
            Online3D
          </span>
          {isLoading && (
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading... {loadProgress}%
            </div>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={resetView} disabled={isLoading}>
            <RotateCcw className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={zoomIn} disabled={isLoading}>
            <ZoomIn className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={zoomOut} disabled={isLoading}>
            <ZoomOut className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={toggleWireframe} disabled={isLoading}>
            <Grid className="h-4 w-4" />
          </Button>
          <Button onClick={onDownload} size="sm">
            <Download className="h-4 w-4 mr-2" />
            Download
          </Button>
        </div>
      </div>

      {/* 3D Viewer */}
      <div className="flex-1 p-4 relative">
        <div 
          ref={mountRef} 
          className="w-full h-full border border-gray-300 rounded-lg overflow-hidden shadow-lg bg-white"
          style={{ minHeight: '500px' }}
        />
        
        {/* Loading Overlay */}
        {isLoading && (
          <div className="absolute inset-4 bg-white bg-opacity-95 flex items-center justify-center rounded-lg">
            <div className="text-center space-y-4">
              <Loader2 className="h-8 w-8 animate-spin mx-auto text-blue-600" />
              <div className="space-y-2">
                <p className="font-medium">Loading Professional 3D Model...</p>
                <div className="w-48 bg-gray-200 rounded-full h-2 mx-auto">
                  <div 
                    className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                    style={{ width: `${loadProgress}%` }}
                  />
                </div>
                <p className="text-sm text-gray-600">{loadProgress}%</p>
                <p className="text-xs text-gray-500">Supports STEP, IGES, STL, OBJ, GLTF and more</p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Instructions */}
      <div className="bg-white border-t p-3 text-center text-sm text-gray-600">
        <p>🖱️ Professional CAD viewer • Supports 20+ formats • Built-in controls for rotation, zoom, and more</p>
      </div>
    </div>
  );
}