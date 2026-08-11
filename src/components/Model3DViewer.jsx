import { useEffect, useRef, useState } from 'react';

function Model3DViewer({ src, alt = 'Modelo 3D', className = '' }) {
  const viewerRef = useRef(null);
  const [libraryLoaded, setLibraryLoaded] = useState(false);

  useEffect(() => {
    let isMounted = true;
    import('@google/model-viewer').then(() => {
      if (isMounted) setLibraryLoaded(true);
    });
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer) return;

    const handleLoad = () => {
      viewer.autoRotate = true;
    };

    viewer.addEventListener('load', handleLoad);
    return () => viewer.removeEventListener('load', handleLoad);
  }, [libraryLoaded]);

  if (!libraryLoaded) {
    return (
      <div className="model3d-loading">
        <span className="image-loader-spinner"></span>
        <p>Cargando visor 3D...</p>
      </div>
    );
  }

  return (
    <model-viewer
      ref={viewerRef}
      src={src}
      alt={alt}
      camera-controls
      auto-rotate
      rotation-per-second="30deg"
      shadow-intensity="1"
      exposure="1"
      environment-image="neutral"
      interaction-prompt="none"
      loading="eager"
      reveal="auto"
      class={className}
      ar
      ar-modes="webxr scene-viewer quick-look"
      ar-scale="fixed"
      ar-placement="floor"
      touch-action="pan-y"
      style={{ width: '100%', height: '100%' }}
    >
      <button slot="ar-button" className="model-ar-button">
        Ver en tu espacio
      </button>
    </model-viewer>
  );
}

export default Model3DViewer;
