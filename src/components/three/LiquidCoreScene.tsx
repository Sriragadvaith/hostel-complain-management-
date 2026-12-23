'use client';

import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { WebGLErrorBoundary, useInViewport, usePrefersReducedMotion, useWebGLReady } from './webglSupport';

export interface LiquidCoreSceneProps {
  variant?: 'hero' | 'auth' | 'compact' | 'command';
  scrollProgress?: number;
  intensity?: number;
  height?: number | string;
  className?: string;
}

const SIMPLEX_GLSL = /* glsl */ `
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

float snoise(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i  = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(
    i.z + vec4(0.0, i1.z, i2.z, 1.0))
    + i.y + vec4(0.0, i1.y, i2.y, 1.0))
    + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}

vec3 liquidDisplace(vec3 p, vec3 n, float t, float morph) {
  float freq = mix(1.05, 1.75, morph);
  float n1 = snoise(p * freq + vec3(t * 0.28, -t * 0.21, t * 0.16));
  float ripple = sin(p.y * 2.8 - t * 0.9) * cos(p.x * 2.1 + t * 0.65) * 0.14;
  float amp = mix(0.24, 0.34, morph);
  return p + n * (n1 * amp + ripple);
}
`;

function LiquidSculpture({
  variant,
  scrollProgress = 0,
  intensity = 1,
  reducedMotion,
}: {
  variant: NonNullable<LiquidCoreSceneProps['variant']>;
  scrollProgress?: number;
  intensity?: number;
  reducedMotion: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const ringARef = useRef<THREE.Mesh>(null);
  const ringBRef = useRef<THREE.Mesh>(null);
  const pointsRef = useRef<THREE.Points>(null);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uMorph: { value: 0 },
    }),
    [],
  );

  const material = useMemo(() => {
    const mat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#0c0c0f'),
      metalness: 0.96,
      roughness: 0.09,
      clearcoat: 0.85,
      clearcoatRoughness: 0.08,
      envMapIntensity: 2.35,
      reflectivity: 1.0,
    });

    mat.customProgramCacheKey = () => 'hostelmind-liquid-chrome-v1';
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = uniforms.uTime;
      shader.uniforms.uMorph = uniforms.uMorph;

      shader.vertexShader = `
        uniform float uTime;
        uniform float uMorph;
        ${SIMPLEX_GLSL}
        ${shader.vertexShader}
      `;

      shader.vertexShader = shader.vertexShader.replace(
        '#include <beginnormal_vertex>',
        `
        #include <beginnormal_vertex>
        vec3 origN = normalize(objectNormal);
        vec3 upRef = abs(origN.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
        vec3 tangent = normalize(cross(upRef, origN));
        vec3 bitangent = normalize(cross(origN, tangent));
        float eps = 0.025;
        vec3 dispP0 = liquidDisplace(position, origN, uTime, uMorph);
        vec3 dispPT = liquidDisplace(position + tangent * eps, origN, uTime, uMorph);
        vec3 dispPB = liquidDisplace(position + bitangent * eps, origN, uTime, uMorph);
        objectNormal = normalize(cross(dispPT - dispP0, dispPB - dispP0));
        `,
      );

      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        transformed = dispP0;
        `,
      );
    };
    return mat;
  }, [uniforms]);

  useEffect(() => {
    return () => {
      material.dispose();
    };
  }, [material]);

  const particleGeo = useMemo(() => {
    const count = variant === 'compact' ? 60 : 180;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 2.2 + ((i * 37) % 100) / 55;
      const theta = ((i * 73) % 360) * (Math.PI / 180);
      const phi = Math.acos(1 - (2 * ((i + 0.5) / count)));
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geo;
  }, [variant]);

  useEffect(() => {
    return () => {
      particleGeo.dispose();
    };
  }, [particleGeo]);

  useFrame((state, delta) => {
    const clampedDelta = Math.min(delta, 0.05);
    const speed = reducedMotion ? 0.05 : 0.75 * intensity;
    uniforms.uTime.value += clampedDelta * speed;
    uniforms.uMorph.value = THREE.MathUtils.lerp(
      uniforms.uMorph.value,
      THREE.MathUtils.clamp(scrollProgress, 0, 1),
      0.08,
    );

    if (groupRef.current) {
      if (!reducedMotion) {
        groupRef.current.rotation.y += clampedDelta * 0.16 * intensity;
        groupRef.current.rotation.x = THREE.MathUtils.lerp(
          groupRef.current.rotation.x,
          state.pointer.y * 0.28 + Math.sin(uniforms.uTime.value * 0.25) * 0.08,
          0.05,
        );
        groupRef.current.rotation.z = THREE.MathUtils.lerp(
          groupRef.current.rotation.z,
          -state.pointer.x * 0.22,
          0.05,
        );
      }
      const targetScale = variant === 'hero' ? 1 - scrollProgress * 0.12 : 1;
      groupRef.current.scale.setScalar(THREE.MathUtils.lerp(groupRef.current.scale.x, targetScale, 0.06));
    }

    if (!reducedMotion) {
      if (ringARef.current) ringARef.current.rotation.z += clampedDelta * 0.12;
      if (ringBRef.current) ringBRef.current.rotation.x -= clampedDelta * 0.09;
      if (pointsRef.current) pointsRef.current.rotation.y -= clampedDelta * 0.05;
    }
  });

  const detail = variant === 'compact' ? 8 : variant === 'auth' ? 12 : 15;
  const radius = variant === 'hero' ? 1.48 : variant === 'auth' ? 1.38 : variant === 'command' ? 1.25 : 1.32;

  return (
    <group ref={groupRef}>
      <mesh material={material}>
        <icosahedronGeometry args={[radius, detail]} />
      </mesh>

      {variant !== 'compact' && (
        <>
          <mesh ref={ringARef} rotation={[Math.PI / 2.6, 0.3, 0]}>
            <torusGeometry args={[radius * 1.42, 0.0055, 12, 96]} />
            <meshBasicMaterial color="#ffffff" transparent opacity={0.22} />
          </mesh>
          <mesh ref={ringBRef} rotation={[-Math.PI / 3.1, -0.45, 0.2]}>
            <torusGeometry args={[radius * 1.62, 0.004, 12, 96]} />
            <meshBasicMaterial color="#b8b8b8" transparent opacity={0.14} />
          </mesh>
          <points ref={pointsRef} geometry={particleGeo}>
            <pointsMaterial color="#e8e8e8" size={0.022} transparent opacity={0.45} sizeAttenuation />
          </points>
        </>
      )}
    </group>
  );
}

function StaticMetalFallback({ variant }: { variant: NonNullable<LiquidCoreSceneProps['variant']> }) {
  return (
    <div className={`webgl-fallback ${variant}`} aria-hidden="true">
      <div className="fallback-orb" />
    </div>
  );
}

export default function LiquidCoreScene({
  variant = 'hero',
  scrollProgress = 0,
  intensity = 1,
  height = '100%',
  className = '',
}: LiquidCoreSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const webglReady = useWebGLReady();
  const reducedMotion = usePrefersReducedMotion();
  const inView = useInViewport(containerRef);

  const fallback = <StaticMetalFallback variant={variant} />;

  return (
    <div
      ref={containerRef}
      className={`webgl-stage ${className}`.trim()}
      style={{ width: '100%', height }}
      aria-hidden="true"
    >
      {!webglReady ? (
        fallback
      ) : (
        <WebGLErrorBoundary fallback={fallback}>
          <Canvas
            dpr={variant === 'compact' ? [1, 1.25] : [1, 1.5]}
            frameloop={reducedMotion ? 'demand' : inView ? 'always' : 'demand'}
            camera={{ position: [0, 0, variant === 'compact' ? 4.2 : 5.0], fov: 42 }}
            gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
            onCreated={({ gl }) => {
              gl.domElement.addEventListener('webglcontextlost', (event) => {
                event.preventDefault();
              });
            }}
          >
            <ambientLight intensity={0.25} />
            <directionalLight position={[4, 5, 4]} intensity={2.4} color="#ffffff" />
            <directionalLight position={[-5, -3, -2]} intensity={1.1} color="#9aa0a6" />
            <pointLight position={[0, 3, -3]} intensity={2.0} color="#ffffff" />

            <Environment resolution={128} frames={1}>
              <color attach="background" args={['#020203']} />
              <Lightformer
                form="rect"
                intensity={4.5}
                color="#ffffff"
                scale={[8, 1.4, 1]}
                position={[0, 4.5, 2]}
                rotation={[Math.PI / 2.2, 0, 0]}
              />
              <Lightformer
                form="rect"
                intensity={2.8}
                color="#d4d4d8"
                scale={[6, 2, 1]}
                position={[-5, 1.2, 1]}
                rotation={[0, Math.PI / 2.2, 0]}
              />
              <Lightformer
                form="rect"
                intensity={3.2}
                color="#ffffff"
                scale={[5, 1.5, 1]}
                position={[5, -0.8, 1.5]}
                rotation={[0, -Math.PI / 2.2, 0]}
              />
              <Lightformer
                form="ring"
                intensity={1.4}
                color="#e5e7eb"
                scale={4}
                position={[0, 0, -5]}
              />
            </Environment>

            <LiquidSculpture
              variant={variant}
              scrollProgress={scrollProgress}
              intensity={intensity}
              reducedMotion={reducedMotion}
            />
          </Canvas>
        </WebGLErrorBoundary>
      )}
    </div>
  );
}
