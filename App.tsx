import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Upload, X, Play, Pause, Image as ImageIcon, Share } from 'lucide-react';
import { Button } from './components/Button';
import { ControlPanel } from './components/ControlPanel';
import { TextOverlay, GifSettings, ProcessingState, TransformSettings } from './types';
import { generateCaptionSuggestions, detectMainSubject, suggestEmojis } from './services/geminiService';
import { getWorkerBlobUrl } from './utils/gifWorker';

const DEFAULT_TEXT_OVERLAY: TextOverlay = {
  id: '1',
  text: '',
  x: 50, // percent
  y: 80, // percent
  color: '#FFFFFF',
  fontSize: 32,
  fontFamily: 'sans-serif',
  strokeColor: '#000000',
  strokeWidth: 3,
};

const DEFAULT_TRANSFORM: TransformSettings = {
  zoom: 1,
  panX: 0,
  panY: 0,
};

const App: React.FC = () => {
  // State
  const [videoSrc, setVideoSrc] = useState<string | null>(null);
  const [videoAspectRatio, setVideoAspectRatio] = useState<number>(1);
  const [videoDuration, setVideoDuration] = useState<number>(0);
  const [textOverlay, setTextOverlay] = useState<TextOverlay>(DEFAULT_TEXT_OVERLAY);
  const [transform, setTransform] = useState<TransformSettings>(DEFAULT_TRANSFORM);
  const [isPlaying, setIsPlaying] = useState(false);
  const [processing, setProcessing] = useState<ProcessingState>({ isProcessing: false, progress: 0, status: '' });
  const [gifUrl, setGifUrl] = useState<string | null>(null);
  const [gifBlob, setGifBlob] = useState<Blob | null>(null);
  const [gifSettings, setGifSettings] = useState<GifSettings>({
    width: 300,
    height: 300,
    quality: 10,
    fps: 12,
    delay: 83,
    startTime: 0,
    endTime: 3,
  });

  // AI State
  const [generatedCaptions, setGeneratedCaptions] = useState<string[]>([]);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [generatedEmojis, setGeneratedEmojis] = useState<string[]>([]);
  const [isEmojiLoading, setIsEmojiLoading] = useState(false);
  const [isSmartCropping, setIsSmartCropping] = useState(false);

  // Dragging State
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{x: number, y: number}>({ x: 0, y: 0 });
  const startPanRef = useRef<{x: number, y: number}>({ x: 0, y: 0 });

  // Refs
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const animationFrameRef = useRef<number | null>(null);

  // Handlers
  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (!file.type.startsWith('video/')) {
        alert("请上传视频文件。如果是实况照片，请先在相册中'另存为视频'。");
      }
      
      const url = URL.createObjectURL(file);
      setVideoSrc(url);
      setGifUrl(null);
      setGifBlob(null);
      setGeneratedCaptions([]);
      setGeneratedEmojis([]);
      setTextOverlay(DEFAULT_TEXT_OVERLAY);
      setTransform(DEFAULT_TRANSFORM);
      setIsPlaying(true);
      // aspect ratio and duration set in onLoadedMetadata
    }
  };

  const onVideoMetadataLoaded = (e: React.SyntheticEvent<HTMLVideoElement>) => {
    const v = e.target as HTMLVideoElement;
    const ratio = v.videoWidth / v.videoHeight;
    const dur = v.duration;
    
    setVideoAspectRatio(ratio);
    setVideoDuration(dur);
    
    // Default settings on load
    setGifSettings(prev => ({
      ...prev,
      width: 300,
      height: Math.round(300 / ratio),
      startTime: 0,
      endTime: Math.min(dur, 3), // Default to first 3 seconds for quick GIF
    }));
  };

  const updateText = (updates: Partial<TextOverlay>) => {
    setTextOverlay(prev => ({ ...prev, ...updates }));
  };

  const updateTransform = (updates: Partial<TransformSettings>) => {
    setTransform(prev => ({ ...prev, ...updates }));
  };

  const updateGifSettings = (updates: Partial<GifSettings>) => {
    setGifSettings(prev => ({ ...prev, ...updates }));
  };

  // Canvas Drawing Loop
  const drawFrame = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');

    if (!video || !canvas || !ctx) return;

    // Loop logic for preview
    // Note: Checking time in drawFrame ensures visual loop, though precision depends on frame rate
    if (isPlaying && video.currentTime >= gifSettings.endTime) {
      video.currentTime = gifSettings.startTime;
      video.play().catch(() => {});
    }

    // IMPORTANT: Canvas size determines the output resolution directly
    if (canvas.width !== gifSettings.width || canvas.height !== gifSettings.height) {
      canvas.width = gifSettings.width;
      canvas.height = gifSettings.height;
    }

    // Clear background
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Calculate Draw Coordinates based on Transform
    const vW = video.videoWidth;
    const vH = video.videoHeight;
    
    // Base scale calculation
    const scaleW = canvas.width / vW;
    const scaleH = canvas.height / vH;
    const baseScale = Math.min(scaleW, scaleH);
    
    const currentScale = baseScale * transform.zoom;
    const drawW = vW * currentScale;
    const drawH = vH * currentScale;

    // Center + Pan
    const dx = (canvas.width - drawW) / 2 + transform.panX;
    const dy = (canvas.height - drawH) / 2 + transform.panY;

    // Draw Video
    ctx.drawImage(video, 0, 0, vW, vH, dx, dy, drawW, drawH);

    // Draw Text
    if (textOverlay.text) {
      ctx.save();
      const tx = (canvas.width * textOverlay.x) / 100;
      const ty = (canvas.height * textOverlay.y) / 100;

      // Font size relative to canvas width for consistency
      ctx.font = `bold ${textOverlay.fontSize * (canvas.width / 300)}px ${textOverlay.fontFamily}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      
      if (textOverlay.strokeColor !== 'transparent') {
        ctx.strokeStyle = textOverlay.strokeColor;
        ctx.lineWidth = textOverlay.strokeWidth * (canvas.width / 300);
        ctx.lineJoin = 'round';
        ctx.strokeText(textOverlay.text, tx, ty);
      }
      
      ctx.fillStyle = textOverlay.color;
      ctx.fillText(textOverlay.text, tx, ty);
      ctx.restore();
    }

    if (!video.paused && !video.ended) {
      animationFrameRef.current = requestAnimationFrame(drawFrame);
    }
  }, [textOverlay, transform, gifSettings, isPlaying]);

  useEffect(() => {
    if (isPlaying) {
      const video = videoRef.current;
      if (video) {
        // Start from beginning of clip if currently outside range
        if (video.currentTime < gifSettings.startTime || video.currentTime >= gifSettings.endTime) {
            video.currentTime = gifSettings.startTime;
        }
        video.play().catch(e => console.error("Play failed", e));
        drawFrame();
      }
    } else {
      const video = videoRef.current;
      if (video) video.pause();
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
      requestAnimationFrame(drawFrame); // Draw one frame in paused state
    }
    return () => {
        if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    };
  }, [isPlaying, drawFrame, gifSettings.startTime, gifSettings.endTime]);

  useEffect(() => {
     if (!isPlaying) drawFrame();
  }, [textOverlay, transform, gifSettings, isPlaying, drawFrame]);


  // Dragging Implementation
  const handlePointerDown = (e: React.PointerEvent) => {
    setIsDragging(true);
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    startPanRef.current = { x: transform.panX, y: transform.panY };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging || !canvasRef.current) return;

    const deltaX = e.clientX - dragStartRef.current.x;
    const deltaY = e.clientY - dragStartRef.current.y;

    // Convert screen pixels to canvas pixels
    const rect = canvasRef.current.getBoundingClientRect();
    const scaleX = canvasRef.current.width / rect.width;
    const scaleY = canvasRef.current.height / rect.height;

    setTransform(prev => ({
      ...prev,
      panX: startPanRef.current.x + (deltaX * scaleX),
      panY: startPanRef.current.y + (deltaY * scaleY)
    }));
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    setIsDragging(false);
    (e.target as HTMLElement).releasePointerCapture(e.pointerId);
  };

  const getCanvasDataUrl = () => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    return canvas.toDataURL('image/png');
  };

  const handleGenerateCaptions = async () => {
    const dataUrl = getCanvasDataUrl();
    if (!dataUrl) return;
    
    setIsAiLoading(true);
    try {
      const suggestions = await generateCaptionSuggestions(dataUrl);
      setGeneratedCaptions(suggestions);
      if (suggestions.length > 0) {
        updateText({ text: suggestions[0] });
      }
    } catch (e) {
      console.error(e);
      setGeneratedCaptions(["太好笑了", "绝绝子", "就这？", "emo了"]);
    } finally {
      setIsAiLoading(false);
    }
  };

  const handleSmartCrop = async () => {
    const dataUrl = getCanvasDataUrl();
    if (!dataUrl || !videoRef.current) return;

    setIsSmartCropping(true);
    try {
      const box = await detectMainSubject(dataUrl);
      if (box) {
        // Box is 0-1 relative to the visible canvas frame content
        // But our transform logic is a bit raw.
        // Let's assume we want to zoom in 1.5x on the subject and center them.
        
        // Calculate the center of the bounding box relative to the original video dimensions
        // Note: The AI sees what's on the canvas. If the canvas is already zoomed/panned, it gets complex.
        // For simplicity, we reset transform first to let AI see the whole image if possible?
        // Actually, it's better to capture the raw video frame to a hidden canvas for AI if we want true "global" detection.
        // But using the current view is "what you see is what you get".
        // Let's assume we want to Center the detected box.

        const canvas = canvasRef.current;
        if (!canvas) return;

        // Box center in 0-1 coords of the current image view
        const boxCenterX = (box.xmin + box.xmax) / 2;
        const boxCenterY = (box.ymin + box.ymax) / 2;

        // Target: Move boxCenter to 0.5, 0.5
        // If boxCenterX is 0.8, we need to shift LEFT by 0.3 * width
        
        // Current rendered width/height
        const video = videoRef.current;
        const vW = video.videoWidth;
        const vH = video.videoHeight;
        
        const scaleW = canvas.width / vW;
        const scaleH = canvas.height / vH;
        const baseScale = Math.min(scaleW, scaleH);
        
        // To strictly focus on the face, we might want to Zoom in so the box fills ~50% of screen?
        const boxWidth = box.xmax - box.xmin;
        const boxHeight = box.ymax - box.ymin;
        
        // Suggest a zoom level that frames the subject well (e.g., subject is 60% of view)
        // If subject is currently 20% width, we want 3x zoom relative to current zoom?
        // Let's stick to a safe 1.2x - 1.5x zoom or just centering for now to avoid pixelation.
        const newZoom = Math.min(3, Math.max(1.5, 0.6 / Math.max(boxWidth, boxHeight)));

        // We need to calculate the Pan required to center the point (boxCenterX, boxCenterY)
        // This math is tricky because pan applies after zoom.
        // dx = (canvas.width - drawW)/2 + panX
        // We want the pixel at video coordinate (vW * boxCenterX, vH * boxCenterY) to be at (canvas.width/2, canvas.height/2)
        
        const currentScale = baseScale * newZoom;
        const drawW = vW * currentScale;
        const drawH = vH * currentScale;
        
        // Target Pixel Position = dx + (vW * boxCenterX * currentScale) = canvas.width / 2
        // dx = (canvas.width - drawW) / 2 + panX
        // (canvas.width - drawW)/2 + panX + (boxCenterX * drawW) = canvas.width / 2
        // panX = canvas.width/2 - (canvas.width - drawW)/2 - (boxCenterX * drawW)
        // panX = drawW/2 - (boxCenterX * drawW)
        // panX = drawW * (0.5 - boxCenterX)
        
        const newPanX = drawW * (0.5 - boxCenterX);
        const newPanY = drawH * (0.5 - boxCenterY);

        setTransform({
          zoom: newZoom,
          panX: newPanX,
          panY: newPanY
        });
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsSmartCropping(false);
    }
  };

  const handleGenerateEmojis = async () => {
    const dataUrl = getCanvasDataUrl();
    if (!dataUrl) return;

    setIsEmojiLoading(true);
    try {
      const emojis = await suggestEmojis(dataUrl);
      setGeneratedEmojis(emojis);
    } catch (e) {
      console.error(e);
    } finally {
      setIsEmojiLoading(false);
    }
  };

  const handleCreateGif = async () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    
    if (!video || !window.GIF || !canvas) {
      alert("环境初始化失败，请刷新页面重试。");
      return;
    }

    setProcessing({ isProcessing: true, progress: 0, status: '初始化...' });
    setGifUrl(null);
    setGifBlob(null);
    setIsPlaying(false);
    video.pause();

    const gif = new window.GIF({
      workers: 2,
      quality: gifSettings.quality,
      width: gifSettings.width,
      height: gifSettings.height,
      workerScript: getWorkerBlobUrl(),
      transparent: null,
      background: '#000000',
    });

    gif.on('progress', (p: number) => {
      setProcessing(prev => ({
        ...prev,
        progress: Math.round(p * 100),
        status: '正在生成 GIF...'
      }));
    });

    gif.on('finished', (blob: Blob) => {
      setProcessing({ isProcessing: false, progress: 100, status: '完成!' });
      setGifBlob(blob);
      setGifUrl(URL.createObjectURL(blob));
    });

    const captureFrameRate = gifSettings.fps; 
    const interval = 1 / captureFrameRate;
    
    // Trim logic
    let currentTime = gifSettings.startTime;
    const endTime = gifSettings.endTime;
    const durationToCapture = endTime - currentTime;

    // Use a temp canvas to hold the snapshot
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = gifSettings.width;
    tempCanvas.height = gifSettings.height;
    const tempCtx = tempCanvas.getContext('2d');
    
    if (!tempCtx) return;

    setProcessing({ isProcessing: true, progress: 0, status: '正在捕捉画面...' });

    const processFrame = async () => {
      if (currentTime >= endTime) {
        setProcessing(prev => ({ ...prev, status: '渲染中 (请稍候)...' }));
        gif.render();
        return;
      }

      video.currentTime = currentTime;
      
      await new Promise<void>(resolve => {
        const onSeek = () => {
          video.removeEventListener('seeked', onSeek);
          resolve();
        };
        video.addEventListener('seeked', onSeek);
      });

      // Render the frame with current settings (pan, zoom, text) to the main canvas
      drawFrame(); 

      // Copy to temp canvas for GIF frame
      tempCtx.drawImage(canvas, 0, 0);
      gif.addFrame(tempCtx, { delay: 1000 / captureFrameRate, copy: true });

      currentTime += interval;
      
      const progressPercent = Math.min(95, Math.round(((currentTime - gifSettings.startTime) / durationToCapture) * 50));

      setProcessing(prev => ({
        ...prev,
        progress: progressPercent, 
        status: `捕捉帧 ${(currentTime - gifSettings.startTime).toFixed(1)}s / ${durationToCapture.toFixed(1)}s`
      }));

      setTimeout(processFrame, 0);
    };

    processFrame();
  };

  const handleSave = async () => {
    if (!gifBlob) return;
    if (navigator.share && navigator.canShare) {
      try {
        const file = new File([gifBlob], `meme-${Date.now()}.gif`, { type: "image/gif" });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: '我的LiveMeme表情包',
          });
          return;
        }
      } catch (error) {
        console.log('Share failed', error);
      }
    }
    const link = document.createElement('a');
    link.href = URL.createObjectURL(gifBlob);
    link.download = `livememe-${Date.now()}.gif`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="min-h-screen flex flex-col items-center p-4 sm:p-8 max-w-5xl mx-auto">
      <header className="w-full flex items-center justify-between mb-8">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gradient-to-br from-green-500 to-emerald-700 rounded-xl flex items-center justify-center shadow-lg shadow-green-900/50">
             <ImageIcon className="text-white w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">LiveMeme</h1>
            <p className="text-zinc-500 text-xs font-medium">实况图片转微信表情包</p>
          </div>
        </div>
      </header>

      <main className="w-full flex-1 grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Column: Preview & Input */}
        <div className="lg:col-span-7 flex flex-col gap-6">
          
          {/* Main Stage */}
          <div className="relative w-full aspect-square bg-zinc-900/50 rounded-3xl border-2 border-dashed border-zinc-800 flex items-center justify-center overflow-hidden group transition-all hover:border-zinc-700">
            
            <video 
              ref={videoRef} 
              src={videoSrc || undefined} 
              className="hidden" 
              muted 
              playsInline 
              crossOrigin="anonymous"
              onEnded={() => setIsPlaying(false)}
              onLoadedMetadata={onVideoMetadataLoaded}
            />

            {!videoSrc ? (
              <div className="text-center p-8 pointer-events-none">
                <div className="w-16 h-16 bg-zinc-800 rounded-full flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform duration-300">
                  <Upload className="w-8 h-8 text-zinc-400" />
                </div>
                <h3 className="text-lg font-medium text-zinc-200">上传实况视频</h3>
                <div className="text-zinc-500 text-sm mt-2 max-w-xs mx-auto space-y-1">
                  <p>支持 .mov 或 .mp4</p>
                  <p className="text-xs text-zinc-600 bg-zinc-900/50 py-1 px-2 rounded mt-2">
                    💡 iPhone提示: 在相册中打开实况照片 → 点击右上角 <span className="font-bold">...</span> → 选择 <span className="font-bold">另存为视频</span> 后上传
                  </p>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="video/*"
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer pointer-events-auto"
                  onChange={handleFileChange}
                />
              </div>
            ) : (
              <>
                <div 
                  className="relative w-full h-full flex items-center justify-center cursor-move"
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerLeave={handlePointerUp}
                >
                  <canvas 
                    ref={canvasRef} 
                    className="max-w-full max-h-full object-contain shadow-2xl touch-none"
                    style={{
                      // Ensure canvas scaling looks good but maintains aspect ratio
                    }}
                  />
                </div>
                
                {/* Playback Controls */}
                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-2 bg-black/60 backdrop-blur-md px-4 py-2 rounded-full border border-white/10 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                  <button 
                    onClick={() => setIsPlaying(!isPlaying)}
                    className="text-white hover:text-green-400 transition-colors pointer-events-auto"
                  >
                    {isPlaying ? <Pause className="fill-current w-5 h-5" /> : <Play className="fill-current w-5 h-5" />}
                  </button>
                  <span className="text-xs font-mono text-zinc-300">预览</span>
                </div>

                <button 
                  onClick={() => {
                    setVideoSrc(null);
                    setGifUrl(null);
                    setGifBlob(null);
                    fileInputRef.current!.value = '';
                  }}
                  className="absolute top-4 right-4 p-2 bg-black/50 hover:bg-red-500/50 text-white rounded-full backdrop-blur-md transition-all opacity-0 group-hover:opacity-100 pointer-events-auto"
                >
                  <X className="w-4 h-4" />
                </button>
              </>
            )}
            
            {processing.isProcessing && (
               <div className="absolute inset-0 bg-black/80 backdrop-blur-sm z-50 flex flex-col items-center justify-center pointer-events-auto">
                 <div className="w-64 h-2 bg-zinc-800 rounded-full overflow-hidden mb-4">
                   <div 
                    className="h-full bg-green-500 transition-all duration-300 ease-out"
                    style={{ width: `${processing.progress}%` }}
                   />
                 </div>
                 <p className="text-green-400 font-medium animate-pulse">{processing.status}</p>
                 <p className="text-zinc-500 text-xs mt-2">{processing.progress}%</p>
               </div>
            )}
          </div>

          {/* Result Section */}
          {gifUrl && (
            <div className="bg-zinc-900 rounded-2xl p-6 border border-zinc-800 animate-fadeIn flex flex-col sm:flex-row items-center gap-6">
              <div className="relative group shrink-0">
                <img src={gifUrl} alt="生成的表情包" className="w-32 h-32 object-contain bg-black rounded-lg border border-zinc-700" />
                <div className="absolute -top-2 -right-2 bg-green-500 text-black text-[10px] font-bold px-2 py-0.5 rounded-full">完成</div>
                <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 bg-black/50 transition-opacity rounded-lg pointer-events-none">
                    <span className="text-[10px] text-white">长按保存</span>
                </div>
              </div>
              <div className="flex-1 text-center sm:text-left min-w-0">
                <h4 className="text-white font-medium mb-1 truncate">表情包已制作完成!</h4>
                <p className="text-zinc-500 text-xs mb-4">
                  尺寸: {gifSettings.width}x{gifSettings.height}px • 微信优化<br/>
                  <span className="text-zinc-600">点击按钮保存到相册，或直接发送给好友</span>
                </p>
                <div className="flex flex-col gap-2">
                  <Button 
                    variant="primary" 
                    size="md" 
                    onClick={handleSave}
                    className="w-full sm:w-auto"
                    icon={<Share className="w-4 h-4" />}
                  >
                    保存到相册 / 分享
                  </Button>
                  <p className="text-[10px] text-zinc-600 text-center sm:text-left">
                    *如果按钮无反应，请<span className="text-zinc-400">长按左侧图片</span>保存
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Controls */}
        <div className="lg:col-span-5 flex flex-col gap-6 h-[600px] lg:h-auto">
           <div className={`h-full flex flex-col transition-opacity duration-500 ${!videoSrc ? 'opacity-50 pointer-events-none grayscale' : 'opacity-100'}`}>
              
              <div className="flex-1 min-h-0">
                <ControlPanel 
                  textOverlay={textOverlay}
                  onUpdateText={updateText}
                  transform={transform}
                  onUpdateTransform={updateTransform}
                  gifSettings={gifSettings}
                  onUpdateGifSettings={updateGifSettings}
                  onGenerateCaptions={handleGenerateCaptions}
                  isGeneratingCaptions={isAiLoading}
                  generatedCaptions={generatedCaptions}
                  onSmartCrop={handleSmartCrop}
                  isSmartCropping={isSmartCropping}
                  onGenerateEmojis={handleGenerateEmojis}
                  isGeneratingEmojis={isEmojiLoading}
                  generatedEmojis={generatedEmojis}
                  videoAspectRatio={videoAspectRatio}
                  videoDuration={videoDuration}
                />
              </div>

              <div className="mt-6 shrink-0">
                <Button 
                  variant="primary" 
                  size="lg" 
                  className="w-full h-14 text-lg shadow-green-500/20"
                  onClick={handleCreateGif}
                  disabled={processing.isProcessing}
                >
                  {processing.isProcessing ? '正在生成...' : '导出表情包 GIF'}
                </Button>
                <p className="text-center text-zinc-600 text-xs mt-3">
                  本地处理，不会上传您的视频。<br/>
                  AI 配文功能需要联网。
                </p>
              </div>
           </div>
        </div>
      </main>
    </div>
  );
};

export default App;