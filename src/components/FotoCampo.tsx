"use client";
import { useEffect, useRef, useState } from "react";

const MAX_LADO = 1280;

/** Dibuja una imagen o un cuadro de video en un canvas reducido y devuelve un JPEG en dataURL. */
function aJpeg(fuente: CanvasImageSource, ancho: number, alto: number) {
  const escala = Math.min(1, MAX_LADO / Math.max(ancho, alto));
  const c = document.createElement("canvas");
  c.width = Math.round(ancho * escala);
  c.height = Math.round(alto * escala);
  c.getContext("2d")!.drawImage(fuente, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.8);
}

/**
 * Campo de foto: toma la foto con la cámara dentro de la app o sube una imagen.
 * Envía al formulario `imagen` (dataURL JPEG) y `quitarImagen` ("1" si se quitó la existente).
 */
export function FotoCampo({ imagenIdActual, etiqueta = "Foto de referencia" }: { imagenIdActual?: number | null; etiqueta?: string }) {
  const [imagen, setImagen] = useState("");
  const [quitar, setQuitar] = useState(false);
  const [camara, setCamara] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [frontal, setFrontal] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const archivo = useRef<HTMLInputElement>(null);

  const vista = imagen || (!quitar && imagenIdActual ? `/api/imagenes/${imagenIdActual}` : "");

  function apagar() {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  }

  useEffect(() => {
    if (!camara) return;
    let cancelado = false;
    (async () => {
      setError(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setError("Este navegador no permite usar la cámara. Sube una imagen en su lugar.");
        setCamara(false);
        return;
      }
      try {
        const s = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: frontal ? "user" : { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: false,
        });
        if (cancelado) return s.getTracks().forEach((t) => t.stop());
        stream.current = s;
        if (video.current) {
          video.current.srcObject = s;
          await video.current.play();
        }
      } catch (e) {
        const nombre = (e as DOMException).name;
        setError(
          nombre === "NotAllowedError"
            ? "No diste permiso para usar la cámara. Actívalo en el navegador o sube una imagen."
            : "No se encontró una cámara disponible. Sube una imagen en su lugar.",
        );
        setCamara(false);
      }
    })();
    return () => { cancelado = true; apagar(); };
  }, [camara, frontal]);

  function capturar() {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    setImagen(aJpeg(v, v.videoWidth, v.videoHeight));
    setQuitar(false);
    setCamara(false);
  }

  async function alElegirArchivo(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    setError(null);
    if (!f) return;
    if (!f.type.startsWith("image/")) return setError("El archivo no es una imagen");
    try {
      const bmp = await createImageBitmap(f);
      setImagen(aJpeg(bmp, bmp.width, bmp.height));
      setQuitar(false);
    } catch {
      setError("No se pudo leer la imagen. Prueba con una foto JPG o PNG.");
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <span className="field">{etiqueta}</span>
      <div className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-[20px] bg-band text-sm text-muted">
        {camara ? (
          <video ref={video} playsInline muted className="h-full w-full object-cover" />
        ) : vista ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={vista} alt="Foto del artículo" className="h-full w-full object-cover" />
        ) : (
          <span className="p-6 text-center">Toma una foto del artículo como referencia de su estado.</span>
        )}
      </div>

      {camara ? (
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-ok flex-1" onClick={capturar}>Capturar</button>
          <button type="button" className="btn btn-ghost" onClick={() => setFrontal((f) => !f)}>Girar cámara</button>
          <button type="button" className="btn btn-ghost" onClick={() => setCamara(false)}>Cancelar</button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn flex-1" onClick={() => setCamara(true)}>
            {vista ? "Tomar otra foto" : "Tomar foto"}
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => archivo.current?.click()}>Subir imagen</button>
          {vista && (
            <button type="button" className="btn btn-danger" onClick={() => { setImagen(""); setQuitar(true); if (archivo.current) archivo.current.value = ""; }}>
              Quitar
            </button>
          )}
        </div>
      )}
      <input ref={archivo} id="foto-archivo" type="file" accept="image/*" className="hidden" onChange={alElegirArchivo} />
      {error && <p className="alert-error" role="alert">{error}</p>}
      <input type="hidden" name="imagen" value={imagen} />
      <input type="hidden" name="quitarImagen" value={quitar ? "1" : ""} />
    </div>
  );
}
