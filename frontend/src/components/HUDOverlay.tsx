'use client';

export default function HUDOverlay() {
  return (
    <>
      {/* Grid background */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          backgroundImage: `
            linear-gradient(rgba(0,191,255,0.03) 1px, transparent 1px),
            linear-gradient(90deg, rgba(0,191,255,0.03) 1px, transparent 1px)
          `,
          backgroundSize: '40px 40px',
          zIndex: 0,
        }}
      />

      {/* Scan line */}
      <div
        className="fixed left-0 right-0 h-px pointer-events-none scan-line"
        style={{
          background: 'linear-gradient(90deg, transparent, rgba(0,191,255,0.15), transparent)',
          zIndex: 1,
          top: 0,
        }}
      />

      {/* Corner brackets */}
      {/* Top-left */}
      <div className="fixed top-4 left-4 hud-corner pointer-events-none" style={{ zIndex: 50 }}>
        <div className="hud-bracket top-left" />
      </div>

      {/* Top-right */}
      <div className="fixed top-4 right-4 hud-corner pointer-events-none" style={{ zIndex: 50 }}>
        <div className="hud-bracket top-right" />
      </div>

      {/* Bottom-left */}
      <div className="fixed bottom-4 left-4 hud-corner pointer-events-none" style={{ zIndex: 50 }}>
        <div className="hud-bracket bottom-left" />
      </div>

      {/* Bottom-right */}
      <div className="fixed bottom-4 right-4 hud-corner pointer-events-none" style={{ zIndex: 50 }}>
        <div className="hud-bracket bottom-right" />
      </div>

      {/* Side data strips */}
      <div
        className="fixed left-4 top-1/2 -translate-y-1/2 flex flex-col gap-2 pointer-events-none"
        style={{ zIndex: 20 }}
      >
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="h-px bg-blue-400 hud-side-bar"
            style={{
              width: `${20 + Math.random() * 30}px`,
              opacity: 0.3,
              animationDelay: `${i * 0.2}s`,
            }}
          />
        ))}
      </div>

      <div
        className="fixed right-4 top-1/2 -translate-y-1/2 flex flex-col gap-2 items-end pointer-events-none"
        style={{ zIndex: 20 }}
      >
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="h-px bg-blue-400 hud-side-bar"
            style={{
              width: `${20 + Math.random() * 30}px`,
              opacity: 0.3,
              animationDelay: `${i * 0.2 + 0.1}s`,
            }}
          />
        ))}
      </div>

      {/* Hexagonal pattern overlay (decorative) */}
      <div
        className="fixed inset-0 pointer-events-none opacity-5"
        style={{
          backgroundImage: `radial-gradient(circle at 50% 50%, rgba(0,191,255,0.1) 0%, transparent 70%)`,
          zIndex: 0,
        }}
      />
    </>
  );
}
