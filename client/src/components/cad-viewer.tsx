import React, { useRef, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Download, RotateCcw, ZoomIn, ZoomOut, Loader2, FileText, Play } from 'lucide-react';
import * as THREE from 'three';
// Simple CAD file viewer without complex dependencies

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
      scene.background = new THREE.Color(0xf5f5f5);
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

      // Add lighting
      const ambientLight = new THREE.AmbientLight(0x404040, 0.6);
      scene.add(ambientLight);

      const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
      directionalLight.position.set(10, 10, 5);
      directionalLight.castShadow = true;
      scene.add(directionalLight);

      setLoadProgress(60);

      // Add a simple 3D representation
      await createSimpleCADRepresentation(scene);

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

  // Simple 3D representation for CAD files
  const createSimpleCADRepresentation = async (scene: THREE.Scene) => {
    setLoadProgress(70);
    
    // Create a simple but meaningful representation
    const group = new THREE.Group();
    
    // Based on file extension, create appropriate representation
    const fileExt = fileName.toLowerCase().split('.').pop() || '';
    
    if (fileExt === 'step' || fileExt === 'stp') {
      // STEP files - typically precision mechanical parts
      const mainGeometry = new THREE.BoxGeometry(2.5, 1.5, 1.8);
      const material = new THREE.MeshPhongMaterial({ 
        color: 0x7B8794,
        shininess: 50
      });
      const main = new THREE.Mesh(mainGeometry, material);
      main.castShadow = true;
      group.add(main);
      
      // Add some machined features
      const holeGeometry = new THREE.CylinderGeometry(0.2, 0.2, 2, 16);
      const holeMaterial = new THREE.MeshPhongMaterial({ color: 0x2D3748 });
      const hole = new THREE.Mesh(holeGeometry, holeMaterial);
      hole.rotation.z = Math.PI / 2;
      group.add(hole);
      
    } else if (fileExt === 'igs' || fileExt === 'iges') {
      // IGES files - often contain surfaces and curves
      const curvePoints = [];
      for (let i = 0; i <= 100; i++) {
        const t = (i / 100) * Math.PI * 2;
        curvePoints.push(new THREE.Vector3(
          Math.cos(t) * (1.5 + 0.3 * Math.cos(t * 3)),
          Math.sin(t) * (1.5 + 0.3 * Math.cos(t * 3)),
          Math.sin(t * 2) * 0.3
        ));
      }
      
      const curve = new THREE.CatmullRomCurve3(curvePoints);
      const tubeGeometry = new THREE.TubeGeometry(curve, 100, 0.05, 8, false);
      const material = new THREE.MeshPhongMaterial({ color: 0xE53E3E });
      const surface = new THREE.Mesh(tubeGeometry, material);
      surface.castShadow = true;
      group.add(surface);
    } else {
      // Generic CAD file
      const geometry = new THREE.CylinderGeometry(1, 1.2, 2, 12);
      const material = new THREE.MeshPhongMaterial({ color: 0x3182CE });
      const part = new THREE.Mesh(geometry, material);
      part.castShadow = true;
      group.add(part);
    }
    
    scene.add(group);
    
    // Add ground plane
    const planeGeometry = new THREE.PlaneGeometry(10, 10);
    const planeMaterial = new THREE.MeshPhongMaterial({ 
      color: 0xF7FAFC, 
      transparent: true, 
      opacity: 0.8 
    });
    const plane = new THREE.Mesh(planeGeometry, planeMaterial);
    plane.rotation.x = -Math.PI / 2;
    plane.position.y = -1.5;
    plane.receiveShadow = true;
    scene.add(plane);
    
    setLoadProgress(85);
  };






  const createCADPlaceholder = async (scene: THREE.Scene) => {
    setLoadProgress(75);

    // Create different visualizations based on file name/type
    const group = new THREE.Group();
    const fileExt = fileName.toLowerCase().split('.').pop() || '';
    const baseName = fileName.toLowerCase();
    
    console.log('CAD Viewer - Processing file:', fileName, 'Extension:', fileExt, 'Base name:', baseName);
    
    // Generate different shapes based on file characteristics
    if (baseName.includes('gasket') || baseName.includes('seal')) {
      console.log('Creating gasket visualization');
      await createGasketVisualization(group);
    } else if (baseName.includes('bracket') || baseName.includes('mount')) {
      console.log('Creating bracket visualization');
      await createBracketVisualization(group);
    } else if (baseName.includes('shaft') || baseName.includes('rod')) {
      console.log('Creating shaft visualization');
      await createShaftVisualization(group);
    } else if (baseName.includes('gear') || baseName.includes('wheel')) {
      console.log('Creating gear visualization');
      await createGearVisualization(group);
    } else if (fileExt === 'igs' || fileExt === 'iges') {
      console.log('Creating IGES visualization');
      await createIGESVisualization(group);
    } else if (fileExt === 'step' || fileExt === 'stp') {
      console.log('Creating STEP visualization');
      await createSTEPVisualization(group);
    } else {
      console.log('Creating generic visualization');
      await createGenericPartVisualization(group);
    }

    setLoadProgress(88);
    scene.add(group);

    // Add a ground plane with grid
    const planeGeometry = new THREE.PlaneGeometry(20, 20);
    const planeMaterial = new THREE.MeshPhongMaterial({ 
      color: 0xfafafa,
      transparent: true,
      opacity: 0.8
    });
    const plane = new THREE.Mesh(planeGeometry, planeMaterial);
    plane.rotation.x = -Math.PI / 2;
    plane.position.y = -2.5;
    plane.receiveShadow = true;
    scene.add(plane);

    // Add grid lines
    const gridHelper = new THREE.GridHelper(20, 20, 0xe0e0e0, 0xe0e0e0);
    gridHelper.position.y = -2.49;
    scene.add(gridHelper);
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
          <h3 className="font-semibold text-gray-800">CAD File Viewer</h3>
          <span className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded">
            3D Preview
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
                <p className="font-medium">Creating 3D Preview...</p>
                <div className="w-48 bg-gray-200 rounded-full h-2 mx-auto">
                  <div 
                    className="bg-green-600 h-2 rounded-full transition-all duration-300"
                    style={{ width: `${loadProgress}%` }}
                  />
                </div>
                <p className="text-sm text-gray-600">{loadProgress}%</p>
                <p className="text-xs text-gray-500">
                  {loadProgress < 50 ? 'Initializing viewer...' :
                   loadProgress < 70 ? 'Setting up 3D scene...' :
                   loadProgress < 85 ? 'Creating preview...' :
                   'Finalizing...'}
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
          📐 CAD file preview • STEP/IGES representation • Interactive 3D viewer
        </div>
      </div>
    </div>
  );
}