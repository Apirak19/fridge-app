import { useEffect, useRef, useState } from 'react'
import { BrowserMultiFormatReader, type IScannerControls } from '@zxing/browser'
import { Button } from './ui'

export default function BarcodeScanner({
  onDetected,
  onClose,
}: {
  onDetected: (code: string) => void
  onClose: () => void
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const reader = new BrowserMultiFormatReader()
    let controls: IScannerControls | undefined
    let done = false

    reader
      .decodeFromVideoDevice(undefined, videoRef.current ?? undefined, (result) => {
        if (result && !done) {
          done = true
          controls?.stop()
          onDetected(result.getText())
        }
      })
      .then((c) => {
        controls = c
        if (done) controls.stop()
      })
      .catch((e: any) => setError(e?.message ?? 'Could not access the camera.'))

    return () => {
      done = true
      try {
        controls?.stop()
      } catch {
        /* ignore */
      }
    }
  }, [onDetected])

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black/90">
      <div className="flex items-center justify-between p-4 text-white">
        <span className="font-semibold">Scan a barcode</span>
        <button onClick={onClose} aria-label="Close scanner" className="text-2xl leading-none">
          ✕
        </button>
      </div>
      <div className="relative flex flex-1 items-center justify-center">
        <video ref={videoRef} className="h-full w-full object-cover" muted playsInline />
        <div className="pointer-events-none absolute inset-x-8 top-1/2 h-32 -translate-y-1/2 rounded-xl border-2 border-white/80" />
      </div>
      <div className="space-y-2 p-4 text-center">
        {error ? (
          <p className="text-sm text-red-300">{error}</p>
        ) : (
          <p className="text-sm text-white/70">Point the camera at a product barcode.</p>
        )}
        <Button variant="secondary" onClick={onClose} className="w-full">
          Cancel
        </Button>
      </div>
    </div>
  )
}
