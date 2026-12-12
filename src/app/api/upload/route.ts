import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { prisma } from "@/lib/prisma";

const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_FILE_SIZE = 4 * 1024 * 1024; // 4 Megabytes

export async function POST(request: Request) {
  try {
    // 1. Rate Limit Uploads (Max 20 uploads / minute per IP)
    const ip = getClientIp(request);
    const rateCheck = checkRateLimit(`upload_${ip}`, { limit: 20, windowMs: 60 * 1000 });
    if (!rateCheck.success) {
      return NextResponse.json(
        {
          success: false,
          error: "تم تجاوز الحد المسموح به لرفع الملفات، يرجى الانتظار دقيقة والمحاولة مجدداً",
        },
        { status: 429 }
      );
    }

    // 2. Authentication Check: Only logged-in users may upload
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: "يجب تسجيل الدخول لرفع الصور" },
        { status: 401 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file") as File;

    if (!file) {
      return NextResponse.json({ success: false, error: "لم يتم اختيار أي ملف" }, { status: 400 });
    }

    // 3. MIME Type Validation
    const mimeType = (file.type || "").toLowerCase().trim();
    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      return NextResponse.json(
        { success: false, error: "نوع الصورة غير مدعوم، يرجى رفع صورة بصيغة JPG أو PNG أو WebP فقط" },
        { status: 400 }
      );
    }

    // 4. File Size Validation
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { success: false, error: "حجم الصورة يتجاوز الحد المسموح به (4 ميجابايت)" },
        { status: 400 }
      );
    }

    // 5. Store persistently in PostgreSQL (works seamlessly on Vercel Serverless)
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const saved = await prisma.uploadedImage.create({
      data: {
        mimeType,
        data: buffer,
      },
      select: { id: true },
    });

    const publicUrl = `/api/images/${saved.id}`;

    return NextResponse.json({
      success: true,
      url: publicUrl,
    });
  } catch (error: any) {
    console.error("Secure Upload Error:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ أثناء حفظ الصورة" }, { status: 500 });
  }
}
