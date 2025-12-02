export interface TextOverlay {
  id: string;
  text: string;
  x: number;
  y: number;
  color: string;
  fontSize: number;
  fontFamily: string;
  strokeColor: string;
  strokeWidth: number;
}

export interface GifSettings {
  width: number;
  height: number;
  quality: number; // 1-30, lower is better
  fps: number;
  delay: number; // ms
  startTime: number;
  endTime: number;
}

export interface TransformSettings {
  zoom: number;
  panX: number;
  panY: number;
}

export interface ProcessingState {
  isProcessing: boolean;
  progress: number; // 0-100
  status: string;
}

export interface BoundingBox {
  ymin: number;
  xmin: number;
  ymax: number;
  xmax: number;
}

// Global definition for GIF.js loaded via CDN
declare global {
  interface Window {
    GIF: any;
  }
}