"use client"
import { useEffect, useRef, useState } from "react"
import { motion, useInView } from "framer-motion"

export function AnimatedCounter({ value, label }: { value: string; label: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { once: true, amount: 0.4 })
  const [display, setDisplay] = useState(value)

  useEffect(() => {
    if (!inView) return
    // Extract numeric part
    const match = value.match(/[\d.]+/)
    if (!match) { return }
    const num = parseFloat(match[0])
    const suffix = value.replace(match[0], "")
    const prefix = value.slice(0, value.indexOf(match[0]))
    let start = 0
    const duration = 1200
    const step = 16
    const inc = num / (duration / step)
    const timer = setInterval(() => {
      start += inc
      if (start >= num) {
        start = num
        clearInterval(timer)
      }
      setDisplay(`${prefix}${Number.isInteger(num) ? Math.floor(start) : start.toFixed(1)}${suffix}`)
    }, step)
    return () => clearInterval(timer)
  }, [inView, value])

  return (
    <div ref={ref} className="text-center">
      <motion.div initial={{ opacity: 0, y: 10 }} animate={inView ? { opacity: 1, y: 0 } : {}} className="text-2xl font-bold text-amber-400">
        {display}
      </motion.div>
      <div className="text-xs text-slate-400 mt-1">{label}</div>
    </div>
  )
}
