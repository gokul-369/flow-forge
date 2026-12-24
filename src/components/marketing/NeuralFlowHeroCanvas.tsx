"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

export const HERO_SPECIMENS = [
  { id: "wave", label: "Signal Wave", hex: 0x799bdb },
  { id: "armillary", label: "Armillary DAG", hex: 0x90aaff },
  { id: "prism", label: "Router Prism", hex: 0x4dd9ef },
  { id: "vault", label: "BYOK Vault", hex: 0x78a2f7 },
];

const PEDESTAL_VERTEX = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vPos;
  void main() {
    vPos = position;
    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const PEDESTAL_FRAGMENT = /* glsl */ `
  uniform vec3 uTopColor;
  uniform vec3 uSideColor;
  varying vec3 vNormal;
  varying vec3 vPos;

  void main() {
    float topMask = smoothstep(0.15, 0.85, vNormal.y);
    float fade = smoothstep(-0.32, 0.08, vPos.y);
    float rim = exp(-length(vPos.xz) * 0.42) * 0.14;
    vec3 col = mix(uSideColor, uTopColor + rim, topMask);
    gl_FragColor = vec4(col, fade * 0.94);
  }
`;

/**
 * Saltmere-exact WebGL Hero Specimen Stage:
 * - RoomEnvironment IBL reflections for realistic Fresnel glass/caustic highlights
 * - Muted slate-lavender organic plinth (no bright plastic cylinder)
 * - 4 morphable sculpted specimens + surface particle dispersion burst on switch
 */
export function NeuralFlowHeroCanvas({
  specimenIdx,
  paused,
}: {
  specimenIdx: number;
  paused: boolean;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const specimenRef = useRef(specimenIdx);
  const pausedRef = useRef(paused);
  const scatterRef = useRef(0);

  useEffect(() => {
    specimenRef.current = specimenIdx;
    scatterRef.current = 1.0;
  }, [specimenIdx]);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isDarkNow = () => document.documentElement.classList.contains("dark");

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    // True studio IBL reflections so glass/translucent specimens look realistic like Saltmere
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = isDarkNow() ? 0.85 : 1.0;

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
    camera.position.set(0, 1.15, 8.8);
    camera.lookAt(0.35, -0.05, 0);

    const ambient = new THREE.AmbientLight(0xdbeafe, isDarkNow() ? 0.45 : 0.9);
    scene.add(ambient);

    const topRay = new THREE.DirectionalLight(0xe0ecff, isDarkNow() ? 2.6 : 1.9);
    topRay.position.set(-4.5, 9, 5.5);
    scene.add(topRay);

    const rimLight = new THREE.DirectionalLight(0x4dd9ef, isDarkNow() ? 2.2 : 1.1);
    rimLight.position.set(5.5, 2.5, -5.5);
    scene.add(rimLight);

    const stage = new THREE.Group();
    stage.position.set(0.4, -0.1, 0);
    scene.add(stage);

    // ─── Organic Muted Slate-Lavender Plinth (matches Saltmere pedestal) ───
    const pedGeo = new THREE.CylinderGeometry(2.15, 2.55, 0.56, 64, 1, false);
    const pedUniforms = {
      uTopColor: { value: new THREE.Color(isDarkNow() ? "#4a4e72" : "#cbd3e6") },
      uSideColor: { value: new THREE.Color(isDarkNow() ? "#181a28" : "#9aa5c2") },
    };
    const pedMat = new THREE.ShaderMaterial({
      vertexShader: PEDESTAL_VERTEX,
      fragmentShader: PEDESTAL_FRAGMENT,
      uniforms: pedUniforms,
      transparent: true,
    });
    const pedMesh = new THREE.Mesh(pedGeo, pedMat);
    pedMesh.position.y = -1.78;
    pedMesh.scale.set(1.15, 1, 0.88);
    stage.add(pedMesh);

    // ─── 4 Sculpted Physical Specimens ───────────────────────────────────────
    const specimenGroup = new THREE.Group();
    specimenGroup.position.y = 0.02;
    stage.add(specimenGroup);

    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x8fb4ff,
      emissive: 0x264191,
      emissiveIntensity: 0.24,
      roughness: 0.09,
      metalness: 0.08,
      transmission: 0.72,
      transparent: true,
      opacity: 0.96,
      ior: 1.5,
      thickness: 1.8,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    });

    const wireOverlayMat = new THREE.MeshBasicMaterial({
      color: 0xc9ebf9,
      wireframe: true,
      transparent: true,
      opacity: 0.16,
    });

    // 0: Signal Wave (sculptural organic crest)
    const waveGroup = new THREE.Group();
    const waveGeo = new THREE.TorusKnotGeometry(1.18, 0.42, 180, 32, 2, 3);
    waveGroup.add(new THREE.Mesh(waveGeo, glassMat));
    waveGroup.add(new THREE.Mesh(waveGeo, wireOverlayMat));
    specimenGroup.add(waveGroup);

    // 1: Armillary DAG Sphere
    const armillaryGroup = new THREE.Group();
    const ringGeoA = new THREE.TorusGeometry(1.56, 0.048, 18, 96);
    const ringGeoB = new THREE.TorusGeometry(1.24, 0.036, 18, 96);
    const ringGeoC = new THREE.TorusGeometry(0.92, 0.032, 18, 96);
    const rA = new THREE.Mesh(ringGeoA, glassMat);
    const rB = new THREE.Mesh(ringGeoB, glassMat);
    const rC = new THREE.Mesh(ringGeoC, glassMat);
    rA.rotation.x = Math.PI * 0.35;
    rB.rotation.y = Math.PI * 0.42;
    rC.rotation.x = -Math.PI * 0.28;
    const coreGeo = new THREE.OctahedronGeometry(0.42, 0);
    const coreMesh = new THREE.Mesh(coreGeo, glassMat);
    const armRings = [rA, rB, rC];
    armillaryGroup.add(rA, rB, rC, coreMesh);
    specimenGroup.add(armillaryGroup);

    // 2: Router Prism
    const prismGroup = new THREE.Group();
    const prismGeo = new THREE.IcosahedronGeometry(1.42, 1);
    prismGroup.add(new THREE.Mesh(prismGeo, glassMat));
    prismGroup.add(new THREE.Mesh(prismGeo, wireOverlayMat));
    specimenGroup.add(prismGroup);

    // 3: BYOK Vault
    const vaultGroup = new THREE.Group();
    const vaultGeo = new THREE.BoxGeometry(1.78, 1.78, 1.78, 4, 4, 4);
    vaultGroup.add(new THREE.Mesh(vaultGeo, glassMat));
    vaultGroup.add(new THREE.Mesh(vaultGeo, wireOverlayMat));
    specimenGroup.add(vaultGroup);

    const specimens = [waveGroup, armillaryGroup, prismGroup, vaultGroup];

    // Surface particle burst
    const pCount = 260;
    const pBase = new Float32Array(pCount * 3);
    const pPos = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const r = 1.45 + Math.random() * 1.1;
      const x = r * Math.sin(phi) * Math.cos(theta);
      const y = r * Math.cos(phi) * 0.85;
      const z = r * Math.sin(phi) * Math.sin(theta);
      pBase[i * 3] = x;
      pBase[i * 3 + 1] = y;
      pBase[i * 3 + 2] = z;
      pPos[i * 3] = x;
      pPos[i * 3 + 1] = y;
      pPos[i * 3 + 2] = z;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0xc9ebf9,
      size: 0.042,
      transparent: true,
      opacity: isDarkNow() ? 0.58 : 0.35,
      depthWrite: false,
    });
    specimenGroup.add(new THREE.Points(pGeo, pMat));

    function syncTheme() {
      const dark = isDarkNow();
      scene.environmentIntensity = dark ? 0.85 : 1.0;
      ambient.intensity = dark ? 0.45 : 0.9;
      topRay.intensity = dark ? 2.6 : 1.9;
      rimLight.intensity = dark ? 2.2 : 1.1;
      pedUniforms.uTopColor.value.set(dark ? "#4a4e72" : "#cbd3e6");
      pedUniforms.uSideColor.value.set(dark ? "#181a28" : "#9aa5c2");
      pMat.opacity = dark ? 0.58 : 0.35;
    }
    const themeObs = new MutationObserver(syncTheme);
    themeObs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    let isDragging = false;
    let lastX = 0;
    let lastY = 0;
    let dragRotY = 0;
    let dragRotX = 0;
    let smoothY = 0;
    let smoothX = 0;

    function onDown(e: PointerEvent) {
      isDragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    }
    function onMove(e: PointerEvent) {
      if (!isDragging) return;
      dragRotY += (e.clientX - lastX) * 0.009;
      dragRotX = Math.max(-0.5, Math.min(0.5, dragRotX + (e.clientY - lastY) * 0.006));
      lastX = e.clientX;
      lastY = e.clientY;
    }
    function onUp() {
      isDragging = false;
    }
    function onResize() {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(w, h);
    }

    const el = renderer.domElement;
    el.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    const ro = new ResizeObserver(onResize);
    ro.observe(container);

    let rafId = 0;
    let last = performance.now();
    let elapsed = 0;

    function animate(now: number) {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      if (!reducedMotion && !pausedRef.current) elapsed += dt;

      const damp = 1 - Math.exp(-5 * dt);
      smoothY += (dragRotY - smoothY) * damp;
      smoothX += (dragRotX - smoothX) * damp;

      const active = specimenRef.current % specimens.length;
      glassMat.color.lerp(new THREE.Color(HERO_SPECIMENS[active].hex), damp);

      specimens.forEach((grp, idx) => {
        grp.visible = idx === active;
      });

      specimenGroup.rotation.y = elapsed * 0.25 + smoothY;
      specimenGroup.rotation.x = Math.sin(elapsed * 0.35) * 0.1 + smoothX;
      armRings[0].rotation.z = elapsed * 0.45;
      armRings[1].rotation.x = elapsed * 0.32;
      armRings[2].rotation.y = -elapsed * 0.38;

      scatterRef.current = Math.max(0, scatterRef.current - dt * 1.4);
      const burst = scatterRef.current;
      const attr = pGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pCount; i++) {
        const scale = 1 + burst * 0.85 + Math.sin(elapsed * 0.9 + i) * 0.04;
        attr.setXYZ(
          i,
          pBase[i * 3] * scale,
          pBase[i * 3 + 1] * scale,
          pBase[i * 3 + 2] * scale,
        );
      }
      attr.needsUpdate = true;

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    }

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      themeObs.disconnect();
      ro.disconnect();
      el.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);

      pedGeo.dispose();
      pedMat.dispose();
      waveGeo.dispose();
      ringGeoA.dispose();
      ringGeoB.dispose();
      ringGeoC.dispose();
      coreGeo.dispose();
      prismGeo.dispose();
      vaultGeo.dispose();
      glassMat.dispose();
      wireOverlayMat.dispose();
      pGeo.dispose();
      pMat.dispose();
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();

      if (el.parentNode === container) {
        container.removeChild(el);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-label="Interactive 3D FlowForge specimen"
      className="h-full w-full cursor-grab active:cursor-grabbing"
    />
  );
}
