// Limit physical pixels, leaving the HTML HUD and the XR swapchain independent.
// A 2x desktop in a software rasterizer can otherwise ask for millions of pixels.
export function softwareRenderer(gl) {
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  if (!info) return false
  return /swiftshader|llvmpipe|software rasterizer|softpipe/i.test(
    gl.getParameter(info.UNMASKED_RENDERER_WEBGL),
  )
}
export function pixelRatio(canvas, level, software, preview = false) {
  const pixels = software ? [320000, 520000, 1000000] : [1200000, 2400000, 3840000]
  const max = software ? [0.78, 1, 1.27] : [1, 1.65, 2]
  const area = Math.max(1, canvas.clientWidth * canvas.clientHeight)
  return Math.min(
    max[level],
    window.devicePixelRatio || 1,
    Math.sqrt(pixels[level] / area),
    preview ? 1.6 : 2,
  )
}
