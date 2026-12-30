import { PlaneGeometry, Mesh, ShaderMaterial } from 'three'

// A base já recebeu a sombra do braço no bake. Corrigimos só a faixa varrida
// na base, deixando o prato e os seletores ocultarem o plano pelo teste de profundidade.
const fragmentShader = `
  varying vec2 deck;
  uniform float yaw;

  float shadow(vec2 point) {
    float bend = smoothstep(0.0, 0.08, point.y);
    float center = mix(0.177, 0.152, bend);
    float arm = 1.0 - smoothstep(0.0, 0.029, abs(point.x - center));
    arm *= smoothstep(-0.11, -0.075, point.y) * (1.0 - smoothstep(0.08, 0.12, point.y));
    float head = length((point - vec2(0.152, 0.094)) * vec2(1.22, 1.0));
    return max(arm * 0.52, 1.0 - smoothstep(0.015, 0.041, head));
  }

  void main() {
    vec2 pivot = vec2(0.188, -0.132);
    float s = sin(yaw), c = cos(yaw);
    vec2 local = mat2(c, s, -s, c) * (deck - pivot) + pivot;
    float delta = shadow(deck) - shadow(local);
    vec3 color = delta > 0.0 ? vec3(0.71, 0.25, 0.32) : vec3(0.15, 0.03, 0.09);
    gl_FragColor = vec4(color, abs(delta) * (delta > 0.0 ? 0.95 : 0.35));
  }
`

/** Compensa a sombra fixa usando a mesma rotação do braço, sem luzes dinâmicas. */
export function createArmShadow() {
  const yaw = { value: 0 }
  const plane = new PlaneGeometry(0.26, 0.29)
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { yaw },
    vertexShader: `
      varying vec2 deck;
      void main() {
        deck = vec2(position.x + 0.1, -position.y);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader,
  })
  const mesh = new Mesh(plane, material)
  mesh.rotation.x = -Math.PI / 2
  mesh.position.set(1.192, 0.6055, -1.235)
  mesh.visible = false
  return {
    mesh,
    rotate(angle: number) {
      yaw.value = angle
      mesh.visible = angle !== 0
    },
    dispose() {
      plane.dispose()
      material.dispose()
    },
  }
}
