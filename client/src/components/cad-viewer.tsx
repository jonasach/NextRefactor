import React, { useRef, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Download, RotateCcw, ZoomIn, ZoomOut, Loader2, FileText, Play } from 'lucide-react';
import * as THREE from 'three';
// Real STEP file viewer using occt-import-js (OpenCASCADE)
// @ts-ignore - occt-import-js doesn't have complete TypeScript definitions
import occtimportjs from 'occt-import-js';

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

      // Parse real STEP file using OpenCASCADE
      await loadRealSTEPFile(scene);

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

  // Real STEP file loader using OpenCASCADE
  const loadRealSTEPFile = async (scene: THREE.Scene) => {
    try {
      setLoadProgress(65);
      console.log('Initializing OpenCASCADE (occt-import-js)...');
      
      // Initialize occt-import-js
      const occt = await occtimportjs();
      console.log('OpenCASCADE initialized successfully');
      
      setLoadProgress(70);
      
      // Convert file data to Uint8Array
      const arrayBuffer = await fileData.arrayBuffer();
      const uint8Array = new Uint8Array(arrayBuffer);
      
      setLoadProgress(75);
      console.log('Parsing STEP file with OpenCASCADE...');
      
      // Parse STEP file with OpenCASCADE
      const result = occt.ReadStepFile(uint8Array, {
        linearDeflection: 0.1,
        angularDeflection: 0.1
      });
      
      if (!result.success) {
        throw new Error('Failed to parse STEP file with OpenCASCADE');
      }
      
      setLoadProgress(80);
      console.log('STEP file parsed successfully, creating Three.js geometry...');
      
      // Create Three.js group for all meshes
      const group = new THREE.Group();
      
      // Process each mesh from the STEP file
      if (result.meshes && result.meshes.length > 0) {
        result.meshes.forEach((mesh: any, index: number) => {
          const geometry = new THREE.BufferGeometry();
          
          // Add vertices
          if (mesh.attributes && mesh.attributes.position) {
            const vertices = new Float32Array(mesh.attributes.position.array);
            geometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
          }
          
          // Add normals
          if (mesh.attributes.normal) {
            const normals = new Float32Array(mesh.attributes.normal.array);
            geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
          } else {
            geometry.computeVertexNormals();
          }
          
          // Add indices
          if (mesh.index) {
            geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(mesh.index.array), 1));
          }
          
          // Create material with color from STEP file
          const material = new THREE.MeshPhongMaterial({
            color: mesh.color ? new THREE.Color(mesh.color[0], mesh.color[1], mesh.color[2]) : 0x888888,
            side: THREE.DoubleSide,
            shininess: 30
          });
          
          const meshObject = new THREE.Mesh(geometry, material);
          meshObject.castShadow = true;
          meshObject.receiveShadow = true;
          group.add(meshObject);
        });
        
        console.log(`Created ${result.meshes.length} mesh(es) from STEP file`);
      } else {
        throw new Error('No meshes found in STEP file');
      }
      
      scene.add(group);
      
      // Fit camera to the loaded object
      const box = new THREE.Box3().setFromObject(group);
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      const maxSize = Math.max(size.x, size.y, size.z);
      
      if (cameraRef.current && maxSize > 0) {
        const distance = maxSize * 2;
        cameraRef.current.position.set(
          center.x + distance * 0.7,
          center.y + distance * 0.7,
          center.z + distance * 0.7
        );
        cameraRef.current.lookAt(center);
      }
      
      setLoadProgress(85);
      console.log('STEP file visualization complete');
      
    } catch (error) {
      console.error('Error loading STEP file:', error);
      setError(`Failed to load STEP file: ${error.message}`);
      
      // Fallback to a placeholder if real parsing fails
      const geometry = new THREE.BoxGeometry(2, 1, 1);
      const material = new THREE.MeshPhongMaterial({ 
        color: 0xff6b6b,
        transparent: true,
        opacity: 0.7
      });
      const errorMesh = new THREE.Mesh(geometry, material);
      scene.add(errorMesh);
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
          <h3 className="font-semibold text-gray-800">OpenCASCADE STEP Viewer</h3>
          <span className="text-xs bg-green-100 text-green-800 px-2 py-1 rounded">
            Real STEP Parser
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
                <p className="font-medium">Parsing Real STEP File...</p>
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
                   loadProgress < 75 ? 'Starting OpenCASCADE...' :
                   loadProgress < 85 ? 'Parsing STEP geometry...' :
                   'Creating 3D mesh...'}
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
          🔬 Real STEP parser using OpenCASCADE • Actual CAD geometry • Professional 3D viewer
        </div>
      </div>
    </div>
  );
}