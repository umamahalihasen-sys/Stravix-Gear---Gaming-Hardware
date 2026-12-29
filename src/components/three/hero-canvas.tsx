"use client";

import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

const ACCENT = "#2563eb";
const ACCENT_BRIGHT = "#60a5fa";
const PANEL = "#111827";
const DARK = "#0b1220";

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

function Fan({
  position,
  rotation = [0, 0, 0],
  radius = 0.46,
  color = ACCENT_BRIGHT,
  speed = 1.8,
}: {
  position: Vec3;
  rotation?: Vec3;
  radius?: number;
  color?: string;
  speed?: number;
}) {
  const blades = useRef<THREE.Group>(null);
  const angles = useMemo(
    () => Array.from({ length: 7 }, (_, index) => (index / 7) * Math.PI * 2),
    [],
  );

  useFrame((state) => {
    if (blades.current) blades.current.rotation.z = state.clock.elapsedTime * speed;
  });

  return (
    <group position={position} rotation={rotation}>
      <mesh>
        <torusGeometry args={[radius, 0.055, 14, 44]} />
        <meshStandardMaterial color="#0f172a" roughness={0.35} metalness={0.55} />
      </mesh>
      <mesh position={[0, 0, 0.02]}>
        <torusGeometry args={[radius - 0.08, 0.02, 8, 44]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[radius * 0.25, radius * 0.25, 0.08, 28]} />
        <meshStandardMaterial color="#111827" roughness={0.4} metalness={0.55} />
      </mesh>
      <mesh position={[0, 0, 0.045]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[radius * 0.12, radius * 0.12, 0.02, 24]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.75} roughness={0.3} />
      </mesh>
      <group ref={blades} position={[0, 0, 0.01]}>
        {angles.map((angle) => (
          <group key={angle} rotation={[0, 0, angle]}>
            <mesh position={[radius * 0.52, 0, 0]} rotation={[0.6, 0, 0]}>
              <boxGeometry args={[radius * 0.72, radius * 0.3, 0.022]} />
              <meshStandardMaterial
                color="#1e293b"
                roughness={0.4}
                metalness={0.35}
                transparent
                opacity={0.9}
              />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}

function Tower() {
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

  const panelMaterial = (
    <meshStandardMaterial color={PANEL} roughness={0.4} metalness={0.58} envMapIntensity={1.15} />
  );

  return (
    <group>
      {/* Case feet */}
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

      {/* Chassis panels */}
      <Block args={[1.9, 3.5, 0.06]} radius={0.02} smoothness={3} position={[0, 0, -1.8]}>
        {panelMaterial}
      </Block>
      <Block args={[0.06, 3.5, 3.6]} radius={0.02} smoothness={3} position={[-0.95, 0, 0]}>
        {panelMaterial}
      </Block>
      <Block args={[1.96, 0.1, 3.66]} radius={0.04} smoothness={4} position={[0, 1.75, 0]}>
        {panelMaterial}
      </Block>
      <Block args={[1.96, 0.1, 3.66]} radius={0.04} smoothness={4} position={[0, -1.75, 0]}>
        {panelMaterial}
      </Block>

      {/* Front frame */}
      {[-0.89, 0.89].map((x) => (
        <Block key={x} args={[0.07, 3.42, 0.07]} radius={0.02} smoothness={3} position={[x, 0, 1.8]}>
          {panelMaterial}
        </Block>
      ))}
      {[-1.69, 1.69].map((y) => (
        <Block key={y} args={[1.78, 0.08, 0.07]} radius={0.02} smoothness={3} position={[0, y, 1.8]}>
          {panelMaterial}
        </Block>
      ))}

      {/* Glass panels */}
      <Block args={[0.025, 3.34, 3.44]} radius={0.01} smoothness={2} position={[0.962, 0, 0]}>
        <meshPhysicalMaterial
          color="#dbeafe"
          transparent
          opacity={0.2}
          roughness={0.04}
          metalness={0.15}
          envMapIntensity={1.7}
          depthWrite={false}
        />
      </Block>
      <Block args={[1.72, 3.28, 0.02]} radius={0.01} smoothness={2} position={[0, 0, 1.79]}>
        <meshPhysicalMaterial
          color="#e2e8f0"
          transparent
          opacity={0.08}
          roughness={0.05}
          metalness={0.1}
          envMapIntensity={1.4}
          depthWrite={false}
        />
      </Block>

      {/* Motherboard */}
      <Block args={[0.06, 2.15, 2.0]} radius={0.02} smoothness={2} position={[-0.58, 0.3, -0.25]}>
        <meshStandardMaterial color={DARK} roughness={0.55} metalness={0.35} />
      </Block>
      <mesh position={[-0.543, 0.3, 0.765]}>
        <boxGeometry args={[0.015, 1.9, 0.03]} />
        <meshBasicMaterial color={ACCENT_BRIGHT} toneMapped={false} />
      </mesh>

      {/* VRM / chipset heatsinks */}
      <Block args={[0.12, 0.22, 0.95]} radius={0.03} smoothness={3} position={[-0.49, 1.25, -0.38]}>
        <meshStandardMaterial color="#1e293b" roughness={0.3} metalness={0.75} envMapIntensity={1.2} />
      </Block>
      <mesh position={[-0.425, 1.25, -0.38]}>
        <boxGeometry args={[0.015, 0.022, 0.82]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.25} metalness={0.9} />
      </mesh>
      <Block args={[0.1, 0.58, 0.4]} radius={0.03} smoothness={3} position={[-0.5, -0.45, -0.95]}>
        <meshStandardMaterial color="#1e293b" roughness={0.3} metalness={0.7} envMapIntensity={1.2} />
      </Block>

      {/* CPU liquid cooler pump + tubes */}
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
          <meshBasicMaterial color={ACCENT_BRIGHT} toneMapped={false} />
        </mesh>
        <mesh position={[0.092, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.16, 0.16, 0.02, 32]} />
          <meshStandardMaterial color="#0f172a" emissive={ACCENT} emissiveIntensity={0.5} roughness={0.25} metalness={0.5} />
        </mesh>
      </group>
      <mesh>
        <tubeGeometry args={[tubeA, 30, 0.038, 8, false]} />
        <meshStandardMaterial color="#111827" roughness={0.85} metalness={0.1} />
      </mesh>
      <mesh>
        <tubeGeometry args={[tubeB, 30, 0.038, 8, false]} />
        <meshStandardMaterial color="#111827" roughness={0.85} metalness={0.1} />
      </mesh>

      {/* Top radiator (subtle, tucked under the roof panel) */}
      <Block args={[1.55, 0.11, 0.72]} radius={0.03} smoothness={3} position={[0, 1.63, -1.15]}>
        <meshStandardMaterial color="#1e293b" roughness={0.45} metalness={0.6} />
      </Block>

      {/* RAM modules */}
      {[0, 1, 2, 3].map((index) => (
        <group key={index} position={[-0.47, 0.78, -0.02 + index * 0.12]}>
          <Block args={[0.085, 1.12, 0.07]} radius={0.02} smoothness={3}>
            <meshStandardMaterial color="#1e293b" roughness={0.35} metalness={0.68} envMapIntensity={1.25} />
          </Block>
          <mesh position={[0.025, 0.57, 0]}>
            <boxGeometry args={[0.1, 0.055, 0.075]} />
            <meshBasicMaterial color={index % 2 === 0 ? ACCENT_BRIGHT : "#93c5fd"} toneMapped={false} />
          </mesh>
        </group>
      ))}

      {/* Graphics card */}
      <group position={[-0.28, -0.2, 0.22]}>
        <Block args={[0.38, 0.44, 1.82]} radius={0.05} smoothness={4}>
          <meshStandardMaterial color={PANEL} roughness={0.35} metalness={0.58} envMapIntensity={1.25} />
        </Block>
        <mesh position={[0.2, 0.02, 0]}>
          <boxGeometry args={[0.022, 0.06, 1.5]} />
          <meshBasicMaterial color={ACCENT_BRIGHT} toneMapped={false} />
        </mesh>
        <mesh position={[0.2, 0.13, 0]}>
          <boxGeometry args={[0.02, 0.025, 1.35]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.25} />
        </mesh>
        <mesh position={[0.03, 0.235, 0]}>
          <boxGeometry args={[0.34, 0.022, 1.6]} />
          <meshStandardMaterial color="#334155" metalness={0.8} roughness={0.3} />
        </mesh>
        {/* Small fan hub accents on the glass-facing side */}
        {[-0.52, 0.02, 0.56].map((z) => (
          <mesh key={z} position={[0.215, -0.09, z]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.11, 0.014, 8, 28]} />
            <meshBasicMaterial color="#93c5fd" toneMapped={false} />
          </mesh>
        ))}
      </group>

      {/* PSU shroud */}
      <Block args={[1.66, 0.56, 2.45]} radius={0.04} smoothness={3} position={[0, -1.42, -0.5]}>
        <meshStandardMaterial color={DARK} roughness={0.45} metalness={0.5} />
      </Block>
      <mesh position={[0.842, -1.4, -0.5]}>
        <boxGeometry args={[0.018, 0.028, 1.9]} />
        <meshStandardMaterial color="#475569" metalness={0.8} roughness={0.3} />
      </mesh>

      {/* SSD on the shroud */}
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
          <meshBasicMaterial color={ACCENT_BRIGHT} toneMapped={false} />
        </mesh>
      </group>

      {/* Front intake fans + rear exhaust */}
      <Fan position={[0, 1.02, 1.54]} />
      <Fan position={[0, 0, 1.54]} />
      <Fan position={[0, -1.02, 1.54]} />
      <Fan position={[0, 0.7, -1.7]} rotation={[0, Math.PI, 0]} radius={0.42} color="#93c5fd" speed={1.3} />

      {/* Top power button and I/O */}
      <group position={[0.55, 1.805, 1.32]}>
        <mesh>
          <cylinderGeometry args={[0.065, 0.065, 0.02, 28]} />
          <meshStandardMaterial color="#1e293b" roughness={0.35} metalness={0.6} />
        </mesh>
        <mesh position={[0, 0.012, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.07, 0.012, 8, 30]} />
          <meshBasicMaterial color={ACCENT_BRIGHT} toneMapped={false} />
        </mesh>
      </group>
      {[0.12, 0.22].map((z) => (
        <mesh key={z} position={[0.28, 1.81, z]}>
          <boxGeometry args={[0.16, 0.016, 0.045]} />
          <meshStandardMaterial color="#0f172a" roughness={0.6} metalness={0.4} />
        </mesh>
      ))}
    </group>
  );
}

function PcRig() {
  const group = useRef<THREE.Group>(null);

  useFrame((state, delta) => {
    if (!group.current) return;
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const targetY = -0.42 + Math.sin(t * 0.24) * 0.1 + state.pointer.x * 0.26;
    const targetX = 0.04 - state.pointer.y * 0.05;
    group.current.rotation.y = THREE.MathUtils.damp(group.current.rotation.y, targetY, 2.4, dt);
    group.current.rotation.x = THREE.MathUtils.damp(group.current.rotation.x, targetX, 2.0, dt);
  });

  return (
    <group ref={group} rotation={[0.04, -0.42, 0]} position={[0, 0.08, 0]}>
      <Tower />
    </group>
  );
}

function HeroScene() {
  return (
    <>
      <ambientLight intensity={0.55} />
      <directionalLight position={[6, 8, 6]} intensity={2.3} color="#ffffff" />
      <directionalLight position={[-6, 3, -4]} intensity={1.5} color="#bfdbfe" />
      <pointLight position={[0.55, 0.6, 0.9]} intensity={12} distance={5.5} decay={2} color="#3b82f6" />
      <pointLight position={[0.2, -0.35, 1.25]} intensity={8} distance={4.5} decay={2} color="#60a5fa" />

      <StudioEnvironment />
      <PcRig />
    </>
  );
}

export function HeroCanvas({ paused, onReady }: { paused: boolean; onReady: () => void }) {
  useEffect(() => {
    onReady();
  }, [onReady]);

  return (
    <div
      className="absolute inset-0"
      role="img"
      aria-label="Interactive 3D model of a custom Stravix Gear gaming PC with illuminated cooling fans and a tempered-glass chassis"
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
        <HeroScene />
      </Canvas>
    </div>
  );
}
