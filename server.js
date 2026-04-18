const express = require("express");
const cors = require("cors");
require("dotenv").config();

const {
  procesarImagen,
  procesarCSV,
  procesarManual,
} = require("./precio-engine");

const app = express();

app.use(cors());
app.use(express.json({ limit: "20mb" }));

const CONFIG = {
  flete: 0,
  merma: 0,
  otros: 0,
  ganancia: 30,
  iibb: 0,
  iva: 21,
};

function extraerTextoRespuestaOpenAI(data) {
  try {
    const content = data?.choices?.[0]?.message?.content;

    if (!content) return "";

    if (typeof content === "string") {
      return content;
    }

    if (Array.isArray(content)) {
      return content
        .map((item) => {
          if (typeof item === "string") return item;
          if (item?.type === "text") return item.text || "";
          return "";
        })
        .join("\n");
    }

    return "";
  } catch {
    return "";
  }
}

function limpiarJSON(texto) {
  return String(texto || "")
    .replace(/```json/gi, "")
    .replace(/```/g, "")
    .trim();
}

function esBasuraDetectada(texto) {
  const t = String(texto || "").trim().toLowerCase();

  if (!t) return true;
  if (t.length < 4) return true;

  if (/^\d+$/.test(t)) return true;
  if (/^\d+\s*(u|unidades?)$/i.test(t)) return true;
  if (/^(u|unidades?|gr|grs|kg|ml|lts)$/i.test(t)) return true;
  if (/^x\s*\d+$/i.test(t)) return true;
  if (/^\d+\s*(gr|grs|kg|ml|lts)$/i.test(t)) return true;

  return false;
}

app.get("/", (req, res) => {
  res.send("API funcionando OK");
});

app.get("/api/health", (req, res) => {
  res.json({
    ok: true,
    servicio: "Mundo Sin Gluten POS",
    version: "3.0.0",
    ia: "OpenAI Vision",
  });
});

app.get("/api/config", (req, res) => {
  res.json({ ok: true, config: CONFIG });
});

app.post("/api/procesar-imagen-base64", async (req, res) => {
  try {
    const { imagen, mimeType } = req.body;

    if (!imagen) {
      return res.json({ ok: false, error: "No se envió imagen" });
    }

    const b64 = imagen.replace(/^data:image\/\w+;base64,/, "");
    const mime = mimeType || "image/jpeg";

    const resultado = await procesarImagen(b64, mime, CONFIG);
    res.json(resultado);
  } catch (error) {
    console.error("Error en /api/procesar-imagen-base64:", error);
    res.json({ ok: false, error: "Error interno" });
  }
});

app.post("/api/detectar-productos-ia", async (req, res) => {
  try {
    const { imagenBase64, mimeType } = req.body;

    if (!imagenBase64) {
      return res.status(400).json({
        ok: false,
        error: "Falta imagenBase64",
      });
    }

    if (!process.env.OPENAI_API_KEY) {
      return res.status(500).json({
        ok: false,
        error: "Falta configurar OPENAI_API_KEY en el archivo .env",
      });
    }

    const mime = mimeType || "image/jpeg";
    const dataUrl = `data:${mime};base64,${imagenBase64}`;

    const promptSistema =
      "Sos un extractor de texto de productos y precios desde imágenes. Debés responder únicamente JSON válido, sin explicaciones.";

    const promptUsuario = `
Leé la imagen y extraé productos con su precio.

IMPORTANTE:
- NO inventes nombres.
- NO completes palabras faltantes.
- Devolvé el texto EXACTO como aparece.
- Si el nombre está cortado, dejalo cortado.
- Ignorá cosas como: 24U, x12, 500gr, etc. si no son claramente el producto.
- Si no estás seguro, no lo incluyas.

Formato obligatorio:

{
  "productos": [
    {
      "texto_detectado": "string",
      "precio": 1234
    }
  ]
}

Reglas:
- SOLO JSON válido
- sin explicaciones
- precio como número entero
`;

    const respuesta = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: "gpt-4.1-mini",
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: promptSistema },
          {
            role: "user",
            content: [
              { type: "text", text: promptUsuario },
              {
                type: "image_url",
                image_url: {
                  url: dataUrl,
                  detail: "high",
                },
              },
            ],
          },
        ],
      }),
    });

    const data = await respuesta.json();

    if (!respuesta.ok) {
      console.error("Error OpenAI:", JSON.stringify(data, null, 2));
      return res.status(500).json({
        ok: false,
        error: "La IA devolvió un error",
        detalle: data?.error?.message || "Error desconocido",
      });
    }

    const texto = extraerTextoRespuestaOpenAI(data);
    const limpio = limpiarJSON(texto);

    let parsed;
    try {
      parsed = JSON.parse(limpio);
    } catch (e) {
      console.error("No se pudo parsear JSON de OpenAI:", limpio);
      return res.status(500).json({
        ok: false,
        error: "La IA respondió un formato inválido",
        crudo: limpio,
      });
    }

    const productos = Array.isArray(parsed?.productos)
      ? parsed.productos
          .filter((p) => {
            if (!p || typeof p.texto_detectado !== "string") return false;

            const textoDetectado = p.texto_detectado.trim();
            const precio = Number(p.precio);

            if (!textoDetectado) return false;
            if (!Number.isFinite(precio) || precio <= 0) return false;
            if (esBasuraDetectada(textoDetectado)) return false;

            return true;
          })
          .map((p, idx) => ({
            id: `${Date.now()}-${idx}`,
            texto_detectado: p.texto_detectado.trim(),
            precio: Number(p.precio),
          }))
      : [];

    return res.json({
      ok: true,
      productos,
      cantidad: productos.length,
    });
  } catch (error) {
    console.error("Error en /api/detectar-productos-ia:", error);
    return res.status(500).json({
      ok: false,
      error: "Error interno en detección con IA",
    });
  }
});

app.post("/api/procesar-csv", (req, res) => {
  try {
    const resultado = procesarCSV(req.body.texto, CONFIG);
    res.json(resultado);
  } catch (error) {
    res.json({ ok: false, error: "Error CSV" });
  }
});

app.post("/api/procesar-manual", (req, res) => {
  try {
    const resultado = procesarManual(req.body.productos || [], CONFIG);
    res.json(resultado);
  } catch (error) {
    res.json({ ok: false, error: "Error manual" });
  }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Servidor corriendo en puerto ${PORT}`);
});