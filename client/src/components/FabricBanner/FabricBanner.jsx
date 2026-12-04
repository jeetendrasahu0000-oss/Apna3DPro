import React, { useEffect, useRef } from 'react';
import { FiArrowUpRight } from 'react-icons/fi';

import modelImg from '../../assets/Stylish APNA Menswear Model Cutout.png';
import styles from './FabricBanner.module.css';

const VERTEX_SHADER = `
  attribute vec2 a_position;
  varying vec2 v_uv;

  void main() {
    v_uv = a_position * 0.5 + 0.5;
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = `
  #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
  #else
    precision mediump float;
  #endif

  varying vec2 v_uv;
  uniform vec2 u_resolution;
  uniform float u_time;

  // Continuous flowing 3D silk cloth heightfield
  float clothHeight(vec2 p, float t) {
    vec2 warp = vec2(
      sin(p.y * 2.0 + t * 0.50) * 0.25 + cos(p.x * 1.5 - t * 0.35) * 0.16,
      cos(p.x * 1.8 - t * 0.42) * 0.20 + sin(p.y * 2.3 + t * 0.30) * 0.12
    );
    vec2 q = p + warp;

    // Long continuous sweeping silk folds
    float phase = q.x * 3.6 + q.y * 1.4;
    float crossWave = sin(q.y * 2.2 - q.x * 1.1 + t * 0.45) * 0.85;

    float f1 = sin(phase - t * 0.95 + crossWave) * 0.62;
    float f2 = sin(phase * 1.85 - t * 1.35 + crossWave * 1.3 + 1.2) * 0.24;
    float f3 = sin(q.x * 6.5 + q.y * 3.2 - t * 1.7 + f1 * 0.9) * 0.09;

    return f1 + f2 + f3;
  }

  void main() {
    vec2 aspect = vec2(u_resolution.x / max(u_resolution.y, 1.0), 1.0);
    vec2 p = (v_uv - 0.5) * aspect * 1.25;
    float t = u_time;

    // 3D surface normal from height derivatives
    float eps = 0.005;
    float hC = clothHeight(p, t);
    float hX = clothHeight(p + vec2(eps, 0.0), t);
    float hY = clothHeight(p + vec2(0.0, eps), t);

    float dx = (hX - hC) / eps;
    float dy = (hY - hC) / eps;
    vec3 normal = normalize(vec3(-dx * 0.22, -dy * 0.22, 1.0));

    // Studio key + rim light for silky satin sheen
    vec3 viewDir = vec3(0.0, 0.0, 1.0);
    vec3 light1 = normalize(vec3(-0.55, 0.70, 0.55));
    vec3 light2 = normalize(vec3(0.70, -0.40, 0.50));

    vec3 half1 = normalize(light1 + viewDir);
    vec3 half2 = normalize(light2 + viewDir);

    float diff1 = max(dot(normal, light1), 0.0);
    float diff2 = max(dot(normal, light2), 0.0);
    float ao = smoothstep(-0.90, 0.55, hC);

    float specBroad1 = pow(max(dot(normal, half1), 0.0001), 6.0);
    float specSharp1 = pow(max(dot(normal, half1), 0.0001), 24.0);
    float spec2      = pow(max(dot(normal, half2), 0.0001), 16.0);
    float fresnel    = pow(max(1.0 - max(normal.z, 0.0), 0.0001), 2.4);

    // Brand crimson silk palette
    vec3 valleyColor = vec3(0.18, 0.006, 0.028);
    vec3 baseRed     = vec3(0.56, 0.025, 0.095);
    vec3 litRed      = vec3(0.84, 0.085, 0.205);
    vec3 silkPink    = vec3(1.00, 0.52,  0.60);

    vec3 col = mix(valleyColor, baseRed, ao);
    col = mix(col, litRed, pow(max(diff1, 0.0001), 1.15) * (0.45 + 0.55 * ao));
    col += baseRed * diff2 * 0.35;
    col += litRed * specBroad1 * 0.45;
    col += silkPink * specSharp1 * 0.48;
    col += vec3(0.95, 0.25, 0.36) * spec2 * 0.28;
    col += silkPink * fresnel * 0.22;

    float edgeVignette = 1.0 - smoothstep(0.45, 1.15, abs(v_uv.x - 0.5) * 1.8) * 0.16;
    col = clamp(col * edgeVignette, 0.0, 0.94);

    gl_FragColor = vec4(col, 1.0);
  }
`;

function SilkFabricCanvas() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let resizeObserver = null;

    const updateSize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(1, Math.floor(parent.clientWidth * dpr));
      const height = Math.max(1, Math.floor(parent.clientHeight * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
    };

    const gl =
      canvas.getContext('webgl', { alpha: false, antialias: true }) ||
      canvas.getContext('experimental-webgl', { alpha: false, antialias: true });

    if (gl) {
      const compileShader = (type, source) => {
        const shader = gl.createShader(type);
        if (!shader) return null;
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
          gl.deleteShader(shader);
          return null;
        }
        return shader;
      };

      const vs = compileShader(gl.VERTEX_SHADER, VERTEX_SHADER);
      const fs = compileShader(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
      const program = vs && fs ? gl.createProgram() : null;

      if (program) {
        gl.attachShader(program, vs);
        gl.attachShader(program, fs);
        gl.linkProgram(program);

        if (gl.getProgramParameter(program, gl.LINK_STATUS)) {
          const buffer = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
          gl.bufferData(
            gl.ARRAY_BUFFER,
            new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
            gl.STATIC_DRAW
          );

          const posLoc = gl.getAttribLocation(program, 'a_position');
          const resLoc = gl.getUniformLocation(program, 'u_resolution');
          const timeLoc = gl.getUniformLocation(program, 'u_time');

          gl.useProgram(program);
          gl.enableVertexAttribArray(posLoc);
          gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

          const renderGL = (timeSec) => {
            updateSize();
            gl.viewport(0, 0, canvas.width, canvas.height);
            gl.uniform2f(resLoc, canvas.width, canvas.height);
            gl.uniform1f(timeLoc, timeSec);
            gl.drawArrays(gl.TRIANGLES, 0, 6);
          };

          updateSize();
          if (typeof ResizeObserver !== 'undefined' && canvas.parentElement) {
            resizeObserver = new ResizeObserver(() => {
              if (prefersReducedMotion) renderGL(1.5);
            });
            resizeObserver.observe(canvas.parentElement);
          }

          if (prefersReducedMotion) {
            renderGL(1.5);
          } else {
            const start = performance.now();
            const tick = (now) => {
              renderGL((now - start) * 0.001);
              rafId = requestAnimationFrame(tick);
            };
            rafId = requestAnimationFrame(tick);
          }

          return () => {
            cancelAnimationFrame(rafId);
            if (resizeObserver) resizeObserver.disconnect();
            gl.deleteBuffer(buffer);
            gl.deleteProgram(program);
            gl.deleteShader(vs);
            gl.deleteShader(fs);
          };
        }

        gl.deleteProgram(program);
      }
      if (vs) gl.deleteShader(vs);
      if (fs) gl.deleteShader(fs);
    }

    // 2D Canvas Fallback
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const render2D = (t) => {
      updateSize();
      const { width: w, height: h } = canvas;

      const base = ctx.createLinearGradient(0, 0, w, h);
      base.addColorStop(0, '#47030b');
      base.addColorStop(0.5, '#9e0a20');
      base.addColorStop(1, '#58030e');
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, w, h);

      for (let i = 0; i < 6; i += 1) {
        ctx.beginPath();
        const yBase = (h / 5) * i;
        ctx.moveTo(0, h);
        for (let x = 0; x <= w; x += 24) {
          const wave =
            Math.sin(x * 0.005 + t * 0.8 + i * 1.1) * (h * 0.16) +
            Math.cos(x * 0.008 - t * 0.5 + i) * (h * 0.07);
          ctx.lineTo(x, yBase + wave);
        }
        ctx.lineTo(w, h);
        ctx.closePath();

        const ribbon = ctx.createLinearGradient(0, yBase - h * 0.2, 0, h);
        ribbon.addColorStop(0, 'rgba(255, 165, 180, 0.24)');
        ribbon.addColorStop(0.3, 'rgba(210, 22, 48, 0.45)');
        ribbon.addColorStop(1, 'rgba(55, 2, 9, 0.65)');
        ctx.fillStyle = ribbon;
        ctx.fill();
      }
    };

    if (prefersReducedMotion) {
      render2D(1.5);
    } else {
      const start = performance.now();
      const tick = (now) => {
        render2D((now - start) * 0.001);
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      cancelAnimationFrame(rafId);
      if (resizeObserver) resizeObserver.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className={styles.silkCanvas}
      aria-hidden="true"
    />
  );
}

export default function FabricBanner() {
  return (
    <section className={styles.banner}>

      {/* FULL WIDTH RED BACKGROUND */}
      <div className={styles.innerPanel}>

        <div className={styles.backgroundGlow} aria-hidden="true">
          <SilkFabricCanvas />
        </div>

        <div className={styles.content}>

          {/* LEFT TEXT */}
          <div className={styles.leftText}>
            <span className={styles.eyebrow}>
              CUT, STITCHED &amp; CHECKED IN-HOUSE
            </span>

            <h2 className={styles.percentage}>
              100%
            </h2>
          </div>

          {/* CENTER MODEL */}
          <div className={styles.modelArea}>
            <img
              className={styles.model}
              src={modelImg?.src || modelImg}
              alt="APNA MENS WEAR model"
              loading="lazy"
            />
          </div>

          {/* RIGHT TEXT */}
          <div className={styles.rightText}>
            <h2 className={styles.quality}>
              Quality
            </h2>

            <p>
              HEAVY FLEECE, CLEAN FINISHING,
              <br />
              CONSISTENT SIZING ACROSS EVERY LOT
            </p>

            <a href="/shop" className={styles.shopButton}>
              <span>EXPLORE COLLECTION</span>
              <FiArrowUpRight className={styles.buttonIcon} />
            </a>
          </div>

        </div>
      </div>

    </section>
  );
}