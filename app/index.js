import React, { useMemo, useState } from "react";
import {
  Alert,
  FlatList,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";

const API_URL = "http://192.168.0.103:3000";

const productosBase = [
  { id: "1", nombreReal: "Alfajor de maicena", precioAnterior: 1200 },
  { id: "2", nombreReal: "Pepas", precioAnterior: 800 },
  { id: "3", nombreReal: "Lemonies", precioAnterior: 1500 },
  { id: "4", nombreReal: "Pastel", precioAnterior: 2500 },
  { id: "5", nombreReal: "Budín", precioAnterior: 3500 },
];

function normalizarTexto(texto) {
  return String(texto || "")
    .toLowerCase()
    .replace(/\b(de|del|la|el|los|las)\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function soloNumeros(texto) {
  return String(texto || "").replace(/[^0-9]/g, "");
}

export default function Page() {
  const [imagenUri, setImagenUri] = useState(null);
  const [imagenBase64, setImagenBase64] = useState(null);
  const [mimeType, setMimeType] = useState("image/jpeg");
  const [procesando, setProcesando] = useState(false);
  const [productosDetectados, setProductosDetectados] = useState([]);
  const [textoManual, setTextoManual] = useState("");
  const [precioManual, setPrecioManual] = useState("");

  const aumentos = useMemo(() => {
    return productosDetectados
      .map((producto) => {
        const base = productosBase.find(
          (p) => normalizarTexto(p.nombreReal) === normalizarTexto(producto.texto_detectado)
        );

        if (!base) {
          return {
            ...producto,
            precioAnterior: null,
            aumento: null,
            esNuevo: true,
            nombreMostrar: producto.texto_detectado,
          };
        }

        const precioNuevo = Number(producto.precio);
        const precioAnterior = Number(base.precioAnterior);

        if (precioNuevo > precioAnterior) {
          return {
            ...producto,
            precioAnterior,
            aumento: precioNuevo - precioAnterior,
            esNuevo: false,
            nombreMostrar: base.nombreReal,
          };
        }

        return null;
      })
      .filter(Boolean);
  }, [productosDetectados]);

  async function sacarFoto() {
    const permisoCamara = await ImagePicker.requestCameraPermissionsAsync();

    if (!permisoCamara.granted) {
      Alert.alert("Permiso requerido", "Tenés que permitir el acceso a la cámara.");
      return;
    }

    const resultado = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"],
      quality: 0.7,
      allowsEditing: true,
      base64: true,
    });

    if (!resultado.canceled) {
      const asset = resultado.assets[0];
      setImagenUri(asset.uri);
      setImagenBase64(asset.base64 || null);
      setMimeType(asset.mimeType || "image/jpeg");
      setProductosDetectados([]);
    }
  }

  async function elegirImagen() {
    const permisoGaleria = await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permisoGaleria.granted) {
      Alert.alert("Permiso requerido", "Tenés que permitir el acceso a tus fotos.");
      return;
    }

    const resultado = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.7,
      allowsEditing: true,
      base64: true,
    });

    if (!resultado.canceled) {
      const asset = resultado.assets[0];
      setImagenUri(asset.uri);
      setImagenBase64(asset.base64 || null);
      setMimeType(asset.mimeType || "image/jpeg");
      setProductosDetectados([]);
    }
  }

  async function procesarImagenConIA() {
    if (!imagenBase64) {
      Alert.alert("Falta imagen", "Primero sacá una foto o elegí una imagen.");
      return;
    }

    setProcesando(true);

    try {
      const response = await fetch(`${API_URL}/api/detectar-productos-ia`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          imagenBase64,
          mimeType,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.ok) {
        throw new Error(data?.error || "No se pudo procesar la imagen");
      }

      setProductosDetectados(data.productos || []);

      if (!data.productos || data.productos.length === 0) {
        Alert.alert(
          "Sin resultados",
          "La IA no detectó productos claros en la imagen. Probá con otra foto más nítida."
        );
      }
    } catch (error) {
      Alert.alert(
        "Error",
        `No se pudo procesar la imagen con IA.\n\n${error.message}\n\nRevisá que el backend esté corriendo, que la IP sea correcta y que el .env tenga OPENAI_API_KEY.`
      );
    } finally {
      setProcesando(false);
    }
  }

  function agregarProductoManual() {
    const textoDetectado = textoManual.trim();
    const precio = Number(precioManual);

    if (!textoDetectado) {
      Alert.alert("Falta texto", "Escribí el nombre o texto detectado del producto.");
      return;
    }

    if (!precioManual || Number.isNaN(precio) || precio <= 0) {
      Alert.alert("Precio inválido", "Escribí un precio válido.");
      return;
    }

    const nuevo = {
      id: Date.now().toString(),
      texto_detectado: textoDetectado,
      precio,
    };

    setProductosDetectados((prev) => [...prev, nuevo]);
    setTextoManual("");
    setPrecioManual("");
  }

  function actualizarProducto(id, campo, valor) {
    setProductosDetectados((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;

        return {
          ...item,
          [campo]: campo === "precio" ? soloNumeros(valor) : valor,
        };
      })
    );
  }

  function borrarProducto(id) {
    setProductosDetectados((prev) => prev.filter((item) => item.id !== id));
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top", "right", "left", "bottom"]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={true}
      >
        <Text style={styles.title}>Mundo Sin Gluten</Text>
        <Text style={styles.subtitle}>
          Subí una foto, dejá que la IA lea el texto y revisá solo los aumentos.
        </Text>

        <View style={styles.botonera}>
          <TouchableOpacity style={styles.botonPrimario} onPress={sacarFoto}>
            <Text style={styles.botonPrimarioTexto}>Sacar foto</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.botonSecundario} onPress={elegirImagen}>
            <Text style={styles.botonSecundarioTexto}>Elegir imagen</Text>
          </TouchableOpacity>
        </View>

        {imagenUri ? (
          <View style={styles.card}>
            <Text style={styles.cardTitulo}>Imagen seleccionada</Text>
            <Image source={{ uri: imagenUri }} style={styles.preview} resizeMode="contain" />

            <TouchableOpacity style={styles.botonOscuro} onPress={procesarImagenConIA}>
              {procesando ? (
                <View style={styles.loadingRow}>
                  <ActivityIndicator color="#ffffff" />
                  <Text style={styles.botonOscuroTexto}>Procesando con IA...</Text>
                </View>
              ) : (
                <Text style={styles.botonOscuroTexto}>Procesar con IA</Text>
              )}
            </TouchableOpacity>
          </View>
        ) : null}

        <View style={styles.card}>
          <Text style={styles.cardTitulo}>Agregar o corregir producto</Text>

          <TextInput
            style={styles.input}
            placeholder="Texto detectado / nombre"
            value={textoManual}
            onChangeText={setTextoManual}
          />

          <TextInput
            style={styles.input}
            placeholder="Precio"
            keyboardType="numeric"
            value={precioManual}
            onChangeText={(text) => setPrecioManual(soloNumeros(text))}
          />

          <TouchableOpacity style={styles.botonPrimario} onPress={agregarProductoManual}>
            <Text style={styles.botonPrimarioTexto}>Agregar producto</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitulo}>Productos detectados / a validar</Text>

          {productosDetectados.length === 0 ? (
            <Text style={styles.vacio}>Todavía no hay productos cargados.</Text>
          ) : (
            <FlatList
              data={productosDetectados}
              scrollEnabled={false}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => (
                <View style={styles.productoBox}>
                  <TextInput
                    style={styles.inputProductoNombre}
                    value={item.texto_detectado}
                    onChangeText={(text) => actualizarProducto(item.id, "texto_detectado", text)}
                  />

                  <TextInput
                    style={styles.inputProductoPrecio}
                    keyboardType="numeric"
                    value={String(item.precio)}
                    onChangeText={(text) => actualizarProducto(item.id, "precio", text)}
                  />

                  <TouchableOpacity
                    style={styles.botonEliminar}
                    onPress={() => borrarProducto(item.id)}
                  >
                    <Text style={styles.botonEliminarTexto}>X</Text>
                  </TouchableOpacity>
                </View>
              )}
            />
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitulo}>Solo aumentos detectados</Text>

          {aumentos.length === 0 ? (
            <Text style={styles.vacio}>
              No hay aumentos para mostrar o todavía faltan productos para comparar.
            </Text>
          ) : (
            aumentos.map((item) => (
              <View key={item.id} style={styles.aumentoBox}>
                <Text style={styles.aumentoNombre}>{item.nombreMostrar}</Text>

                {item.esNuevo ? (
                  <>
                    <Text style={styles.aumentoTexto}>
                      Texto detectado: {item.texto_detectado}
                    </Text>
                    <Text style={styles.aumentoTexto}>
                      Producto nuevo detectado: ${Number(item.precio).toLocaleString("es-AR")}
                    </Text>
                  </>
                ) : (
                  <>
                    <Text style={styles.aumentoTexto}>
                      Texto detectado: {item.texto_detectado}
                    </Text>
                    <Text style={styles.aumentoTexto}>
                      Antes: ${Number(item.precioAnterior).toLocaleString("es-AR")}
                    </Text>
                    <Text style={styles.aumentoTexto}>
                      Ahora: ${Number(item.precio).toLocaleString("es-AR")}
                    </Text>
                    <Text style={styles.aumentoTextoFuerte}>
                      Suba: ${Number(item.aumento).toLocaleString("es-AR")}
                    </Text>
                  </>
                )}
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "#f7f7f7",
  },
  scroll: {
    flex: 1,
  },
  container: {
    padding: 18,
    paddingBottom: 50,
  },
  title: {
    fontSize: 30,
    fontWeight: "800",
    color: "#111",
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 15,
    color: "#555",
    marginBottom: 18,
  },
  botonera: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 14,
  },
  botonPrimario: {
    flex: 1,
    backgroundColor: "#111",
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  botonPrimarioTexto: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 16,
  },
  botonSecundario: {
    flex: 1,
    backgroundColor: "#e9e9e9",
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  botonSecundarioTexto: {
    color: "#111",
    fontWeight: "700",
    fontSize: 16,
  },
  botonOscuro: {
    marginTop: 12,
    backgroundColor: "#111",
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  botonOscuroTexto: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 16,
  },
  loadingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    marginTop: 14,
    borderWidth: 1,
    borderColor: "#e5e5e5",
  },
  cardTitulo: {
    fontSize: 18,
    fontWeight: "800",
    marginBottom: 12,
    color: "#111",
  },
  preview: {
    width: "100%",
    height: 260,
    borderRadius: 12,
    backgroundColor: "#ddd",
  },
  input: {
    borderWidth: 1,
    borderColor: "#d4d4d4",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: "#fff",
    marginBottom: 10,
    fontSize: 15,
  },
  vacio: {
    color: "#666",
    fontSize: 15,
  },
  productoBox: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
    gap: 8,
  },
  inputProductoNombre: {
    flex: 1.6,
    borderWidth: 1,
    borderColor: "#d4d4d4",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 10,
    backgroundColor: "#fff",
  },
  inputProductoPrecio: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#d4d4d4",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 10,
    backgroundColor: "#fff",
  },
  botonEliminar: {
    width: 40,
    height: 40,
    backgroundColor: "#b91c1c",
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  botonEliminarTexto: {
    color: "#fff",
    fontWeight: "800",
  },
  aumentoBox: {
    backgroundColor: "#f6f6f6",
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
  },
  aumentoNombre: {
    fontSize: 16,
    fontWeight: "800",
    color: "#111",
    marginBottom: 6,
  },
  aumentoTexto: {
    fontSize: 14,
    color: "#333",
    marginBottom: 2,
  },
  aumentoTextoFuerte: {
    fontSize: 15,
    fontWeight: "800",
    color: "#111",
    marginTop: 4,
  },
});