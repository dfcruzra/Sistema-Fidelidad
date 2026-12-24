import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
gsap.registerPlugin(ScrollTrigger);
export function animate(effect) {
  if (matchMedia("(prefers-reduced-motion:reduce)").matches) return;
  const canvas = document.querySelector("canvas");
  if (canvas && effect !== "still") {
    const ctx = canvas.getContext("2d");
    const dust = Array.from({ length: 88 }, () => [
      Math.random(),
      Math.random(),
      Math.random(),
    ]);
    let frame = 0;
    function draw(t) {
      if (!canvas.isConnected) return;
      requestAnimationFrame(draw);
      if (canvas.getBoundingClientRect().bottom < 0 || t - frame < 32) return;
      frame = t;
      const w = canvas.clientWidth,
        h = canvas.clientHeight;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      ctx.clearRect(0, 0, w, h);
      const x = w * (0.45 + 0.22 * Math.sin(t / 5400)),
        fog = ctx.createRadialGradient(x, 0, 0, x, 0, w * 0.5);
      fog.addColorStop(0, effect === "mist" ? "#ebf1ff40" : "#fadfb526");
      fog.addColorStop(1, "#fff0");
      ctx.fillStyle = fog;
      ctx.fillRect(0, 0, w, h);
      for (const [a, b, z] of dust) {
        ctx.beginPath();
        ctx.fillStyle = "rgba(255,250,230," + (0.08 + z * 0.25) + ")";
        ctx.arc(
          a * w + Math.sin(b + t / 4500) * 22,
          (b * h - t * (0.003 + z * 0.006) + h * 500) % h,
          z * 1.55,
          0,
          7,
        );
        ctx.fill();
      }
    }
    requestAnimationFrame(draw);
    gsap.to(".photo", {
      yPercent: 12,
      scale: 1.08,
      ease: "none",
      scrollTrigger: {
        trigger: ".hero",
        start: "top top",
        end: "bottom top",
        scrub: true,
      },
    });
  }
  gsap.from(".intro>*", {
    y: 24,
    opacity: 0,
    stagger: 0.11,
    duration: 0.9,
    ease: "power3.out",
  });
  gsap.utils
    .toArray(".reveal")
    .forEach((el) =>
      gsap.from(el, {
        y: 32,
        opacity: 0,
        duration: 0.8,
        scrollTrigger: { trigger: el, start: "top 94%" },
      }),
    );
  if (document.querySelector(".tools")) {
    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: ".craft",
        start: "top 68%",
        end: "bottom 28%",
        scrub: 0.4,
      },
    });
    tl.to("#topBlade", { rotation: 0, svgOrigin: "235 170", duration: 1 }, 0)
      .to("#lowBlade", { rotation: 0, svgOrigin: "235 170", duration: 1 }, 0)
      .to(
        "#tips",
        { rotation: 44, y: 186, x: -42, opacity: 0, duration: 0.8 },
        0.9,
      )
      .to("#blades", { x: -240, opacity: 0, duration: 0.65 }, 1.4)
      .fromTo("#bottle", { x: 160 }, { x: 0, opacity: 1, duration: 0.7 }, 1.6)
      .to("#pump", { y: 12, duration: 0.22 }, 2.35)
      .to(".drop", { opacity: 0.8, duration: 0.12, stagger: 0.003 }, 2.49)
      .to(
        ".drop",
        {
          x: (i) => -120 - ((i * 73) % 350),
          y: (i) => Math.sin(i * 3.7) * 145,
          scale: (i) => 1 + (i % 13),
          opacity: 0,
          duration: 1.4,
          stagger: 0.003,
          ease: "power1.out",
        },
        2.61,
      );
  }
  if (matchMedia("(pointer:fine)").matches)
    document.querySelectorAll(".magnetic").forEach((el) => {
      el.onpointermove = (e) => {
        const r = el.getBoundingClientRect();
        gsap.to(el, {
          x: (e.clientX - r.left - r.width / 2) * 0.12,
          y: (e.clientY - r.top - r.height / 2) * 0.22,
          duration: 0.3,
        });
      };
      el.onpointerleave = () =>
        gsap.to(el, { x: 0, y: 0, duration: 0.6, ease: "elastic.out(1,.5)" });
    });
  document.fonts.ready.then(() => ScrollTrigger.refresh());
}
