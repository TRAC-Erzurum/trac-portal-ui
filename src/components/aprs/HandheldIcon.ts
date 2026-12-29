import { createLucideIcon } from 'lucide-vue-next'

/** A handheld transceiver, which Lucide does not have. */
export default createLucideIcon('handheld', [
  ['rect', { x: '7', y: '8', width: '10', height: '14', rx: '2', key: 'body' }],
  ['path', { d: 'M9 8V2M10 12h4M10 17h.01M14 17h.01', key: 'details' }],
])
