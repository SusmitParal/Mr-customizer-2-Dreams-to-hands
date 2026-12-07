import React, { Suspense, useEffect, useMemo, useRef } from 'react';
import { Loader2 } from 'lucide-react';
import { Canvas, useThree } from '@react-three/fiber';
import {
  OrbitControls,
  PerspectiveCamera,
  Center,
  Float,
  Environment,
  Lightformer,
  ContactShadows,
  Decal,
} from '@react-three/drei';
import * as THREE from 'three';
import { DesignPlacement, FontStyleKey, TextAlignment } from '../types';
import {
  renderDesignToCanvas,
  renderPersonalizeLayoutCanvas,
  resolveBackgroundSwatch,
} from '../utils/designCanvas';

const HEART_SHAPE = (() => {
  const shape = new THREE.Shape();
  const x = 0;
  const y = 0;
  shape.moveTo(x + 5, y + 5);
  shape.bezierCurveTo(x + 5, y + 5, x + 4, y, x, y);
  shape.bezierCurveTo(x - 6, y, x - 6, y + 7, x - 6, y + 7);
  shape.bezierCurveTo(x - 6, y + 11, x - 3, y + 15.4, x + 5, y + 19);
  shape.bezierCurveTo(x + 12, y + 15.4, x + 16, y + 11, x + 16, y + 7);
  shape.bezierCurveTo(x + 16, y + 7, x + 16, y, x + 10, y);
  shape.bezierCurveTo(x + 7, y, x + 5, y + 5, x + 5, y + 5);
  return shape;
})();

function createRoundedRectShape(width: number, height: number, radius: number): THREE.Shape {
  const shape = new THREE.Shape();
  const x = -width / 2;
  const y = -height / 2;
  const r = Math.min(radius, width / 2, height / 2);
  shape.moveTo(x + r, y);
  shape.lineTo(x + width - r, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + r);
  shape.lineTo(x + width, y + height - r);
  shape.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  shape.lineTo(x + r, y + height);
  shape.quadraticCurveTo(x, y + height, x, y + height - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
  return shape;
}

export interface StudioCanvas3DProps {
  category: string;
  baseColor: string;
  keychainShape?: string;
  photoElement?: HTMLImageElement | null;
  layoutPhotos?: (HTMLImageElement | null)[];
  cloneCount?: 1 | 2 | 3;
  backgroundStyle?: string;
  photoX?: number;
  photoY?: number;
  photoScale?: number;
  photoRotation?: number;
  text?: string;
  textColor?: string;
  fontStyle?: FontStyleKey;
  textSize?: number;
  textAlign?: TextAlignment;
  placement?: DesignPlacement;
  compact?: boolean;
  lightStage?: boolean;
}

function getDecalTransform(
  category: string,
  keychainShape: string | undefined,
  placement: DesignPlacement
): {
  position: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
} {
  const cat = category.toLowerCase();
  const isBack = placement === 'back';
  const yShift = placement === 'front' ? -0.14 : 0;

  if (cat.includes('mug')) {
    return {
      position: [0, yShift, isBack ? -1.18 : 1.18],
      rotation: [0, isBack ? Math.PI : 0, 0],
      scale: [2.0, 2.0, 1.5],
    };
  }
  if (cat.includes('bottle')) {
    return {
      position: [0, yShift - 0.15, isBack ? -0.78 : 0.78],
      rotation: [0, isBack ? Math.PI : 0, 0],
      scale: [1.45, 1.55, 1.4],
    };
  }
  if (cat.includes('cap')) {
    return {
      position: [0, 0.72, isBack ? -1.18 : 1.18],
      rotation: [0, isBack ? Math.PI : 0, 0],
      scale: [1.6, 1.25, 1.5],
    };
  }
  if (cat.includes('shirt') || cat.includes('hoodie')) {
    return {
      position: [0, placement === 'front' ? 0.12 : 0.35, isBack ? -0.2 : 0.2],
      rotation: [0, isBack ? Math.PI : 0, 0],
      scale: [2.0, 2.0, 1.2],
    };
  }
  if (cat.includes('phone') || cat.includes('case')) {
    return {
      position: [0, yShift - 0.15, isBack ? -0.1 : 0.1],
      rotation: [0, isBack ? Math.PI : 0, 0],
      scale: [1.55, 1.85, 1],
    };
  }
  if (cat.includes('cushion') || cat.includes('pillow')) {
    return {
      position: [0, 0, isBack ? -0.45 : 0.45],
      rotation: [0, isBack ? Math.PI : 0, 0],
      scale: [2.2, 2.2, 1.2],
    };
  }
  if (cat.includes('pen')) {
    return {
      position: [0, 0, isBack ? -0.2 : 0.2],
      rotation: [0, isBack ? Math.PI : 0, 0],
      scale: [0.35, 0.35, 0.35],
    };
  }
  if (cat.includes('key') && keychainShape === 'circle') {
    return {
      position: [0, isBack ? -0.07 : 0.07, 0],
      rotation: [isBack ? Math.PI / 2 : -Math.PI / 2, 0, 0],
      scale: [2.1, 2.1, 1],
    };
  }
  if (cat.includes('key')) {
    return {
      position: [0, 0, isBack ? -0.1 : 0.1],
      rotation: [0, isBack ? Math.PI : 0, 0],
      scale: [1.9, 1.9, 1],
    };
  }
  return {
    position: [0, yShift, isBack ? -1.2 : 1.2],
    rotation: [0, isBack ? Math.PI : 0, 0],
    scale: [1.9, 1.9, 1.2],
  };
}

const CanvasDecalLayer: React.FC<{
  targetMesh: React.RefObject<THREE.Mesh | null>;
  category: string;
  keychainShape?: string;
  photoElement?: HTMLImageElement | null;
  layoutPhotos?: (HTMLImageElement | null)[];
  cloneCount: 1 | 2 | 3;
  backgroundStyle?: string;
  photoX: number;
  photoY: number;
  photoScale: number;
  photoRotation: number;
  text: string;
  textColor: string;
  fontStyle: FontStyleKey;
  textSize: number;
  textAlign: TextAlignment;
  placement: DesignPlacement;
}> = ({
  targetMesh,
  category,
  keychainShape,
  photoElement,
  layoutPhotos,
  cloneCount,
  backgroundStyle,
  photoX,
  photoY,
  photoScale,
  photoRotation,
  text,
  textColor,
  fontStyle,
  textSize,
  textAlign,
  placement,
}) => {
  const { gl } = useThree();
  const isPersonalizeLayout = Boolean(layoutPhotos && layoutPhotos.length > 0);

  const canvasTexture = useMemo(() => {
    const offscreen = isPersonalizeLayout
      ? renderPersonalizeLayoutCanvas({
          photos: layoutPhotos || [],
          cloneCount,
          backgroundStyle,
          includeBackground: true,
          text,
          textColor,
          fontStyle,
          textSize,
          textAlign,
        })
      : renderDesignToCanvas({
          category,
          includeBaseBackground: false,
          showSafeGuide: false,
          photoElement,
          photoX,
          photoY,
          photoScale,
          photoRotation,
          text,
          textColor,
          fontStyle,
          textSize,
          placement,
        });

    const texture = new THREE.CanvasTexture(offscreen);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
    texture.needsUpdate = true;
    return texture;
  }, [
    gl,
    isPersonalizeLayout,
    layoutPhotos,
    cloneCount,
    backgroundStyle,
    category,
    photoElement,
    photoX,
    photoY,
    photoScale,
    photoRotation,
    text,
    textColor,
    fontStyle,
    textSize,
    textAlign,
    placement,
  ]);

  useEffect(() => {
    return () => {
      canvasTexture.dispose();
    };
  }, [canvasTexture]);

  const { position, rotation, scale } = useMemo(
    () => getDecalTransform(category, keychainShape, placement),
    [category, keychainShape, placement]
  );

  return (
    <Decal
      mesh={targetMesh as React.RefObject<THREE.Mesh>}
      position={position}
      rotation={rotation}
      scale={scale}
      map={canvasTexture}
      polygonOffsetFactor={-2}
    />
  );
};

/** Realistic ceramic lathe vessel + C-handle + full cylindrical print wrap */
const RealisticCeramicMug: React.FC<{
  ceramicColor: string;
  isPersonalizeLayout: boolean;
  wrapTexture: THREE.CanvasTexture | null;
  studioDecal: React.ReactNode;
  primaryMeshRef: React.RefObject<THREE.Mesh | null>;
}> = ({ ceramicColor, isPersonalizeLayout, wrapTexture, studioDecal, primaryMeshRef }) => {
  const { mugGeo, handleGeo } = useMemo(() => {
    // Profile for lathe geometry (outer base bevel -> body -> rounded lip -> inner wall -> coffee floor)
    const pts = [
      new THREE.Vector2(0.0, -1.42),
      new THREE.Vector2(1.06, -1.42),
      new THREE.Vector2(1.14, -1.39),
      new THREE.Vector2(1.18, -1.32),
      new THREE.Vector2(1.19, -0.2),
      new THREE.Vector2(1.19, 1.32),
      new THREE.Vector2(1.17, 1.39),
      new THREE.Vector2(1.12, 1.43),
      new THREE.Vector2(1.07, 1.40),
      new THREE.Vector2(1.05, 1.30),
      new THREE.Vector2(1.04, -1.16),
      new THREE.Vector2(0.96, -1.22),
      new THREE.Vector2(0.0, -1.22),
    ];
    const vessel = new THREE.LatheGeometry(pts, 72);
    vessel.computeVertexNormals();

    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(1.13, 0.88, 0),
      new THREE.Vector3(1.68, 0.86, 0),
      new THREE.Vector3(1.98, 0.45, 0),
      new THREE.Vector3(2.02, 0.0, 0),
      new THREE.Vector3(1.95, -0.48, 0),
      new THREE.Vector3(1.66, -0.86, 0),
      new THREE.Vector3(1.13, -0.88, 0),
    ]);
    const handle = new THREE.TubeGeometry(handleCurve, 56, 0.145, 22, false);
    handle.computeVertexNormals();

    return { mugGeo: vessel, handleGeo: handle };
  }, []);

  useEffect(() => {
    return () => {
      mugGeo.dispose();
      handleGeo.dispose();
    };
  }, [mugGeo, handleGeo]);

  // Gap of ~72 deg centered at +X (theta = PI / 2 in CylinderGeometry) so handle attaches to clean glazed ceramic
  const wrapThetaStart = Math.PI * 0.7;
  const wrapThetaLength = Math.PI * 1.6;

  return (
    <group position={[0, -0.05, 0]}>
      {/* Main Glossy Ceramic Vessel */}
      <mesh ref={primaryMeshRef} geometry={mugGeo} castShadow receiveShadow>
        <meshPhysicalMaterial
          color={ceramicColor}
          roughness={0.14}
          metalness={0.02}
          clearcoat={1.0}
          clearcoatRoughness={0.07}
          reflectivity={0.9}
          envMapIntensity={1.15}
        />
        {!isPersonalizeLayout && studioDecal}
      </mesh>

      {/* Ergonomic Ceramic Handle */}
      <mesh geometry={handleGeo} castShadow receiveShadow>
        <meshPhysicalMaterial
          color={ceramicColor}
          roughness={0.14}
          metalness={0.02}
          clearcoat={1.0}
          clearcoatRoughness={0.07}
          reflectivity={0.9}
          envMapIntensity={1.15}
        />
      </mesh>

      {/* Cylindrical Print Wrap Band (used in Personalize Flow) */}
      {isPersonalizeLayout && wrapTexture && (
        <mesh castShadow receiveShadow position={[0, -0.01, 0]}>
          <cylinderGeometry
            args={[1.196, 1.196, 2.38, 72, 1, true, wrapThetaStart, wrapThetaLength]}
          />
          <meshPhysicalMaterial
            map={wrapTexture}
            roughness={0.15}
            metalness={0.01}
            clearcoat={0.95}
            clearcoatRoughness={0.08}
            reflectivity={0.88}
            envMapIntensity={1.05}
            polygonOffset
            polygonOffsetFactor={-1}
          />
        </mesh>
      )}
    </group>
  );
};

/** Soft puffed cushion geometry with piping rim */
const RealisticCushion: React.FC<{
  baseColor: string;
  isPersonalizeLayout: boolean;
  squareTexture: THREE.CanvasTexture | null;
  studioDecal: React.ReactNode;
  primaryMeshRef: React.RefObject<THREE.Mesh | null>;
}> = ({ baseColor, isPersonalizeLayout, squareTexture, studioDecal, primaryMeshRef }) => {
  const pillowGeo = useMemo(() => {
    const geo = new THREE.BoxGeometry(2.75, 2.75, 0.72, 28, 28, 8);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const nx = x / 1.375;
      const ny = y / 1.375;
      const puff = Math.max(0, Math.cos(nx * Math.PI * 0.48) * Math.cos(ny * Math.PI * 0.48));
      // Pull corners subtly and bulge center front/back
      const cornerPinch = 1 - 0.08 * (nx * nx * ny * ny);
      pos.setXYZ(
        i,
        x * cornerPinch,
        y * cornerPinch,
        z * (0.45 + puff * 0.92)
      );
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  }, []);

  useEffect(() => {
    return () => {
      pillowGeo.dispose();
    };
  }, [pillowGeo]);

  return (
    <group>
      <mesh ref={primaryMeshRef} geometry={pillowGeo} castShadow receiveShadow>
        <meshPhysicalMaterial
          color={isPersonalizeLayout && squareTexture ? '#FFFFFF' : baseColor}
          map={isPersonalizeLayout ? squareTexture : null}
          roughness={0.82}
          metalness={0.0}
          sheen={0.65}
          sheenRoughness={0.72}
          envMapIntensity={0.65}
        />
        {!isPersonalizeLayout && studioDecal}
      </mesh>
    </group>
  );
};

/** Realistic insulated stainless flask bottle */
const RealisticBottle: React.FC<{
  baseColor: string;
  isPersonalizeLayout: boolean;
  wrapTexture: THREE.CanvasTexture | null;
  studioDecal: React.ReactNode;
  primaryMeshRef: React.RefObject<THREE.Mesh | null>;
}> = ({ baseColor, isPersonalizeLayout, wrapTexture, studioDecal, primaryMeshRef }) => {
  const flaskGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0.0, -1.75),
      new THREE.Vector2(0.7, -1.75),
      new THREE.Vector2(0.8, -1.66),
      new THREE.Vector2(0.82, 0.95),
      new THREE.Vector2(0.72, 1.32),
      new THREE.Vector2(0.42, 1.56),
      new THREE.Vector2(0.42, 1.72),
      new THREE.Vector2(0.0, 1.72),
    ];
    const g = new THREE.LatheGeometry(pts, 64);
    g.computeVertexNormals();
    return g;
  }, []);

  useEffect(() => {
    return () => flaskGeo.dispose();
  }, [flaskGeo]);

  return (
    <group>
      <mesh ref={primaryMeshRef} geometry={flaskGeo} castShadow receiveShadow>
        <meshPhysicalMaterial
          color={baseColor}
          roughness={0.22}
          metalness={0.18}
          clearcoat={0.75}
          clearcoatRoughness={0.14}
        />
        {!isPersonalizeLayout && studioDecal}
      </mesh>

      {isPersonalizeLayout && wrapTexture && (
        <mesh position={[0, -0.34, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.824, 0.82, 2.38, 64, 1, true]} />
          <meshPhysicalMaterial
            map={wrapTexture}
            roughness={0.2}
            metalness={0.08}
            clearcoat={0.7}
            clearcoatRoughness={0.15}
            polygonOffset
            polygonOffsetFactor={-1}
          />
        </mesh>
      )}

      {/* Brushed steel lid */}
      <mesh position={[0, 1.88, 0]} castShadow>
        <cylinderGeometry args={[0.45, 0.45, 0.38, 48]} />
        <meshStandardMaterial color="#D6D3D1" metalness={0.82} roughness={0.24} />
      </mesh>
      <mesh position={[0, 2.15, 0]} rotation={[0, Math.PI / 2, 0]}>
        <torusGeometry args={[0.2, 0.04, 12, 32]} />
        <meshStandardMaterial color="#292524" roughness={0.45} />
      </mesh>
    </group>
  );
};

/** Realistic rounded smartphone case with raised camera bezel */
const RealisticPhoneCase: React.FC<{
  baseColor: string;
  isPersonalizeLayout: boolean;
  squareTexture: THREE.CanvasTexture | null;
  studioDecal: React.ReactNode;
  primaryMeshRef: React.RefObject<THREE.Mesh | null>;
}> = ({ baseColor, isPersonalizeLayout, squareTexture, studioDecal, primaryMeshRef }) => {
  const { caseGeo, artPlaneGeo } = useMemo(() => {
    const shellShape = createRoundedRectShape(1.9, 3.85, 0.28);
    const caseExtrude = new THREE.ExtrudeGeometry(shellShape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.035,
      bevelSegments: 4,
    });
    caseExtrude.center();
    caseExtrude.computeVertexNormals();

    const artShape = createRoundedRectShape(1.78, 3.68, 0.22);
    const art = new THREE.ShapeGeometry(artShape, 24);
    // Normalize UV to 0..1 cleanly
    const pos = art.attributes.position;
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      uv[i * 2] = (pos.getX(i) + 0.89) / 1.78;
      uv[i * 2 + 1] = (pos.getY(i) + 1.84) / 3.68;
    }
    art.setAttribute('uv', new THREE.BufferAttribute(uv, 2));

    return { caseGeo: caseExtrude, artPlaneGeo: art };
  }, []);

  useEffect(() => {
    return () => {
      caseGeo.dispose();
      artPlaneGeo.dispose();
    };
  }, [caseGeo, artPlaneGeo]);

  return (
    <group>
      <mesh ref={primaryMeshRef} geometry={caseGeo} castShadow receiveShadow>
        <meshPhysicalMaterial
          color={baseColor}
          roughness={0.22}
          metalness={0.05}
          clearcoat={0.9}
          clearcoatRoughness={0.12}
        />
        {!isPersonalizeLayout && studioDecal}
      </mesh>

      {isPersonalizeLayout && squareTexture && (
        <mesh geometry={artPlaneGeo} position={[0, 0, 0.114]}>
          <meshPhysicalMaterial
            map={squareTexture}
            roughness={0.18}
            clearcoat={1.0}
            clearcoatRoughness={0.08}
            polygonOffset
            polygonOffsetFactor={-1}
          />
        </mesh>
      )}

      {/* Camera module island + dual lenses */}
      <group position={[-0.45, 1.24, 0.14]}>
        <mesh castShadow>
          <boxGeometry args={[0.66, 0.72, 0.07]} />
          <meshPhysicalMaterial color="#1C1917" roughness={0.28} metalness={0.35} clearcoat={0.8} />
        </mesh>
        <mesh position={[-0.14, 0.16, 0.045]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.12, 0.12, 0.04, 24]} />
          <meshStandardMaterial color="#0C0A09" metalness={0.7} roughness={0.2} />
        </mesh>
        <mesh position={[0.15, -0.14, 0.045]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.12, 0.12, 0.04, 24]} />
          <meshStandardMaterial color="#0C0A09" metalness={0.7} roughness={0.2} />
        </mesh>
      </group>
    </group>
  );
};

/** Beveled gallery photo frame with glass sheen & recessed print */
const RealisticFrame: React.FC<{
  baseColor: string;
  isPersonalizeLayout: boolean;
  squareTexture: THREE.CanvasTexture | null;
  studioDecal: React.ReactNode;
  primaryMeshRef: React.RefObject<THREE.Mesh | null>;
}> = ({ baseColor, isPersonalizeLayout, squareTexture, studioDecal, primaryMeshRef }) => {
  return (
    <group>
      {/* Backboard */}
      <mesh ref={primaryMeshRef} position={[0, 0, -0.06]} castShadow receiveShadow>
        <boxGeometry args={[3.1, 3.5, 0.14]} />
        <meshPhysicalMaterial color="#F5F5F4" roughness={0.82} />
        {!isPersonalizeLayout && studioDecal}
      </mesh>

      {/* Personalized Artwork Sheet */}
      {isPersonalizeLayout && squareTexture && (
        <mesh position={[0, 0, 0.025]} receiveShadow>
          <planeGeometry args={[2.56, 2.94]} />
          <meshStandardMaterial map={squareTexture} roughness={0.35} />
        </mesh>
      )}

      {/* Subtle Front Acrylic Glaze */}
      <mesh position={[0, 0, 0.055]}>
        <planeGeometry args={[2.68, 3.08]} />
        <meshPhysicalMaterial
          color="#FFFFFF"
          transparent
          opacity={0.09}
          roughness={0.05}
          clearcoat={1.0}
          clearcoatRoughness={0.04}
        />
      </mesh>

      {/* Outer Frame Rails */}
      {[
        { pos: [0, 1.62, 0.03] as [number, number, number], size: [3.22, 0.24, 0.22] as [number, number, number] },
        { pos: [0, -1.62, 0.03] as [number, number, number], size: [3.22, 0.24, 0.22] as [number, number, number] },
        { pos: [-1.49, 0, 0.03] as [number, number, number], size: [0.24, 3.0, 0.22] as [number, number, number] },
        { pos: [1.49, 0, 0.03] as [number, number, number], size: [0.24, 3.0, 0.22] as [number, number, number] },
      ].map((rail, idx) => (
        <mesh key={idx} position={rail.pos} castShadow receiveShadow>
          <boxGeometry args={rail.size} />
          <meshPhysicalMaterial
            color={baseColor}
            roughness={0.28}
            metalness={0.14}
            clearcoat={0.55}
            clearcoatRoughness={0.18}
          />
        </mesh>
      ))}
    </group>
  );
};

const StudioObject: React.FC<Omit<StudioCanvas3DProps, 'compact' | 'lightStage'>> = ({
  category,
  baseColor,
  keychainShape = 'circle',
  photoElement,
  layoutPhotos,
  cloneCount = 1,
  backgroundStyle,
  photoX = 0,
  photoY = 0,
  photoScale = 1,
  photoRotation = 0,
  text = '',
  textColor = '#AD603D',
  fontStyle = 'sans',
  textSize = 64,
  textAlign = 'center',
  placement = 'center',
}) => {
  const { gl } = useThree();
  const primaryMeshRef = useRef<THREE.Mesh | null>(null);
  const cat = category.toLowerCase();

  const isPersonalizeLayout = Boolean(
    layoutPhotos !== undefined || cloneCount !== 1 || backgroundStyle !== undefined
  );
  const hasStudioArtwork = Boolean((photoElement && photoElement.naturalWidth > 0) || text.trim());

  const resolvedSwatch = resolveBackgroundSwatch(backgroundStyle);
  const ceramicBodyColor =
    isPersonalizeLayout && backgroundStyle ? resolvedSwatch.baseHex : baseColor;

  const isCylindricalWrap = cat.includes('mug') || cat.includes('bottle');

  const wrapTexture = useMemo(() => {
    if (!isPersonalizeLayout || !isCylindricalWrap) return null;
    const offscreen = renderPersonalizeLayoutCanvas({
      photos: layoutPhotos || [],
      cloneCount,
      backgroundStyle,
      includeBackground: true,
      text,
      textColor,
      fontStyle,
      textSize,
      textAlign,
      width: 2048,
      height: 1024,
    });
    const tex = new THREE.CanvasTexture(offscreen);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
    tex.needsUpdate = true;
    return tex;
  }, [
    gl,
    isPersonalizeLayout,
    isCylindricalWrap,
    layoutPhotos,
    cloneCount,
    backgroundStyle,
    text,
    textColor,
    fontStyle,
    textSize,
    textAlign,
  ]);

  const squareTexture = useMemo(() => {
    if (!isPersonalizeLayout || isCylindricalWrap) return null;
    const offscreen = renderPersonalizeLayoutCanvas({
      photos: layoutPhotos || [],
      cloneCount,
      backgroundStyle,
      includeBackground: true,
      text,
      textColor,
      fontStyle,
      textSize,
      textAlign,
      width: 1024,
      height: 1024,
    });
    const tex = new THREE.CanvasTexture(offscreen);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
    tex.needsUpdate = true;
    return tex;
  }, [
    gl,
    isPersonalizeLayout,
    isCylindricalWrap,
    layoutPhotos,
    cloneCount,
    backgroundStyle,
    text,
    textColor,
    fontStyle,
    textSize,
    textAlign,
  ]);

  useEffect(() => {
    return () => {
      wrapTexture?.dispose();
    };
  }, [wrapTexture]);

  useEffect(() => {
    return () => {
      squareTexture?.dispose();
    };
  }, [squareTexture]);

  const decal =
    isPersonalizeLayout || hasStudioArtwork ? (
      <CanvasDecalLayer
        key={`${cat}-${keychainShape}-${placement}-${isPersonalizeLayout ? 'layout' : 'studio'}`}
        targetMesh={primaryMeshRef}
        category={category}
        keychainShape={keychainShape}
        photoElement={photoElement}
        layoutPhotos={layoutPhotos}
        cloneCount={cloneCount}
        backgroundStyle={backgroundStyle}
        photoX={photoX}
        photoY={photoY}
        photoScale={photoScale}
        photoRotation={photoRotation}
        text={text}
        textColor={textColor}
        fontStyle={fontStyle}
        textSize={textSize}
        textAlign={textAlign}
        placement={placement}
      />
    ) : null;

  if (cat.includes('mug')) {
    return (
      <RealisticCeramicMug
        ceramicColor={ceramicBodyColor}
        isPersonalizeLayout={isPersonalizeLayout}
        wrapTexture={wrapTexture}
        studioDecal={decal}
        primaryMeshRef={primaryMeshRef}
      />
    );
  }

  if (cat.includes('cushion') || cat.includes('pillow')) {
    return (
      <RealisticCushion
        baseColor={baseColor}
        isPersonalizeLayout={isPersonalizeLayout}
        squareTexture={squareTexture}
        studioDecal={decal}
        primaryMeshRef={primaryMeshRef}
      />
    );
  }

  if (cat.includes('frame')) {
    return (
      <RealisticFrame
        baseColor={baseColor}
        isPersonalizeLayout={isPersonalizeLayout}
        squareTexture={squareTexture}
        studioDecal={decal}
        primaryMeshRef={primaryMeshRef}
      />
    );
  }

  if (cat.includes('bottle')) {
    return (
      <RealisticBottle
        baseColor={baseColor}
        isPersonalizeLayout={isPersonalizeLayout}
        wrapTexture={wrapTexture}
        studioDecal={decal}
        primaryMeshRef={primaryMeshRef}
      />
    );
  }

  if (cat.includes('phone') || cat.includes('case')) {
    return (
      <RealisticPhoneCase
        baseColor={baseColor}
        isPersonalizeLayout={isPersonalizeLayout}
        squareTexture={squareTexture}
        studioDecal={decal}
        primaryMeshRef={primaryMeshRef}
      />
    );
  }

  if (cat.includes('t-shirt') || cat.includes('shirt') || cat.includes('hoodie')) {
    return (
      <group>
        <mesh ref={primaryMeshRef} castShadow receiveShadow>
          <boxGeometry args={[2.9, 3.8, 0.36]} />
          <meshPhysicalMaterial color={baseColor} roughness={0.78} sheen={0.45} sheenRoughness={0.75} />
          {decal}
        </mesh>
        <mesh castShadow receiveShadow position={[-1.75, 1.2, 0]} rotation={[0, 0, Math.PI / 4]}>
          <boxGeometry args={[1.05, 1.3, 0.34]} />
          <meshPhysicalMaterial color={baseColor} roughness={0.78} sheen={0.45} sheenRoughness={0.75} />
        </mesh>
        <mesh castShadow receiveShadow position={[1.75, 1.2, 0]} rotation={[0, 0, -Math.PI / 4]}>
          <boxGeometry args={[1.05, 1.3, 0.34]} />
          <meshPhysicalMaterial color={baseColor} roughness={0.78} sheen={0.45} sheenRoughness={0.75} />
        </mesh>
        <mesh position={[0, 1.9, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.45, 0.08, 12, 32]} />
          <meshPhysicalMaterial color={baseColor} roughness={0.82} />
        </mesh>
        {cat.includes('hoodie') && (
          <group position={[0, 2.2, -0.25]}>
            <mesh castShadow receiveShadow rotation={[Math.PI, 0, 0]}>
              <sphereGeometry args={[0.85, 32, 32, 0, Math.PI * 2, 0, Math.PI / 2]} />
              <meshPhysicalMaterial color={baseColor} roughness={0.78} sheen={0.45} />
            </mesh>
          </group>
        )}
      </group>
    );
  }

  if (cat.includes('cap')) {
    return (
      <group position={[0, -0.45, 0]}>
        <mesh ref={primaryMeshRef} castShadow receiveShadow>
          <sphereGeometry args={[1.5, 64, 64, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshPhysicalMaterial color={baseColor} roughness={0.76} sheen={0.4} />
          {decal}
        </mesh>
        <mesh castShadow receiveShadow position={[0, 0.05, 1.3]} rotation={[0.18, 0, 0]}>
          <cylinderGeometry args={[1.38, 1.48, 0.08, 32, 1, false, -Math.PI * 0.42, Math.PI * 0.84]} />
          <meshPhysicalMaterial color={baseColor} roughness={0.78} />
        </mesh>
      </group>
    );
  }

  if (cat.includes('key')) {
    if (keychainShape === 'circle') {
      return (
        <group>
          <mesh position={[0, 1.65, 0]}>
            <torusGeometry args={[0.28, 0.045, 14, 36]} />
            <meshStandardMaterial color="#D4D4D8" metalness={0.88} roughness={0.2} />
          </mesh>
          <mesh ref={primaryMeshRef} castShadow receiveShadow rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[1.42, 1.42, 0.14, 64]} />
            <meshPhysicalMaterial
              color={baseColor}
              roughness={0.14}
              clearcoat={1.0}
              clearcoatRoughness={0.07}
            />
            {decal}
          </mesh>
        </group>
      );
    }
    if (keychainShape === 'heart') {
      return (
        <mesh ref={primaryMeshRef} castShadow receiveShadow position={[-0.75, 1.4, 0]}>
          <extrudeGeometry
            args={[
              HEART_SHAPE,
              { depth: 0.2, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05 },
            ]}
            scale={[0.15, -0.15, 1]}
          />
          <meshPhysicalMaterial color={baseColor} roughness={0.16} clearcoat={1.0} clearcoatRoughness={0.08} />
          {decal}
        </mesh>
      );
    }
    return (
      <mesh ref={primaryMeshRef} castShadow receiveShadow>
        <boxGeometry args={[2.3, 2.3, 0.14]} />
        <meshPhysicalMaterial color={baseColor} roughness={0.16} clearcoat={1.0} clearcoatRoughness={0.08} />
        {decal}
      </mesh>
    );
  }

  return (
    <mesh ref={primaryMeshRef} castShadow receiveShadow>
      {cat.includes('watch') ? (
        <cylinderGeometry args={[1, 1, 0.18, 64]} />
      ) : (
        <boxGeometry args={[2.4, 2.4, 2.4]} />
      )}
      <meshPhysicalMaterial
        color={baseColor}
        roughness={0.18}
        metalness={0.08}
        clearcoat={0.85}
        clearcoatRoughness={0.12}
      />
      {decal}
    </mesh>
  );
};

const CameraOrientationSync: React.FC<{
  category: string;
  placement: DesignPlacement;
  compact?: boolean;
}> = ({ category, placement, compact }) => {
  const { camera } = useThree();
  useEffect(() => {
    const isMug = category.toLowerCase().includes('mug');
    const dist = compact ? 7.8 : 9.2;
    if (placement === 'back') {
      camera.position.set(0, 0.6, -dist);
    } else if (isMug) {
      // Slightly elevated front-three-quarter angle showcases wrap & glossy handle silhouette cleanly
      camera.position.set(dist * 0.42, 1.45, dist * 0.92);
    } else {
      camera.position.set(dist * 0.18, 0.85, dist);
    }
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  }, [category, placement, compact, camera]);
  return null;
};

export const StudioCanvas3D: React.FC<StudioCanvas3DProps> = ({
  category,
  baseColor,
  keychainShape = 'circle',
  photoElement,
  layoutPhotos,
  cloneCount = 1,
  backgroundStyle,
  photoX = 0,
  photoY = 0,
  photoScale = 1,
  photoRotation = 0,
  text = '',
  textColor = '#AD603D',
  fontStyle = 'sans',
  textSize = 64,
  textAlign = 'center',
  placement = 'center',
  compact = false,
  lightStage = false,
}) => {
  return (
    <div className="w-full h-full relative" style={{ touchAction: 'none' }}>
      <Suspense
        fallback={
          <div
            className={`absolute inset-0 flex items-center justify-center ${
              lightStage ? 'bg-[#F7F5F2]' : 'bg-[#14110F]/40'
            }`}
          >
            <Loader2 className="w-8 h-8 text-[#AD603D] animate-spin" />
          </div>
        }
      >
        <Canvas
          shadows
          dpr={[1, 2]}
          gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
        >
          {lightStage && <color attach="background" args={['#F7F5F2']} />}
          <PerspectiveCamera makeDefault position={[2.8, 1.3, 8.6]} fov={30} />
          <CameraOrientationSync category={category} placement={placement} compact={compact} />

          {/* Soft 3-Point Studio + Hemisphere Lighting */}
          <hemisphereLight args={['#FFFFFF', lightStage ? '#E7E0D8' : '#3B322C', lightStage ? 0.85 : 0.65]} />
          <directionalLight
            position={[4.5, 6.5, 5.5]}
            intensity={1.35}
            color="#FFFBF5"
            castShadow
            shadow-mapSize={[1024, 1024]}
            shadow-bias={-0.0002}
            shadow-normalBias={0.02}
          />
          <directionalLight position={[-5, 3, 4]} intensity={0.65} color="#F1F5F9" />
          <directionalLight position={[0, 5, -6]} intensity={0.75} color="#FFEDD5" />

          {/* Procedural Softbox Reflections (zero external HDR network fetches) */}
          <Environment resolution={256} frames={1}>
            <group rotation={[-Math.PI / 4, 0, 0]}>
              <Lightformer
                form="rect"
                intensity={2.4}
                color="#FFFFFF"
                scale={[10, 5, 1]}
                position={[0, 6, 4]}
                rotation={[Math.PI / 3, 0, 0]}
              />
              <Lightformer
                form="rect"
                intensity={1.7}
                color="#FFF7ED"
                scale={[6, 8, 1]}
                position={[-6, 1, 2]}
                rotation={[0, Math.PI / 2, 0]}
              />
              <Lightformer
                form="rect"
                intensity={1.4}
                color="#F0F9FF"
                scale={[6, 8, 1]}
                position={[6, 2, 2]}
                rotation={[0, -Math.PI / 2, 0]}
              />
            </group>
          </Environment>

          <Float speed={1.0} rotationIntensity={0.06} floatIntensity={0.08}>
            <Center>
              <StudioObject
                category={category}
                baseColor={baseColor}
                keychainShape={keychainShape}
                photoElement={photoElement}
                layoutPhotos={layoutPhotos}
                cloneCount={cloneCount}
                backgroundStyle={backgroundStyle}
                photoX={photoX}
                photoY={photoY}
                photoScale={photoScale}
                photoRotation={photoRotation}
                text={text}
                textColor={textColor}
                fontStyle={fontStyle}
                textSize={textSize}
                textAlign={textAlign}
                placement={placement}
              />
            </Center>
          </Float>

          <ContactShadows
            position={[0, -1.95, 0]}
            opacity={lightStage ? 0.34 : 0.55}
            scale={9.5}
            blur={2.4}
            far={4.2}
            color="#29221D"
          />

          <OrbitControls
            makeDefault
            enablePan={false}
            enableDamping
            dampingFactor={0.07}
            minDistance={4.5}
            maxDistance={13}
          />
        </Canvas>
      </Suspense>
    </div>
  );
};
