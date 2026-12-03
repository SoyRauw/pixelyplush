import { useEffect, useRef, useState } from "react";

function Model3DViewer({
  src,
  alt = "Modelo 3D",
  className = "",
  poster = "",
  ar = true,
  interactive = true,
  autoRotate = true,
  rotationPerSecond = "30deg",
  disableZoom = false,
  onError,
}) {
  const viewerRef = useRef(null);
  const [libraryLoaded, setLibraryLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const errorRef = useRef(onError);

  useEffect(() => {
    errorRef.current = onError;
  }, [onError]);

  useEffect(() => {
    let isMounted = true;
    import("@google/model-viewer").then(() => {
      if (isMounted) setLibraryLoaded(true);
    });
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer) return undefined;

    const handleLoad = () => {
      if (autoRotate) viewer.autoRotate = true;
    };
    const handleError = () => {
      setFailed(true);
      errorRef.current?.();
    };

    viewer.addEventListener("load", handleLoad);
    viewer.addEventListener("error", handleError);
    return () => {
      viewer.removeEventListener("load", handleLoad);
      viewer.removeEventListener("error", handleError);
    };
  }, [libraryLoaded, autoRotate]);

  if (failed) {
    return poster ? (
      <img src={poster} alt={alt} className={`model3d-poster ${className}`.trim()} />
    ) : null;
  }

  if (!libraryLoaded) {
    return (
      <div className={`model3d-loading model3d-loading--poster ${className}`.trim()}>
        {poster ? (
          <img src={poster} alt={alt} className="model3d-poster" />
        ) : (
          <span className="image-loader-spinner" />
        )}
        <p>{poster ? "Cargando 3D..." : "Cargando visor 3D..."}</p>
      </div>
    );
  }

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
    ...(autoRotate ? { "auto-rotate": true } : {}),
    ...(disableZoom ? { "disable-zoom": true } : {}),
  };

  return (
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
      class={className}
      touch-action="pan-y"
      style={{ width: "100%", height: "100%" }}
      {...modelProps}
    >
      {ar ? (
        <button slot="ar-button" className="model-ar-button">
          Ver en tu espacio
        </button>
      ) : null}
    </model-viewer>
  );
}

export default Model3DViewer;
