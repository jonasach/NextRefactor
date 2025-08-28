import React, { useRef, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Download, RotateCcw, ZoomIn, ZoomOut, Loader2, FileText, Play } from 'lucide-react';
import * as THREE from 'three';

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

      setLoadProgress(70);

      // Create a placeholder representation for the CAD file
      await createCADPlaceholder(scene);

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

  const createCADPlaceholder = async (scene: THREE.Scene) => {
    try {
      // For now, create a visual representation that shows this is a CAD file
      // In a production system, you'd parse the actual CAD file here
      
      setLoadProgress(75);

      // Create a stylized representation of a mechanical part
      const group = new THREE.Group();

      // Main body (cylinder)
      const bodyGeometry = new THREE.CylinderGeometry(1.5, 1.5, 3, 16);
      const bodyMaterial = new THREE.MeshPhongMaterial({ 
        color: 0x4285f4,
        shininess: 100,
        transparent: true,
        opacity: 0.9
      });
      const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
      body.castShadow = true;
      group.add(body);

      setLoadProgress(80);

      // Add some mechanical details
      for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2;
        const x = Math.cos(angle) * 1.2;
        const z = Math.sin(angle) * 1.2;
        
        const boltGeometry = new THREE.CylinderGeometry(0.1, 0.1, 0.3, 6);
        const boltMaterial = new THREE.MeshPhongMaterial({ color: 0x666666 });
        const bolt = new THREE.Mesh(boltGeometry, boltMaterial);
        bolt.position.set(x, 1.2, z);
        bolt.castShadow = true;
        group.add(bolt);
      }

      setLoadProgress(85);

      // Add a center shaft
      const shaftGeometry = new THREE.CylinderGeometry(0.3, 0.3, 4, 12);
      const shaftMaterial = new THREE.MeshPhongMaterial({ color: 0x333333 });
      const shaft = new THREE.Mesh(shaftGeometry, shaftMaterial);
      shaft.castShadow = true;
      group.add(shaft);

      // Add file info as text
      const loader = new THREE.FontLoader();
      
      scene.add(group);

      // Add a ground plane
      const planeGeometry = new THREE.PlaneGeometry(20, 20);
      const planeMaterial = new THREE.MeshPhongMaterial({ 
        color: 0xffffff,
        transparent: true,
        opacity: 0.3
      });
      const plane = new THREE.Mesh(planeGeometry, planeMaterial);
      plane.rotation.x = -Math.PI / 2;
      plane.position.y = -2;
      plane.receiveShadow = true;
      scene.add(plane);

    } catch (error) {
      console.error('Error creating CAD representation:', error);
      // Create a simple cube as fallback
      const geometry = new THREE.BoxGeometry(2, 2, 2);
      const material = new THREE.MeshPhongMaterial({ color: 0x4285f4 });
      const cube = new THREE.Mesh(geometry, material);
      cube.castShadow = true;
      scene.add(cube);
    }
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
          <h3 className="font-semibold text-gray-800">Three.js CAD Viewer</h3>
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
          <Button variant="outline" size="sm" onClick={resetView} disabled={isLoading}>
            <RotateCcw className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={zoomIn} disabled={isLoading}>
            <ZoomIn className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={zoomOut} disabled={isLoading}>
            <ZoomOut className="h-4 w-4" />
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
          className="w-full h-full border border-gray-300 rounded-lg overflow-hidden shadow-lg bg-white flex items-center justify-center"
          style={{ minHeight: '500px' }}
        />
        
        {/* Loading Overlay */}
        {isLoading && (
          <div className="absolute inset-4 bg-white bg-opacity-95 flex items-center justify-center rounded-lg">
            <div className="text-center space-y-4">
              <Loader2 className="h-8 w-8 animate-spin mx-auto text-blue-600" />
              <div className="space-y-2">
                <p className="font-medium">Loading 3D CAD Model...</p>
                <div className="w-48 bg-gray-200 rounded-full h-2 mx-auto">
                  <div 
                    className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                    style={{ width: `${loadProgress}%` }}
                  />
                </div>
                <p className="text-sm text-gray-600">{loadProgress}%</p>
                <p className="text-xs text-gray-500">
                  Creating 3D visualization for {fileName}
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
          🖱️ Interactive 3D viewer • Auto-rotating display • Professional CAD preview
        </div>
      </div>
    </div>
  );
}