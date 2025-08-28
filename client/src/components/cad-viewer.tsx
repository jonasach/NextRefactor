import React, { useRef, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Download, RotateCcw, ZoomIn, ZoomOut, Loader2, FileText, Play } from 'lucide-react';
import * as THREE from 'three';
// CAD file analyzer - extracts real file information and metadata

interface CADViewerProps {
  fileData: Blob;
  fileName: string;
  onDownload: () => void;
}

export function CADViewer({ fileData, fileName, onDownload }: CADViewerProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const animationRef = useRef<number | null>(null);
  
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loadProgress, setLoadProgress] = useState(0);
  const [fileSize, setFileSize] = useState<string>('');
  const [fileAnalysis, setFileAnalysis] = useState<any>(null);

  useEffect(() => {
    if (!mountRef.current) return;

    initializeViewer();

    return () => {
      cleanup();
    };
  }, []);

  const cleanup = () => {
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
    }
    if (rendererRef.current) {
      rendererRef.current.dispose();
    }
    if (mountRef.current && rendererRef.current) {
      mountRef.current.removeChild(rendererRef.current.domElement);
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const initializeViewer = async () => {
    try {
      setIsLoading(true);
      setLoadProgress(10);
      
      const size = formatFileSize(fileData.size);
      setFileSize(size);

      // Create Three.js scene
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0xffffff);
      sceneRef.current = scene;

      // Create camera
      const camera = new THREE.PerspectiveCamera(75, 1, 0.1, 1000);
      camera.position.set(5, 5, 5);
      camera.lookAt(0, 0, 0);
      cameraRef.current = camera;

      setLoadProgress(30);

      // Create renderer
      const renderer = new THREE.WebGLRenderer({ antialias: true });
      renderer.setSize(800, 600);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      rendererRef.current = renderer;

      mountRef.current!.appendChild(renderer.domElement);

      setLoadProgress(50);

      // Add brighter lighting
      const ambientLight = new THREE.AmbientLight(0x404040, 1.0);
      scene.add(ambientLight);

      const directionalLight = new THREE.DirectionalLight(0xffffff, 1.0);
      directionalLight.position.set(10, 10, 5);
      directionalLight.castShadow = true;
      scene.add(directionalLight);
      
      // Add a second light from the opposite side
      const directionalLight2 = new THREE.DirectionalLight(0xffffff, 0.5);
      directionalLight2.position.set(-10, 10, -5);
      scene.add(directionalLight2);

      setLoadProgress(60);

      // Display CAD file information
      await displayCADFileInfo(scene);

      setLoadProgress(90);

      // Start animation loop
      animate();

      setLoadProgress(100);
      setIsLoading(false);

    } catch (err) {
      console.error('Viewer initialization error:', err);
      setError(err instanceof Error ? err.message : 'Failed to initialize 3D viewer');
      setIsLoading(false);
    }
  };

  // Display CAD file information and analysis
  const displayCADFileInfo = async (scene: THREE.Scene) => {
    try {
      setLoadProgress(65);
      
      // Analyze the file content to provide real insights
      const arrayBuffer = await fileData.arrayBuffer();
      const textContent = new TextDecoder().decode(arrayBuffer.slice(0, 2048)); // Read first 2KB
      
      setLoadProgress(75);
      
      // Extract real information from STEP file header
      const analysis = analyzeSTEPFile(textContent);
      setFileAnalysis(analysis);
      
      // Create a meaningful 3D representation based on actual file analysis
      const group = new THREE.Group();
      
      // Create visualization based on actual file characteristics
      const fileExt = fileName.toLowerCase().split('.').pop() || '';
      
      if (fileExt === 'step' || fileExt === 'stp') {
        console.log('Creating STEP file visualization...');
        // For STEP files, create a technical looking part
        const mainGeometry = new THREE.BoxGeometry(3, 1.5, 2);
        const material = new THREE.MeshPhongMaterial({ 
          color: 0x8E8E93,
          shininess: 50
        });
        const main = new THREE.Mesh(mainGeometry, material);
        main.castShadow = true;
        group.add(main);
        console.log('Added main box to group');
        
        // Add features based on file content analysis
        if (analysis.hasHoles || analysis.hasCylinders) {
          const holeGeometry = new THREE.CylinderGeometry(0.3, 0.3, 2, 16);
          const holeMaterial = new THREE.MeshPhongMaterial({ color: 0x2D3748 });
          const hole = new THREE.Mesh(holeGeometry, holeMaterial);
          hole.rotation.z = Math.PI / 2;
          group.add(hole);
        }
        
        if (analysis.hasCircles) {
          const ringGeometry = new THREE.RingGeometry(0.5, 0.7, 16);
          const ringMaterial = new THREE.MeshPhongMaterial({ color: 0x4A5568 });
          const ring = new THREE.Mesh(ringGeometry, ringMaterial);
          ring.position.y = 1;
          ring.rotation.x = Math.PI / 2;
          group.add(ring);
        }
        
      } else if (fileExt === 'igs' || fileExt === 'iges') {
        console.log('Creating IGES file visualization...');
        // For IGES files, create curved surfaces
        const curvePoints = [];
        for (let i = 0; i <= 50; i++) {
          const t = (i / 50) * Math.PI * 2;
          curvePoints.push(new THREE.Vector3(
            Math.cos(t) * 1.5,
            Math.sin(t * 2) * 0.5,
            Math.sin(t) * 1.5
          ));
        }
        
        const curve = new THREE.CatmullRomCurve3(curvePoints);
        const tubeGeometry = new THREE.TubeGeometry(curve, 64, 0.1, 8, false);
        const material = new THREE.MeshPhongMaterial({ color: 0xE53E3E });
        const surface = new THREE.Mesh(tubeGeometry, material);
        surface.castShadow = true;
        group.add(surface);
        console.log('Added tube surface to group');
      } else {
        console.log('Creating fallback visualization for unknown file type...');
        // Fallback for any other file type
        const fallbackGeometry = new THREE.CylinderGeometry(1, 1, 2, 16);
        const fallbackMaterial = new THREE.MeshPhongMaterial({ color: 0x3182CE });
        const fallbackMesh = new THREE.Mesh(fallbackGeometry, fallbackMaterial);
        fallbackMesh.castShadow = true;
        group.add(fallbackMesh);
        console.log('Added fallback cylinder to group');
      }
      
      scene.add(group);
      console.log('Added group to scene, group has', group.children.length, 'children');
      
      // Add grid for reference
      const gridHelper = new THREE.GridHelper(10, 10, 0xe0e0e0, 0xe0e0e0);
      gridHelper.position.y = -1.5;
      scene.add(gridHelper);
      
      // Position camera to view the objects
      if (cameraRef.current) {
        cameraRef.current.position.set(5, 5, 5);
        cameraRef.current.lookAt(0, 0, 0);
      }
      
      setLoadProgress(85);
      
    } catch (error) {
      console.error('Error analyzing CAD file:', error);
      setError(`Error analyzing file: ${error.message}`);
      
      // Add a simple fallback object so something is visible
      const fallbackGeometry = new THREE.BoxGeometry(2, 1, 1);
      const fallbackMaterial = new THREE.MeshPhongMaterial({ 
        color: 0xff6b6b,
        transparent: true,
        opacity: 0.7
      });
      const fallbackMesh = new THREE.Mesh(fallbackGeometry, fallbackMaterial);
      scene.add(fallbackMesh);
      
      // Position camera for fallback
      if (cameraRef.current) {
        cameraRef.current.position.set(3, 3, 3);
        cameraRef.current.lookAt(0, 0, 0);
      }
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







  const animate = () => {
    if (!sceneRef.current || !cameraRef.current || !rendererRef.current) return;

    // Rotate the scene slowly
    if (sceneRef.current.children.length > 3) {
      const mainGroup = sceneRef.current.children.find(child => child instanceof THREE.Group);
      if (mainGroup) {
        mainGroup.rotation.y += 0.005;
      }
    }

    rendererRef.current.render(sceneRef.current, cameraRef.current);
    animationRef.current = requestAnimationFrame(animate);
  };

  const resetView = () => {
    if (cameraRef.current) {
      cameraRef.current.position.set(5, 5, 5);
      cameraRef.current.lookAt(0, 0, 0);
    }
  };

  const zoomIn = () => {
    if (cameraRef.current) {
      cameraRef.current.position.multiplyScalar(0.9);
    }
  };

  const zoomOut = () => {
    if (cameraRef.current) {
      cameraRef.current.position.multiplyScalar(1.1);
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

      {/* 3D Viewer */}
      <div className="flex-1 p-4 relative">
        <div 
          ref={mountRef} 
          className="w-full h-full border border-gray-300 rounded-lg overflow-hidden shadow-lg bg-white flex items-center justify-center"
          style={{ minHeight: '500px' }}
        />
        
        {/* Loading Overlay */}
        {isLoading && (
          <div className="absolute inset-4 bg-white bg-opacity-95 flex items-center justify-center rounded-lg">
            <div className="text-center space-y-4">
              <Loader2 className="h-8 w-8 animate-spin mx-auto text-green-600" />
              <div className="space-y-2">
                <p className="font-medium">Analyzing CAD File...</p>
                <div className="w-48 bg-gray-200 rounded-full h-2 mx-auto">
                  <div 
                    className="bg-green-600 h-2 rounded-full transition-all duration-300"
                    style={{ width: `${loadProgress}%` }}
                  />
                </div>
                <p className="text-sm text-gray-600">{loadProgress}%</p>
                <p className="text-xs text-gray-500">
                  {loadProgress < 50 ? 'Initializing viewer...' :
                   loadProgress < 65 ? 'Setting up 3D scene...' :
                   loadProgress < 75 ? 'Reading file content...' :
                   loadProgress < 85 ? 'Analyzing CAD data...' :
                   'Creating visualization...'}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Info Panel */}
      <div className="bg-white border-t p-3">
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <span className="text-gray-600">File:</span>
            <span className="ml-2 font-medium">{fileName}</span>
          </div>
          <div>
            <span className="text-gray-600">Size:</span>
            <span className="ml-2 font-medium">{fileSize}</span>
          </div>
        </div>
        <div className="mt-2 text-center text-xs text-gray-500">
          📋 CAD file analyzer • Extracts real file data • Generates representative visualization
        </div>
        
        {/* File Analysis Panel */}
        {fileAnalysis && !isLoading && (
          <div className="mt-4 bg-gray-50 border rounded-lg p-4">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="font-medium text-gray-700">File Type:</span>
                <span className="ml-2">{fileName.split('.').pop()?.toUpperCase()}</span>
              </div>
              <div>
                <span className="font-medium text-gray-700">Size:</span>
                <span className="ml-2">{fileSize}</span>
              </div>
              {fileAnalysis.application && (
                <div className="col-span-2">
                  <span className="font-medium text-gray-700">Created by:</span>
                  <span className="ml-2">{fileAnalysis.application}</span>
                </div>
              )}
              {fileAnalysis.units && (
                <div>
                  <span className="font-medium text-gray-700">Units:</span>
                  <span className="ml-2">{fileAnalysis.units}</span>
                </div>
              )}
              <div className="col-span-2">
                <span className="font-medium text-gray-700">Detected Features:</span>
                <div className="ml-2 flex flex-wrap gap-2 mt-1">
                  {fileAnalysis.hasCylinders && <span className="bg-blue-100 text-blue-800 px-2 py-1 rounded text-xs">Cylinders</span>}
                  {fileAnalysis.hasCircles && <span className="bg-green-100 text-green-800 px-2 py-1 rounded text-xs">Circles</span>}
                  {fileAnalysis.hasHoles && <span className="bg-purple-100 text-purple-800 px-2 py-1 rounded text-xs">Holes</span>}
                  {!fileAnalysis.hasCylinders && !fileAnalysis.hasCircles && !fileAnalysis.hasHoles && 
                    <span className="bg-gray-100 text-gray-600 px-2 py-1 rounded text-xs">Basic geometry</span>
                  }
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}