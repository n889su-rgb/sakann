import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const img = await prisma.uploadedImage.findUnique({
      where: { id: params.id },
      select: { mimeType: true, data: true },
    });

    if (!img) {
      return new NextResponse("Not Found", { status: 404 });
    }

    return new NextResponse(new Uint8Array(img.data), {
      status: 200,
      headers: {
        "Content-Type": img.mimeType,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch (error) {
    console.error("Image Serve Error:", error);
    return new NextResponse("Error", { status: 500 });
  }
}
