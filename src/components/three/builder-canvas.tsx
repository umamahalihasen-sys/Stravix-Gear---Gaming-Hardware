"use client";

import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

export type PreviewPart = { name: string; specs: Record<string, string> };
export type PreviewStatus = "incomplete" | "compatible" | "warning" | "verify" | "incompatible";

const ACCENT_BRIGHT = "#60a5fa";
const PANEL = "#111827";
const DARK = "#0b1220";
const GHOST = "#94a3b8";

type Vec3 = [number, number, number];

/** Lightweight box primitive used for chassis panels and components. */
function Block({
  args,
  position,
  rotation,
  children,
}: {
  args: Vec3;
  position?: Vec3;
  rotation?: Vec3;
  /** Accepted for API compatibility with the previous rounded-box primitive; ignored. */
  radius?: number;
  smoothness?: number;
  children?: ReactNode;
}) {
  return (
    <mesh position={position} rotation={rotation}>
      <boxGeometry args={args} />
      {children}
    </mesh>
  );
}

/** Pre-filtered studio environment rendered once with PMREM (no external HDRI). */
function StudioEnvironment() {
  const gl = useThree((s) => s.gl);
  const env = useMemo(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const texture = pmrem.fromScene(room, 0.04).texture;
    room.dispose();
    pmrem.dispose();
    return texture;
  }, [gl]);

  useEffect(() => () => env.dispose(), [env]);

  return <primitive object={env} attach="environment" />;
}

function Panel({
  args,
  position,
  solid,
  opacity = 0.16,
}: {
  args: Vec3;
  position: Vec3;
  solid: boolean;
  radius?: number;
  opacity?: number;
}) {
  return (
    <Block args={args} position={position}>
      {solid ? (
        <meshStandardMaterial
          key="solid"
          color={PANEL}
          roughness={0.42}
          metalness={0.56}
          envMapIntensity={1.12}
          transparent={false}
          opacity={1}
          depthWrite
        />
      ) : (
        <meshStandardMaterial
          key="ghost"
          color={GHOST}
          transparent
          opacity={opacity}
          roughness={0.85}
          depthWrite={false}
        />
      )}
    </Block>
  );
}

function StageFan({
  position,
  rotation = [0, 0, 0],
  radius = 0.46,
  active,
  color,
  speed = 1.7,
}: {
  position: Vec3;
  rotation?: Vec3;
  radius?: number;
  active: boolean;
  color: string;
  speed?: number;
}) {
  const blades = useRef<THREE.Group>(null);
  const angles = useMemo(() => Array.from({ length: 7 }, (_, i) => (i / 7) * Math.PI * 2), []);

  useFrame((state) => {
    if (active && blades.current) blades.current.rotation.z = state.clock.elapsedTime * speed;
  });

  return (
    <group position={position} rotation={rotation}>
      <mesh>
        <torusGeometry args={[radius, active ? 0.055 : 0.03, 14, 40]} />
        <meshStandardMaterial
          color={active ? "#0f172a" : GHOST}
          roughness={0.4}
          metalness={active ? 0.55 : 0.2}
          transparent={!active}
          opacity={active ? 1 : 0.3}
          depthWrite={active}
        />
      </mesh>
      <mesh position={[0, 0, 0.02]}>
        <torusGeometry args={[radius - 0.08, active ? 0.02 : 0.012, 8, 40]} />
        <meshBasicMaterial color={active ? color : GHOST} toneMapped={false} transparent={!active} opacity={active ? 1 : 0.3} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[radius * 0.24, radius * 0.24, active ? 0.08 : 0.04, 24]} />
        <meshStandardMaterial
          color={active ? "#111827" : GHOST}
          roughness={0.4}
          metalness={active ? 0.55 : 0.2}
          transparent={!active}
          opacity={active ? 1 : 0.3}
        />
      </mesh>
      {active && (
        <>
          <mesh position={[0, 0, 0.045]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[radius * 0.12, radius * 0.12, 0.02, 24]} />
            <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.75} roughness={0.3} />
          </mesh>
          <group ref={blades} position={[0, 0, 0.01]}>
            {angles.map((angle) => (
              <group key={angle} rotation={[0, 0, angle]}>
                <mesh position={[radius * 0.52, 0, 0]} rotation={[0.6, 0, 0]}>
                  <boxGeometry args={[radius * 0.72, radius * 0.3, 0.022]} />
                  <meshStandardMaterial color="#1e293b" roughness={0.4} metalness={0.35} transparent opacity={0.9} />
                </mesh>
              </group>
            ))}
          </group>
        </>
      )}
    </group>
  );
}

function Stage({
  parts,
  status,
}: {
  parts: Record<string, PreviewPart>;
  status: PreviewStatus;
}) {
  const has = (key: string) => Boolean(parts[key]);
  const caseOn = has("case");
  const mbOn = has("motherboard");
  const cpuOn = has("cpu");
  const coolerOn = has("cooler");
  const gpuOn = has("gpu");
  const psuOn = has("psu");
  const storageOn = has("storage");
  const fansOn = has("fans");

  const glow = status === "incompatible" ? "#ef4444" : ACCENT_BRIGHT;

  const ramModules = useMemo(() => {
    if (!parts.ram) return 0;
    const match = (parts.ram.specs["Modules"] ?? "").match(/(\d+)\s*[x×]/i);
    const count = match ? Number(match[1]) : 2;
    return Math.max(1, Math.min(4, count));
  }, [parts.ram]);

  const gpuLength = useMemo(() => {
    if (!gpuOn) return 1.15;
    const match = (parts.gpu?.specs["Length"] ?? "").match(/(\d+(?:\.\d+)?)/);
    if (!match) return 1.2;
    const mm = Number(match[1]);
    if (!Number.isFinite(mm)) return 1.2;
    return THREE.MathUtils.clamp(0.62 + mm / 430, 0.85, 1.55);
  }, [parts.gpu, gpuOn]);

  const liquidCooler = useMemo(() => {
    if (!coolerOn) return false;
    const type = parts.cooler?.specs["Type"] ?? "";
    if (/liquid|aio|water/i.test(type)) return true;
    if (/air/i.test(type)) return false;
    return Boolean(parts.cooler?.specs["Radiator Size"]);
  }, [parts.cooler, coolerOn]);

  const hasAny = Object.keys(parts).length > 0;

  const tubeA = useMemo(
    () =>
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.38, 0.97, -0.4),
        new THREE.Vector3(-0.34, 1.4, -0.48),
        new THREE.Vector3(-0.3, 1.6, -0.86),
        new THREE.Vector3(-0.26, 1.6, -1.28),
      ]),
    [],
  );
  const tubeB = useMemo(
    () =>
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.49, 0.96, -0.26),
        new THREE.Vector3(-0.51, 1.42, -0.42),
        new THREE.Vector3(-0.45, 1.6, -0.86),
        new THREE.Vector3(-0.4, 1.6, -1.28),
      ]),
    [],
  );

  return (
    <group>
      {/* Chassis ghost / frame */}
      <Panel args={[1.96, 0.1, 3.66]} position={[0, 1.75, 0]} solid={caseOn} radius={0.04} opacity={caseOn ? 0 : 0.1} />
      <Panel args={[1.96, 0.1, 3.66]} position={[0, -1.75, 0]} solid={caseOn} radius={0.04} opacity={caseOn ? 0 : 0.1} />
      <Panel args={[1.9, 3.5, 0.06]} position={[0, 0, -1.8]} solid={caseOn} radius={0.02} opacity={caseOn ? 0 : 0.08} />
      <Panel args={[0.06, 3.5, 3.6]} position={[-0.95, 0, 0]} solid={caseOn} radius={0.02} opacity={caseOn ? 0 : 0.08} />
      {[-0.89, 0.89].map((x) => (
        <Panel
          key={x}
          args={[0.07, 3.42, 0.07]}
          position={[x, 0, 1.8]}
          solid={caseOn}
          radius={0.02}
          opacity={caseOn ? 0 : 0.22}
        />
      ))}
      {[-1.69, 1.69].map((y) => (
        <Panel
          key={y}
          args={[1.78, 0.08, 0.07]}
          position={[0, y, 1.8]}
          solid={caseOn}
          radius={0.02}
          opacity={caseOn ? 0 : 0.22}
        />
      ))}

      {caseOn && (
        <>
          {[
            [-0.72, -1.5],
            [0.72, -1.5],
            [-0.72, 1.5],
            [0.72, 1.5],
          ].map(([x, z]) => (
            <mesh key={`${x}-${z}`} position={[x, -1.83, z]}>
              <cylinderGeometry args={[0.11, 0.13, 0.12, 20]} />
              <meshStandardMaterial color={DARK} roughness={0.6} metalness={0.4} />
            </mesh>
          ))}
          <Block args={[0.025, 3.34, 3.44]} radius={0.01} smoothness={2} position={[0.962, 0, 0]}>
            <meshPhysicalMaterial
              color="#dbeafe"
              transparent
              opacity={0.16}
              roughness={0.04}
              metalness={0.15}
              envMapIntensity={1.6}
              depthWrite={false}
            />
          </Block>
          <group position={[0.55, 1.805, 1.32]}>
            <mesh>
              <cylinderGeometry args={[0.065, 0.065, 0.02, 28]} />
              <meshStandardMaterial color="#1e293b" roughness={0.35} metalness={0.6} />
            </mesh>
            <mesh position={[0, 0.012, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.07, 0.012, 8, 30]} />
              <meshBasicMaterial color={glow} toneMapped={false} />
            </mesh>
          </group>
        </>
      )}

      {/* Motherboard */}
      <Panel
        args={[0.06, 2.15, 2.0]}
        position={[-0.58, 0.3, -0.25]}
        solid={mbOn}
        radius={0.02}
        opacity={0.14}
      />
      {mbOn && (
        <>
          <mesh position={[-0.543, 0.3, 0.765]}>
            <boxGeometry args={[0.015, 1.9, 0.03]} />
            <meshBasicMaterial color={glow} toneMapped={false} />
          </mesh>
          <Block args={[0.12, 0.22, 0.95]} radius={0.03} smoothness={3} position={[-0.49, 1.25, -0.38]}>
            <meshStandardMaterial color="#1e293b" roughness={0.3} metalness={0.75} envMapIntensity={1.2} />
          </Block>
          <mesh position={[-0.425, 1.25, -0.38]}>
            <boxGeometry args={[0.015, 0.022, 0.82]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.25} metalness={0.9} />
          </mesh>
        </>
      )}

      {/* CPU chip (visible when no cooler is covering it) */}
      {cpuOn && !coolerOn && (
        <Block args={[0.07, 0.44, 0.44]} radius={0.02} smoothness={3} position={[-0.5, 0.72, -0.35]}>
          <meshStandardMaterial color="#cbd5e1" roughness={0.25} metalness={0.85} envMapIntensity={1.3} />
        </Block>
      )}
      {cpuOn && !coolerOn && (
        <mesh position={[-0.458, 0.72, -0.35]} rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[0.19, 0.014, 8, 4]} />
          <meshBasicMaterial color={glow} toneMapped={false} />
        </mesh>
      )}

      {/* Cooler */}
      {coolerOn && liquidCooler && (
        <>
          <Block args={[0.04, 0.64, 0.64]} radius={0.02} smoothness={2} position={[-0.49, 0.72, -0.35]}>
            <meshStandardMaterial color="#1e293b" roughness={0.35} metalness={0.7} />
          </Block>
          <group position={[-0.42, 0.72, -0.35]}>
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.26, 0.26, 0.17, 36]} />
              <meshStandardMaterial color={PANEL} roughness={0.28} metalness={0.65} envMapIntensity={1.3} />
            </mesh>
            <mesh position={[0.09, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[0.2, 0.026, 12, 44]} />
              <meshBasicMaterial color={glow} toneMapped={false} />
            </mesh>
            <mesh position={[0.092, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.16, 0.16, 0.02, 32]} />
              <meshStandardMaterial color="#0f172a" emissive={glow} emissiveIntensity={0.45} roughness={0.25} metalness={0.5} />
            </mesh>
          </group>
          <mesh>
            <tubeGeometry args={[tubeA, 28, 0.038, 8, false]} />
            <meshStandardMaterial color="#111827" roughness={0.85} metalness={0.1} />
          </mesh>
          <mesh>
            <tubeGeometry args={[tubeB, 28, 0.038, 8, false]} />
            <meshStandardMaterial color="#111827" roughness={0.85} metalness={0.1} />
          </mesh>
          <Block args={[1.55, 0.11, 0.72]} radius={0.03} smoothness={3} position={[0, 1.63, -1.15]}>
            <meshStandardMaterial color="#1e293b" roughness={0.65} metalness={0.55} />
          </Block>
        </>
      )}
      {coolerOn && !liquidCooler && (
        <>
          <Block args={[0.36, 0.92, 0.66]} radius={0.04} smoothness={3} position={[-0.31, 0.74, -0.42]}>
            <meshStandardMaterial color="#1e293b" roughness={0.35} metalness={0.68} envMapIntensity={1.2} />
          </Block>
          {[-0.28, -0.1, 0.08, 0.26].map((offset) => (
            <mesh key={offset} position={[-0.11, 0.74 + offset, -0.42]}>
              <boxGeometry args={[0.02, 0.03, 0.6]} />
              <meshStandardMaterial color="#cbd5e1" roughness={0.25} metalness={0.9} />
            </mesh>
          ))}
          <StageFan position={[-0.06, 0.74, -0.42]} rotation={[0, Math.PI / 2, 0]} radius={0.3} active color={glow} speed={2.1} />
        </>
      )}
      {!coolerOn && (
        <mesh position={[-0.515, 0.72, -0.35]} rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[0.25, 0.022, 8, 36]} />
          <meshBasicMaterial color={GHOST} transparent opacity={0.35} />
        </mesh>
      )}

      {/* Memory slots */}
      {[0, 1, 2, 3].map((index) => {
        const active = index < ramModules;
        return (
          <group key={index} position={[-0.47, 0.78, -0.02 + index * 0.12]}>
            <Block args={[0.085, 1.12, 0.07]} radius={0.02} smoothness={3}>
              {active ? (
                <meshStandardMaterial
                  key="solid"
                  color="#1e293b"
                  roughness={0.35}
                  metalness={0.68}
                  envMapIntensity={1.25}
                  transparent={false}
                  opacity={1}
                  depthWrite
                />
              ) : (
                <meshStandardMaterial
                  key="ghost"
                  color={GHOST}
                  transparent
                  opacity={0.18}
                  roughness={0.85}
                  depthWrite={false}
                />
              )}
            </Block>
            {active && (
              <mesh position={[0.025, 0.57, 0]}>
                <boxGeometry args={[0.1, 0.055, 0.075]} />
                <meshBasicMaterial color={index % 2 === 0 ? glow : "#93c5fd"} toneMapped={false} />
              </mesh>
            )}
          </group>
        );
      })}

      {/* Graphics card */}
      {gpuOn ? (
        <group position={[-0.28, -0.2, -0.69 + gpuLength / 2]}>
          <Block args={[0.38, 0.44, gpuLength]} radius={0.05} smoothness={4}>
            <meshStandardMaterial color={PANEL} roughness={0.35} metalness={0.58} envMapIntensity={1.25} />
          </Block>
          <mesh position={[0.2, 0.02, 0]}>
            <boxGeometry args={[0.022, 0.06, Math.max(0.35, gpuLength * 0.8)]} />
            <meshBasicMaterial color={glow} toneMapped={false} />
          </mesh>
          <mesh position={[0.2, 0.13, 0]}>
            <boxGeometry args={[0.02, 0.025, Math.max(0.3, gpuLength * 0.72)]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.25} />
          </mesh>
          {[-0.29, 0, 0.29].map((ratio) => (
            <mesh key={ratio} position={[0.215, -0.09, gpuLength * ratio]} rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[Math.min(0.11, gpuLength * 0.085), 0.014, 8, 28]} />
              <meshBasicMaterial color={glow} toneMapped={false} />
            </mesh>
          ))}
        </group>
      ) : (
        <Block args={[0.34, 0.4, 1.0]} radius={0.04} smoothness={3} position={[-0.3, -0.2, -0.19]}>
          <meshStandardMaterial color={GHOST} transparent opacity={0.12} roughness={0.85} depthWrite={false} />
        </Block>
      )}

      {/* PSU shroud + storage */}
      <Panel args={[1.66, 0.56, 2.45]} position={[0, -1.42, -0.5]} solid={psuOn} radius={0.04} opacity={0.12} />
      {psuOn ? (
        <mesh position={[0.842, -1.4, -0.5]}>
          <boxGeometry args={[0.018, 0.028, 1.9]} />
          <meshBasicMaterial color={glow} toneMapped={false} />
        </mesh>
      ) : (
        <mesh position={[0.842, -1.4, -0.5]}>
          <boxGeometry args={[0.018, 0.028, 1.9]} />
          <meshBasicMaterial color={GHOST} transparent opacity={0.25} />
        </mesh>
      )}

      {storageOn ? (
        <group position={[0.3, -1.1, 0.38]}>
          <Block args={[0.44, 0.075, 0.62]} radius={0.025} smoothness={3}>
            <meshStandardMaterial color="#cbd5e1" metalness={0.75} roughness={0.3} envMapIntensity={1.2} />
          </Block>
          <mesh position={[0, 0.04, 0.17]}>
            <boxGeometry args={[0.36, 0.012, 0.05]} />
            <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.046, -0.2]}>
            <boxGeometry args={[0.06, 0.01, 0.06]} />
            <meshBasicMaterial color={glow} toneMapped={false} />
          </mesh>
        </group>
      ) : (
        <Block args={[0.44, 0.06, 0.6]} radius={0.02} smoothness={3} position={[0.3, -1.12, 0.38]}>
          <meshStandardMaterial color={GHOST} transparent opacity={0.16} roughness={0.85} depthWrite={false} />
        </Block>
      )}

      {/* Cooling fans */}
      <StageFan position={[0, 1.02, 1.54]} active={fansOn} color={glow} />
      <StageFan position={[0, 0, 1.54]} active={fansOn} color={glow} />
      <StageFan position={[0, -1.02, 1.54]} active={fansOn} color={glow} />
      <StageFan position={[0, 0.7, -1.7]} rotation={[0, Math.PI, 0]} radius={0.42} active={fansOn} color={glow} speed={1.3} />

      {hasAny && (
        <pointLight position={[0.6, 0.5, 1.0]} intensity={status === "incompatible" ? 13 : 9} distance={5.5} decay={2} color={status === "incompatible" ? "#ef4444" : "#3b82f6"} />
      )}
    </group>
  );
}

function StageRig({ parts, status }: { parts: Record<string, PreviewPart>; status: PreviewStatus }) {
  const group = useRef<THREE.Group>(null);
  useFrame((state, delta) => {
    if (!group.current) return;
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const targetY = -0.42 + Math.sin(t * 0.18) * 0.16 + state.pointer.x * 0.22;
    const targetX = 0.04 - state.pointer.y * 0.04;
    group.current.rotation.y = THREE.MathUtils.damp(group.current.rotation.y, targetY, 2.2, dt);
    group.current.rotation.x = THREE.MathUtils.damp(group.current.rotation.x, targetX, 2.0, dt);
  });
  return (
    <group ref={group} rotation={[0.04, -0.42, 0]} position={[0, 0.08, 0]}>
      <Stage parts={parts} status={status} />
    </group>
  );
}

export function BuilderCanvas({
  parts,
  status,
  paused,
  onReady,
}: {
  parts: Record<string, PreviewPart>;
  status: PreviewStatus;
  paused: boolean;
  onReady: () => void;
}) {
  useEffect(() => {
    onReady();
  }, [onReady]);

  return (
    <div
      className="absolute inset-0"
      role="img"
      aria-label="Illustrative 3D preview of the PC components you have selected"
    >
      <Canvas
        frameloop={paused ? "never" : "always"}
        dpr={[1, 1.5]}
        camera={{ position: [5.6, 2.35, 7.2], fov: 29, near: 0.1, far: 60 }}
        scene={{ environmentIntensity: 0.95 }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        onCreated={({ camera, gl }) => {
          camera.lookAt(0, 0.02, 0);
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.05;
        }}
        style={{ position: "absolute", inset: 0 }}
      >
        <ambientLight intensity={0.62} />
        <directionalLight position={[6, 8, 6]} intensity={2.1} color="#ffffff" />
        <directionalLight position={[-6, 3, -4]} intensity={1.4} color="#bfdbfe" />

        <StudioEnvironment />
        <StageRig parts={parts} status={status} />
      </Canvas>
    </div>
  );
}
