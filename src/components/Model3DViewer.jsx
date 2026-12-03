import { useEffect, useRef, useState } from "react";
import PixelLoader from "./ui/PixelLoader";

function Model3DViewer({
  src,
  alt = "Modelo 3D",
  className = "",
  poster = "",
  ar = true,
  interactive = true,
  autoRotate = true,
  rotationPerSecond = "34deg",
  disableZoom = false,
  onError,
}) {
  const viewerRef = useRef(null);
  const [libraryLoaded, setLibraryLoaded] = useState(false);
  const [modelReady, setModelReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const errorRef = useRef(onError);

  useEffect(() => {
    errorRef.current = onError;
  }, [onError]);

  useEffect(() => {
    let isMounted = true;
    setModelReady(false);
    setFailed(false);
    import("@google/model-viewer")
      .then(() => {
        if (isMounted) setLibraryLoaded(true);
      })
      .catch(() => {
        if (!isMounted) return;
        setFailed(true);
        errorRef.current?.();
      });
    return () => {
      isMounted = false;
    };
  }, [src]);

  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer) return undefined;

    const handleLoad = () => {
      setModelReady(true);
      if (autoRotate) viewer.autoRotate = true;
    };
    const handleError = () => {
      setFailed(true);
      errorRef.current?.();
    };

    viewer.addEventListener("load", handleLoad);
    viewer.addEventListener("error", handleError);
    if (viewer.loaded) handleLoad();

    return () => {
      viewer.removeEventListener("load", handleLoad);
      viewer.removeEventListener("error", handleError);
    };
  }, [libraryLoaded, autoRotate, src]);

  if (failed) {
    return poster ? (
      <img src={poster} alt={alt} className={`model3d-poster ${className}`.trim()} />
    ) : null;
  }

  const showLoader = !libraryLoaded || !modelReady;

  const modelProps = {
    ...(ar
      ? {
          ar: true,
          "ar-modes": "webxr scene-viewer quick-look",
          "ar-scale": "fixed",
          "ar-placement": "floor",
        }
      : {}),
    ...(interactive ? { "camera-controls": true } : {}),
    ...(autoRotate
      ? {
          "auto-rotate": true,
          "auto-rotate-delay": "0",
        }
      : {}),
    ...(disableZoom ? { "disable-zoom": true } : {}),
  };

  return (
    <div className={`model3d-stage ${className}`.trim()}>
      {libraryLoaded ? (
        <model-viewer
          ref={viewerRef}
          src={src}
          alt={alt}
          poster={poster || undefined}
          rotation-per-second={rotationPerSecond}
          shadow-intensity="1"
          exposure="1"
          environment-image="neutral"
          interaction-prompt="none"
          loading="eager"
          reveal="auto"
          class="model3d-stage__viewer"
          touch-action="pan-y"
          {...modelProps}
        >
          {ar ? (
            <button slot="ar-button" className="model-ar-button">
              Ver en tu espacio
            </button>
          ) : null}
        </model-viewer>
      ) : poster ? (
        <img src={poster} alt={alt} className="model3d-stage__poster" />
      ) : (
        <div className="model3d-stage__placeholder" />
      )}

      {showLoader && (
        <div className="model3d-loader" aria-live="polite">
          <PixelLoader
            compact
            label={libraryLoaded ? "Cargando modelo 3D..." : "Preparando visor 3D..."}
          />
        </div>
      )}
    </div>
  );
}

export default Model3DViewer;
