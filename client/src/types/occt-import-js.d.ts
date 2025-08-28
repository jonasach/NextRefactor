declare module 'occt-import-js' {
  interface ImportOptions {
    linearUnit?: string;
    linearDeflectionType?: string;
    linearDeflection?: number;
    angularDeflection?: number;
  }

  interface MeshData {
    vertices: Float32Array;
    normals: Float32Array;
    triangles: Uint32Array;
  }

  interface ImportResult {
    success: boolean;
    meshes?: MeshData[];
    errorMessage?: string;
  }

  export function ReadStepFile(buffer: Uint8Array, options?: ImportOptions): Promise<ImportResult>;
  export function ReadIgesFile(buffer: Uint8Array, options?: ImportOptions): Promise<ImportResult>;
  export function ReadBrepFile(buffer: Uint8Array, options?: ImportOptions): Promise<ImportResult>;
}