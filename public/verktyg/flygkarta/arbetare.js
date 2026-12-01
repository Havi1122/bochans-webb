// arbetare.js: kör linjemodellen (linje.onnx) vid sidan av, så att sidan inte fryser.
// Modellen körs med ONNX Runtime Web på grafikkortet (WebGPU). Biblioteket hämtas från jsDelivr.
// Den här delen ser bara bilder: inloggningen till Lantmäteriet finns aldrig här.
const KALLOR = [
  "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/",
  "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/",
  "https://unpkg.com/onnxruntime-web@1.22.0/dist/",
];
let ort = null, sess = null;

onmessage = async (e) => {
  const m = e.data;
  try {
    if (m.typ === "starta") {
      let fel = null, vag = "";
      for (const bas of KALLOR) {
        try { ort = await import(bas + "ort.webgpu.min.mjs"); ort.env.wasm.wasmPaths = bas; ort.env.wasm.numThreads = 1; break; } catch (err) { fel = err; ort = null; }
      }
      if (!ort) throw new Error("ONNX Runtime gick inte att hämta (" + (fel && fel.message) + ")");
      const modell = new Uint8Array(await (await fetch(m.modell)).arrayBuffer());
      for (const ep of ["webgpu", "wasm"]) {
        try { sess = await ort.InferenceSession.create(modell, { executionProviders: [ep], graphOptimizationLevel: "all" }); vag = ep === "webgpu" ? "grafikkortet (WebGPU)" : "processorn (långsamt)"; break; } catch (err) { fel = err; sess = null; }
      }
      if (!sess) throw new Error("Modellen gick inte att ladda (" + (fel && fel.message) + ")");
      postMessage({ id: m.id, vag: vag + ", ONNX Runtime " + (ort.env.versions && ort.env.versions.web ? ort.env.versions.web : "") });
    } else if (m.typ === "rita") {
      const ut = await sess.run({ bild: new ort.Tensor("float32", m.data, [1, 3, m.n, m.n]) });
      const d = ut.linjer.data, kopia = new Float32Array(d.length);
      kopia.set(d);
      if (ut.linjer.dispose) ut.linjer.dispose();
      postMessage({ id: m.id, data: kopia }, [kopia.buffer]);
    }
  } catch (err) {
    postMessage({ id: m.id, fel: String((err && err.message) || err) });
  }
};
