"use client"
import { useRef, useState } from "react"
import { motion } from "framer-motion"

export function SpotlightTiltCard({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState({ x: 50, y: 50 })
  const [tilt, setTilt] = useState({ x: 0, y: 0 })

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = ref.current?.getBoundingClientRect()
    if (!rect) return
    const px = (e.clientX - rect.left) / rect.width
    const py = (e.clientY - rect.top) / rect.height
    setPos({ x: px * 100, y: py * 100 })
    setTilt({ x: (py - 0.5) * -8, y: (px - 0.5) * 8 })
  }
  const reset = () => setTilt({ x: 0, y: 0 })

  return (
    <motion.div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={reset}
      style={{ rotateX: tilt.x, rotateY: tilt.y, transformStyle: "preserve-3d" }}
      className={`relative overflow-hidden rounded-2xl border border-white/[0.08] bg-white/5 backdrop-blur-sm ${className}`}
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-60"
        style={{ background: `radial-gradient(circle at ${pos.x}% ${pos.y}%, rgba(250,204,21,0.25), transparent 50%), radial-gradient(circle at ${100 - pos.x}% ${100 - pos.y}%, rgba(147,51,234,0.25), transparent 50%)` }}
      />
      <div className="relative z-10">{children}</div>
    </motion.div>
  )
}
