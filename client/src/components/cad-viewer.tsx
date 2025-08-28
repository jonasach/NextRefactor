import React, { useRef, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Download, RotateCcw, ZoomIn, ZoomOut, Loader2 } from 'lucide-react';
import * as THREE from 'three';

declare global {
  interface Window {
    occtimportjs: () => Promise<any>;
  }
}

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
  const controlsRef = useRef<any>(null);
  const meshRef = useRef<THREE.Group | null>(null);
  
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loadProgress, setLoadProgress] = useState(0);

  useEffect(() => {
    if (!mountRef.current) return;

    // Initialize Three.js scene
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf5f5f5);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(75, 1, 0.1, 1000);
    camera.position.set(5, 5, 5);
    camera.lookAt(0, 0, 0);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(mountRef.current.clientWidth, mountRef.current.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    rendererRef.current = renderer;

    mountRef.current.appendChild(renderer.domElement);

    // Add lights
    const ambientLight = new THREE.AmbientLight(0x404040, 0.6);
    scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(10, 10, 10);
    directionalLight.castShadow = true;
    scene.add(directionalLight);

    // Load CAD file
    loadCADFile();

    // Add simple mouse controls
    let isMouseDown = false;
    let mouseX = 0;
    let mouseY = 0;

    const handleMouseDown = (event: MouseEvent) => {
      isMouseDown = true;
      mouseX = event.clientX;
      mouseY = event.clientY;
    };

    const handleMouseUp = () => {
      isMouseDown = false;
    };

    const handleMouseMove = (event: MouseEvent) => {
      if (!isMouseDown || !cameraRef.current) return;

      const deltaX = event.clientX - mouseX;
      const deltaY = event.clientY - mouseY;

      // Rotate camera around the origin (where the model is centered)
      const spherical = new THREE.Spherical();
      spherical.setFromVector3(cameraRef.current.position);
      
      spherical.theta -= deltaX * 0.01;
      spherical.phi += deltaY * 0.01;
      
      // Clamp phi to prevent flipping
      spherical.phi = Math.max(0.1, Math.min(Math.PI - 0.1, spherical.phi));
      
      cameraRef.current.position.setFromSpherical(spherical);
      cameraRef.current.lookAt(0, 0, 0);

      mouseX = event.clientX;
      mouseY = event.clientY;
    };

    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      const zoom = event.deltaY > 0 ? 1.1 : 0.9;
      camera.position.multiplyScalar(zoom);
      camera.lookAt(0, 0, 0);
    };

    renderer.domElement.addEventListener('mousedown', handleMouseDown);
    renderer.domElement.addEventListener('mouseup', handleMouseUp);
    renderer.domElement.addEventListener('mousemove', handleMouseMove);
    renderer.domElement.addEventListener('wheel', handleWheel);

    // Handle resize
    const handleResize = () => {
      if (mountRef.current) {
        const width = mountRef.current.clientWidth;
        const height = mountRef.current.clientHeight;
        
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        renderer.setSize(width, height);
      }
    };

    window.addEventListener('resize', handleResize);

    // Animation loop
    const animate = () => {
      requestAnimationFrame(animate);
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      renderer.domElement.removeEventListener('mousedown', handleMouseDown);
      renderer.domElement.removeEventListener('mouseup', handleMouseUp);
      renderer.domElement.removeEventListener('mousemove', handleMouseMove);
      renderer.domElement.removeEventListener('wheel', handleWheel);
      window.removeEventListener('resize', handleResize);
      
      if (mountRef.current?.contains(renderer.domElement)) {
        mountRef.current.removeChild(renderer.domElement);
      }
      renderer.dispose();
    };
  }, []);

  const loadCADFile = async () => {
    try {
      setIsLoading(true);
      setError(null);
      setLoadProgress(25);

      // Convert blob to array buffer
      const arrayBuffer = await fileData.arrayBuffer();
      setLoadProgress(50);

      // Load occt-import-js from public directory to avoid WASM issues
      setLoadProgress(60);
      
      // Create script tag to load the library
      if (!window.occtimportjs) {
        await new Promise((resolve, reject) => {
          const script = document.createElement('script');
          script.src = '/occt-import-js.js';
          script.onload = resolve;
          script.onerror = reject;
          document.head.appendChild(script);
        });
      }
      
      // Initialize the WASM module
      const occt = await window.occtimportjs();
      setLoadProgress(75);

      // Check file type and load accordingly
      const isSTEP = fileName.toLowerCase().includes('.step') || fileName.toLowerCase().includes('.stp');
      const isIGES = fileName.toLowerCase().includes('.iges') || fileName.toLowerCase().includes('.igs');

      let result;
      if (isSTEP) {
        result = occt.ReadStepFile(new Uint8Array(arrayBuffer), {
          linearUnit: 'millimeter',
          linearDeflectionType: 'bounding_box_ratio',
          linearDeflection: 0.1,
          angularDeflection: 0.1
        });
      } else if (isIGES) {
        result = occt.ReadIgesFile(new Uint8Array(arrayBuffer), {
          linearUnit: 'millimeter',
          linearDeflectionType: 'bounding_box_ratio',
          linearDeflection: 0.1,
          angularDeflection: 0.1
        });
      } else {
        throw new Error('Unsupported CAD file format');
      }

      setLoadProgress(90);

      if (!result.success || !result.meshes || result.meshes.length === 0) {
        throw new Error('Failed to parse CAD file or no geometry found');
      }

      // Convert to Three.js geometry
      const group = new THREE.Group();
      
      result.meshes.forEach((mesh: any, index: number) => {
        const geometry = new THREE.BufferGeometry();
        
        // Handle occt-import-js format: attributes.position.array and index.array
        if (mesh.attributes && mesh.attributes.position && mesh.attributes.position.array) {
          geometry.setAttribute('position', new THREE.Float32BufferAttribute(mesh.attributes.position.array, 3));
          
          if (mesh.attributes.normal && mesh.attributes.normal.array) {
            geometry.setAttribute('normal', new THREE.Float32BufferAttribute(mesh.attributes.normal.array, 3));
          } else {
            geometry.computeVertexNormals();
          }
          
          if (mesh.index && mesh.index.array) {
            geometry.setIndex(mesh.index.array);
          }
        }

        const material = new THREE.MeshPhongMaterial({
          color: new THREE.Color().setHSL((index * 0.1) % 1, 0.7, 0.6),
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.9
        });

        const meshObj = new THREE.Mesh(geometry, material);
        meshObj.castShadow = true;
        meshObj.receiveShadow = true;
        group.add(meshObj);
      });

      // Center and scale the model
      const box = new THREE.Box3().setFromObject(group);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      
      // Move group to origin (center it)
      group.position.set(-center.x, -center.y, -center.z);
      
      const maxDim = Math.max(size.x, size.y, size.z);
      if (maxDim > 0) {
        // Scale to fit nicely in view
        const scale = 3 / maxDim;
        group.scale.setScalar(scale);
      }

      meshRef.current = group;
      sceneRef.current?.add(group);
      
      // Position camera optimally for the centered model
      if (cameraRef.current) {
        const distance = maxDim > 0 ? maxDim * 1.5 : 5;
        cameraRef.current.position.set(distance, distance, distance);
        cameraRef.current.lookAt(0, 0, 0);
      }
      
      setLoadProgress(100);
      setIsLoading(false);

    } catch (err) {
      console.error('CAD loading error:', err);
      setError(err instanceof Error ? err.message : 'Failed to load CAD file');
      setIsLoading(false);
    }
  };

  const resetView = () => {
    if (cameraRef.current && meshRef.current) {
      // Calculate optimal camera position based on model size
      const box = new THREE.Box3().setFromObject(meshRef.current);
      const size = box.getSize(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z);
      const distance = Math.max(maxDim * 2, 5);
      
      cameraRef.current.position.set(distance, distance * 0.7, distance);
      cameraRef.current.lookAt(0, 0, 0);
    }
  };

  const zoomIn = () => {
    if (cameraRef.current) {
      cameraRef.current.position.multiplyScalar(0.8);
    }
  };

  const zoomOut = () => {
    if (cameraRef.current) {
      cameraRef.current.position.multiplyScalar(1.25);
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
          <h3 className="font-semibold text-gray-800">3D CAD Viewer</h3>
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
          className="w-full h-full border border-gray-300 rounded-lg overflow-hidden shadow-lg bg-white"
          style={{ minHeight: '500px' }}
        />
        
        {/* Loading Overlay */}
        {isLoading && (
          <div className="absolute inset-4 bg-white bg-opacity-90 flex items-center justify-center rounded-lg">
            <div className="text-center space-y-4">
              <Loader2 className="h-8 w-8 animate-spin mx-auto text-blue-600" />
              <div className="space-y-2">
                <p className="font-medium">Loading 3D Model...</p>
                <div className="w-48 bg-gray-200 rounded-full h-2 mx-auto">
                  <div 
                    className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                    style={{ width: `${loadProgress}%` }}
                  />
                </div>
                <p className="text-sm text-gray-600">{loadProgress}%</p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Instructions */}
      <div className="bg-white border-t p-3 text-center text-sm text-gray-600">
        <p>🖱️ Click and drag to rotate • 🔍 Scroll to zoom • Use controls above to reset view</p>
      </div>
    </div>
  );
}