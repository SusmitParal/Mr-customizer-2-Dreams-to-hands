import React, { useState, Suspense, useRef, useEffect } from 'react';
import { ChevronRight, LayoutGrid, Sparkles, Rotate3d, ArrowLeft, Loader2, Upload, Type, Save, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera, Center, Float, Environment, ContactShadows, Decal, useTexture } from '@react-three/drei';
import * as THREE from 'three';

const CATEGORIES = [
  "Keychains", "Pens", "Mugs", "Water bottles", "T-shirts", "Hoodies", "Caps", "Tote bags", 
  "Phone cases", "Laptop skins", "Mouse pads", "Notebooks & diaries", "Photo frames", 
  "Wall clocks", "Cushions", "Pillows", "Wallets", "Card holders", "Bracelets", "Necklaces", 
  "Rings", "Watches", "Badges", "Stickers", "Magnets", "Coasters", "Greeting cards", 
  "Calendars", "Posters", "Photo books", "Puzzles", "Playing cards", "ID cards", 
  "Luggage tags", "Car/bike stickers", "Earphone cases", "USB drives", "Desk nameplates", 
  "LED name signs", "Acrylic plaques", "Wooden plaques", "Chocolates/candy packaging", 
  "Gift boxes", "Wedding/invitation cards"
];

const KEYCHAIN_SHAPES = [
  { id: 'circle', name: 'Circle', geometry: () => <cylinderGeometry args={[1.5, 1.5, 0.1, 64]} /> },
  { id: 'square', name: 'Square', geometry: () => <boxGeometry args={[2.5, 2.5, 0.1]} /> },
  { id: 'heart', name: 'Heart', geometry: () => <extrudeGeometry args={[(() => {
    const shape = new THREE.Shape();
    const x = 0, y = 0;
    shape.moveTo(x + 5, y + 5);
    shape.bezierCurveTo(x + 5, y + 5, x + 4, y, x, y);
    shape.bezierCurveTo(x - 6, y, x - 6, y + 7,x - 6, y + 7);
    shape.bezierCurveTo(x - 6, y + 11, x - 3, y + 15.4, x + 5, y + 19);
    shape.bezierCurveTo(x + 12, y + 15.4, x + 16, y + 11, x + 16, y + 7);
    shape.bezierCurveTo(x + 16, y + 7, x + 16, y, x + 10, y);
    shape.bezierCurveTo(x + 7, y, x + 5, y + 5, x + 5, y + 5);
    return shape;
  })(), { depth: 0.2, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05 }]} scale={[0.15, -0.15, 1]} /> },
];

const DecalLayer = ({ url, text, category }: { url?: string, text?: string, category: string }) => {
  const cat = category.toLowerCase();

  // Position decals based on object depth/surface
  const position: [number, number, number] = 
    cat.includes('mug') || cat.includes('bottle') ? [0, 0, 1.25] :
    cat.includes('cap') ? [0, 0.8, 1.2] :
    cat.includes('shirt') || cat.includes('hoodie') ? [0, 0.5, 0.3] :
    [0, 0, 0.6];

  const scale: [number, number, number] = 
    cat.includes('pen') ? [0.2, 0.2, 0.2] :
    cat.includes('card') || cat.includes('tag') ? [1.5, 1, 1] :
    [2.5, 2.5, 1];

  // We handle texture loading inside the component that actually uses it
  return (
    <Suspense fallback={null}>
      {url && <ImageDecal url={url} position={position} scale={scale} />}
      {text && <TextDecal text={text} position={position} scale={scale} />}
    </Suspense>
  );
};

const ImageDecal = ({ url, position, scale }: { url: string, position: [number, number, number], scale: [number, number, number] }) => {
  const texture = useTexture(url);
  return (
    <Decal 
      position={position} 
      rotation={[0, 0, 0]} 
      scale={scale}
      map={texture}
    />
  );
};

const TextDecal = ({ text, position, scale }: { text: string, position: [number, number, number], scale: [number, number, number] }) => {
  const textTexture = React.useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = 'transparent';
      ctx.fillRect(0, 0, 512, 512);
      ctx.font = 'bold 80px Arial';
      ctx.fillStyle = "#000000"; 
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text.toUpperCase(), 256, 256);
    }
    return new THREE.CanvasTexture(canvas);
  }, [text]);

  return (
    <Decal 
      position={position} 
      rotation={[0, 0, 0]} 
      scale={scale}
      map={textTexture}
    />
  );
};

const StudioObject: React.FC<{ category: string, keychainShape?: string, decalUrl?: string, customText?: string }> = ({ category, keychainShape, decalUrl, customText }) => {
  const getModel = () => {
    const cat = category.toLowerCase();
    
    if (cat.includes('mug')) {
      return (
        <group>
          <mesh castShadow receiveShadow>
            <cylinderGeometry args={[1.2, 1.2, 2.8, 64, 1, true]} />
            <meshStandardMaterial color="white" roughness={0.05} side={THREE.DoubleSide} metalness={0.1} />
          </mesh>
          <mesh castShadow receiveShadow position={[0, -1.4, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[1.2, 64]} />
            <meshStandardMaterial color="white" roughness={0.05} />
          </mesh>
          <mesh castShadow receiveShadow position={[1.2, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <torusGeometry args={[0.7, 0.15, 16, 100, Math.PI]} />
            <meshStandardMaterial color="white" roughness={0.05} />
          </mesh>
        </group>
      );
    }

    if (cat.includes('t-shirt') || cat.includes('hoodie')) {
      return (
        <group>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[3.2, 4.2, 0.3]} />
            <meshStandardMaterial color="white" roughness={0.6} />
          </mesh>
          <mesh castShadow receiveShadow position={[-1.9, 1.4, 0]} rotation={[0, 0, Math.PI / 4]}>
            <boxGeometry args={[1.2, 1.4, 0.3]} />
            <meshStandardMaterial color="white" roughness={0.6} />
          </mesh>
          <mesh castShadow receiveShadow position={[1.9, 1.4, 0]} rotation={[0, 0, -Math.PI / 4]}>
            <boxGeometry args={[1.2, 1.4, 0.3]} />
            <meshStandardMaterial color="white" roughness={0.6} />
          </mesh>
          {cat.includes('hoodie') && (
            <group position={[0, 2.4, -0.3]}>
              <mesh castShadow receiveShadow rotation={[Math.PI, 0, 0]}>
                <sphereGeometry args={[0.9, 32, 32, 0, Math.PI * 2, 0, Math.PI / 2]} />
                <meshStandardMaterial color="white" roughness={0.6} />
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
            <meshStandardMaterial color="white" roughness={0.8} />
          </mesh>
          <mesh castShadow receiveShadow position={[0, 0, 1.4]} rotation={[0.2, 0, 0]}>
            <boxGeometry args={[2.8, 0.08, 2.2]} />
            <meshStandardMaterial color="white" roughness={0.8} />
          </mesh>
        </group>
      );
    }

    if (cat.includes('bottle')) {
      return (
        <group>
          <mesh castShadow receiveShadow>
            <cylinderGeometry args={[0.8, 0.8, 3.2, 64]} />
            <meshStandardMaterial color="white" roughness={0.1} metalness={0.15} />
          </mesh>
          <mesh castShadow receiveShadow position={[0, 1.8, 0]}>
            <sphereGeometry args={[0.8, 64, 64, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="white" roughness={0.1} />
          </mesh>
          <mesh castShadow receiveShadow position={[0, 2.1, 0]}>
            <cylinderGeometry args={[0.3, 0.3, 0.5, 32]} />
            <meshStandardMaterial color="white" roughness={0.1} />
          </mesh>
        </group>
      );
    }

    const getGeometry = () => {
      if (cat === 'keychains' && keychainShape) {
        const shape = KEYCHAIN_SHAPES.find(s => s.id === keychainShape);
        return shape?.geometry();
      }
      if (cat.includes('watch')) return <cylinderGeometry args={[1, 1, 0.15, 64]} />;
      if (cat.includes('phone') || cat.includes('case')) return <boxGeometry args={[1.8, 3.8, 0.1]} />;
      return <boxGeometry args={[2.5, 2.5, 2.5]} />;
    };

    return (
      <mesh castShadow receiveShadow rotation={cat === 'keychains' ? [Math.PI / 2, 0, 0] : [0, 0, 0]}>
        {getGeometry()}
        <meshStandardMaterial color="white" roughness={0.15} metalness={0.05} />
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

const StudioViewport: React.FC<{ category: string, onBack: () => void }> = ({ category, onBack }) => {
  const [keychainShape, setKeychainShape] = useState('circle');
  const [userImage, setUserImage] = useState<string | null>(null);
  const [customText, setCustomText] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      setUserImage(url);
    }
  };

  const handleAddText = () => {
    const text = prompt("Enter your studio lettering:");
    if (text) setCustomText(text);
  };

  return (
    <div className="flex-1 relative flex flex-col h-full overflow-hidden bg-[#050505]">
      {/* HUD Header */}
      <div className="absolute top-8 inset-x-8 z-30 flex justify-between items-start pointer-events-none">
        <button 
          onClick={onBack}
          className="pointer-events-auto flex items-center gap-3 bg-white/5 backdrop-blur-xl border border-white/10 px-6 py-3 rounded-full text-white hover:bg-[#990000] hover:border-[#990000] transition-all active:scale-95 group"
        >
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
          <span className="text-[10px] font-black uppercase tracking-[0.2em]">Exit Studio</span>
        </button>

        <div className="text-right space-y-1">
          <h2 className="text-2xl font-black uppercase tracking-tight text-white drop-shadow-2xl">{category}</h2>
          <div className="flex items-center justify-end gap-2 text-[#9CA3AF] text-[8px] font-black uppercase tracking-[0.3em]">
            <div className="w-1.5 h-1.5 rounded-full bg-[#990000] animate-pulse" />
            <span>AI 3D Synthesis Active</span>
          </div>
        </div>
      </div>

      {/* 3D Engine */}
      <div className="flex-1 w-full relative">
        <Suspense fallback={
          <div className="absolute inset-0 flex items-center justify-center">
            <Loader2 className="w-10 h-10 text-[#990000] animate-spin" />
          </div>
        }>
          <Canvas shadows dpr={[1, 2]}>
            <PerspectiveCamera makeDefault position={[0, 0, 12]} fov={30} />
            <ambientLight intensity={0.5} />
            <spotLight position={[10, 10, 10]} angle={0.15} penumbra={1} intensity={2} castShadow />
            <pointLight position={[-10, -10, -10]} intensity={1} color="#990000" />
            
            <Float speed={1.5} rotationIntensity={0.2} floatIntensity={0.2}>
              <Center top>
                <StudioObject 
                  category={category} 
                  keychainShape={keychainShape} 
                  decalUrl={userImage || undefined} 
                  customText={customText || undefined} 
                />
              </Center>
            </Float>

            <ContactShadows position={[0, -3, 0]} opacity={0.6} scale={15} blur={2} far={4.5} color="#000000" />
            <Environment preset="studio" />
            <OrbitControls makeDefault enableDamping dampingFactor={0.05} minDistance={6} maxDistance={15} />
          </Canvas>
        </Suspense>
      </div>

      {/* Designer Tools Overlay */}
      <div className="absolute bottom-10 inset-x-10 z-30 flex justify-between items-end">
        <div className="flex flex-col gap-6">
          {category === 'Keychains' && (
            <div className="flex flex-col gap-2 p-4 bg-white/5 backdrop-blur-2xl border border-white/10 rounded-[32px] w-32">
              <span className="text-[7px] font-black uppercase tracking-[0.2em] text-[#9CA3AF] text-center">Base Shape</span>
              {KEYCHAIN_SHAPES.map(s => (
                <button
                  key={s.id}
                  onClick={() => setKeychainShape(s.id)}
                  className={`py-2 rounded-xl text-[8px] font-black uppercase tracking-widest transition-all ${
                    keychainShape === s.id ? 'bg-[#990000] text-white shadow-lg shadow-[#990000]/20' : 'text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  {s.name}
                </button>
              ))}
            </div>
          )}

          <div className="flex gap-4">
            <label className="flex flex-col items-center gap-2 cursor-pointer group">
              <div className="w-16 h-16 rounded-[28px] bg-[#121212] flex items-center justify-center border border-white/10 shadow-2xl group-hover:border-[#990000]/50 transition-all active:scale-90">
                <Upload className="w-6 h-6 text-[#9CA3AF] group-hover:text-white" />
              </div>
              <span className="text-[8px] uppercase font-black tracking-widest text-[#9CA3AF]">Import Pic</span>
              <input type="file" className="hidden" accept="image/*" onChange={handleFileUpload} />
            </label>
            <button 
              onClick={handleAddText}
              className="flex flex-col items-center gap-2 group transition-all active:scale-95"
            >
              <div className="w-16 h-16 rounded-[28px] bg-[#121212] flex items-center justify-center border border-white/10 shadow-2xl group-hover:border-[#990000]/50 transition-all">
                <Type className="w-6 h-6 text-[#9CA3AF] group-hover:text-white" />
              </div>
              <span className="text-[8px] uppercase font-black tracking-widest text-[#9CA3AF]">Add Typography</span>
            </button>
          </div>
        </div>

        <button 
          onClick={() => {
            setIsExporting(true);
            setTimeout(() => setIsExporting(false), 2000);
          }}
          className="px-12 py-6 bg-[#990000] rounded-full text-[12px] font-black uppercase tracking-[0.4em] text-white shadow-[0_15px_40px_rgba(153,0,0,0.4)] hover:scale-105 active:scale-95 transition-all flex items-center gap-4"
        >
          {isExporting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
          {isExporting ? 'Processing' : 'Studio Export'}
        </button>
      </div>

      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 text-white/20 text-[7px] font-black uppercase tracking-[0.5em] pointer-events-none">
        Interactive 3D Workspace • Mr Customizer Pro
      </div>
    </div>
  );
};

export const DesignerStudio: React.FC = () => {
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const studioThemeClass = "fixed inset-0 z-[100] bg-[#0A0A0A] text-white flex flex-col no-scrollbar";

  if (!selectedCategory) {
    return (
      <div className={studioThemeClass}>
        <div className="overflow-y-auto no-scrollbar pb-32 h-full relative">
          {/* Header */}
          <div className="p-10 pt-20 flex justify-between items-start sticky top-0 bg-[#0A0A0A]/80 backdrop-blur-3xl z-40 border-b border-white/5">
            <div className="space-y-2">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-3xl bg-[#990000]/10 flex items-center justify-center border border-[#990000]/20 shadow-[0_0_30px_rgba(153,0,0,0.2)]">
                  <Sparkles className="w-6 h-6 text-[#990000]" />
                </div>
                <h1 className="text-5xl font-black uppercase tracking-tight italic text-white">Studio</h1>
              </div>
              <p className="text-[#9CA3AF] text-[10px] font-black uppercase tracking-[0.5em] opacity-40 ml-1">Architect your vision • Select a module</p>
            </div>
            
            <button 
              onClick={() => {
                // Return to home tab
                const event = new CustomEvent('set-tab', { detail: 'home' });
                window.dispatchEvent(event);
              }}
              className="w-14 h-14 rounded-full bg-white/5 flex items-center justify-center border border-white/10 hover:bg-[#990000] hover:border-[#990000] transition-all text-[#9CA3AF] hover:text-white"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          {/* List */}
          <div className="px-10 grid grid-cols-1 gap-4 pt-10 relative z-10">
            {CATEGORIES.map((category, index) => (
              <motion.button
                key={category}
                initial={{ opacity: 0, x: -30 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.01 }}
                whileHover={{ x: 15, backgroundColor: "rgba(153, 0, 0, 0.08)" }}
                onClick={() => setSelectedCategory(category)}
                className="flex items-center justify-between p-10 rounded-[40px] bg-[#121212] border border-white/5 transition-all group"
              >
                <div className="flex items-center gap-10">
                  <div className="w-16 h-16 rounded-[28px] bg-white/5 flex items-center justify-center border border-white/10 group-hover:border-[#990000]/50 transition-colors shadow-2xl">
                    <LayoutGrid className="w-6 h-6 text-[#9CA3AF] group-hover:text-[#990000] transition-colors" />
                  </div>
                  <span className="text-2xl font-black uppercase tracking-[0.25em]">{category}</span>
                </div>
                <ChevronRight className="w-8 h-8 text-[#9CA3AF] opacity-0 group-hover:opacity-100 group-hover:translate-x-2 transition-all" />
              </motion.button>
            ))}
          </div>

          <div className="fixed inset-0 pointer-events-none overflow-hidden z-0 opacity-30">
            <div className="absolute top-[-20%] -right-[20%] w-[1000px] h-[1000px] bg-[#990000]/10 blur-[200px] rounded-full" />
            <div className="absolute bottom-[-20%] -left-[20%] w-[800px] h-[800px] bg-[#00E5FF]/5 blur-[150px] rounded-full" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={studioThemeClass}>
      <StudioViewport 
        category={selectedCategory} 
        onBack={() => setSelectedCategory(null)} 
      />
    </div>
  );
};
