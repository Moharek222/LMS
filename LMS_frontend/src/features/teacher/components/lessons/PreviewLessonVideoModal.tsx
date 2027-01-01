import React, { useEffect, useRef, useState, useCallback } from 'react';
import videojs from 'video.js';
import type Player from 'video.js/dist/types/player';
import 'video.js/dist/video-js.css';
import {
  X,
  Video,
  Loader2,
  AlertTriangle,
  RotateCw,
  Maximize2,
  Minimize2,
  PlayCircle,
  Gauge,
} from 'lucide-react';
import type { Lesson } from '../../../lessons/types/lesson';
import { useLessonVideo } from '../../../lessons/hooks/useLessonVideo';

interface PreviewLessonVideoModalProps {
  lesson: Lesson | null;
  onClose: () => void;
}

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5, 2];

export const PreviewLessonVideoModal: React.FC<PreviewLessonVideoModalProps> = ({
  lesson,
  onClose,
}) => {
  const lessonId = lesson?._id || '';
  const { data: videoData, isLoading, isError, refetch, isFetching } = useLessonVideo(lessonId);

  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  const playerContainerRef = useRef<HTMLDivElement>(null);
  const videoNodeRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<Player | null>(null);
  const playbackSpeedRef = useRef<number>(1);

  const videoSrc = videoData?.videoUrl;

  const lockLandscape = useCallback(() => {
    try {
      const orientation = screen.orientation as ScreenOrientation & {
        lock?: (o: 'landscape' | 'portrait' | 'any') => Promise<void>;
      };
      orientation?.lock?.('landscape')?.catch(() => {});
    } catch {
      // Ignore on unsupported browsers
    }
  }, []);

  const unlockOrientation = useCallback(() => {
    try {
      const orientation = screen.orientation as ScreenOrientation & {
        unlock?: () => void;
      };
      orientation?.unlock?.();
    } catch {
      // Ignore on unsupported browsers
    }
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    const container = playerContainerRef.current;
    if (!container) return;

    if (!document.fullscreenElement) {
      container
        .requestFullscreen?.()
        .then(() => lockLandscape())
        .catch(() => {});
    } else {
      unlockOrientation();
      document.exitFullscreen?.().catch(() => {});
    }
  }, [lockLandscape, unlockOrientation]);

  const handleSpeedChange = (speed: number) => {
    setPlaybackSpeed(speed);
    playbackSpeedRef.current = speed;
    if (playerRef.current && !playerRef.current.isDisposed()) {
      playerRef.current.playbackRate(speed);
    }
  };

  // Close modal on Escape key (when not in native fullscreen)
  useEffect(() => {
    if (!lesson) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.fullscreenElement) {
        onClose();
      }
    };
    const handleFsChange = () => {
      const isNowFs = Boolean(
        playerContainerRef.current &&
          document.fullscreenElement === playerContainerRef.current
      );
      setIsFullscreen(isNowFs);
      if (isNowFs) {
        lockLandscape();
      } else {
        unlockOrientation();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('fullscreenchange', handleFsChange);
    };
  }, [lesson, onClose, lockLandscape, unlockOrientation]);

  // Initialize Video.js player
  useEffect(() => {
    if (!lesson || !videoSrc || !videoNodeRef.current) return;

    const host = videoNodeRef.current;
    host.innerHTML = '';

    const videoElement = document.createElement('video');
    videoElement.classList.add('video-js', 'vjs-big-play-centered', 'vjs-fill');
    videoElement.setAttribute('playsinline', 'true');
    videoElement.setAttribute('webkit-playsinline', 'true');
    host.appendChild(videoElement);

    const isHls = videoSrc.includes('.m3u8');
    const player = videojs(videoElement, {
      controls: true,
      autoplay: false,
      preload: 'metadata',
      fill: true,
      responsive: true,
      playbackRates: SPEED_OPTIONS,
      html5: {
        nativeControlsForTouch: false,
      },
      controlBar: {
        skipButtons: { forward: 10, backward: 10 },
      },
      sources: [
        {
          src: videoSrc,
          type: isHls ? 'application/x-mpegURL' : 'video/mp4',
        },
      ],
    });

    player.requestFullscreen = () => {
      const container = playerContainerRef.current;
      if (container?.requestFullscreen) {
        return container
          .requestFullscreen()
          .then(() => lockLandscape())
          .catch(() => {});
      }
      return Promise.resolve();
    };

    player.exitFullscreen = () => {
      unlockOrientation();
      if (document.fullscreenElement) {
        return document.exitFullscreen?.().catch(() => {}) ?? Promise.resolve();
      }
      return Promise.resolve();
    };

    playerRef.current = player;

    player.ready(() => {
      if (!player.isDisposed()) {
        player.playbackRate(playbackSpeedRef.current);
      }
    });

    return () => {
      unlockOrientation();
      if (playerRef.current && !playerRef.current.isDisposed()) {
        playerRef.current.dispose();
        playerRef.current = null;
      }
    };
  }, [lesson, videoSrc, lockLandscape, unlockOrientation]);

  if (!lesson) return null;

  return (
    <div
      dir="rtl"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 animate-in fade-in duration-200"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-3xl w-full max-w-4xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
      >
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between gap-3 bg-slate-50/60">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-teal-50 text-[#0D8A82] border border-teal-100 flex items-center justify-center shrink-0">
              <PlayCircle size={22} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2 py-0.5 rounded-lg bg-[#0D8A82]/10 text-[#0D8A82] text-[10px] font-extrabold">
                  معاينة المعلم — الدرس {lesson.order}
                </span>
              </div>
              <h3 className="text-sm sm:text-base font-extrabold text-slate-800 truncate mt-0.5">
                {videoData?.title || lesson.title}
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Quick Speed Controls */}
            <div className="hidden sm:flex items-center gap-1 bg-white border border-slate-200 rounded-xl p-1">
              <Gauge size={13} className="text-slate-400 mr-1" />
              {SPEED_OPTIONS.map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => handleSpeedChange(spd)}
                  className={`px-2 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                    playbackSpeed === spd
                      ? 'bg-[#0D8A82] text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {spd}x
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleToggleFullscreen}
              title={isFullscreen ? 'تصغير' : 'ملء الشاشة'}
              className="p-2 rounded-xl text-slate-500 hover:text-[#0D8A82] hover:bg-slate-100 border border-slate-200/70 transition cursor-pointer"
            >
              {isFullscreen ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق المعاينة"
              className="p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50 border border-slate-200/70 transition cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Video Area */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          <div
            ref={playerContainerRef}
            className={
              isFullscreen
                ? 'relative w-full h-full bg-black flex items-center justify-center'
                : 'relative w-full aspect-video bg-slate-950 rounded-2xl overflow-hidden border border-slate-900 flex items-center justify-center shadow-md'
            }
          >
            {isLoading ? (
              <div className="flex flex-col items-center justify-center text-center p-6 text-slate-300 space-y-3">
                <Loader2 size={36} className="animate-spin text-[#0D8A82]" />
                <p className="text-xs font-bold text-slate-300">جاري تجهيز معاينة الفيديو...</p>
              </div>
            ) : isError ? (
              <div className="flex flex-col items-center justify-center text-center p-6 space-y-2.5 max-w-sm">
                <AlertTriangle size={36} className="text-red-500" />
                <p className="text-xs font-bold text-slate-200">تعذر تحميل الفيديو للمعاينة</p>
                <button
                  type="button"
                  onClick={() => refetch()}
                  disabled={isFetching}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0D8A82] text-white text-xs font-bold hover:bg-teal-700 disabled:opacity-50 transition cursor-pointer"
                >
                  {isFetching ? <Loader2 size={14} className="animate-spin" /> : <RotateCw size={14} />}
                  <span>إعادة المحاولة</span>
                </button>
              </div>
            ) : !videoSrc ? (
              <div className="flex flex-col items-center justify-center text-center p-6 text-slate-400 space-y-2">
                <Video size={38} className="text-slate-600" />
                <p className="text-xs font-semibold text-slate-400">لا يوجد فيديو متاح لهذا الدرس حالياً</p>
              </div>
            ) : (
              <div ref={videoNodeRef} className="w-full h-full relative" />
            )}
          </div>

          {lesson.description && (
            <div className="rounded-2xl p-3.5 bg-slate-50 border border-slate-200/80 text-xs text-slate-600 font-medium leading-relaxed">
              <span className="font-extrabold text-slate-700 block mb-1">وصف وملاحظات الدرس:</span>
              {lesson.description}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PreviewLessonVideoModal;

