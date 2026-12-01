import { useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing';
import { NoToneMapping } from 'three';
import { useStore } from '../lib/store';
import { CameraRig } from './CameraRig';
import { CubeFrame } from './CubeFrame';
import { Nodes } from './Nodes';
import { LabelOverlay, LabelProjector } from './Labels';
import type { Insets } from './shared';

export default function Stage({ insets, onContextLost }: { insets: Insets; onContextLost: () => void }) {
  const [lowPower, setLowPower] = useState(false);
  return (
    <div className="stage">
      <Canvas
        dpr={lowPower ? 1 : [1, 1.75]}
        camera={{ fov: 36, near: 0.1, far: 2000, position: [-18, 10, 26] }}
        gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: NoToneMapping }}
        onCreated={({ gl }) => gl.domElement.addEventListener('webglcontextlost', onContextLost, { once: true })}
        onPointerMissed={(e) => {
          if (e.type === 'dblclick') useStore.setState((s) => ({ selected: null, recenter: s.recenter + 1 }));
        }}
        aria-label="Interactive 3D positioning cube. The same data is available in the comparison matrix."
        role="img"
      >
        <color attach="background" args={['#050814']} />
        <PerformanceMonitor onDecline={() => setLowPower(true)} flipflops={2} />
        <CameraRig insets={insets} />
        <CubeFrame />
        <Nodes />
        <LabelProjector />
        {!lowPower && (
          <EffectComposer multisampling={4}>
            <Bloom mipmapBlur intensity={0.7} luminanceThreshold={0.85} luminanceSmoothing={0.2} radius={0.62} />
            <Vignette offset={0.25} darkness={0.62} />
          </EffectComposer>
        )}
      </Canvas>
      <LabelOverlay />
    </div>
  );
}
