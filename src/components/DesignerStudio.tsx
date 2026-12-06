import React, { useState, Suspense, useEffect } from 'react';
import {
  ChevronRight,
  LayoutGrid,
  Sparkles,
  ArrowLeft,
  Loader2,
  Upload,
  Type,
  Save,
  X,
  Trash2,
  Check,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { Canvas } from '@react-three/fiber';
import {
  OrbitControls,
  PerspectiveCamera,
  Center,
  Float,
  Environment,
  ContactShadows,
  Decal,
  useTexture,
} from '@react-three/drei';
import * as THREE from 'three';
import { STUDIO_CATEGORIES } from '../data';
import { StudioDesign } from '../types';
import {
  saveStudioDesignToFirestore,
  deleteStudioDesignFromFirestore,
} from '../lib/firestore';

const KEYCHAIN_SHAPES = [
  { id: 'circle', name: 'Circle', geometry: () => <cylinderGeometry args={[1.5, 1.5, 0.1, 64]} /> },
  { id: 'square', name: 'Square', geometry: () => <boxGeometry args={[2.5, 2.5, 0.1]} /> },
  {
    id: 'heart',
    name: 'Heart',
    geometry: () => (
      <extrudeGeometry
        args={[
          (() => {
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
          })(),
          { depth: 0.2, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05 },
        ]}
        scale={[0.15, -0.15, 1]}
      />
    ),
  },
];

const BASE_COLORS = ['#FFFFFF', '#231F1C', '#AD603D', '#3B4252', '#E5DDD0'];

const DecalLayer = ({
  url,
  text,
  category,
}: {
  url?: string;
  text?: string;
  category: string;
}) => {
  const cat = category.toLowerCase();

  const position: [number, number, number] =
    cat.includes('mug') || cat.includes('bottle')
      ? [0, 0, 1.25]
      : cat.includes('cap')
      ? [0, 0.8, 1.2]
      : cat.includes('shirt') || cat.includes('hoodie')
      ? [0, 0.5, 0.3]
      : [0, 0, 0.6];

  const scale: [number, number, number] =
    cat.includes('pen')
      ? [0.2, 0.2, 0.2]
      : cat.includes('card') || cat.includes('tag')
      ? [1.5, 1, 1]
      : [2.5, 2.5, 1];

  return (
    <Suspense fallback={null}>
      {url && <ImageDecal url={url} position={position} scale={scale} />}
      {text && <TextDecal text={text} position={position} scale={scale} />}
    </Suspense>
  );
};

const ImageDecal = ({
  url,
  position,
  scale,
}: {
  url: string;
  position: [number, number, number];
  scale: [number, number, number];
}) => {
  const texture = useTexture(url);
  return <Decal position={position} rotation={[0, 0, 0]} scale={scale} map={texture} />;
};

const TextDecal = ({
  text,
  position,
  scale,
}: {
  text: string;
  position: [number, number, number];
  scale: [number, number, number];
}) => {
  const textTexture = React.useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, 512, 512);
      ctx.font = 'bold 72px sans-serif';
      ctx.fillStyle = '#AD603D';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text.toUpperCase(), 256, 256);
    }
    return new THREE.CanvasTexture(canvas);
  }, [text]);

  return <Decal position={position} rotation={[0, 0, 0]} scale={scale} map={textTexture} />;
};

const StudioObject: React.FC<{
  category: string;
  baseColor: string;
  keychainShape?: string;
  decalUrl?: string;
  customText?: string;
}> = ({ category, baseColor, keychainShape, decalUrl, customText }) => {
  const getModel = () => {
    const cat = category.toLowerCase();

    if (cat.includes('mug')) {
      return (
        <group>
          <mesh castShadow receiveShadow>
            <cylinderGeometry args={[1.2, 1.2, 2.8, 64, 1, true]} />
            <meshStandardMaterial color={baseColor} roughness={0.1} side={THREE.DoubleSide} metalness={0.08} />
          </mesh>
          <mesh castShadow receiveShadow position={[0, -1.4, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[1.2, 64]} />
            <meshStandardMaterial color={baseColor} roughness={0.1} />
          </mesh>
          <mesh castShadow receiveShadow position={[1.2, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <torusGeometry args={[0.7, 0.15, 16, 100, Math.PI]} />
            <meshStandardMaterial color={baseColor} roughness={0.1} />
          </mesh>
        </group>
      );
    }

    if (cat.includes('t-shirt') || cat.includes('shirt') || cat.includes('hoodie')) {
      return (
        <group>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[3.2, 4.2, 0.3]} />
            <meshStandardMaterial color={baseColor} roughness={0.65} />
          </mesh>
          <mesh castShadow receiveShadow position={[-1.9, 1.4, 0]} rotation={[0, 0, Math.PI / 4]}>
            <boxGeometry args={[1.2, 1.4, 0.3]} />
            <meshStandardMaterial color={baseColor} roughness={0.65} />
          </mesh>
          <mesh castShadow receiveShadow position={[1.9, 1.4, 0]} rotation={[0, 0, -Math.PI / 4]}>
            <boxGeometry args={[1.2, 1.4, 0.3]} />
            <meshStandardMaterial color={baseColor} roughness={0.65} />
          </mesh>
          {cat.includes('hoodie') && (
            <group position={[0, 2.4, -0.3]}>
              <mesh castShadow receiveShadow rotation={[Math.PI, 0, 0]}>
                <sphereGeometry args={[0.9, 32, 32, 0, Math.PI * 2, 0, Math.PI / 2]} />
                <meshStandardMaterial color={baseColor} roughness={0.65} />
              </mesh>
            </group>
          )}
        </group>
      );
    }

    if (cat.includes('cap')) {
      return (
        <group position={[0, -0.5, 0]}>
          <mesh castShadow receiveShadow>
            <sphereGeometry args={[1.6, 64, 64, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color={baseColor} roughness={0.75} />
          </mesh>
          <mesh castShadow receiveShadow position={[0, 0, 1.4]} rotation={[0.2, 0, 0]}>
            <boxGeometry args={[2.8, 0.08, 2.2]} />
            <meshStandardMaterial color={baseColor} roughness={0.75} />
          </mesh>
        </group>
      );
    }

    if (cat.includes('bottle')) {
      return (
        <group>
          <mesh castShadow receiveShadow>
            <cylinderGeometry args={[0.8, 0.8, 3.2, 64]} />
            <meshStandardMaterial color={baseColor} roughness={0.12} metalness={0.2} />
          </mesh>
          <mesh castShadow receiveShadow position={[0, 1.8, 0]}>
            <sphereGeometry args={[0.8, 64, 64, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color={baseColor} roughness={0.12} />
          </mesh>
          <mesh castShadow receiveShadow position={[0, 2.1, 0]}>
            <cylinderGeometry args={[0.3, 0.3, 0.5, 32]} />
            <meshStandardMaterial color={baseColor} roughness={0.12} />
          </mesh>
        </group>
      );
    }

    const getGeometry = () => {
      if (cat === 'keychains' && keychainShape) {
        const shape = KEYCHAIN_SHAPES.find((s) => s.id === keychainShape);
        return shape?.geometry();
      }
      if (cat.includes('watch')) return <cylinderGeometry args={[1, 1, 0.15, 64]} />;
      if (cat.includes('phone') || cat.includes('case')) return <boxGeometry args={[1.8, 3.8, 0.1]} />;
      return <boxGeometry args={[2.5, 2.5, 2.5]} />;
    };

    return (
      <mesh castShadow receiveShadow rotation={cat === 'keychains' ? [Math.PI / 2, 0, 0] : [0, 0, 0]}>
        {getGeometry()}
        <meshStandardMaterial color={baseColor} roughness={0.18} metalness={0.08} />
      </mesh>
    );
  };

  return (
    <group>
      {getModel()}
      {(decalUrl || customText) && (
        <DecalLayer url={decalUrl} text={customText} category={category} />
      )}
    </group>
  );
};

interface StudioViewportProps {
  category: string;
  initialShape?: string;
  initialColor?: string;
  initialText?: string;
  userId?: string | null;
  onBack: () => void;
  onNotify?: (msg: string) => void;
}

const StudioViewport: React.FC<StudioViewportProps> = ({
  category,
  initialShape = 'circle',
  initialColor = '#FFFFFF',
  initialText = '',
  userId,
  onBack,
  onNotify,
}) => {
  const [keychainShape, setKeychainShape] = useState(initialShape);
  const [baseColor, setBaseColor] = useState(initialColor);
  const [userImage, setUserImage] = useState<string | null>(null);
  const [customText, setCustomText] = useState(initialText);
  const [showTextEditor, setShowTextEditor] = useState(false);
  const [draftText, setDraftText] = useState(initialText);
  const [isSaving, setIsSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      setUserImage(url);
    }
  };

  const handleSaveToCloud = async () => {
    if (!userId) {
      onNotify?.('Sign in via Profile to save your 3D design to Firebase.');
      return;
    }
    setIsSaving(true);
    try {
      await saveStudioDesignToFirestore(userId, {
        category,
        keychainShape: category.toLowerCase() === 'keychains' ? keychainShape : undefined,
        baseColor,
        customText,
      });
      setSavedNotice(true);
      onNotify?.('3D design saved to Firebase.');
      setTimeout(() => setSavedNotice(false), 2200);
    } catch {
      onNotify?.('Failed to save design to Firebase.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="flex-1 relative flex flex-col h-full overflow-hidden bg-[#14110F]">
      <div className="absolute top-6 inset-x-6 z-30 flex justify-between items-center pointer-events-none">
        <button
          type="button"
          onClick={onBack}
          className="pointer-events-auto flex items-center gap-2 bg-white/8 backdrop-blur-xl border border-white/15 px-4 py-2.5 rounded-full text-white hover:bg-[#AD603D] hover:border-[#AD603D] transition-all active:scale-95"
        >
          <ArrowLeft className="w-4 h-4" />
          <span className="text-xs font-bold">Back</span>
        </button>

        <div className="text-right">
          <h2 className="text-lg sm:text-xl font-black tracking-tight text-white">{category}</h2>
          <p className="text-[11px] font-medium text-white/55">Drag to orbit · Scroll to zoom</p>
        </div>
      </div>

      <div className="flex-1 w-full relative">
        <Suspense
          fallback={
            <div className="absolute inset-0 flex items-center justify-center">
              <Loader2 className="w-8 h-8 text-[#CE8966] animate-spin" />
            </div>
          }
        >
          <Canvas shadows dpr={[1, 2]}>
            <PerspectiveCamera makeDefault position={[0, 0, 12]} fov={30} />
            <ambientLight intensity={0.6} />
            <spotLight position={[10, 10, 10]} angle={0.15} penumbra={1} intensity={2} castShadow />
            <pointLight position={[-10, -10, -10]} intensity={0.8} color="#CE8966" />

            <Float speed={1.2} rotationIntensity={0.15} floatIntensity={0.15}>
              <Center top>
                <StudioObject
                  category={category}
                  baseColor={baseColor}
                  keychainShape={keychainShape}
                  decalUrl={userImage || undefined}
                  customText={customText || undefined}
                />
              </Center>
            </Float>

            <ContactShadows position={[0, -3, 0]} opacity={0.55} scale={15} blur={2} far={4.5} color="#000000" />
            <Environment preset="studio" />
            <OrbitControls makeDefault enableDamping dampingFactor={0.05} minDistance={6} maxDistance={15} />
          </Canvas>
        </Suspense>
      </div>

      {showTextEditor && (
        <div className="absolute inset-x-6 bottom-28 z-40 max-w-md mx-auto rounded-2xl bg-[#1E1916]/95 border border-white/15 p-4 backdrop-blur-xl shadow-2xl space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-white">Add Custom Lettering</span>
            <button
              type="button"
              onClick={() => setShowTextEditor(false)}
              className="text-white/60 hover:text-white p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={draftText}
              onChange={(e) => setDraftText(e.target.value.slice(0, 120))}
              placeholder="Enter lettering..."
              autoFocus
              className="flex-1 h-10 rounded-xl bg-black/40 border border-white/15 px-3 text-sm text-white outline-none focus:border-[#CE8966]"
            />
            <button
              type="button"
              onClick={() => {
                setCustomText(draftText.trim());
                setShowTextEditor(false);
              }}
              className="px-4 h-10 rounded-xl copper-btn text-xs font-bold"
            >
              Apply
            </button>
          </div>
        </div>
      )}

      <div className="absolute bottom-6 inset-x-6 z-30 flex flex-wrap justify-between items-end gap-3">
        <div className="flex flex-col gap-3">
          {category.toLowerCase() === 'keychains' && (
            <div className="flex items-center gap-1.5 p-1.5 bg-white/8 backdrop-blur-xl border border-white/10 rounded-xl">
              {KEYCHAIN_SHAPES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setKeychainShape(s.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    keychainShape === s.id
                      ? 'copper-btn'
                      : 'text-white/70 hover:text-white'
                  }`}
                >
                  {s.name}
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center gap-2 p-2 rounded-xl bg-white/8 backdrop-blur-xl border border-white/10">
            {BASE_COLORS.map((col) => (
              <button
                key={col}
                type="button"
                onClick={() => setBaseColor(col)}
                aria-label={`Select color ${col}`}
                className={`w-6 h-6 rounded-full border-2 transition-transform ${
                  baseColor === col ? 'border-[#CE8966] scale-110' : 'border-white/25'
                }`}
                style={{ backgroundColor: col }}
              />
            ))}
          </div>

          <div className="flex gap-2.5">
            <label className="cursor-pointer inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#1E1916] border border-white/15 text-xs font-bold text-white hover:border-[#CE8966] transition-colors">
              <Upload className="w-4 h-4 text-[#CE8966]" />
              <span>Artwork</span>
              <input type="file" className="hidden" accept="image/*" onChange={handleFileUpload} />
            </label>
            <button
              type="button"
              onClick={() => {
                setDraftText(customText);
                setShowTextEditor(true);
              }}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#1E1916] border border-white/15 text-xs font-bold text-white hover:border-[#CE8966] transition-colors"
            >
              <Type className="w-4 h-4 text-[#CE8966]" />
              <span>Text</span>
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={handleSaveToCloud}
          disabled={isSaving}
          className="px-6 py-3 copper-btn rounded-full text-xs font-bold flex items-center gap-2 shadow-lg disabled:opacity-60"
        >
          {isSaving ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : savedNotice ? (
            <Check className="w-4 h-4" />
          ) : (
            <Save className="w-4 h-4" />
          )}
          <span>{savedNotice ? 'Saved' : 'Save Design'}</span>
        </button>
      </div>
    </div>
  );
};

interface DesignerStudioProps {
  initialCategory?: string | null;
  userId?: string | null;
  savedDesigns?: StudioDesign[];
  categories?: string[];
  onNotify?: (msg: string) => void;
}

export const DesignerStudio: React.FC<DesignerStudioProps> = ({
  initialCategory = null,
  userId = null,
  savedDesigns = [],
  categories = STUDIO_CATEGORIES,
  onNotify,
}) => {
  const [selectedConfig, setSelectedConfig] = useState<{
    category: string;
    keychainShape?: string;
    baseColor?: string;
    customText?: string;
  } | null>(initialCategory ? { category: initialCategory } : null);

  useEffect(() => {
    if (initialCategory) {
      setSelectedConfig({ category: initialCategory });
    }
  }, [initialCategory]);

  const studioThemeClass = 'fixed inset-0 z-[100] bg-[#14110F] text-white flex flex-col no-scrollbar';

  const handleDeleteDesign = async (designId: string) => {
    if (!userId) return;
    try {
      await deleteStudioDesignFromFirestore(userId, designId);
      onNotify?.('Saved design removed.');
    } catch {
      onNotify?.('Could not remove design.');
    }
  };

  if (!selectedConfig) {
    return (
      <div className={studioThemeClass}>
        <div className="overflow-y-auto no-scrollbar pb-28 h-full">
          <div className="p-6 pt-10 flex justify-between items-center sticky top-0 bg-[#14110F]/90 backdrop-blur-xl z-40 border-b border-white/10">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#AD603D]/15 flex items-center justify-center border border-[#AD603D]/30">
                <Sparkles className="w-5 h-5 text-[#CE8966]" />
              </div>
              <div>
                <h1 className="text-xl font-black tracking-tight text-white">3D Studio</h1>
                <p className="text-xs text-white/60">Select a product to customize in 3D</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                window.dispatchEvent(new CustomEvent('set-tab', { detail: 'home' }));
              }}
              aria-label="Close Studio"
              className="w-10 h-10 rounded-full bg-white/8 flex items-center justify-center border border-white/10 hover:bg-[#AD603D] transition-colors text-white/80 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-6 max-w-lg mx-auto space-y-8">
            {savedDesigns.length > 0 && (
              <div className="space-y-3">
                <h2 className="text-xs font-bold uppercase tracking-wider text-white/60">
                  Saved in Firebase ({savedDesigns.length})
                </h2>
                <div className="space-y-2.5">
                  {savedDesigns.map((d) => (
                    <div
                      key={d.id}
                      className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#1E1916] border border-white/10"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedConfig({
                            category: d.category,
                            keychainShape: d.keychainShape,
                            baseColor: d.baseColor,
                            customText: d.customText,
                          })
                        }
                        className="flex items-center gap-3 text-left flex-1 min-w-0"
                      >
                        <span
                          className="w-8 h-8 rounded-xl border border-white/20 shrink-0"
                          style={{ backgroundColor: d.baseColor }}
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-white truncate">{d.category}</p>
                          <p className="text-xs text-white/55 truncate">
                            {d.customText ? `“${d.customText}”` : 'Custom finish'}
                          </p>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteDesign(d.id)}
                        aria-label="Delete saved design"
                        className="p-2 text-white/50 hover:text-red-400 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-white/60">
                Studio Templates
              </h2>
              <div className="grid grid-cols-1 gap-2.5">
                {categories.map((category) => (
                  <button
                    key={category}
                    type="button"
                    onClick={() => setSelectedConfig({ category })}
                    className="flex items-center justify-between p-4 rounded-2xl bg-[#1E1916] border border-white/10 hover:border-[#CE8966]/60 transition-all group"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center border border-white/10">
                        <LayoutGrid className="w-4 h-4 text-[#CE8966]" />
                      </div>
                      <span className="text-sm font-bold text-white">{category}</span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-white/45 group-hover:text-white group-hover:translate-x-0.5 transition-all" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={studioThemeClass}>
      <StudioViewport
        category={selectedConfig.category}
        initialShape={selectedConfig.keychainShape}
        initialColor={selectedConfig.baseColor}
        initialText={selectedConfig.customText}
        userId={userId}
        onBack={() => setSelectedConfig(null)}
        onNotify={onNotify}
      />
    </div>
  );
};
