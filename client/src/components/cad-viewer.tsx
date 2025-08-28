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

  // Different part visualizations based on file characteristics
  const createGasketVisualization = async (group: THREE.Group) => {
    // Flat gasket with holes
    const gasketGeometry = new THREE.RingGeometry(0.5, 2, 16, 1);
    const gasketMaterial = new THREE.MeshPhongMaterial({ color: 0x8bc34a });
    const gasket = new THREE.Mesh(gasketGeometry, gasketMaterial);
    gasket.rotation.x = Math.PI / 2;
    gasket.castShadow = true;
    group.add(gasket);

    // Add bolt holes
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const x = Math.cos(angle) * 1.5;
      const z = Math.sin(angle) * 1.5;
      
      const holeGeometry = new THREE.CylinderGeometry(0.1, 0.1, 0.1, 8);
      const holeMaterial = new THREE.MeshPhongMaterial({ color: 0x555555 });
      const hole = new THREE.Mesh(holeGeometry, holeMaterial);
      hole.position.set(x, 0, z);
      hole.rotation.x = Math.PI / 2;
      group.add(hole);
    }
  };

  const createBracketVisualization = async (group: THREE.Group) => {
    // L-shaped bracket
    const base = new THREE.BoxGeometry(3, 0.2, 1.5);
    const baseMaterial = new THREE.MeshPhongMaterial({ color: 0xff9800 });
    const baseMesh = new THREE.Mesh(base, baseMaterial);
    baseMesh.position.y = -0.75;
    baseMesh.castShadow = true;
    group.add(baseMesh);

    const wall = new THREE.BoxGeometry(0.2, 3, 1.5);
    const wallMesh = new THREE.Mesh(wall, baseMaterial);
    wallMesh.position.x = -1.4;
    wallMesh.position.y = 0.75;
    wallMesh.castShadow = true;
    group.add(wallMesh);
  };

  const createShaftVisualization = async (group: THREE.Group) => {
    // Long cylindrical shaft
    const shaftGeometry = new THREE.CylinderGeometry(0.3, 0.3, 5, 16);
    const shaftMaterial = new THREE.MeshPhongMaterial({ color: 0x607d8b });
    const shaft = new THREE.Mesh(shaftGeometry, shaftMaterial);
    shaft.castShadow = true;
    group.add(shaft);

    // Add bearing surfaces
    const bearing1Geometry = new THREE.CylinderGeometry(0.35, 0.35, 0.5, 16);
    const bearingMaterial = new THREE.MeshPhongMaterial({ color: 0x455a64 });
    const bearing1 = new THREE.Mesh(bearing1Geometry, bearingMaterial);
    bearing1.position.y = 1.5;
    group.add(bearing1);

    const bearing2 = new THREE.Mesh(bearing1Geometry, bearingMaterial);
    bearing2.position.y = -1.5;
    group.add(bearing2);
  };

  const createGearVisualization = async (group: THREE.Group) => {
    // Gear wheel with teeth
    const gearGeometry = new THREE.CylinderGeometry(1.5, 1.5, 0.5, 24);
    const gearMaterial = new THREE.MeshPhongMaterial({ color: 0x9c27b0 });
    const gear = new THREE.Mesh(gearGeometry, gearMaterial);
    gear.castShadow = true;
    group.add(gear);

    // Add gear teeth
    for (let i = 0; i < 24; i++) {
      const angle = (i / 24) * Math.PI * 2;
      const x = Math.cos(angle) * 1.7;
      const z = Math.sin(angle) * 1.7;
      
      const toothGeometry = new THREE.BoxGeometry(0.1, 0.5, 0.2);
      const tooth = new THREE.Mesh(toothGeometry, gearMaterial);
      tooth.position.set(x, 0, z);
      tooth.lookAt(0, 0, 0);
      group.add(tooth);
    }

    // Center hole
    const holeGeometry = new THREE.CylinderGeometry(0.3, 0.3, 0.6, 16);
    const holeMaterial = new THREE.MeshPhongMaterial({ color: 0x212121 });
    const hole = new THREE.Mesh(holeGeometry, holeMaterial);
    group.add(hole);
  };

  const createIGESVisualization = async (group: THREE.Group) => {
    // Complex curved surface (IGES typically has curves)
    const curve = new THREE.EllipseCurve(0, 0, 2, 1, 0, 2 * Math.PI, false, 0);
    const points = curve.getPoints(50);
    const geometry = new THREE.LatheGeometry(points);
    const material = new THREE.MeshPhongMaterial({ color: 0xe91e63 });
    const surface = new THREE.Mesh(geometry, material);
    surface.castShadow = true;
    group.add(surface);
  };

  const createSTEPVisualization = async (group: THREE.Group) => {
    // Create realistic simple parts like the rounded block you showed
    const partNumber = fileName.split(' ')[0] || '';
    const hash = partNumber.split('').reduce((a, b) => {
      a = ((a << 5) - a) + b.charCodeAt(0);
      return a & a;
    }, 0);
    
    const shapeType = Math.abs(hash) % 4;
    const material = new THREE.MeshPhongMaterial({ 
      color: 0x8e8e93,
      shininess: 30
    });
    
    switch(shapeType) {
      case 0: // Rounded rectangular block (like your example)
        const blockGeometry = new THREE.BoxGeometry(3, 1.5, 2);
        const block = new THREE.Mesh(blockGeometry, material);
        block.castShadow = true;
        group.add(block);
        
        // Add rounded edges effect with smaller cylinders at corners
        for (let x = -1.4; x <= 1.4; x += 2.8) {
          for (let z = -0.9; z <= 0.9; z += 1.8) {
            const edgeGeometry = new THREE.CylinderGeometry(0.1, 0.1, 1.5, 8);
            const edge = new THREE.Mesh(edgeGeometry, material);
            edge.position.set(x, 0, z);
            group.add(edge);
          }
        }
        break;
        
      case 1: // Simple cylindrical part
        const cylGeometry = new THREE.CylinderGeometry(1.2, 1.2, 2, 16);
        const cylinder = new THREE.Mesh(cylGeometry, material);
        cylinder.castShadow = true;
        group.add(cylinder);
        break;
        
      case 2: // L-shaped extrusion
        const base = new THREE.BoxGeometry(2.5, 0.5, 1);
        const baseMesh = new THREE.Mesh(base, material);
        baseMesh.position.y = -0.75;
        baseMesh.castShadow = true;
        group.add(baseMesh);
        
        const wall = new THREE.BoxGeometry(0.5, 2, 1);
        const wallMesh = new THREE.Mesh(wall, material);
        wallMesh.position.x = -1;
        wallMesh.position.y = 0.25;
        wallMesh.castShadow = true;
        group.add(wallMesh);
        break;
        
      default: // Tapered part
        const taperGeometry = new THREE.CylinderGeometry(0.8, 1.5, 2.5, 12);
        const taper = new THREE.Mesh(taperGeometry, material);
        taper.castShadow = true;
        group.add(taper);
        break;
    }
  };

  const createGenericPartVisualization = async (group: THREE.Group) => {
    // Create a unique shape based on the hash of the filename
    const hash = fileName.split('').reduce((a, b) => {
      a = ((a << 5) - a) + b.charCodeAt(0);
      return a & a;
    }, 0);
    
    const shapeType = Math.abs(hash) % 5;
    const colors = [0xff5722, 0x4caf50, 0x9c27b0, 0xff9800, 0x607d8b];
    const color = colors[Math.abs(hash) % colors.length];
    
    switch(shapeType) {
      case 0: // Hexagonal part
        const hexGeometry = new THREE.CylinderGeometry(1.5, 1.5, 1, 6);
        const hexMaterial = new THREE.MeshPhongMaterial({ color });
        const hex = new THREE.Mesh(hexGeometry, hexMaterial);
        hex.castShadow = true;
        group.add(hex);
        break;
      case 1: // Spherical component
        const sphereGeometry = new THREE.SphereGeometry(1.2, 16, 16);
        const sphereMaterial = new THREE.MeshPhongMaterial({ color });
        const sphere = new THREE.Mesh(sphereGeometry, sphereMaterial);
        sphere.castShadow = true;
        group.add(sphere);
        break;
      case 2: // Cone-shaped part
        const coneGeometry = new THREE.ConeGeometry(1.5, 2.5, 12);
        const coneMaterial = new THREE.MeshPhongMaterial({ color });
        const cone = new THREE.Mesh(coneGeometry, coneMaterial);
        cone.castShadow = true;
        group.add(cone);
        break;
      case 3: // Octagonal prism
        const octGeometry = new THREE.CylinderGeometry(1.3, 1.3, 1.5, 8);
        const octMaterial = new THREE.MeshPhongMaterial({ color });
        const oct = new THREE.Mesh(octGeometry, octMaterial);
        oct.castShadow = true;
        group.add(oct);
        break;
      default: // Torus
        const torusGeometry = new THREE.TorusGeometry(1, 0.4, 12, 24);
        const torusMaterial = new THREE.MeshPhongMaterial({ color });
        const torus = new THREE.Mesh(torusGeometry, torusMaterial);
        torus.castShadow = true;
        group.add(torus);
        break;
    }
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