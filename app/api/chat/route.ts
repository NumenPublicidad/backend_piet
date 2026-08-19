import { NextRequest, NextResponse } from "next/server";

type ProductoTiendanube = {
  id: number;
  name?: { es?: string };
  description?: { es?: string };
  canonical_url?: string;
  images?: { src: string }[];
  variants?: {
    price?: string;
    promotional_price?: string | null;
    stock?: number | null;
    stock_management?: boolean;
  }[];
};

export async function POST(request: NextRequest) {
  try {
    const { mensaje } = await request.json();

    if (!mensaje || typeof mensaje !== "string") {
      return NextResponse.json(
        { error: "Tenés que enviar un mensaje" },
        { status: 400 }
      );
    }

    const storeId = process.env.TIENDANUBE_STORE_ID;
    const accessToken = process.env.TIENDANUBE_ACCESS_TOKEN;

    if (!storeId || !accessToken) {
      return NextResponse.json(
        { error: "Faltan las variables de entorno de Tiendanube" },
        { status: 500 }
      );
    }

    // 1. Traemos los productos reales desde Tiendanube
    const respuestaTiendanube = await fetch(
      `https://api.tiendanube.com/v1/${storeId}/products`,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "User-Agent": "PietBot (dev@numen.com.ar)",
        },
        cache: "no-store",
      }
    );

    if (!respuestaTiendanube.ok) {
      return NextResponse.json(
        { error: "No se pudieron consultar los productos de Tiendanube" },
        { status: respuestaTiendanube.status }
      );
    }

    const productos: ProductoTiendanube[] =
      await respuestaTiendanube.json();

    // 2. Buscamos qué producto menciona el cliente
    const mensajeNormalizado = mensaje.toLowerCase();

    const encontrados = productos.filter((producto) => {
      const nombre = producto.name?.es?.toLowerCase() ?? "";

      // Ejemplo:
      // "¿Cuánto sale la campera?"
      // encuentra "Campera de cuero"
      const palabrasNombre = nombre
        .split(" ")
        .filter((palabra) => palabra.length >= 4);

      return palabrasNombre.some((palabra) =>
        mensajeNormalizado.includes(palabra)
      );
    });

    // 3. Si no encontramos nada
    if (encontrados.length === 0) {
      return NextResponse.json({
        respuesta:
          "No pude identificar qué producto estás buscando. ¿Podés decirme el nombre o tipo de producto?",
        productos: [],
      });
    }

    // 4. Construimos una respuesta
    const producto = encontrados[0];
    const variante = producto.variants?.[0];

    const precio = Number(variante?.price ?? 0);
    const promocional = Number(variante?.promotional_price ?? 0);

    const tienePromocion =
      promocional > 0 && promocional < precio;

    const precioMostrar = tienePromocion
      ? promocional
      : precio;

    const precioFormateado = new Intl.NumberFormat("es-AR", {
      style: "currency",
      currency: "ARS",
      maximumFractionDigits: 0,
    }).format(precioMostrar);

    const nombre = producto.name?.es ?? "Producto";

    const respuesta = tienePromocion
      ? `Sí. ${nombre} está en promoción a ${precioFormateado}. Su precio normal es ${new Intl.NumberFormat(
          "es-AR",
          {
            style: "currency",
            currency: "ARS",
            maximumFractionDigits: 0,
          }
        ).format(precio)}.`
      : `${nombre} cuesta ${precioFormateado}.`;

    return NextResponse.json({
      respuesta,
      productos: [
        {
          id: producto.id,
          nombre,
          precio,
          precioPromocional: promocional || null,
          imagen: producto.images?.[0]?.src ?? null,
          url: producto.canonical_url ?? null,
          stock: variante?.stock ?? null,
        },
      ],
    });
  } catch (error) {
    console.error("Error en /api/chat:", error);

    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}