'use client';

import { useRef, useState, useCallback, useEffect } from 'react';
import { BAND_TABLE, bandEdgesForSelection, buildBandGraph, type BandGraph, type BandId } from '@/features/instrument';
import { demoPair } from '@/lib/audio-manifest';

interface DemoAudioReturn {
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  analyserNode: AnalyserNode | null;
  loadState: 'idle' | 'loading' | 'ready' | 'error';
  handlePlayPause: () => Promise<void>;
  crossfade: number;
  setCrossfade: (v: number) => void;
  activeBands: Set<BandId>;
  toggleBand: (band: BandId) => void;
}

export function useDemoAudio(): DemoAudioReturn {
  const audioCtxRef = useRef<AudioContext | null>(null);
  const healthyBufRef = useRef<AudioBuffer | null>(null);
  const degradedBufRef = useRef<AudioBuffer | null>(null);
  const healthySourceRef = useRef<AudioBufferSourceNode | null>(null);
  const degradedSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const healthyGainRef = useRef<GainNode | null>(null);
  const degradedGainRef = useRef<GainNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const startTimeRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const pendingPlayRef = useRef(false);
  // Synchronous guard: `loadState` is a render-closure value and is stale for a
  // second click that lands before React re-renders, which would build a second
  // AudioContext and graph (REVIEW CR-02, same stale-closure pattern).
  const initStartedRef = useRef(false);

  // The one band graph (the production buildBandGraph over the cited BAND_TABLE edges). The analyser sits
  // before it, so the live spectrogram keeps showing the whole recording.
  const bandGraphRef = useRef<BandGraph | null>(null);

  // Merger node that sums the two crossfade gains
  const mergerGainRef = useRef<GainNode | null>(null);

  const [loadState, setLoadState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [analyserNode, setAnalyserNode] = useState<AnalyserNode | null>(null);
  const [crossfade, setCrossfadeState] = useState(0);
  const [activeBands, setActiveBands] = useState<Set<BandId>>(() => new Set(BAND_TABLE.map((band) => band.id)));
  // Mirrors `activeBands` so the graph, built later, starts on the band already chosen.
  const activeBandsRef = useRef<Set<BandId>>(new Set(BAND_TABLE.map((band) => band.id)));

  const initAudio = useCallback(async () => {
    if (initStartedRef.current) return;
    initStartedRef.current = true;
    setLoadState('loading');
    try {
      const AudioContextClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioContextClass();
      audioCtxRef.current = ctx;

      const pair = demoPair();
      const [hRes, dRes] = await Promise.all([
        fetch(pair.a.url_path),
        fetch(pair.b.url_path),
      ]);
      if (!hRes.ok || !dRes.ok) throw new Error('Failed to load audio');

      const [hBuf, dBuf] = await Promise.all([
        ctx.decodeAudioData(await hRes.arrayBuffer()),
        ctx.decodeAudioData(await dRes.arrayBuffer()),
      ]);
      healthyBufRef.current = hBuf;
      degradedBufRef.current = dBuf;
      setDuration(hBuf.duration);

      // --- Crossfade gain nodes (healthy vs degraded) ---
      const hGain = ctx.createGain();
      hGain.gain.value = 1;
      healthyGainRef.current = hGain;

      const dGain = ctx.createGain();
      dGain.gain.value = 0;
      degradedGainRef.current = dGain;

      // --- Merger: both crossfade gains feed into this node ---
      const merger = ctx.createGain();
      merger.gain.value = 1;
      mergerGainRef.current = merger;

      hGain.connect(merger);
      dGain.connect(merger);

      // --- Analyser, then the band graph ---
      //   merger --> analyser --> buildBandGraph (bypass, or the cited band-pass) --> destination
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0.8;
      analyserRef.current = analyser;
      setAnalyserNode(analyser);

      merger.connect(analyser);
      const graph = buildBandGraph(ctx, analyser, ctx.destination);
      graph.snap(bandEdgesForSelection(activeBandsRef.current));
      bandGraphRef.current = graph;

      setLoadState('ready');
    } catch {
      setLoadState('error');
    }
  }, []);

  const startPlayback = useCallback(() => {
    const ctx = audioCtxRef.current;
    const hBuf = healthyBufRef.current;
    const dBuf = degradedBufRef.current;
    const hGain = healthyGainRef.current;
    const dGain = degradedGainRef.current;
    if (!ctx || !hBuf || !dBuf || !hGain || !dGain) return;

    if (ctx.state === 'suspended') ctx.resume();

    // Idempotent: never leave a previous pair of looping sources running.
    try { healthySourceRef.current?.stop(); } catch { /* noop */ }
    try { degradedSourceRef.current?.stop(); } catch { /* noop */ }
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);

    const hSource = ctx.createBufferSource();
    hSource.buffer = hBuf;
    hSource.connect(hGain);
    const dSource = ctx.createBufferSource();
    dSource.buffer = dBuf;
    dSource.connect(dGain);

    healthySourceRef.current = hSource;
    degradedSourceRef.current = dSource;

    // Loop both sources so audio restarts seamlessly
    hSource.loop = true;
    dSource.loop = true;

    startTimeRef.current = ctx.currentTime;
    hSource.start(0);
    dSource.start(0);
    setIsPlaying(true);

    const tick = () => {
      if (!audioCtxRef.current) return;
      const elapsed = audioCtxRef.current.currentTime - startTimeRef.current;
      // Wrap current time for looping display
      setCurrentTime(elapsed % hBuf.duration);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, []);

  const stopPlayback = useCallback(() => {
    try { healthySourceRef.current?.stop(); } catch { /* noop */ }
    try { degradedSourceRef.current?.stop(); } catch { /* noop */ }
    healthySourceRef.current = null;
    degradedSourceRef.current = null;
    setIsPlaying(false);
    setCurrentTime(0);
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
  }, []);

  const handlePlayPause = useCallback(async () => {
    if (loadState === 'idle') {
      pendingPlayRef.current = true;
      await initAudio();
      return;
    }
    if (loadState !== 'ready') return;
    if (isPlaying) stopPlayback();
    else startPlayback();
  }, [loadState, isPlaying, initAudio, startPlayback, stopPlayback]);

  useEffect(() => {
    if (loadState === 'ready' && pendingPlayRef.current) {
      pendingPlayRef.current = false;
      startPlayback();
    }
  }, [loadState, startPlayback]);

  const setCrossfade = useCallback((v: number) => {
    setCrossfadeState(v);
    // Equal-power crossfade: avoids volume dip at 50%
    const angle = v * Math.PI / 2;
    if (healthyGainRef.current) {
      healthyGainRef.current.gain.setValueAtTime(
        Math.cos(angle),
        audioCtxRef.current?.currentTime ?? 0
      );
    }
    if (degradedGainRef.current) {
      degradedGainRef.current.gain.setValueAtTime(
        Math.sin(angle),
        audioCtxRef.current?.currentTime ?? 0
      );
    }
  }, []);

  const toggleBand = useCallback((band: BandId) => {
    const prev = activeBandsRef.current;
    const next = new Set(prev);
    if (next.has(band)) {
      // At least one band stays on.
      if (next.size <= 1) return;
      next.delete(band);
    } else {
      next.add(band);
    }
    activeBandsRef.current = next;
    setActiveBands(next);
    bandGraphRef.current?.setBand(bandEdgesForSelection(next));
  }, []);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      try { healthySourceRef.current?.stop(); } catch { /* noop */ }
      try { degradedSourceRef.current?.stop(); } catch { /* noop */ }
      bandGraphRef.current?.disconnect();
      bandGraphRef.current = null;
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        audioCtxRef.current.close();
      }
    };
  }, []);

  return {
    isPlaying,
    currentTime,
    duration,
    analyserNode,
    loadState,
    handlePlayPause,
    crossfade,
    setCrossfade,
    activeBands,
    toggleBand,
  };
}
