'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { IntroMotionState } from './introTypes';

interface ChessboardScene3DProps {
  motionStateRef: React.RefObject<IntroMotionState>;
  onReady?: () => void;
  onWebGLUnavailable?: () => void;
}

// Pre-allocated reusable objects outside render loop (zero GC in useFrame)
const _lookTarget = new THREE.Vector3();

function detectWebGLProfile(): { available: boolean; isSoftwareGl: boolean } {
  if (typeof window === 'undefined') {
    return { available: true, isSoftwareGl: false };
  }
  try {
    const probeCanvas = document.createElement('canvas');
    const gl =
      (probeCanvas.getContext('webgl2') as WebGL2RenderingContext | null) ||
      (probeCanvas.getContext('webgl') as WebGLRenderingContext | null);
    if (!gl) {
      return { available: false, isSoftwareGl: true };
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return { available: true, isSoftwareGl };
  } catch {
    return { available: false, isSoftwareGl: true };
  }
}

/**
 * Generates a crisp high-resolution procedural CanvasTexture for the
 * 3D board-level "KINETIC" neon-green holographic composition (Stage 1).
 */
function createBoardKineticTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Subtle glowing radial aura behind KINETIC on the chessboard
    const glow = ctx.createRadialGradient(512, 160, 20, 512, 160, 440);
    glow.addColorStop(0, 'rgba(57, 255, 20, 0.24)');
    glow.addColorStop(0.55, 'rgba(0, 212, 255, 0.12)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle geometric neon frame hairlines
    ctx.strokeStyle = 'rgba(0, 212, 255, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(110, 258);
    ctx.lineTo(914, 258);
    ctx.stroke();

    // Neon green KINETIC lettering
    ctx.font = '800 132px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Outer neon bloom pass
    ctx.shadowColor = 'rgba(57, 255, 20, 0.95)';
    ctx.shadowBlur = 32;
    ctx.fillStyle = '#39FF14';
    ctx.fillText('K I N E T I C', 512, 152);

    // Crisp bright core pass
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#C9FFBA';
    ctx.fillText('K I N E T I C', 512, 152);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a soft radial glow texture for contact shadow / neon halo planes.
 */
function createRadialGlowTexture(innerRgba: string, midRgba: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 4, 128, 128, 124);
    grad.addColorStop(0, innerRgba);
    grad.addColorStop(0.45, midRgba);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// Studio environment & tone mapping are configured via declarative JSX (<color>, <fogExp2>)
// and <Canvas onCreated> so hook return values are never mutated.

/**
 * Procedural 8x8 Dark Cinematic Chessboard built with InstancedMesh tiles,
 * luminous under-grid seams, beveled obsidian plinth, and neon perimeter rails.
 */
function CinematicChessboard({
  motionStateRef,
  shadowsEnabled,
}: {
  motionStateRef: React.RefObject<IntroMotionState>;
  shadowsEnabled: boolean;
}) {
  const { gl } = useThree();
  const lightTilesRef = useRef<THREE.InstancedMesh>(null);
  const darkTilesRef = useRef<THREE.InstancedMesh>(null);
  const kineticPlaneMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const blueRailMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const greenRailMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const { tileGeo, lightTileMat, darkTileMat, kineticTex, boardGlowTex } = useMemo(() => {
    const geo = new THREE.BoxGeometry(0.94, 0.08, 0.94);

    const lMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#1B376A'),
      metalness: 0.45,
      roughness: 0.22,
      clearcoat: 0.85,
      clearcoatRoughness: 0.14,
      emissive: new THREE.Color('#071B3D'),
      emissiveIntensity: 0.55,
    });

    const dMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#060D1E'),
      metalness: 0.55,
      roughness: 0.16,
      clearcoat: 0.95,
      clearcoatRoughness: 0.1,
      emissive: new THREE.Color('#020612'),
      emissiveIntensity: 0.25,
    });

    const maxAniso = gl.capabilities.getMaxAnisotropy();
    const kTex = createBoardKineticTexture(maxAniso);
    const gTex = createRadialGlowTexture('rgba(0, 212, 255, 0.34)', 'rgba(57, 255, 20, 0.12)');

    return {
      tileGeo: geo,
      lightTileMat: lMat,
      darkTileMat: dMat,
      kineticTex: kTex,
      boardGlowTex: gTex,
    };
  }, [gl]);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    let lightIdx = 0;
    let darkIdx = 0;

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const x = (c - 3.5) * 1.0;
        const z = (r - 3.5) * 1.0;
        dummy.position.set(x, -0.04, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();

        if ((r + c) % 2 === 0) {
          lightTilesRef.current?.setMatrixAt(lightIdx++, dummy.matrix);
        } else {
          darkTilesRef.current?.setMatrixAt(darkIdx++, dummy.matrix);
        }
      }
    }

    if (lightTilesRef.current) {
      lightTilesRef.current.instanceMatrix.needsUpdate = true;
      lightTilesRef.current.computeBoundingSphere();
    }
    if (darkTilesRef.current) {
      darkTilesRef.current.instanceMatrix.needsUpdate = true;
      darkTilesRef.current.computeBoundingSphere();
    }
  }, []);

  useEffect(() => {
    return () => {
      tileGeo.dispose();
      lightTileMat.dispose();
      darkTileMat.dispose();
      kineticTex.dispose();
      boardGlowTex.dispose();
    };
  }, [tileGeo, lightTileMat, darkTileMat, kineticTex, boardGlowTex]);

  useFrame(() => {
    const s = motionStateRef.current;
    if (kineticPlaneMatRef.current) {
      kineticPlaneMatRef.current.opacity = s.boardKineticOpacity;
    }
    if (blueRailMatRef.current) {
      blueRailMatRef.current.emissiveIntensity = 1.6 * s.boardNeonIntensity;
    }
    if (greenRailMatRef.current) {
      greenRailMatRef.current.emissiveIntensity = 1.45 * s.boardNeonIntensity;
    }
  });

  return (
    <group>
      {/* Vast Dark Studio Ground Plane fading seamlessly into horizon fog */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.44, 0]} receiveShadow={shadowsEnabled}>
        <planeGeometry args={[52, 52]} />
        <meshStandardMaterial color="#020510" metalness={0.35} roughness={0.65} />
      </mesh>

      {/* Solid Obsidian Chessboard Plinth Base */}
      <mesh position={[0, -0.24, 0]} receiveShadow={shadowsEnabled} castShadow={shadowsEnabled}>
        <boxGeometry args={[8.75, 0.36, 8.75]} />
        <meshPhysicalMaterial
          color="#050B18"
          metalness={0.78}
          roughness={0.28}
          clearcoat={0.5}
        />
      </mesh>

      {/* Luminous Cyan Grid Backing Plate visible through subtle tile seams */}
      <mesh position={[0, -0.055, 0]}>
        <boxGeometry args={[8.06, 0.04, 8.06]} />
        <meshStandardMaterial
          color="#072242"
          emissive="#00B8FF"
          emissiveIntensity={0.62}
          metalness={0.5}
          roughness={0.35}
        />
      </mesh>

      {/* 32 Light Midnight-Sapphire Tiles (InstancedMesh) */}
      <instancedMesh
        ref={lightTilesRef}
        args={[tileGeo, lightTileMat, 32]}
        receiveShadow={shadowsEnabled}
        frustumCulled={false}
      />

      {/* 32 Deep Obsidian Tiles (InstancedMesh) */}
      <instancedMesh
        ref={darkTilesRef}
        args={[tileGeo, darkTileMat, 32]}
        receiveShadow={shadowsEnabled}
        frustumCulled={false}
      />

      {/* Neon Green North & South Board Perimeter Rails */}
      <mesh position={[0, 0.015, -4.18]}>
        <boxGeometry args={[8.42, 0.055, 0.07]} />
        <meshStandardMaterial
          ref={greenRailMatRef}
          color="#39FF14"
          emissive="#39FF14"
          emissiveIntensity={1.45}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[0, 0.015, 4.18]}>
        <boxGeometry args={[8.42, 0.055, 0.07]} />
        <meshStandardMaterial
          color="#00D4FF"
          emissive="#00D4FF"
          emissiveIntensity={1.55}
          toneMapped={false}
        />
      </mesh>

      {/* Neon Blue East & West Board Perimeter Rails */}
      <mesh position={[-4.18, 0.015, 0]}>
        <boxGeometry args={[0.07, 0.055, 8.42]} />
        <meshStandardMaterial
          ref={blueRailMatRef}
          color="#00D4FF"
          emissive="#00D4FF"
          emissiveIntensity={1.6}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[4.18, 0.015, 0]}>
        <boxGeometry args={[0.07, 0.055, 8.42]} />
        <meshStandardMaterial
          color="#39FF14"
          emissive="#39FF14"
          emissiveIntensity={1.35}
          toneMapped={false}
        />
      </mesh>

      {/* Soft Center Neon Reflection Glow on Board Surface */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <planeGeometry args={[7.2, 7.2]} />
        <meshBasicMaterial
          map={boardGlowTex}
          transparent
          opacity={0.75}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          polygonOffset
          polygonOffsetFactor={-1}
          polygonOffsetUnits={-1}
        />
      </mesh>

      {/* Stage 1 3D Board-Surface "KINETIC" Holographic Composition */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.45, 0.036, -0.35]}>
        <planeGeometry args={[5.8, 1.8]} />
        <meshBasicMaterial
          ref={kineticPlaneMatRef}
          map={kineticTex}
          transparent
          opacity={0.95}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          polygonOffset
          polygonOffsetFactor={-2}
          polygonOffsetUnits={-2}
        />
      </mesh>
    </group>
  );
}

/**
 * Composite 9-Part Procedural 3D Chess King (Hero Subject).
 * Bottom-center pivot sits cleanly at y = 0 on the board tile and rises heroically
 * during Stage 2 (1.0s - 2.0s) under a focused neon-blue crown spotlight.
 */
function HeroChessKing({
  motionStateRef,
  shadowsEnabled,
}: {
  motionStateRef: React.RefObject<IntroMotionState>;
  shadowsEnabled: boolean;
}) {
  const kingGroupRef = useRef<THREE.Group>(null);
  const crownMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const orbMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const haloMatRef = useRef<THREE.MeshBasicMaterial>(null);

  const { latheGeo, baseGlowTex } = useMemo(() => {
    // Classical turned Staunton royal Chess King silhouette (bottom pivot y = 0)
    const profile: THREE.Vector2[] = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.56, 0.0),
      new THREE.Vector2(0.58, 0.08),
      new THREE.Vector2(0.53, 0.16),
      new THREE.Vector2(0.46, 0.24),
      new THREE.Vector2(0.48, 0.34),
      new THREE.Vector2(0.39, 0.44),
      new THREE.Vector2(0.28, 0.68),
      new THREE.Vector2(0.22, 1.05),
      new THREE.Vector2(0.24, 1.38),
      new THREE.Vector2(0.36, 1.48),
      new THREE.Vector2(0.34, 1.56),
      new THREE.Vector2(0.24, 1.62),
      new THREE.Vector2(0.35, 1.86),
      new THREE.Vector2(0.42, 2.06),
      new THREE.Vector2(0.37, 2.16),
      new THREE.Vector2(0.22, 2.22),
      new THREE.Vector2(0.0, 2.24),
    ];
    const geo = new THREE.LatheGeometry(profile, 40);
    geo.computeVertexNormals();

    const glow = createRadialGlowTexture('rgba(0, 212, 255, 0.72)', 'rgba(0, 140, 255, 0.22)');
    return { latheGeo: geo, baseGlowTex: glow };
  }, []);

  useEffect(() => {
    return () => {
      latheGeo.dispose();
      baseGlowTex.dispose();
    };
  }, [latheGeo, baseGlowTex]);

  useFrame(() => {
    const s = motionStateRef.current;
    if (kingGroupRef.current) {
      kingGroupRef.current.position.y = s.kingY;
      kingGroupRef.current.scale.setScalar(s.kingScale);
      kingGroupRef.current.rotation.y = s.kingRotY;
    }
    if (crownMatRef.current) {
      crownMatRef.current.emissiveIntensity = 1.2 + s.kingGlow * 1.9;
    }
    if (orbMatRef.current) {
      orbMatRef.current.emissiveIntensity = 1.6 + s.kingGlow * 2.2;
    }
    if (haloMatRef.current) {
      haloMatRef.current.opacity = 0.35 + s.kingGlow * 0.5;
    }
  });

  return (
    <group position={[-1.55, 0, 1.35]}>
      {/* Ground-level luminous neon energy disc beneath the King */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0]}>
        <planeGeometry args={[2.1, 2.1]} />
        <meshBasicMaterial
          ref={haloMatRef}
          map={baseGlowTex}
          transparent
          opacity={0.65}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          polygonOffset
          polygonOffsetFactor={-1}
          polygonOffsetUnits={-1}
        />
      </mesh>

      {/* Rising Multi-Part Chess King Assembly */}
      <group ref={kingGroupRef}>
        {/* Part 1: Sculpted Turned Obsidian-Titanium King Body */}
        <mesh geometry={latheGeo} castShadow={shadowsEnabled} receiveShadow={shadowsEnabled}>
          <meshPhysicalMaterial
            color="#10254A"
            metalness={0.86}
            roughness={0.16}
            clearcoat={1.0}
            clearcoatRoughness={0.08}
            emissive="#041936"
            emissiveIntensity={0.45}
          />
        </mesh>

        {/* Part 2: Lower Pedestal Neon Cyan Ring */}
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.24, 0]}>
          <torusGeometry args={[0.47, 0.028, 16, 40]} />
          <meshStandardMaterial
            color="#7AEFFF"
            emissive="#00D4FF"
            emissiveIntensity={1.9}
            metalness={0.4}
            roughness={0.2}
            toneMapped={false}
          />
        </mesh>

        {/* Part 3: Brushed Silver-Steel Waist Band */}
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.86, 0]}>
          <torusGeometry args={[0.245, 0.022, 14, 36]} />
          <meshStandardMaterial color="#8AB4E8" metalness={0.94} roughness={0.18} />
        </mesh>

        {/* Part 4: Upper Royal Collar Neon Ring */}
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 1.52, 0]}>
          <torusGeometry args={[0.355, 0.032, 16, 40]} />
          <meshStandardMaterial
            ref={crownMatRef}
            color="#9EF4FF"
            emissive="#00D4FF"
            emissiveIntensity={2.2}
            metalness={0.35}
            roughness={0.15}
            toneMapped={false}
          />
        </mesh>

        {/* Part 5: Flared Crown Rim Accent Ring */}
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 2.08, 0]}>
          <torusGeometry args={[0.41, 0.026, 16, 40]} />
          <meshStandardMaterial
            color="#B8F7FF"
            emissive="#00D4FF"
            emissiveIntensity={2.0}
            metalness={0.45}
            roughness={0.14}
            toneMapped={false}
          />
        </mesh>

        {/* Part 6: Crown Energy Crystal Orb */}
        <mesh position={[0, 2.31, 0]} castShadow={shadowsEnabled}>
          <sphereGeometry args={[0.135, 24, 24]} />
          <meshStandardMaterial
            ref={orbMatRef}
            color="#E8FCFF"
            emissive="#00D4FF"
            emissiveIntensity={2.6}
            roughness={0.1}
            metalness={0.2}
            toneMapped={false}
          />
        </mesh>

        {/* Part 7: Royal Cross Vertical Finial */}
        <mesh position={[0, 2.66, 0]} castShadow={shadowsEnabled}>
          <boxGeometry args={[0.11, 0.52, 0.11]} />
          <meshPhysicalMaterial
            color="#B6F4FF"
            emissive="#00D4FF"
            emissiveIntensity={1.85}
            metalness={0.55}
            roughness={0.15}
            clearcoat={1}
            toneMapped={false}
          />
        </mesh>

        {/* Part 8: Royal Cross Horizontal Crossbar */}
        <mesh position={[0, 2.71, 0]} castShadow={shadowsEnabled}>
          <boxGeometry args={[0.42, 0.105, 0.11]} />
          <meshPhysicalMaterial
            color="#B6F4FF"
            emissive="#00D4FF"
            emissiveIntensity={1.85}
            metalness={0.55}
            roughness={0.15}
            clearcoat={1}
            toneMapped={false}
          />
        </mesh>
      </group>
    </group>
  );
}

/**
 * Procedural Flanking Chess Pieces (Queen, Rook, Bishop) seated flush at y = 0
 * around the board perimeter for unmistakable depth and cinematic scale.
 */
function FlankingChessPieces({ shadowsEnabled }: { shadowsEnabled: boolean }) {
  const { rookGeo, bishopGeo, queenGeo } = useMemo(() => {
    const rProfile = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.42, 0),
      new THREE.Vector2(0.4, 0.14),
      new THREE.Vector2(0.32, 0.28),
      new THREE.Vector2(0.24, 0.96),
      new THREE.Vector2(0.34, 1.12),
      new THREE.Vector2(0.36, 1.44),
      new THREE.Vector2(0.22, 1.44),
      new THREE.Vector2(0.22, 1.32),
      new THREE.Vector2(0, 1.32),
    ];
    const bProfile = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.4, 0),
      new THREE.Vector2(0.38, 0.14),
      new THREE.Vector2(0.28, 0.34),
      new THREE.Vector2(0.2, 1.05),
      new THREE.Vector2(0.28, 1.24),
      new THREE.Vector2(0.24, 1.54),
      new THREE.Vector2(0.11, 1.76),
      new THREE.Vector2(0, 1.82),
    ];
    const qProfile = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.46, 0),
      new THREE.Vector2(0.44, 0.16),
      new THREE.Vector2(0.34, 0.34),
      new THREE.Vector2(0.22, 1.18),
      new THREE.Vector2(0.32, 1.34),
      new THREE.Vector2(0.25, 1.52),
      new THREE.Vector2(0.36, 1.86),
      new THREE.Vector2(0.22, 1.98),
      new THREE.Vector2(0, 2.02),
    ];

    const rg = new THREE.LatheGeometry(rProfile, 30);
    rg.computeVertexNormals();
    const bg = new THREE.LatheGeometry(bProfile, 30);
    bg.computeVertexNormals();
    const qg = new THREE.LatheGeometry(qProfile, 34);
    qg.computeVertexNormals();

    return { rookGeo: rg, bishopGeo: bg, queenGeo: qg };
  }, []);

  useEffect(() => {
    return () => {
      rookGeo.dispose();
      bishopGeo.dispose();
      queenGeo.dispose();
    };
  }, [rookGeo, bishopGeo, queenGeo]);

  return (
    <group>
      {/* Back-Left Rook (Neon Green accent) */}
      <group position={[-3.0, 0, -2.5]}>
        <mesh geometry={rookGeo} castShadow={shadowsEnabled} receiveShadow={shadowsEnabled}>
          <meshPhysicalMaterial
            color="#0B1933"
            metalness={0.82}
            roughness={0.22}
            clearcoat={0.8}
          />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 1.16, 0]}>
          <torusGeometry args={[0.33, 0.022, 12, 32]} />
          <meshStandardMaterial
            color="#39FF14"
            emissive="#39FF14"
            emissiveIntensity={1.6}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* Back-Right Queen (Neon Blue accent) */}
      <group position={[3.0, 0, -2.5]}>
        <mesh geometry={queenGeo} castShadow={shadowsEnabled} receiveShadow={shadowsEnabled}>
          <meshPhysicalMaterial
            color="#0D1F40"
            metalness={0.85}
            roughness={0.18}
            clearcoat={0.9}
          />
        </mesh>
        <mesh position={[0, 2.1, 0]}>
          <sphereGeometry args={[0.1, 18, 18]} />
          <meshStandardMaterial
            color="#9EF4FF"
            emissive="#00D4FF"
            emissiveIntensity={1.9}
            toneMapped={false}
          />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 1.34, 0]}>
          <torusGeometry args={[0.32, 0.022, 12, 32]} />
          <meshStandardMaterial
            color="#00D4FF"
            emissive="#00D4FF"
            emissiveIntensity={1.5}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* Front-Right Bishop (Neon Green accent) */}
      <group position={[2.8, 0, 2.3]}>
        <mesh geometry={bishopGeo} castShadow={shadowsEnabled} receiveShadow={shadowsEnabled}>
          <meshPhysicalMaterial
            color="#0B1933"
            metalness={0.82}
            roughness={0.22}
            clearcoat={0.8}
          />
        </mesh>
        <mesh position={[0, 1.88, 0]}>
          <sphereGeometry args={[0.075, 16, 16]} />
          <meshStandardMaterial
            color="#8BFF72"
            emissive="#39FF14"
            emissiveIntensity={1.75}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* Far-Left Bishop (Neon Blue accent) */}
      <group position={[-3.2, 0, 0.5]}>
        <mesh geometry={bishopGeo} castShadow={shadowsEnabled} receiveShadow={shadowsEnabled}>
          <meshPhysicalMaterial
            color="#0B1933"
            metalness={0.82}
            roughness={0.24}
            clearcoat={0.75}
          />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 1.24, 0]}>
          <torusGeometry args={[0.27, 0.02, 12, 28]} />
          <meshStandardMaterial
            color="#00D4FF"
            emissive="#00D4FF"
            emissiveIntensity={1.4}
            toneMapped={false}
          />
        </mesh>
      </group>
    </group>
  );
}

/**
 * Single GSAP-synchronized Camera & Dynamic Neon Lighting Rig.
 * Zero conflicting animation loops: strictly reads motionStateRef updated by GSAP.
 */
function CameraAndLightingRig({
  motionStateRef,
  shadowsEnabled,
}: {
  motionStateRef: React.RefObject<IntroMotionState>;
  shadowsEnabled: boolean;
}) {
  const kingLightRef = useRef<THREE.PointLight>(null);
  const dropletLightRef = useRef<THREE.PointLight>(null);

  useFrame(({ camera, size }) => {
    const s = motionStateRef.current;

    // Responsive framing: on narrow portrait mobile screens, gently widen camera distance
    // so the entire 8x8 chessboard and Chess King stay well inside the frustum.
    const aspect = size.width / Math.max(size.height, 1);
    const portraitScale =
      aspect < 0.92 ? THREE.MathUtils.clamp(0.95 / Math.max(aspect, 0.54), 1.0, 1.52) : 1.0;

    camera.position.set(s.camX * portraitScale, s.camY * portraitScale, s.camZ * portraitScale);
    _lookTarget.set(s.lookX, s.lookY, s.lookZ);
    camera.lookAt(_lookTarget);

    if (kingLightRef.current) {
      kingLightRef.current.position.set(-1.55, 2.85 + s.kingY, 1.35);
      kingLightRef.current.intensity = 6 + s.kingGlow * 18;
    }

    if (dropletLightRef.current) {
      dropletLightRef.current.position.set(s.dropletLightX, 2.4, s.dropletLightZ);
      dropletLightRef.current.intensity = s.dropletLightIntensity;
    }
  });

  return (
    <>
      {/* Cool Sky / Dark Ground Hemisphere Fill */}
      <hemisphereLight args={['#52CEFF', '#050A18', 1.15]} />

      {/* Warm-White Studio Key Directional Light */}
      <directionalLight
        position={[7, 13, 8]}
        intensity={2.25}
        color="#EAF4FF"
        castShadow={shadowsEnabled}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={1}
        shadow-camera-far={34}
        shadow-camera-left={-7.5}
        shadow-camera-right={7.5}
        shadow-camera-top={7.5}
        shadow-camera-bottom={-7.5}
        shadow-bias={-0.0005}
        shadow-normalBias={0.02}
      />

      {/* Neon Green Back-Right Rim Light */}
      <pointLight position={[4.8, 3.6, -4.6]} color="#39FF14" intensity={15} distance={22} decay={1.6} />

      {/* Neon Blue Back-Left Fill Light */}
      <pointLight position={[-5.2, 4.2, -3.5]} color="#00D4FF" intensity={12} distance={22} decay={1.6} />

      {/* Focused Chess King Crown Spotlight */}
      <pointLight
        ref={kingLightRef}
        position={[-1.55, 2.85, 1.35]}
        color="#00D4FF"
        intensity={18}
        distance={14}
        decay={1.7}
      />

      {/* Stage 4 Travelling Cyan Point Light synced with Star-Droplet */}
      <pointLight
        ref={dropletLightRef}
        position={[-5.5, 2.4, -4.2]}
        color="#6CEEFF"
        intensity={0}
        distance={18}
        decay={1.5}
      />
    </>
  );
}

export default function ChessboardScene3D({
  motionStateRef,
  onReady,
  onWebGLUnavailable,
}: ChessboardScene3DProps) {
  const [profile] = useState(() => detectWebGLProfile());
  const envRTRef = useRef<THREE.WebGLRenderTarget | null>(null);
  const readyFiredRef = useRef(false);

  useEffect(() => {
    if (!profile.available) {
      onWebGLUnavailable?.();
    }
  }, [profile.available, onWebGLUnavailable]);

  useEffect(() => {
    return () => {
      envRTRef.current?.dispose();
      envRTRef.current = null;
    };
  }, []);

  if (!profile.available) {
    return null;
  }

  return (
    <div className="absolute inset-0 w-full h-full">
      <Canvas
        shadows={!profile.isSoftwareGl}
        dpr={profile.isSoftwareGl ? 1 : [1, 2]}
        camera={{ position: [-4.4, 2.35, 6.1], fov: 44, near: 0.1, far: 100 }}
        gl={{
          antialias: !profile.isSoftwareGl,
          powerPreference: 'high-performance',
          alpha: false,
          stencil: false,
          depth: true,
        }}
        onCreated={({ gl, scene }) => {
          gl.outputColorSpace = THREE.SRGBColorSpace;
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.18;

          const pmremGenerator = new THREE.PMREMGenerator(gl);
          const roomEnv = new RoomEnvironment();
          const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
          scene.environment = envRT.texture;
          roomEnv.dispose();
          pmremGenerator.dispose();
          envRTRef.current?.dispose();
          envRTRef.current = envRT;

          if (!readyFiredRef.current) {
            readyFiredRef.current = true;
            onReady?.();
          }
        }}
        style={{ width: '100%', height: '100%', display: 'block' }}
      >
        <color attach="background" args={['#020612']} />
        <fogExp2 attach="fog" args={['#020612', 0.026]} />
        <CameraAndLightingRig
          motionStateRef={motionStateRef}
          shadowsEnabled={!profile.isSoftwareGl}
        />
        <CinematicChessboard
          motionStateRef={motionStateRef}
          shadowsEnabled={!profile.isSoftwareGl}
        />
        <HeroChessKing
          motionStateRef={motionStateRef}
          shadowsEnabled={!profile.isSoftwareGl}
        />
        <FlankingChessPieces shadowsEnabled={!profile.isSoftwareGl} />
      </Canvas>
    </div>
  );
}
