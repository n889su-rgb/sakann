"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarCheck,
  MessageSquare,
  Loader2,
  Clock,
  CheckCircle2,
  XCircle,
  ArrowLeft,
  Home,
  Inbox,
  Send,
} from "lucide-react";
import { formatPrice } from "@/lib/utils";

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  PENDING: { label: "بانتظار موافقة المالك", cls: "bg-amber-50 text-amber-800 border-amber-200" },
  NEGOTIATING: { label: "جاري التفاوض (الدردشة مفتوحة)", cls: "bg-brand-50 text-brand-800 border-brand-200" },
  CONFIRMED: { label: "تم تأكيد الحجز", cls: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  REJECTED: { label: "مرفوض", cls: "bg-red-50 text-red-700 border-red-200" },
  CANCELLED: { label: "ملغي", cls: "bg-slate-100 text-slate-600 border-slate-200" },
};

export default function BookingsPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [bookings, setBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"INCOMING" | "OUTGOING">("INCOMING");

  const loadData = async () => {
    try {
      const [meRes, bookRes] = await Promise.all([
        fetch("/api/auth/me"),
        fetch("/api/bookings"),
      ]);
      const meData = await meRes.json();
      if (!meData.success || !meData.user) {
        router.replace("/login?redirect=/bookings");
        return;
      }
      setUser(meData.user);

      const bookData = await bookRes.json();
      if (bookData.success) {
        setBookings(bookData.bookings || []);
        // Auto-select tab that has bookings if INCOMING is empty
        const incomingCount = (bookData.bookings || []).filter((b: any) => b.landlordId === meData.user.id).length;
        if (incomingCount === 0 && (bookData.bookings || []).length > 0) {
          setTab("OUTGOING");
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    const timer = setInterval(loadData, 10000);
    return () => clearInterval(timer);
  }, []);

  if (loading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center gap-3 text-slate-400">
        <Loader2 className="w-8 h-8 animate-spin text-brand-700" />
        <span className="text-xs font-bold">جاري تحميل الحجوزات والمحادثات...</span>
      </div>
    );
  }

  const incoming = bookings.filter((b) => b.landlordId === user?.id);
  const outgoing = bookings.filter((b) => b.tenantId === user?.id);
  const activeList = tab === "INCOMING" ? incoming : outgoing;

  return (
    <div className="max-w-3xl mx-auto space-y-5 pb-12">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
            <CalendarCheck className="w-6 h-6 text-brand-800" />
            <span>الحجوزات والمحادثات</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            تابع طلبات الحجز والموافقة والتفاوض المباشر مع الأطراف
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-2xl">
        <button
          onClick={() => setTab("INCOMING")}
          className={`py-2.5 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 ${
            tab === "INCOMING"
              ? "bg-white text-brand-800 shadow-sm"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <Inbox className="w-4 h-4" />
          <span>طلبات واردة لشققي ({incoming.length})</span>
        </button>

        <button
          onClick={() => setTab("OUTGOING")}
          className={`py-2.5 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 ${
            tab === "OUTGOING"
              ? "bg-white text-brand-800 shadow-sm"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <Send className="w-4 h-4" />
          <span>طلباتي للحجز ({outgoing.length})</span>
        </button>
      </div>

      {/* List */}
      {activeList.length === 0 ? (
        <div className="py-16 px-4 bg-white rounded-3xl border border-slate-200/90 text-center space-y-3">
          <div className="w-16 h-16 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
            <MessageSquare className="w-8 h-8 stroke-[1.5]" />
          </div>
          <h3 className="text-base font-bold text-slate-800">
            {tab === "INCOMING" ? "لا توجد طلبات حجز واردة بعد" : "لم ترسل أي طلب حجز بعد"}
          </h3>
          <p className="text-xs text-slate-500 max-w-xs mx-auto">
            {tab === "INCOMING"
              ? "عندما يطلب أي مستأجر حجز إحدى شققك، سيصلك إشعار فوري وسيظهر الطلب هنا للموافقة والتفاوض."
              : "تصفح الشقق المتاحة واضغط على «طلب حجز والتفاوض مع المالك» لبدء التواصل."}
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 bg-brand-800 hover:bg-brand-700 text-white px-5 py-2.5 rounded-2xl text-xs font-bold shadow-sm transition"
          >
            <Home className="w-4 h-4" />
            تصفح الشقق المتاحة
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {activeList.map((b) => {
            const st = STATUS_BADGE[b.status] || STATUS_BADGE.PENDING;
            const otherParty = tab === "INCOMING" ? b.tenant : b.landlord;
            const cover = b.property?.images?.[0]?.url || "/logo.png";

            return (
              <Link
                key={b.id}
                href={`/bookings/${b.id}`}
                className="block bg-white p-4 rounded-3xl border border-slate-200/90 shadow-sm hover:border-brand-600 hover:shadow-md transition"
              >
                <div className="flex items-start gap-3.5">
                  <img
                    src={cover}
                    alt={b.property?.title}
                    className="w-20 h-20 rounded-2xl object-cover bg-slate-100 shrink-0 border border-slate-200"
                  />

                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-bold text-sm text-slate-900 truncate">
                        {b.property?.title}
                      </h3>
                      {b.unreadCount > 0 && (
                        <span className="bg-red-500 text-white text-[10px] font-extrabold px-2 py-0.5 rounded-full shrink-0">
                          {b.unreadCount} رسالة جديدة
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 font-semibold">
                      <span>{tab === "INCOMING" ? `المستأجر: ${otherParty?.name}` : `المالك: ${otherParty?.name}`}</span>
                      <span>•</span>
                      <span className="text-brand-800 font-bold">
                        {formatPrice(b.property?.price || 0, b.property?.currency || "SDG")}
                      </span>
                      {b.duration && (
                        <>
                          <span>•</span>
                          <span>المدة: {b.duration}</span>
                        </>
                      )}
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-lg border ${st.cls}`}>
                        {b.status === "CONFIRMED" && <CheckCircle2 className="w-3 h-3" />}
                        {b.status === "PENDING" && <Clock className="w-3 h-3" />}
                        {b.status === "NEGOTIATING" && <MessageSquare className="w-3 h-3" />}
                        {(b.status === "REJECTED" || b.status === "CANCELLED") && <XCircle className="w-3 h-3" />}
                        {st.label}
                      </span>

                      <span className="inline-flex items-center gap-1 text-xs font-bold text-brand-800">
                        <span>فتح المحادثة</span>
                        <ArrowLeft className="w-3.5 h-3.5" />
                      </span>
                    </div>

                    {b.lastMessage && (
                      <p className="text-[11px] text-slate-400 truncate pt-0.5">
                        آخر رسالة: {b.lastMessage.content}
                      </p>
                    )}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
