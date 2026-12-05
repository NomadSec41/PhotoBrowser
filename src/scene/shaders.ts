export const cardVertexShader = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vLocal;
  varying vec3 vViewPosition;

  void main() {
    vUv = uv;
    vLocal = position;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    vViewPosition = mvPosition.xyz;
    gl_Position = projectionMatrix * mvPosition;
  }
`

export const cardFragmentShader = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uHasMap;
  uniform float uReveal;
  uniform float uHover;
  uniform float uDim;
  uniform float uOpacity;
  uniform float uTime;
  uniform vec3 uPlaceholder;
  uniform vec3 uAccent;
  uniform vec2 uHalf;
  uniform float uRadius;

  varying vec2 vUv;
  varying vec3 vLocal;
  varying vec3 vViewPosition;

  float sdRoundedBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  void main() {
    float aa = max(fwidth(vLocal.x), fwidth(vLocal.y));
    float dist = sdRoundedBox(vLocal.xy, uHalf, uRadius);
    float mask = 1.0 - smoothstep(-aa, aa, dist);
    if (mask < 0.01) discard;

    vec2 uv = vUv;
    vec3 tex = texture2D(uMap, uv).rgb;
    float reveal = uReveal * uHasMap;

    // A quiet, tonal placeholder while the photograph streams in.
    float band = smoothstep(0.0, 0.75, fract(uv.x * 0.7 + uv.y * 0.45 - uTime * 0.045));
    vec3 placeholder = uPlaceholder * (0.26 + 0.13 * uv.y);
    placeholder += uAccent * 0.055 * band;
    placeholder *= 0.82 + 0.18 * smoothstep(0.0, 0.65, uv.y);

    vec3 color = mix(placeholder, tex, reveal);

    // Hover: a lift in light, never a change of image.
    float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
    color *= 1.0 + uHover * 0.2;
    color = mix(color, color * (0.86 + luma * 0.55), uHover * 0.36);
    color += uAccent * uHover * 0.035;
    color = mix(color, vec3(luma), uDim * 0.48);
    color *= 1.0 - uDim * 0.46;
    color *= 1.035;

    // Inner shadow around the edge makes each tile feel inset and physical.
    float inside = smoothstep(0.0, aa * 3.2, -dist - 0.009);
    color *= mix(0.66, 1.0, inside);

    // A cool rim of ambient light.
    float rim = 1.0 - smoothstep(0.0, aa * 2.0, abs(-dist - 0.01));
    vec3 rimColor = mix(vec3(0.5, 0.6, 0.76), uAccent, 0.4);
    color += rimColor * rim * (0.09 + uHover * 0.72);

    // Faint glass sheen in the top-left corner.
    float sheen = smoothstep(1.0, 0.0, length(uv - vec2(0.14, 0.92))) * 0.026;
    color += vec3(sheen);

    // Atmospheric falloff into the deep background.
    float depth = -vViewPosition.z;
    float depthFade = smoothstep(14.0, 46.0, depth);
    color = mix(color, vec3(0.007, 0.01, 0.014), depthFade * 0.45);

    // Fine grain, only enough to prevent banding.
    color += (hash21(floor(uv * 780.0) + uTime * 0.02) - 0.5) * 0.013;

    gl_FragColor = vec4(color, mask * uOpacity);

    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

export const heroVertexShader = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vLocal;

  void main() {
    vUv = uv;
    vLocal = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

export const heroFragmentShader = /* glsl */ `
  uniform sampler2D uMapA;
  uniform sampler2D uMapB;
  uniform float uHasA;
  uniform float uHasB;
  uniform float uMix;
  uniform float uPhotoFade;
  uniform float uTime;
  uniform vec3 uPlaceholder;
  uniform vec2 uHalf;
  uniform float uRadius;

  varying vec2 vUv;
  varying vec3 vLocal;

  float sdRoundedBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  void main() {
    float aa = max(fwidth(vLocal.x), fwidth(vLocal.y));
    float dist = sdRoundedBox(vLocal.xy, uHalf, uRadius);
    float mask = 1.0 - smoothstep(-aa, aa, dist);
    if (mask < 0.01) discard;

    vec2 uv = vUv;
    vec3 thumb = mix(uPlaceholder * 0.45, texture2D(uMapA, uv).rgb, uHasA);
    vec3 full = texture2D(uMapB, uv).rgb;
    vec3 color = mix(thumb, full, clamp(uMix * uHasB, 0.0, 1.0));

    // Very gentle photographic contrast, then a fade for navigation.
    color = mix(vec3(dot(color, vec3(0.2126, 0.7152, 0.0722))), color, 1.04);
    color *= uPhotoFade;

    // Crisp inner edge + hairline rim, like a print in a thin frame.
    float inside = smoothstep(0.0, aa * 5.0, -dist - 0.008);
    color *= mix(0.72, 1.0, inside);
    float rim = 1.0 - smoothstep(0.0, aa * 2.8, abs(-dist - 0.009));
    color += vec3(0.62, 0.68, 0.78) * rim * 0.16;

    // Soft top-light gradient and a breath of grain.
    color *= 0.97 + 0.03 * smoothstep(0.0, 1.0, uv.y);
    color += (hash21(floor(uv * 900.0) + uTime * 0.015) - 0.5) * 0.008;

    gl_FragColor = vec4(color, mask);

    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

export const glowVertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

export const glowFragmentShader = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float d = length(p);
    float halo = pow(max(0.0, 1.0 - d), 3.2);
    float core = pow(max(0.0, 1.0 - d * 2.4), 2.0);
    float alpha = halo * uOpacity + core * uOpacity * 0.35;
    gl_FragColor = vec4(uColor, alpha);

    #include <colorspace_fragment>
  }
`

export const veilVertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

export const veilFragmentShader = /* glsl */ `
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float d = length(p * vec2(0.9, 1.0));
    float edge = smoothstep(0.15, 1.35, d);
    float alpha = uOpacity * (0.35 + 0.65 * edge);
    gl_FragColor = vec4(0.003, 0.005, 0.008, alpha);
  }
`

export const backdropVertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

export const backdropFragmentShader = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;

  void main() {
    vec2 p = vUv - 0.5;
    vec2 q = vec2(p.x * 1.35, p.y * 2.3);
    float d = length(q);
    float glow = exp(-d * d * 4.6);

    float drift = sin(uTime * 0.035) * 0.08;
    vec3 cool = vec3(0.018, 0.042, 0.065);
    vec3 warm = vec3(0.07, 0.041, 0.024);
    vec3 color = mix(cool, warm, smoothstep(-0.55, 0.55, p.y + drift));

    gl_FragColor = vec4(color * glow, glow * 0.55);

    #include <colorspace_fragment>
  }
`

export const dustVertexShader = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute float aWarmth;

  uniform float uTime;
  uniform float uPixelRatio;

  varying float vAlpha;
  varying float vWarmth;

  void main() {
    vec3 p = position;
    p.x += sin(uTime * 0.06 + aPhase) * 0.72;
    p.y += cos(uTime * 0.045 + aPhase * 1.4) * 0.48;
    p.z += sin(uTime * 0.035 + aPhase * 0.7) * 0.5;

    vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
    float depth = max(1.0, -mvPosition.z);
    gl_PointSize = aSize * uPixelRatio * (320.0 / depth);
    gl_Position = projectionMatrix * mvPosition;

    vAlpha = smoothstep(1.5, 7.0, depth) * (0.28 + 0.72 * pow(0.5 + 0.5 * sin(aPhase * 2.7 + uTime * 0.35), 2.0));
    vWarmth = aWarmth;
  }
`

export const dustFragmentShader = /* glsl */ `
  varying float vAlpha;
  varying float vWarmth;

  void main() {
    float d = length(gl_PointCoord - 0.5);
    float alpha = smoothstep(0.5, 0.08, d) * vAlpha;
    if (alpha < 0.003) discard;
    vec3 color = mix(vec3(0.55, 0.67, 0.82), vec3(0.95, 0.78, 0.55), vWarmth);
    gl_FragColor = vec4(color, alpha);

    #include <colorspace_fragment>
  }
`
