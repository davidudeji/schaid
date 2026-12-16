import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  FileText,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Square,
  Volume2,
  X,
} from 'lucide-react';

export interface ReaderMaterial {
  id: string;
  title: string;
  fileName: string;
  mimeType: string;
  wordCount?: number;
  extractedText: string;
  completed?: boolean;
}

interface ReadAloudReaderProps {
  material: ReaderMaterial | null;
  onClose: () => void;
  onToggleProgress?: (materialId: string, completed: boolean) => void;
}

interface Token {
  text: string;
  start: number;
  end: number;
  isWord: boolean;
}

function tokenizeParagraph(paragraph: string): Token[] {
  const tokens: Token[] = [];
  const regex = /(\S+|\s+)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(paragraph)) !== null) {
    tokens.push({
      text: match[0],
      start: match.index,
      end: match.index + match[0].length,
      isWord: /\S/.test(match[0]),
    });
  }
  return tokens;
}

export default function ReadAloudReader({
  material,
  onClose,
  onToggleProgress,
}: ReadAloudReaderProps) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceUri, setSelectedVoiceUri] = useState<string>('');
  const [rate, setRate] = useState<number>(1.0);
  const [pitch, setPitch] = useState<number>(1.0);
  const [status, setStatus] = useState<'idle' | 'playing' | 'paused'>('idle');
  const [activeParagraphIdx, setActiveParagraphIdx] = useState<number>(0);
  const [activeCharRange, setActiveCharRange] = useState<{ start: number; end: number } | null>(null);
  const [syncHighlight, setSyncHighlight] = useState<boolean>(true);

  const isSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const cancelledRef = useRef(false);
  const activeParaRef = useRef<HTMLParagraphElement | null>(null);

  const paragraphs = useMemo(() => {
    if (!material?.extractedText) return [];
    return material.extractedText
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);
  }, [material]);

  const tokenizedParagraphs = useMemo(
    () => paragraphs.map((p) => tokenizeParagraph(p)),
    [paragraphs],
  );

  // Load available browser system voices
  useEffect(() => {
    if (!isSupported) return;
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices();
      setVoices(list);
      if (list.length > 0 && !selectedVoiceUri) {
        const english = list.find((v) => v.lang.startsWith('en')) ?? list[0];
        setSelectedVoiceUri(english.voiceURI);
      }
    };
    loadVoices();
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
    };
  }, [isSupported, selectedVoiceUri]);

  // Cancel speech on close or material change
  useEffect(() => {
    setStatus('idle');
    setActiveParagraphIdx(0);
    setActiveCharRange(null);
    return () => {
      if (isSupported) {
        cancelledRef.current = true;
        window.speechSynthesis.cancel();
      }
    };
  }, [material?.id, isSupported]);

  // Close on Escape key
  useEffect(() => {
    if (!material) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Scroll active paragraph into view gently
  useEffect(() => {
    if (status === 'playing' && syncHighlight && activeParaRef.current) {
      activeParaRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [activeParagraphIdx, status, syncHighlight]);

  function speakParagraph(index: number) {
    if (!isSupported || index < 0 || index >= paragraphs.length) {
      setStatus('idle');
      setActiveCharRange(null);
      return;
    }

    cancelledRef.current = false;
    window.speechSynthesis.cancel();

    const text = paragraphs[index];
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = rate;
    utterance.pitch = pitch;

    const chosen = voices.find((v) => v.voiceURI === selectedVoiceUri);
    if (chosen) utterance.voice = chosen;

    setActiveParagraphIdx(index);
    setActiveCharRange(null);
    setStatus('playing');

    utterance.onboundary = (event) => {
      if (event.name === 'word') {
        const start = event.charIndex;
        const len = event.charLength && event.charLength > 0
          ? event.charLength
          : (text.slice(start).match(/^\S+/)?.[0].length ?? 1);
        setActiveCharRange({ start, end: start + len });
      }
    };

    utterance.onend = () => {
      if (cancelledRef.current) return;
      if (index + 1 < paragraphs.length) {
        speakParagraph(index + 1);
      } else {
        setStatus('idle');
        setActiveCharRange(null);
        setActiveParagraphIdx(0);
      }
    };

    utterance.onerror = () => {
      if (!cancelledRef.current) {
        setStatus('idle');
        setActiveCharRange(null);
      }
    };

    window.speechSynthesis.speak(utterance);
  }

  function handlePlayOrResume() {
    if (!isSupported || paragraphs.length === 0) return;
    if (status === 'paused') {
      window.speechSynthesis.resume();
      setStatus('playing');
      return;
    }
    speakParagraph(activeParagraphIdx);
  }

  function handlePause() {
    if (!isSupported) return;
    if (status === 'playing') {
      window.speechSynthesis.pause();
      setStatus('paused');
    }
  }

  function handleStop() {
    if (!isSupported) return;
    cancelledRef.current = true;
    window.speechSynthesis.cancel();
    setStatus('idle');
    setActiveCharRange(null);
    setActiveParagraphIdx(0);
  }

  function handleClose() {
    if (isSupported) {
      cancelledRef.current = true;
      window.speechSynthesis.cancel();
    }
    onClose();
  }

  if (!material) return null;

  return (
    <div
      className="foundation-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`Read Aloud Document Reader: ${material.title}`}
      style={{ zIndex: 1000, padding: 20 }}
      onMouseDown={handleClose}
    >
      <div
        onMouseDown={(e) => e.stopPropagation()}
        style={{
          width: 'min(960px, 100%)',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-medium)',
          borderRadius: 16,
          overflow: 'hidden',
          boxShadow: '0 24px 64px rgba(0, 0, 0, 0.45)',
        }}
      >
        {/* Header */}
        <header
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            padding: '14px 20px',
            borderBottom: '1px solid var(--border)',
            background: 'var(--bg-elevated)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <span
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                display: 'grid',
                placeItems: 'center',
                background: 'var(--indigo-glow)',
                color: 'var(--indigo-400)',
                flexShrink: 0,
              }}
            >
              <FileText size={18} />
            </span>
            <div style={{ minWidth: 0 }}>
              <h2
                style={{
                  margin: 0,
                  fontSize: 16,
                  color: 'var(--text-primary)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {material.title}
              </h2>
              <p style={{ margin: 0, fontSize: 12, color: 'var(--text-muted)' }}>
                {material.fileName}
                {material.wordCount ? ` · ${material.wordCount} words` : ''}
                {paragraphs.length > 0 ? ` · ${paragraphs.length} paragraphs` : ''}
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {onToggleProgress && (
              <button
                type="button"
                className={material.completed ? 'foundation-primary' : 'foundation-secondary'}
                onClick={() => onToggleProgress(material.id, !material.completed)}
              >
                {material.completed ? <CheckCircle2 size={15} /> : <Circle size={15} />}
                {material.completed ? 'Studied' : 'Mark as studied'}
              </button>
            )}
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close document reader"
              style={{
                width: 34,
                height: 34,
                borderRadius: 8,
                border: '1px solid var(--border)',
                background: 'transparent',
                color: 'var(--text-secondary)',
                display: 'grid',
                placeItems: 'center',
                cursor: 'pointer',
              }}
            >
              <X size={18} />
            </button>
          </div>
        </header>

        {/* Audio Player Toolbar */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 14,
            padding: '12px 20px',
            borderBottom: '1px solid var(--border)',
            background: 'var(--bg-subtle, rgba(255,255,255,0.02))',
          }}
        >
          {/* Playback controls */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button
              type="button"
              className="foundation-secondary"
              disabled={!isSupported || activeParagraphIdx <= 0}
              onClick={() => speakParagraph(Math.max(0, activeParagraphIdx - 1))}
              title="Previous paragraph"
              aria-label="Previous paragraph"
              style={{ padding: '0 10px', height: 34 }}
            >
              <SkipBack size={14} />
            </button>

            {status === 'playing' ? (
              <button
                type="button"
                className="foundation-primary"
                onClick={handlePause}
                aria-label="Pause reading"
                style={{ height: 34 }}
              >
                <Pause size={14} /> Pause
              </button>
            ) : (
              <button
                type="button"
                className="foundation-primary"
                disabled={!isSupported || paragraphs.length === 0}
                onClick={handlePlayOrResume}
                aria-label={status === 'paused' ? 'Resume reading' : 'Play Read Aloud'}
                style={{ height: 34 }}
              >
                <Play size={14} /> {status === 'paused' ? 'Resume' : 'Read Aloud'}
              </button>
            )}

            <button
              type="button"
              className="foundation-secondary"
              disabled={!isSupported || status === 'idle'}
              onClick={handleStop}
              aria-label="Stop reading"
              style={{ height: 34 }}
            >
              <Square size={13} /> Stop
            </button>

            <button
              type="button"
              className="foundation-secondary"
              disabled={!isSupported || activeParagraphIdx >= paragraphs.length - 1}
              onClick={() => speakParagraph(Math.min(paragraphs.length - 1, activeParagraphIdx + 1))}
              title="Next paragraph"
              aria-label="Next paragraph"
              style={{ padding: '0 10px', height: 34 }}
            >
              <SkipForward size={14} />
            </button>
          </div>

          {/* Speed slider (0.5x to 2x) */}
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              fontSize: 12,
              color: 'var(--text-secondary)',
            }}
          >
            <span>Speed</span>
            <input
              type="range"
              min="0.5"
              max="2"
              step="0.1"
              value={rate}
              aria-label="Speech speed"
              onChange={(e) => setRate(Number(e.target.value))}
              style={{ width: 84 }}
            />
            <strong style={{ minWidth: 34, color: 'var(--text-primary)' }}>{rate.toFixed(1)}x</strong>
          </label>

          {/* Pitch slider */}
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              fontSize: 12,
              color: 'var(--text-secondary)',
            }}
          >
            <span>Pitch</span>
            <input
              type="range"
              min="0.5"
              max="2"
              step="0.1"
              value={pitch}
              aria-label="Speech pitch"
              onChange={(e) => setPitch(Number(e.target.value))}
              style={{ width: 76 }}
            />
            <strong style={{ minWidth: 28, color: 'var(--text-primary)' }}>{pitch.toFixed(1)}</strong>
          </label>

          {/* Voice selector */}
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 12,
              color: 'var(--text-secondary)',
              flex: '1 1 200px',
              minWidth: 180,
            }}
          >
            <Volume2 size={14} />
            <select
              aria-label="Select voice"
              value={selectedVoiceUri}
              onChange={(e) => setSelectedVoiceUri(e.target.value)}
              style={{
                flex: 1,
                height: 32,
                borderRadius: 8,
                border: '1px solid var(--border-medium)',
                background: 'var(--bg-elevated)',
                color: 'var(--text-primary)',
                padding: '0 8px',
                fontSize: 12,
              }}
            >
              {voices.length === 0 ? (
                <option value="">System default voice</option>
              ) : (
                voices.map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI}>
                    {v.name} ({v.lang})
                  </option>
                ))
              )}
            </select>
          </label>

          {/* Visual sync toggle */}
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 12,
              color: 'var(--text-secondary)',
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={syncHighlight}
              onChange={(e) => setSyncHighlight(e.target.checked)}
            />
            <span>Visual sync</span>
          </label>
        </div>

        {!isSupported && (
          <div className="auth-notice" role="status" style={{ margin: '12px 20px 0' }}>
            Web Speech API (SpeechSynthesis) is not supported in this browser. You can still read the extracted document text below.
          </div>
        )}

        {/* Document Body */}
        <div
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '28px 36px',
            lineHeight: 1.8,
            fontSize: 16,
            color: 'var(--text-primary)',
          }}
        >
          {paragraphs.length === 0 ? (
            <p style={{ color: 'var(--text-muted)' }}>No readable text could be extracted from this document.</p>
          ) : (
            <div style={{ maxWidth: 740, margin: '0 auto', display: 'grid', gap: 18 }}>
              {paragraphs.map((_para, pIdx) => {
                const isActivePara = syncHighlight && status !== 'idle' && pIdx === activeParagraphIdx;
                const tokens = tokenizedParagraphs[pIdx];

                return (
                  <p
                    key={pIdx}
                    ref={isActivePara ? activeParaRef : null}
                    onClick={() => speakParagraph(pIdx)}
                    title="Click paragraph to read from here"
                    style={{
                      margin: 0,
                      padding: '10px 14px',
                      borderRadius: 10,
                      cursor: 'pointer',
                      transition: 'background 0.15s ease, border-color 0.15s ease',
                      background: isActivePara ? 'rgba(99, 102, 241, 0.10)' : 'transparent',
                      borderLeft: isActivePara ? '3px solid var(--indigo-400)' : '3px solid transparent',
                    }}
                  >
                    {tokens.map((tok, tIdx) => {
                      const isActiveWord =
                        isActivePara &&
                        activeCharRange !== null &&
                        tok.isWord &&
                        tok.start < activeCharRange.end &&
                        tok.end > activeCharRange.start;

                      if (!isActiveWord) {
                        return <span key={tIdx}>{tok.text}</span>;
                      }
                      return (
                        <mark
                          key={tIdx}
                          style={{
                            background: 'var(--indigo-400)',
                            color: '#ffffff',
                            borderRadius: 4,
                            padding: '1px 3px',
                          }}
                        >
                          {tok.text}
                        </mark>
                      );
                    })}
                  </p>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
