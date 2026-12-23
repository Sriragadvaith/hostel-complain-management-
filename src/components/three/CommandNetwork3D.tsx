'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Lightformer, Line, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { agentNames } from '../../lib/catalog';
import { WebGLErrorBoundary, useInViewport, usePrefersReducedMotion, useWebGLReady } from './webglSupport';

export interface NetworkOperation {
  id?: number;
  agent: string;
  action?: string;
  tool?: string;
  summary: string;
  created?: number;
  at?: string;
}

export interface NetworkPendingJob {
  id: number;
  kind: string;
  status: string;
  due?: number;
  run_after?: string;
  complaint_id: number;
}

export interface CommandNetwork3DProps {
  operations: NetworkOperation[];
  pendingJobs: NetworkPendingJob[];
  selectedAgent: string | null;
  onSelectAgent: (agent: string) => void;
  providerStatus?: string;
  height?: number;
}

interface NodeMeta {
  name: string;
  position: [number, number, number];
  angle: number;
}

const NODE_LAYOUT: NodeMeta[] = agentNames.map((name, idx) => {
  const angle = (idx / agentNames.length) * Math.PI * 2 - Math.PI / 2;
  const rx = 3.25;
  const rz = 2.45;
  return {
    name,
    angle,
    position: [
      Math.cos(angle) * rx,
      Math.sin(angle * 2) * 0.42,
      Math.sin(angle) * rz,
    ],
  };
});

function CentralOrchestrator({ hasActivity, reducedMotion }: { hasActivity: boolean; reducedMotion: boolean }) {
  const meshRef = useRef<THREE.Mesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    if (!meshRef.current || reducedMotion) return;
    const t = state.clock.elapsedTime;
    meshRef.current.rotation.y += dt * (hasActivity ? 0.55 : 0.24);
    meshRef.current.rotation.x = Math.sin(t * 0.45) * 0.22;
    const pulse = hasActivity ? 1 + Math.sin(t * 4.5) * 0.045 : 1 + Math.sin(t * 1.4) * 0.018;
    meshRef.current.scale.setScalar(pulse);
    if (ringRef.current) {
      ringRef.current.rotation.z -= dt * 0.28;
    }
  });

  return (
    <group>
      <mesh ref={meshRef}>
        <icosahedronGeometry args={[0.74, 10]} />
        <meshPhysicalMaterial
          color="#111114"
          metalness={0.96}
          roughness={0.1}
          clearcoat={1}
          clearcoatRoughness={0.08}
          envMapIntensity={2.4}
        />
      </mesh>
      <mesh ref={ringRef} rotation={[Math.PI / 2, 0.15, 0]}>
        <torusGeometry args={[1.15, 0.008, 12, 72]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={hasActivity ? 0.45 : 0.2} />
      </mesh>
    </group>
  );
}

function DataPacket({
  target,
  color,
  offset,
  reducedMotion,
}: {
  target: [number, number, number];
  color: string;
  offset: number;
  reducedMotion: boolean;
}) {
  const dotRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    if (!dotRef.current || reducedMotion) return;
    const progress = (state.clock.elapsedTime * 0.72 + offset) % 1;
    dotRef.current.position.set(
      target[0] * progress,
      target[1] * progress + Math.sin(progress * Math.PI) * 0.18,
      target[2] * progress,
    );
  });

  if (reducedMotion) return null;

  return (
    <mesh ref={dotRef}>
      <sphereGeometry args={[0.055, 10, 10]} />
      <meshBasicMaterial color={color} />
    </mesh>
  );
}

function AgentOrb({
  meta,
  active,
  selected,
  color,
  reducedMotion,
  onSelect,
}: {
  meta: NodeMeta;
  active: boolean;
  selected: boolean;
  color: string;
  reducedMotion: boolean;
  onSelect: () => void;
}) {
  const orbRef = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);

  useFrame((state) => {
    if (!orbRef.current) return;
    const targetScale = selected ? 1.38 : active ? 1.24 : hovered ? 1.18 : 1;
    orbRef.current.scale.setScalar(THREE.MathUtils.lerp(orbRef.current.scale.x, targetScale, 0.12));
    if (!reducedMotion) {
      orbRef.current.position.y = meta.position[1] + Math.sin(state.clock.elapsedTime * 1.4 + meta.angle) * 0.05;
    }
  });

  return (
    <group>
      <Line
        points={[[0, 0, 0], meta.position]}
        color={active || selected ? color : '#3f3f46'}
        lineWidth={active || selected ? 1.8 : 0.9}
        transparent
        opacity={active || selected ? 0.85 : 0.34}
      />

      {active && (
        <DataPacket
          target={meta.position}
          color={color}
          offset={(meta.angle + Math.PI) / (Math.PI * 2)}
          reducedMotion={reducedMotion}
        />
      )}

      <mesh
        ref={orbRef}
        position={meta.position}
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setHovered(false);
          document.body.style.cursor = '';
        }}
      >
        <sphereGeometry args={[0.21, 18, 18]} />
        <meshStandardMaterial
          color={active || selected ? '#ffffff' : '#9ca3af'}
          metalness={0.88}
          roughness={0.18}
          emissive={active || selected ? color : '#000000'}
          emissiveIntensity={selected ? 1.1 : active ? 0.75 : 0}
        />
      </mesh>
    </group>
  );
}

export default function CommandNetwork3D({
  operations,
  pendingJobs,
  selectedAgent,
  onSelectAgent,
  providerStatus,
  height = 440,
}: CommandNetwork3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const webglReady = useWebGLReady();
  const reducedMotion = usePrefersReducedMotion();
  const inView = useInViewport(containerRef);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [force2D, setForce2D] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 2000);
    return () => window.clearInterval(id);
  }, []);

  const agentStates = useMemo(() => {
    const map = new Map<string, { active: boolean; color: string; lastOp: NetworkOperation | null }>();
    const hasPendingMonitor = pendingJobs.some(
      (job) => !job.status || job.status.toUpperCase() === 'PENDING',
    );

    for (const name of agentNames) {
      const latest = operations.find((op) => op.agent === name) ?? null;
      const opMs = latest
        ? typeof latest.created === 'number'
          ? latest.created
          : latest.at
            ? new Date(latest.at).getTime()
            : 0
        : 0;
      const ageMs = latest && opMs ? Math.max(0, nowMs - opMs) : Number.POSITIVE_INFINITY;
      const recentlyExecuted = ageMs < 25000;
      const isEscalation = name === 'Escalation' && ageMs < 45000;
      const isMonitoring = name === 'Monitoring' && hasPendingMonitor;
      const active = recentlyExecuted || isEscalation || isMonitoring;

      let color = '#ffffff';
      if (isEscalation) color = '#f43f5e';
      else if (isMonitoring) color = '#f59e0b';
      else if (name === 'Verification' && recentlyExecuted) color = '#22c55e';
      else if (recentlyExecuted) color = '#e8e8e8';

      map.set(name, { active, color, lastOp: latest });
    }
    return map;
  }, [operations, pendingJobs, nowMs]);

  const anyActive = useMemo(
    () => Array.from(agentStates.values()).some((s) => s.active),
    [agentStates],
  );

  const selectedState = selectedAgent ? agentStates.get(selectedAgent) : null;

  const fallback2D = (
    <div style={{ padding: 20, height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
      <div className="section-heading" style={{ marginBottom: 8 }}>
        <span className="eyebrow" style={{ margin: 0 }}>ORCHESTRATOR TOPOLOGY // 2D MODE</span>
        {providerStatus && <span className="pill">{providerStatus}</span>}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
        {agentNames.map((name) => {
          const st = agentStates.get(name);
          const isSel = selectedAgent === name;
          return (
            <button
              key={name}
              type="button"
              className={isSel ? '' : 'secondary'}
              onClick={() => onSelectAgent(name)}
              style={{
                justifyContent: 'space-between',
                borderColor: st?.active ? st.color : undefined,
              }}
            >
              <span>{name}</span>
              <span style={{ fontSize: 10, color: st?.active ? st.color : 'var(--muted)' }}>
                {st?.active ? 'ACTIVE' : 'IDLE'}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div
      ref={containerRef}
      className="webgl-stage corner-brackets"
      style={{ height }}
      data-cursor="VIEW INTELLIGENCE"
    >
      <div
        style={{
          position: 'absolute',
          top: 14,
          left: 16,
          right: 16,
          zIndex: 5,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 10,
          pointerEvents: 'none',
        }}
      >
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <span className="pill">
            {anyActive ? 'REAL-TIME AGENT EXECUTION' : 'ORCHESTRATOR STANDBY'}
          </span>
          {providerStatus && <span className="pill">{providerStatus}</span>}
        </div>
        {webglReady && (
          <button
            type="button"
            className="secondary"
            style={{ pointerEvents: 'auto', padding: '6px 10px', fontSize: 10 }}
            onClick={() => setForce2D((v) => !v)}
          >
            {force2D ? '3D Network' : '2D View'}
          </button>
        )}
      </div>

      {!webglReady || force2D ? (
        fallback2D
      ) : (
        <WebGLErrorBoundary fallback={fallback2D}>
          <Canvas
            dpr={[1, 1.5]}
            frameloop={reducedMotion ? 'demand' : inView ? 'always' : 'demand'}
            camera={{ position: [0, 3.3, 6.2], fov: 44 }}
            gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
            onCreated={({ gl }) => {
              gl.domElement.addEventListener('webglcontextlost', (e) => e.preventDefault());
            }}
          >
            <ambientLight intensity={0.35} />
            <directionalLight position={[4, 6, 4]} intensity={2.0} color="#ffffff" />
            <directionalLight position={[-4, -2, -3]} intensity={0.9} color="#9ca3af" />

            <Environment resolution={128} frames={1}>
              <color attach="background" args={['#020203']} />
              <Lightformer form="rect" intensity={4} color="#ffffff" scale={[8, 1.5, 1]} position={[0, 5, 2]} rotation={[Math.PI / 2, 0, 0]} />
              <Lightformer form="rect" intensity={2.5} color="#d4d4d8" scale={[6, 2, 1]} position={[-5, 1, 0]} rotation={[0, Math.PI / 2, 0]} />
            </Environment>

            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.6, 0]}>
              <ringGeometry args={[3.15, 3.18, 84]} />
              <meshBasicMaterial color="#ffffff" transparent opacity={0.1} side={THREE.DoubleSide} />
            </mesh>

            <CentralOrchestrator hasActivity={anyActive} reducedMotion={reducedMotion} />

            {NODE_LAYOUT.map((meta) => {
              const st = agentStates.get(meta.name);
              return (
                <AgentOrb
                  key={meta.name}
                  meta={meta}
                  active={Boolean(st?.active)}
                  selected={selectedAgent === meta.name}
                  color={st?.color || '#ffffff'}
                  reducedMotion={reducedMotion}
                  onSelect={() => onSelectAgent(meta.name)}
                />
              );
            })}

            <OrbitControls
              enablePan={false}
              enableZoom={true}
              minDistance={4.2}
              maxDistance={10}
              autoRotate={!reducedMotion}
              autoRotateSpeed={0.35}
            />
          </Canvas>
        </WebGLErrorBoundary>
      )}

      {/* Accessible bottom interactive telemetry & node selector */}
      <div
        style={{
          position: 'absolute',
          left: 12,
          right: 12,
          bottom: 12,
          zIndex: 5,
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 8,
          background: 'rgba(6, 6, 6, 0.84)',
          border: '1px solid var(--line)',
          borderRadius: 4,
          padding: '8px 12px',
          backdropFilter: 'blur(8px)',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {agentNames.map((name) => {
            const st = agentStates.get(name);
            const isSel = selectedAgent === name;
            return (
              <button
                key={name}
                type="button"
                className={isSel ? '' : 'ghost'}
                onClick={() => onSelectAgent(name)}
                style={{
                  padding: '4px 8px',
                  fontSize: 10,
                  borderColor: st?.active ? st.color : isSel ? '#ffffff' : 'rgba(255,255,255,0.12)',
                }}
              >
                <span
                  style={{
                    width: 5,
                    height: 5,
                    borderRadius: '50%',
                    background: st?.active ? st.color : '#52525b',
                  }}
                />
                {name}
              </button>
            );
          })}
        </div>
        {selectedAgent && (
          <small style={{ color: 'var(--soft-white)' }}>
            <b>{selectedAgent}:</b>{' '}
            {selectedState?.lastOp?.summary || 'Idle — listening to orchestrator events.'}
          </small>
        )}
      </div>
    </div>
  );
}
