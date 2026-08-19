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

export async function GET(request: NextRequest) {
  try {
    const storeId = process.env.TIENDANUBE_STORE_ID;
    const accessToken = process.env.TIENDANUBE_ACCESS_TOKEN;

    if (!storeId || !accessToken) {
      return NextResponse.json(
        { error: "Faltan variables de entorno de Tiendanube" },
        { status: 500 }
      );
    }

    const { searchParams } = new URL(request.url);
    const buscar = searchParams.get("buscar")?.trim().toLowerCase();

    const respuesta = await fetch(
      `https://api.tiendanube.com/v1/${storeId}/products`,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "User-Agent": "PietBot (dev@numen.com.ar)",
        },
        cache: "no-store",
      }
    );

    if (!respuesta.ok) {
      const detalle = await respuesta.text();

      return NextResponse.json(
        {
          error: "Error consultando Tiendanube",
          detalle,
        },
        { status: respuesta.status }
      );
    }

    const productos: ProductoTiendanube[] = await respuesta.json();

    const productosSimplificados = productos.map((producto) => {
      const variante = producto.variants?.[0];

      return {
        id: producto.id,
        nombre: producto.name?.es ?? "Sin nombre",
        descripcion: producto.description?.es ?? "",
        precio: variante?.price ?? null,
        precioPromocional: variante?.promotional_price ?? null,
        stock: variante?.stock ?? null,
        controlaStock: variante?.stock_management ?? false,
        imagen: producto.images?.[0]?.src ?? null,
        url: producto.canonical_url ?? null,
      };
    });

    const productosFiltrados = buscar
      ? productosSimplificados.filter((producto) => {
          const texto = `${producto.nombre} ${producto.descripcion}`.toLowerCase();

          return texto.includes(buscar);
        })
      : productosSimplificados;

    return NextResponse.json({
      total: productosFiltrados.length,
      productos: productosFiltrados,
    });
  } catch (error) {
    console.error("Error en /api/productos:", error);

    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 }
    );
  }
}