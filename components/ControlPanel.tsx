import React, { useState } from 'react';
import { Type, Sparkles, Image as ImageIcon, RotateCcw, Monitor, Square, MousePointerClick, Scissors, Clock, Settings2, ScanFace, Smile } from 'lucide-react';
import { Button } from './Button';
import { TextOverlay, TransformSettings, GifSettings } from '../types';

interface ControlPanelProps {
  textOverlay: TextOverlay;
  onUpdateText: (updates: Partial<TextOverlay>) => void;
  transform: TransformSettings;
  onUpdateTransform: (updates: Partial<TransformSettings>) => void;
  gifSettings: GifSettings;
  onUpdateGifSettings: (updates: Partial<GifSettings>) => void;
  onGenerateCaptions: () => void;
  isGeneratingCaptions: boolean;
  generatedCaptions: string[];
  onSmartCrop: () => void;
  isSmartCropping: boolean;
  onGenerateEmojis: () => void;
  isGeneratingEmojis: boolean;
  generatedEmojis: string[];
  videoAspectRatio: number;
  videoDuration: number;
}

export const ControlPanel: React.FC<ControlPanelProps> = ({
  textOverlay,
  onUpdateText,
  transform,
  onUpdateTransform,
  gifSettings,
  onUpdateGifSettings,
  onGenerateCaptions,
  isGeneratingCaptions,
  generatedCaptions,
  onSmartCrop,
  isSmartCropping,
  onGenerateEmojis,
  isGeneratingEmojis,
  generatedEmojis,
  videoAspectRatio,
  videoDuration
}) => {
  const [activeTab, setActiveTab] = useState<'image' | 'text'>('image');

  const handlePreset = (ratio: number | 'original') => {
    const targetRatio = ratio === 'original' ? videoAspectRatio : ratio;
    // Fix width at current setting (or 300 default), adjust height
    const newHeight = Math.round(gifSettings.width / targetRatio);
    onUpdateGifSettings({ height: newHeight });
    // Reset pan to center content
    onUpdateTransform({ panX: 0, panY: 0, zoom: 1 });
  };

  return (
    <div className="bg-zinc-900/50 rounded-2xl border border-zinc-800 overflow-hidden flex flex-col h-full">
      {/* Tab Headers */}
      <div className="flex border-b border-zinc-800">
        <button
          onClick={() => setActiveTab('image')}
          className={`flex-1 py-4 text-sm font-medium flex items-center justify-center gap-2 transition-colors ${
            activeTab === 'image' 
              ? 'bg-zinc-800 text-white border-b-2 border-green-500' 
              : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/50'
          }`}
        >
          <ImageIcon className="w-4 h-4" />
          画面设置
        </button>
        <button
          onClick={() => setActiveTab('text')}
          className={`flex-1 py-4 text-sm font-medium flex items-center justify-center gap-2 transition-colors ${
            activeTab === 'text' 
              ? 'bg-zinc-800 text-white border-b-2 border-green-500' 
              : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/50'
          }`}
        >
          <Type className="w-4 h-4" />
          文字配文
        </button>
      </div>

      {/* Tab Content */}
      <div className="p-6 space-y-6 overflow-y-auto custom-scrollbar">
        
        {/* IMAGE SETTINGS TAB */}
        {activeTab === 'image' && (
          <div className="space-y-6 animate-fadeIn">
            
            {/* Trim Controls */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-zinc-500 text-xs font-semibold uppercase tracking-wider flex items-center gap-1">
                  <Scissors className="w-3 h-3" /> 时间裁剪 (s)
                </label>
                <span className="text-xs text-zinc-500 flex items-center gap-1">
                  <Clock className="w-3 h-3" /> 总长: {videoDuration.toFixed(1)}s
                </span>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <span className="text-xs text-zinc-600">开始</span>
                  <input
                    type="number"
                    min="0"
                    max={gifSettings.endTime}
                    step="0.1"
                    value={gifSettings.startTime}
                    onChange={(e) => {
                      const val = Math.max(0, Number(e.target.value));
                      onUpdateGifSettings({ startTime: val });
                    }}
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-zinc-200 focus:ring-1 focus:ring-green-500 outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <span className="text-xs text-zinc-600">结束</span>
                  <input
                    type="number"
                    min={gifSettings.startTime}
                    max={videoDuration || 100}
                    step="0.1"
                    value={gifSettings.endTime}
                    onChange={(e) => {
                      const val = Math.min(videoDuration, Number(e.target.value));
                      onUpdateGifSettings({ endTime: val });
                    }}
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-zinc-200 focus:ring-1 focus:ring-green-500 outline-none"
                  />
                </div>
              </div>
              {/* Visual Bar */}
              <div className="relative h-2 bg-zinc-800 rounded-full overflow-hidden w-full">
                <div 
                  className="absolute top-0 bottom-0 bg-zinc-600"
                  style={{ left: 0, right: 0 }}
                />
                <div 
                  className="absolute top-0 bottom-0 bg-green-500"
                  style={{ 
                    left: `${(gifSettings.startTime / (videoDuration || 1)) * 100}%`, 
                    right: `${100 - (gifSettings.endTime / (videoDuration || 1)) * 100}%` 
                  }}
                />
              </div>
            </div>

            {/* Aspect Ratio Presets */}
            <div className="space-y-3 pt-4 border-t border-zinc-800">
              <label className="text-zinc-500 text-xs font-semibold uppercase tracking-wider">比例预设</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => handlePreset(1)}
                  className="flex items-center justify-center gap-2 px-3 py-2 bg-zinc-800 hover:bg-zinc-700 rounded-lg text-sm text-zinc-300 border border-zinc-700/50"
                >
                  <Square className="w-3 h-3" /> 1:1 (微信)
                </button>
                <button
                  onClick={() => handlePreset('original')}
                  className="flex items-center justify-center gap-2 px-3 py-2 bg-zinc-800 hover:bg-zinc-700 rounded-lg text-sm text-zinc-300 border border-zinc-700/50"
                >
                  <Monitor className="w-3 h-3" /> 原比例
                </button>
              </div>
            </div>

            {/* Dimensions */}
            <div className="space-y-3">
              <label className="text-zinc-500 text-xs font-semibold uppercase tracking-wider">输出尺寸 (px)</label>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <span className="text-xs text-zinc-600">宽 W</span>
                  <input
                    type="number"
                    value={gifSettings.width}
                    onChange={(e) => onUpdateGifSettings({ width: Number(e.target.value) })}
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-zinc-200 focus:ring-1 focus:ring-green-500 outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <span className="text-xs text-zinc-600">高 H</span>
                  <input
                    type="number"
                    value={gifSettings.height}
                    onChange={(e) => onUpdateGifSettings({ height: Number(e.target.value) })}
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-zinc-200 focus:ring-1 focus:ring-green-500 outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Zoom & Pan */}
            <div className="space-y-4 pt-4 border-t border-zinc-800">
               <div className="flex items-center justify-between">
                 <label className="text-zinc-500 text-xs font-semibold uppercase tracking-wider">画面缩放</label>
                 <div className="flex items-center gap-2">
                   <Button
                      variant="ghost"
                      size="sm"
                      onClick={onSmartCrop}
                      isLoading={isSmartCropping}
                      className="text-purple-400 hover:text-purple-300 h-6 px-2 text-[10px] bg-purple-500/10 border border-purple-500/20"
                      icon={<ScanFace className="w-3 h-3" />}
                   >
                     AI 智能聚焦
                   </Button>
                   <button 
                     onClick={() => onUpdateTransform({ zoom: 1, panX: 0, panY: 0 })}
                     className="text-xs text-green-400 hover:text-green-300 flex items-center gap-1 h-6"
                   >
                     <RotateCcw className="w-3 h-3" /> 重置
                   </button>
                 </div>
               </div>
               
               <div className="flex items-center gap-3">
                 <span className="text-xs text-zinc-500">0.5x</span>
                 <input
                  type="range"
                  min="0.5"
                  max="3"
                  step="0.1"
                  value={transform.zoom}
                  onChange={(e) => onUpdateTransform({ zoom: Number(e.target.value) })}
                  className="flex-1 range-slider h-2 bg-zinc-800 rounded-lg appearance-none cursor-pointer"
                 />
                 <span className="text-xs text-zinc-500">3.0x</span>
               </div>
               
               <div className="bg-zinc-800/50 p-3 rounded-lg flex items-start gap-3">
                 <MousePointerClick className="w-4 h-4 text-zinc-500 mt-0.5" />
                 <p className="text-xs text-zinc-500 leading-relaxed">
                   提示：您可以直接在左侧的<span className="text-zinc-300 font-medium">预览画面上拖拽</span>来调整显示区域。
                 </p>
               </div>
            </div>
            
            {/* Export Settings (FPS & Quality) */}
            <div className="space-y-5 pt-4 border-t border-zinc-800">
               <label className="text-zinc-500 text-xs font-semibold uppercase tracking-wider flex items-center gap-1">
                 <Settings2 className="w-3 h-3" /> 导出设置
               </label>
               
               {/* FPS Slider */}
               <div>
                  <div className="flex justify-between text-xs text-zinc-500 mb-2">
                    <span>帧率 (FPS)</span>
                    <span className="text-zinc-300">{gifSettings.fps} 帧/秒</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-zinc-600">流畅</span>
                    <input
                      type="range"
                      min="5"
                      max="30"
                      step="1"
                      value={gifSettings.fps}
                      onChange={(e) => onUpdateGifSettings({ fps: Number(e.target.value) })}
                      className="flex-1 range-slider h-2 bg-zinc-800 rounded-lg appearance-none cursor-pointer"
                    />
                    <span className="text-[10px] text-zinc-600">丝滑</span>
                  </div>
               </div>

               {/* Quality Slider */}
               <div>
                  <div className="flex justify-between text-xs text-zinc-500 mb-2">
                    <span>画质 (体积控制)</span>
                    <span className="text-zinc-300">
                      {gifSettings.quality <= 5 ? '极佳 (文件大)' : gifSettings.quality <= 15 ? '均衡' : '低画质 (文件小)'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-zinc-600">最佳</span>
                    <input
                      type="range"
                      min="1"
                      max="30"
                      step="1"
                      value={gifSettings.quality}
                      onChange={(e) => onUpdateGifSettings({ quality: Number(e.target.value) })}
                      className="flex-1 range-slider h-2 bg-zinc-800 rounded-lg appearance-none cursor-pointer"
                      style={{ direction: 'rtl' } as React.CSSProperties} 
                    />
                    <span className="text-[10px] text-zinc-600">极速</span>
                  </div>
               </div>
            </div>

          </div>
        )}

        {/* TEXT SETTINGS TAB */}
        {activeTab === 'text' && (
          <div className="space-y-6 animate-fadeIn">
            {/* Caption Section */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-zinc-500 text-xs font-semibold uppercase tracking-wider">文案内容</label>
                <div className="flex gap-2">
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={onGenerateEmojis}
                    isLoading={isGeneratingEmojis}
                    className="text-yellow-400 hover:text-yellow-300 h-7 px-2 text-xs"
                    icon={<Smile className="w-3 h-3" />}
                  >
                    表情
                  </Button>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={onGenerateCaptions}
                    isLoading={isGeneratingCaptions}
                    className="text-green-400 hover:text-green-300 h-7 px-2 text-xs"
                    icon={<Sparkles className="w-3 h-3" />}
                  >
                    配文
                  </Button>
                </div>
              </div>

              <textarea
                value={textOverlay.text}
                onChange={(e) => onUpdateText({ text: e.target.value })}
                placeholder="输入想要显示的文字..."
                rows={2}
                className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-4 py-3 text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-green-500/50 transition-all resize-none"
              />

              {/* AI Emoji Suggestions */}
              {generatedEmojis.length > 0 && (
                <div className="flex items-center gap-2 animate-fadeIn">
                  <span className="text-[10px] text-zinc-500">AI 推荐:</span>
                  <div className="flex flex-wrap gap-1">
                    {generatedEmojis.map((emoji, idx) => (
                      <button
                        key={idx}
                        onClick={() => onUpdateText({ text: textOverlay.text + emoji })}
                        className="text-lg hover:bg-zinc-700 rounded p-1 transition-colors"
                        title="点击追加"
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* AI Caption Suggestions */}
              {generatedCaptions.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {generatedCaptions.map((cap, idx) => (
                    <button
                      key={idx}
                      onClick={() => onUpdateText({ text: cap })}
                      className="text-xs bg-zinc-800 hover:bg-green-500/20 hover:text-green-400 hover:border-green-500/30 border border-zinc-700 text-zinc-300 px-3 py-1.5 rounded-full transition-all"
                    >
                      {cap}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Style Controls */}
            <div className="grid grid-cols-2 gap-4 pt-4 border-t border-zinc-800">
              <div className="space-y-2">
                <label className="text-zinc-500 text-xs font-medium">文字大小</label>
                <input
                  type="range"
                  min="12"
                  max="72"
                  value={textOverlay.fontSize}
                  onChange={(e) => onUpdateText({ fontSize: Number(e.target.value) })}
                  className="w-full range-slider h-2 bg-zinc-800 rounded-lg appearance-none cursor-pointer"
                />
              </div>
              <div className="space-y-2">
                <label className="text-zinc-500 text-xs font-medium">垂直位置</label>
                <input
                  type="range"
                  min="10"
                  max="90"
                  value={textOverlay.y}
                  onChange={(e) => onUpdateText({ y: Number(e.target.value) })}
                  className="w-full range-slider h-2 bg-zinc-800 rounded-lg appearance-none cursor-pointer"
                />
              </div>
            </div>

            {/* Colors */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-zinc-500 text-xs font-medium">文字颜色</label>
                <div className="flex flex-wrap gap-2">
                  {['#FFFFFF', '#000000', '#EF4444', '#FCD34D', '#22C55E'].map(c => (
                    <button
                      key={c}
                      onClick={() => onUpdateText({ color: c })}
                      className={`w-6 h-6 rounded-full border border-white/10 ${textOverlay.color === c ? 'ring-2 ring-offset-2 ring-offset-zinc-900 ring-white' : ''}`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-zinc-500 text-xs font-medium">描边颜色</label>
                <div className="flex flex-wrap gap-2">
                  {['#000000', '#FFFFFF', 'transparent'].map(c => (
                    <button
                      key={c}
                      onClick={() => onUpdateText({ strokeColor: c })}
                      className={`w-6 h-6 rounded-full border border-white/10 ${textOverlay.strokeColor === c ? 'ring-2 ring-offset-2 ring-offset-zinc-900 ring-white' : ''}`}
                      style={{ backgroundColor: c === 'transparent' ? '#333' : c }}
                    >
                      {c === 'transparent' && <div className="w-full h-[1px] bg-red-500 rotate-45 transform mt-2.5"></div>}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};