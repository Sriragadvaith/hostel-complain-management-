'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Line, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { WebGLErrorBoundary, useInViewport, usePrefersReducedMotion, useWebGLReady } from './webglSupport';

export interface TwinComplaint {
  id: number;
  block?: string;
  floor?: number;
  room: string;
  priority: string;
  status: string;
  title?: string;
  category?: string;
  department?: string;
  confidential?: number;
}

export interface TwinIncident {
  id: number;
  title: string;
  department?: string;
  priority?: string;
  affectedRooms?: string[];
  complaintCount?: number;
  similarity?: string;
}

export interface HostelTwin3DProps {
  complaints: TwinComplaint[];
  incidents?: TwinIncident[];
  activeBlock: string;
  activeFloor: number | null;
  onSelectBlock?: (block: string) => void;
  onSelectFloor?: (floor: number | null) => void;
  onSelectRoom?: (block: string, room: string, roomComplaints: TwinComplaint[]) => void;
  selectedRoomKey?: string | null;
  height?: number;
  illustrativeBadge?: string;
}

const BLOCKS = ['A', 'B', 'C'] as const;
const FLOORS = [1, 2, 3, 4] as const;

function blockX(block: string): number {
  const idx = BLOCKS.indexOf(block as (typeof BLOCKS)[number]);
  return idx === -1 ? 0 : (idx - 1) * 3.45;
}

function floorY(floor: number): number {
  return (floor - 2.5) * 0.96;
}

function roomPosition(block: string, floor: number, indexZeroToNine: number): [number, number, number] {
  const col = indexZeroToNine % 5;
  const row = Math.floor(indexZeroToNine / 5);
  return [
    blockX(block) + (col - 2) * 0.52,
    floorY(floor),
    row === 0 ? 0.36 : -0.36,
  ];
}

function roomVisualStatus(matches: TwinComplaint[]): {
  color: string;
  emissive: string;
  intensity: number;
  label: string;
  className: string;
} {
  if (!matches.length) {
    return {
      color: '#1e1e22',
      emissive: '#22c55e',
      intensity: 0.08,
      label: 'Clear',
      className: '',
    };
  }
  if (matches.some((c) => c.priority === 'P1')) {
    return {
      color: '#f43f5e',
      emissive: '#f43f5e',
      intensity: 1.05,
      label: `${matches.length} critical`,
      className: 'critical',
    };
  }
  if (matches.some((c) => c.status === 'IN_PROGRESS')) {
    return {
      color: '#60a5fa',
      emissive: '#60a5fa',
      intensity: 0.85,
      label: `${matches.length} working`,
      className: 'working',
    };
  }
  if (matches.some((c) => c.priority === 'P2')) {
    return {
      color: '#f59e0b',
      emissive: '#f59e0b',
      intensity: 0.85,
      label: `${matches.length} high`,
      className: 'high',
    };
  }
  return {
    color: '#fbbf24',
    emissive: '#f59e0b',
    intensity: 0.65,
    label: `${matches.length} active`,
    className: 'occupied',
  };
}

function CameraController({
  activeBlock,
  activeFloor,
}: {
  activeBlock: string;
  activeFloor: number | null;
}) {
  const { camera, controls } = useThree();
  const targetPos = useMemo(() => new THREE.Vector3(), []);
  const targetLook = useMemo(() => new THREE.Vector3(), []);
  const isTransitioning = useRef(false);
  const lastSignature = useRef('');

  useEffect(() => {
    const sig = `${activeBlock}-${activeFloor ?? 'all'}`;
    if (sig === lastSignature.current) return;
    lastSignature.current = sig;
    const bx = activeBlock === 'ALL' ? 0 : blockX(activeBlock);
    const fy = activeFloor ? floorY(activeFloor) : 0;
    const distZ = activeBlock === 'ALL' ? 8.6 : 5.2;
    const camY = fy + (activeBlock === 'ALL' ? 3.1 : 1.75);
    targetLook.set(bx, fy, 0);
    targetPos.set(bx * 0.65, camY, distZ);
    isTransitioning.current = true;
  }, [activeBlock, activeFloor, targetLook, targetPos]);

  useFrame(() => {
    if (!isTransitioning.current) return;
    camera.position.lerp(targetPos, 0.08);
    const ctrl = controls as { target?: THREE.Vector3; update?: () => void } | null;
    if (ctrl?.target) {
      ctrl.target.lerp(targetLook, 0.1);
      ctrl.update?.();
    } else {
      camera.lookAt(targetLook);
    }
    if (camera.position.distanceTo(targetPos) < 0.05) {
      isTransitioning.current = false;
    }
  });

  return null;
}

export default function HostelTwin3D({
  complaints,
  incidents = [],
  activeBlock,
  activeFloor,
  onSelectBlock,
  onSelectFloor,
  onSelectRoom,
  selectedRoomKey,
  height = 430,
  illustrativeBadge,
}: HostelTwin3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const webglReady = useWebGLReady();
  const reducedMotion = usePrefersReducedMotion();
  const inView = useInViewport(containerRef);
  const [force2D, setForce2D] = useState(false);
  const [hoveredRoom, setHoveredRoom] = useState<string | null>(null);

  // Security guard: strictly exclude confidential complaints from digital twin topology
  const safeComplaints = useMemo(
    () => complaints.filter((c) => !c.confidential && c.status !== 'RESOLVED'),
    [complaints],
  );

  const roomMap = useMemo(() => {
    const map = new Map<string, TwinComplaint[]>();
    for (const c of safeComplaints) {
      const b = c.block || 'A';
      const key = `${b}-${c.room}`;
      const list = map.get(key) || [];
      list.push(c);
      map.set(key, list);
    }
    return map;
  }, [safeComplaints]);

  const incidentArcs = useMemo(() => {
    const lines: { key: string; points: [number, number, number][] }[] = [];
    for (const inc of incidents) {
      const rooms = inc.affectedRooms || [];
      if (rooms.length < 2) continue;
      // Locate coordinates across matching active complaints or fallback to Block A
      const pts: [number, number, number][] = [];
      for (const rm of rooms) {
        const match = safeComplaints.find((c) => c.room === rm);
        const b = match?.block || (activeBlock !== 'ALL' ? activeBlock : 'A');
        const fl = Math.min(4, Math.max(1, Number(String(rm).slice(0, 1)) || 1));
        const idx = (Number(rm) % 100) - 1;
        if (idx >= 0 && idx < 10) {
          const [px, py, pz] = roomPosition(b, fl, idx);
          pts.push([px, py + 0.25, pz]);
        }
      }
      if (pts.length >= 2) {
        lines.push({ key: `inc-${inc.id}`, points: pts });
      }
    }
    return lines;
  }, [incidents, safeComplaints, activeBlock]);

  const gridBlock = activeBlock === 'ALL' ? 'A' : activeBlock;
  const gridFloor = activeFloor || 2;

  const fallback2D = (
    <div style={{ padding: 20, height: '100%', overflow: 'auto' }}>
      <div className="rooms" style={{ marginTop: 48 }}>
        {Array.from({ length: 10 }, (_, idx) => {
          const room = String(gridFloor * 100 + idx + 1);
          const matches = roomMap.get(`${gridBlock}-${room}`) || [];
          const st = roomVisualStatus(matches);
          return (
            <button
              key={room}
              type="button"
              className={st.className}
              onClick={() => onSelectRoom?.(gridBlock, room, matches)}
            >
              {room}
              <small>{st.label}</small>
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
      data-cursor="EXPLORE"
    >
      {/* Top Floating Controls */}
      <div
        style={{
          position: 'absolute',
          top: 12,
          left: 14,
          right: 14,
          zIndex: 5,
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 8,
          pointerEvents: 'none',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, pointerEvents: 'auto' }}>
          {illustrativeBadge && <span className="pill">{illustrativeBadge}</span>}
          {(['ALL', ...BLOCKS] as const).map((blk) => (
            <button
              key={blk}
              type="button"
              className={activeBlock === blk ? '' : 'secondary'}
              style={{ padding: '5px 10px', fontSize: 10 }}
              onClick={() => onSelectBlock?.(blk)}
            >
              {blk === 'ALL' ? 'All Blocks' : `Block ${blk}`}
            </button>
          ))}
          <button
            type="button"
            className={activeFloor === null ? '' : 'secondary'}
            style={{ padding: '5px 10px', fontSize: 10 }}
            onClick={() => onSelectFloor?.(null)}
          >
            All Floors
          </button>
          {FLOORS.map((fl) => (
            <button
              key={fl}
              type="button"
              className={activeFloor === fl ? '' : 'secondary'}
              style={{ padding: '5px 9px', fontSize: 10 }}
              onClick={() => onSelectFloor?.(fl)}
            >
              F{fl}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 6, pointerEvents: 'auto' }}>
          {hoveredRoom && <span className="pill">Room {hoveredRoom}</span>}
          {webglReady && (
            <button
              type="button"
              className="secondary"
              style={{ padding: '5px 10px', fontSize: 10 }}
              onClick={() => setForce2D((v) => !v)}
            >
              {force2D ? '3D Model' : '2D Grid'}
            </button>
          )}
        </div>
      </div>

      {!webglReady || force2D ? (
        fallback2D
      ) : (
        <WebGLErrorBoundary fallback={fallback2D}>
          <Canvas
            dpr={[1, 1.5]}
            frameloop={reducedMotion ? 'demand' : inView ? 'always' : 'demand'}
            camera={{ position: [0, 3.1, 8.6], fov: 40 }}
            gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
            onCreated={({ gl }) => {
              gl.domElement.addEventListener('webglcontextlost', (e) => e.preventDefault());
            }}
          >
            <ambientLight intensity={0.45} />
            <directionalLight position={[6, 9, 6]} intensity={1.7} color="#ffffff" />
            <directionalLight position={[-6, 3, -5]} intensity={0.7} color="#9ca3af" />

            <CameraController activeBlock={activeBlock} activeFloor={activeFloor} />

            {/* Ground reference grid */}
            <gridHelper args={[14, 28, '#26262a', '#141418']} position={[0, -2.05, 0]} />

            {/* 3 Hostel Blocks x 4 Floors x 10 Rooms */}
            {BLOCKS.map((blk) => {
              const bx = blockX(blk);
              const blockDimmed = activeBlock !== 'ALL' && activeBlock !== blk;
              return (
                <group key={blk}>
                  {/* Structural Architectural Wireframe Envelope */}
                  <mesh position={[bx, 0, 0]}>
                    <boxGeometry args={[2.85, 3.85, 1.35]} />
                    <meshBasicMaterial
                      color="#ffffff"
                      wireframe
                      transparent
                      opacity={blockDimmed ? 0.05 : 0.14}
                    />
                  </mesh>

                  {FLOORS.map((fl) => {
                    const fy = floorY(fl);
                    const floorDimmed =
                      blockDimmed || (activeFloor !== null && activeFloor !== fl);

                    return (
                      <group key={`${blk}-${fl}`}>
                        {/* Floor Slab */}
                        <mesh position={[bx, fy - 0.19, 0]}>
                          <boxGeometry args={[2.76, 0.03, 1.26]} />
                          <meshStandardMaterial
                            color="#111115"
                            transparent
                            opacity={floorDimmed ? 0.25 : 0.85}
                          />
                        </mesh>

                        {Array.from({ length: 10 }, (_, idx) => {
                          const roomNum = String(fl * 100 + idx + 1);
                          const key = `${blk}-${roomNum}`;
                          const matches = roomMap.get(key) || [];
                          const st = roomVisualStatus(matches);
                          const pos = roomPosition(blk, fl, idx);
                          const isSelected = selectedRoomKey === key;
                          const isHovered = hoveredRoom === key;

                          return (
                            <mesh
                              key={key}
                              position={pos}
                              scale={isSelected || isHovered ? 1.18 : 1}
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectBlock?.(blk);
                                onSelectFloor?.(fl);
                                onSelectRoom?.(blk, roomNum, matches);
                              }}
                              onPointerOver={(e) => {
                                e.stopPropagation();
                                setHoveredRoom(key);
                                document.body.style.cursor = 'pointer';
                              }}
                              onPointerOut={() => {
                                setHoveredRoom(null);
                                document.body.style.cursor = '';
                              }}
                            >
                              <boxGeometry args={[0.38, 0.28, 0.34]} />
                              <meshStandardMaterial
                                color={isSelected ? '#ffffff' : st.color}
                                emissive={isSelected ? '#ffffff' : st.emissive}
                                emissiveIntensity={floorDimmed ? 0.05 : st.intensity}
                                metalness={0.55}
                                roughness={0.28}
                                transparent
                                opacity={floorDimmed ? 0.22 : 0.94}
                              />
                            </mesh>
                          );
                        })}
                      </group>
                    );
                  })}
                </group>
              );
            })}

            {/* Suspected shared-incident correlation arcs */}
            {incidentArcs.map((arc) => (
              <Line
                key={arc.key}
                points={arc.points}
                color="#f43f5e"
                lineWidth={1.6}
                transparent
                opacity={0.75}
              />
            ))}

            <OrbitControls
              enablePan={true}
              enableZoom={true}
              minDistance={3.2}
              maxDistance={15}
              maxPolarAngle={Math.PI / 2.05}
            />
          </Canvas>
        </WebGLErrorBoundary>
      )}

      {/* Legend Bar */}
      <div
        style={{
          position: 'absolute',
          left: 14,
          right: 14,
          bottom: 12,
          zIndex: 5,
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          gap: 10,
          background: 'rgba(6, 6, 6, 0.84)',
          border: '1px solid var(--line)',
          borderRadius: 4,
          padding: '7px 12px',
          fontSize: 10,
          color: 'var(--silver)',
        }}
      >
        <span>3 Blocks (A · B · C) · 4 Floors · 120 Rooms (Confidential Excluded)</span>
        <span style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <span><b style={{ color: '#22c55e' }}>●</b> Clear</span>
          <span><b style={{ color: '#f59e0b' }}>●</b> Pending / High</span>
          <span><b style={{ color: '#60a5fa' }}>●</b> In Progress</span>
          <span><b style={{ color: '#f43f5e' }}>●</b> Critical / Shared Incident</span>
        </span>
      </div>
    </div>
  );
}
