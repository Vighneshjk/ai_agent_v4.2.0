'use client';

import { useRef, useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useJarvisStore, OrbState } from '@/store/jarvisStore';

interface OrbConfig {
  orbColor: number;
  emissiveColor: number;
  rotationSpeed: number;
  scale: { min: number; max: number; period: number };
  particleColor: number;
  rings: boolean;
  ringColor: string;
}

const ORB_CONFIGS: Record<OrbState, OrbConfig> = {
  idle: {
    orbColor: 0x0077cc,
    emissiveColor: 0x003366,
    rotationSpeed: 0.003,
    scale: { min: 1.0, max: 1.05, period: 3000 },
    particleColor: 0x88ccff,
    rings: false,
    ringColor: '#00BFFF',
  },
  listening: {
    orbColor: 0x00ffff,
    emissiveColor: 0x00aaaa,
    rotationSpeed: 0.006,
    scale: { min: 1.0, max: 1.3, period: 800 },
    particleColor: 0x00ffff,
    rings: false,
    ringColor: '#00FFFF',
  },
  thinking: {
    orbColor: 0xffb300,
    emissiveColor: 0xff6600,
    rotationSpeed: 0.015,
    scale: { min: 1.0, max: 1.08, period: 1500 },
    particleColor: 0xffcc00,
    rings: false,
    ringColor: '#FFB300',
  },
  speaking: {
    orbColor: 0x00bfff,
    emissiveColor: 0x0066aa,
    rotationSpeed: 0.005,
    scale: { min: 1.0, max: 1.1, period: 1200 },
    particleColor: 0x44ddff,
    rings: true,
    ringColor: '#00BFFF',
  },
  error: {
    orbColor: 0xff2244,
    emissiveColor: 0x880011,
    rotationSpeed: 0.002,
    scale: { min: 0.98, max: 1.02, period: 500 },
    particleColor: 0xff4466,
    rings: false,
    ringColor: '#FF2244',
  },
};

const PARTICLE_COUNT = 200;

export default function JarvisOrb() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const orbRef = useRef<THREE.Mesh | null>(null);
  const particlesRef = useRef<THREE.Points | null>(null);
  const glowRef = useRef<THREE.Mesh | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const clockRef = useRef(new THREE.Clock());

  const orbState = useJarvisStore((s) => s.orbState);
  const micAmplitude = useJarvisStore((s) => s.micAmplitude);

  // ── Initialize Three.js Scene ─────────────────────
  useEffect(() => {
    if (!canvasRef.current) return;
    const canvas = canvasRef.current;
    const width = canvas.offsetWidth || 500;
    const height = canvas.offsetHeight || 500;

    // Renderer
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);
    rendererRef.current = renderer;

    // Scene
    const scene = new THREE.Scene();
    sceneRef.current = scene;

    // Camera
    const camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 100);
    camera.position.z = 4;
    cameraRef.current = camera;

    // ── Lighting ──────────────────────────────────
    const ambientLight = new THREE.AmbientLight(0x001133, 2);
    scene.add(ambientLight);

    const pointLight1 = new THREE.PointLight(0x00bfff, 3, 10);
    pointLight1.position.set(2, 2, 2);
    scene.add(pointLight1);

    const pointLight2 = new THREE.PointLight(0x003366, 2, 8);
    pointLight2.position.set(-2, -1, 1);
    scene.add(pointLight2);

    // ── Orb Core ──────────────────────────────────
    const orbGeometry = new THREE.SphereGeometry(1, 64, 64);
    const orbMaterial = new THREE.MeshPhongMaterial({
      color: 0x0077cc,
      emissive: 0x003366,
      emissiveIntensity: 0.8,
      shininess: 100,
      specular: 0x44aaff,
      transparent: true,
      opacity: 0.9,
    });
    const orb = new THREE.Mesh(orbGeometry, orbMaterial);
    scene.add(orb);
    orbRef.current = orb;

    // ── Inner Glow ────────────────────────────────
    const glowGeometry = new THREE.SphereGeometry(0.95, 32, 32);
    const glowMaterial = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.15,
    });
    const glowMesh = new THREE.Mesh(glowGeometry, glowMaterial);
    orb.add(glowMesh);
    glowRef.current = glowMesh;

    // ── Outer Glow Halo ───────────────────────────
    const haloGeometry = new THREE.SphereGeometry(1.15, 32, 32);
    const haloMaterial = new THREE.MeshBasicMaterial({
      color: 0x00bfff,
      transparent: true,
      opacity: 0.06,
      side: THREE.BackSide,
    });
    orb.add(new THREE.Mesh(haloGeometry, haloMaterial));

    // ── Energy Ring ───────────────────────────────
    const ringGeometry = new THREE.TorusGeometry(1.3, 0.02, 16, 100);
    const ringMaterial = new THREE.MeshBasicMaterial({
      color: 0x00bfff,
      transparent: true,
      opacity: 0.4,
    });
    const ring = new THREE.Mesh(ringGeometry, ringMaterial);
    ring.rotation.x = Math.PI / 6;
    scene.add(ring);

    // ── Particles ─────────────────────────────────
    const particlePositions = new Float32Array(PARTICLE_COUNT * 3);
    const particleSizes = new Float32Array(PARTICLE_COUNT);
    const particleOrbitData = new Float32Array(PARTICLE_COUNT * 4); // angle, radius, speed, height

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 1.5 + Math.random() * 1.5;
      const speed = 0.001 + Math.random() * 0.003;
      const height = (Math.random() - 0.5) * 2;

      particleOrbitData[i * 4 + 0] = angle;
      particleOrbitData[i * 4 + 1] = radius;
      particleOrbitData[i * 4 + 2] = speed;
      particleOrbitData[i * 4 + 3] = height;

      particlePositions[i * 3] = Math.cos(angle) * radius;
      particlePositions[i * 3 + 1] = height;
      particlePositions[i * 3 + 2] = Math.sin(angle) * radius;

      particleSizes[i] = 1 + Math.random() * 2;
    }

    const particleGeometry = new THREE.BufferGeometry();
    particleGeometry.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
    particleGeometry.setAttribute('size', new THREE.BufferAttribute(particleSizes, 1));

    const particleMaterial = new THREE.PointsMaterial({
      color: 0x88ccff,
      size: 0.04,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.7,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const particles = new THREE.Points(particleGeometry, particleMaterial);
    scene.add(particles);
    particlesRef.current = particles;

    // Store orbit data for animation
    (particles as any)._orbitData = particleOrbitData;

    // ── Animation Loop ────────────────────────────
    const animate = () => {
      animFrameRef.current = requestAnimationFrame(animate);
      const elapsed = clockRef.current.getElapsedTime() * 1000;
      const state = useJarvisStore.getState().orbState;
      const config = ORB_CONFIGS[state];

      // Rotate orb
      orb.rotation.y += config.rotationSpeed;
      orb.rotation.x += config.rotationSpeed * 0.3;
      ring.rotation.y += 0.002;

      // Scale breathing/pulsing
      const { min, max, period } = config.scale;
      const t = (Math.sin((elapsed / period) * Math.PI) + 1) / 2;
      const currentScale = min + (max - min) * t;
      orb.scale.setScalar(currentScale);

      // Update particle orbits (antigravity effect)
      const amp = useJarvisStore.getState().micAmplitude;
      const isActive = state === 'listening' || state === 'speaking';
      const orbitData: Float32Array = (particles as any)._orbitData;
      const positions = particleGeometry.attributes.position as THREE.BufferAttribute;

      for (let i = 0; i < PARTICLE_COUNT; i++) {
        orbitData[i * 4 + 0] += orbitData[i * 4 + 2] * (isActive ? 3 + amp * 5 : 1);
        const angle = orbitData[i * 4 + 0];
        const baseRadius = orbitData[i * 4 + 1];
        const radius = isActive
          ? baseRadius * (0.6 + amp * 0.4)
          : baseRadius;

        positions.setXYZ(
          i,
          Math.cos(angle) * radius,
          orbitData[i * 4 + 3] + Math.sin(elapsed * 0.001 + i) * 0.05,
          Math.sin(angle) * radius
        );
      }
      positions.needsUpdate = true;

      // Update material colors
      const orbMat = orb.material as THREE.MeshPhongMaterial;
      const targetColor = new THREE.Color(config.orbColor);
      orbMat.color.lerp(targetColor, 0.05);
      orbMat.emissive.lerp(new THREE.Color(config.emissiveColor), 0.05);

      const partMat = particles.material as THREE.PointsMaterial;
      partMat.color.lerp(new THREE.Color(config.particleColor), 0.05);

      renderer.render(scene, camera);
    };

    animate();

    // ── Resize Handler ────────────────────────────
    const handleResize = () => {
      const w = canvas.offsetWidth;
      const h = canvas.offsetHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      renderer.dispose();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="relative w-full h-full flex items-center justify-center">
      {/* Three.js Canvas */}
      <canvas
        ref={canvasRef}
        className="w-full h-full"
        style={{ background: 'transparent' }}
      />

      {/* Speaking rings overlay (SVG) */}
      {orbState === 'speaking' && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="absolute rounded-full border border-cyan-400 speaking-ring"
              style={{
                width: `${120 + i * 60}px`,
                height: `${120 + i * 60}px`,
                animationDelay: `${i * 0.25}s`,
                opacity: 0,
              }}
            />
          ))}
        </div>
      )}

      {/* State label */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2">
        <span
          className="font-mono text-xs tracking-widest uppercase"
          style={{ color: `#${ORB_CONFIGS[orbState].orbColor.toString(16).padStart(6, '0')}` }}
        >
          {orbState === 'idle' && '● STANDBY'}
          {orbState === 'listening' && '◉ LISTENING'}
          {orbState === 'thinking' && '◈ PROCESSING'}
          {orbState === 'speaking' && '◎ SPEAKING'}
          {orbState === 'error' && '⚠ ERROR'}
        </span>
      </div>
    </div>
  );
}
